import { Client } from '@stomp/stompjs';
import type { StompSubscription } from '@stomp/stompjs';
import type { ChatMessage, ChatMessageDto } from '../types/chat';

// Polyfill for SockJS compatibility
if (typeof (globalThis as unknown as { global?: unknown }).global === 'undefined') {
  (globalThis as unknown as { global?: unknown }).global = globalThis;
}

// Dynamic import for SockJS to avoid global issues during module loading
type SockJSConstructor = typeof import('sockjs-client');
let SockJS: SockJSConstructor | null = null;

export class WebSocketService {
  private client: Client | null = null;
  private connected = false;
  private isConnecting = false;
  private connectionPromise: Promise<void> | null = null;
  private workspaceId: number | null = null;
  private messageCallbacks: ((message: ChatMessage) => void)[] = [];
  private statusCallbacks: ((status: unknown) => void)[] = [];
  private connectionCallbacks: ((connected: boolean) => void)[] = [];
  private subscriptions: StompSubscription[] = []; // Track active subscriptions
  private lastToken: string | null = null; // Track token changes for user switches

  constructor() {
    // Don't initialize the client in constructor to avoid issues with localStorage during module import
  }

  private async initializeClient(): Promise<void> {
    // Always get fresh token
    const currentToken = localStorage.getItem('accessToken');
    
    // Force reinitialize if token changed OR if no lastToken (fresh start)
    const shouldReinitialize = !this.lastToken || this.lastToken !== currentToken;
    
    if (this.client && !shouldReinitialize) {
      return;
    }
    
    // Store current token for comparison
    this.lastToken = currentToken;
    
    // Deactivate existing client if token changed
    if (this.client && this.client.active) {
      this.connected = false; // Mark as disconnected immediately
      this.notifyConnectionCallbacks(false); // Notify UI of disconnection
      this.client.deactivate();
      this.client = null;
    }

    try {
      // Ensure SockJS is loaded before creating client
      if (!SockJS) {
        const sockjsModule = await import('sockjs-client');
        SockJS = sockjsModule.default;
      }

      const token = localStorage.getItem('accessToken');

      // Use SockJS with JWT token in URL (SockJS doesn't support custom headers reliably)
      this.client = new Client({
        webSocketFactory: () => {
          if (!SockJS) {
            throw new Error('SockJS not initialized');
          }
          const wsBaseUrl = import.meta.env.VITE_WS_BASE_URL || 'http://localhost:8080';
          const sockjsUrl = `${wsBaseUrl}/ws-chat?token=${encodeURIComponent(token || '')}`;
          return new SockJS(sockjsUrl);
        },
        connectHeaders: {
          // Keep empty headers for now, use URL-based auth instead
        },
        debug: () => {
          // Disable debug logging
        },
        reconnectDelay: 5000,
        heartbeatIncoming: 0,  // Disable heartbeats for testing
        heartbeatOutgoing: 0,
      });

      this.client.onConnect = () => {
        this.connected = true;
        this.notifyConnectionCallbacks(true);
      };

      this.client.onDisconnect = () => {
        this.connected = false;
        this.notifyConnectionCallbacks(false);
      };

      this.client.onStompError = () => {
        this.connected = false;
        this.notifyConnectionCallbacks(false);
      };

      this.client.onWebSocketError = () => {
        this.connected = false;
        this.notifyConnectionCallbacks(false);
      };

      this.client.onWebSocketClose = () => {
        this.connected = false;
        this.notifyConnectionCallbacks(false);
      };
    } catch {
      // Error initializing WebSocket client
    }
  }

  connect(): Promise<void> {
    // Check if token changed even if connected
    const currentToken = localStorage.getItem('accessToken');
    if (this.connected && this.lastToken === currentToken) {
      return Promise.resolve();
    }
    
    // If token changed, force reconnection
    if (this.connected && this.lastToken !== currentToken) {
      this.disconnect();
    }

    // If already connecting, return the existing promise
    if (this.connectionPromise) {
      return this.connectionPromise;
    }

    // Create new connection promise
    this.connectionPromise = new Promise((resolve, reject) => {
      const run = async () => {
        try {
          this.isConnecting = true;

          // Reset client if it's in a bad state
          if (this.client && this.client.active) {
            this.client.deactivate();
            this.client = null;
          }

          // Initialize fresh client
          await this.initializeClient();

          // Update auth header with current token
          if (this.client) {
            this.client.connectHeaders = {
              // Authorization header if needed
            };
          }

          // Set up connection timeout
          const connectionTimeout = setTimeout(() => {
            this.isConnecting = false;
            this.connectionPromise = null;
            this.notifyConnectionCallbacks(false);
            reject(new Error('Connection timeout'));
          }, 30000); // Increased to 30 second timeout

          const connectCallback = () => {
            clearTimeout(connectionTimeout);
            this.isConnecting = false;
            this.connectionPromise = null;
            this.connected = true;
            this.notifyConnectionCallbacks(true);
            resolve();
          };

          const errorCallback = (error: unknown) => {
            clearTimeout(connectionTimeout);
            this.isConnecting = false;
            this.connectionPromise = null;
            this.connected = false;
            this.notifyConnectionCallbacks(false);
            reject(error);
          };

          // Set up one-time connection callbacks before activation
          const originalOnConnect = this.client?.onConnect;
          this.client!.onConnect = (frame) => {
            originalOnConnect?.(frame);
            connectCallback();
          };

          const originalOnStompError = this.client?.onStompError;
          this.client!.onStompError = (frame) => {
            originalOnStompError?.(frame);
            errorCallback(frame);
          };

          this.client?.activate();

        } catch (error) {
          this.isConnecting = false;
          this.connectionPromise = null;
          reject(error);
        }
      };

      void run();
    });

    return this.connectionPromise;
  }

  disconnect(): void {
    // Clean up subscriptions first
    this.cleanupSubscriptions();
    
    if (this.client) {
      try {
        this.client.deactivate();
      } catch {
        // Error deactivating client
      }
      this.client = null;
    }
    this.connected = false;
    this.isConnecting = false;
    this.connectionPromise = null;
    this.workspaceId = null;
    this.lastToken = null; // Clear cached token on disconnect
    this.notifyConnectionCallbacks(false);
  }

  joinWorkspace(workspaceId: number): void {
    if (!this.connected || !this.client || !this.client.connected) {
      throw new Error('WebSocket not connected. Call connect() first.');
    }

    // Clean up existing subscriptions to prevent duplicates
    this.cleanupSubscriptions();
    
    // Clear all existing callbacks to prevent duplicates from multiple component instances
    this.messageCallbacks = [];
    this.statusCallbacks = [];
    this.connectionCallbacks = [];

    this.workspaceId = workspaceId;

    // Subscribe to messages for this workspace
    const messagesSub = this.client.subscribe(`/topic/workspace/${workspaceId}/messages`, (message) => {
      try {
        const chatMessage: ChatMessage = JSON.parse(message.body);
        this.notifyMessageCallbacks(chatMessage);
      } catch {
        // Failed to parse message
      }
    });
    this.subscriptions.push(messagesSub);

    // Subscribe to status updates (join/leave notifications)
    const statusSub = this.client.subscribe(`/topic/workspace/${workspaceId}/status`, (message) => {
      try {
        const statusUpdate = JSON.parse(message.body);
        this.notifyStatusCallbacks(statusUpdate);
      } catch {
        // Error parsing status update
      }
    });
    this.subscriptions.push(statusSub);

    // Subscribe to error messages
    const errorSub = this.client.subscribe('/user/queue/errors', () => {
      // Error received
    });
    this.subscriptions.push(errorSub);

    // Send join message to server
    this.client.publish({
      destination: `/app/chat/${workspaceId}/join`,
      body: JSON.stringify({}),
    });
  }

  private cleanupSubscriptions(): void {
    this.subscriptions.forEach((subscription) => {
      try {
        subscription.unsubscribe();
      } catch {
        // Failed to unsubscribe
      }
    });
    this.subscriptions = [];
  }

  leaveWorkspace(): void {
    if (this.client && this.workspaceId) {
      // Clean up subscriptions
      this.cleanupSubscriptions();
      this.workspaceId = null;
    }
  }

  sendMessage(workspaceId: number, content: string): void {
    if (!this.connected || !this.client || !this.client.connected) {
      throw new Error('WebSocket not connected. Please wait for connection to be established.');
    }

    const messageDto: ChatMessageDto = {
      workspaceId,
      content,
    };

    this.client.publish({
      destination: `/app/chat/${workspaceId}/sendMessage`,
      body: JSON.stringify(messageDto),
    });
  }

  onMessage(callback: (message: ChatMessage) => void): () => void {
    // Remove any existing identical callbacks to prevent duplicates
    const existingIndex = this.messageCallbacks.indexOf(callback);
    if (existingIndex > -1) {
      this.messageCallbacks.splice(existingIndex, 1);
    }
    
    this.messageCallbacks.push(callback);
    
    return () => {
      const index = this.messageCallbacks.indexOf(callback);
      if (index > -1) {
        this.messageCallbacks.splice(index, 1);
      }
    };
  }

  onStatus(callback: (status: unknown) => void): () => void {
    // Remove any existing identical callbacks to prevent duplicates
    const existingIndex = this.statusCallbacks.indexOf(callback);
    if (existingIndex > -1) {
      this.statusCallbacks.splice(existingIndex, 1);
    }
    
    this.statusCallbacks.push(callback);
    
    return () => {
      const index = this.statusCallbacks.indexOf(callback);
      if (index > -1) {
        this.statusCallbacks.splice(index, 1);
      }
    };
  }

  onConnectionChange(callback: (connected: boolean) => void): () => void {
    this.connectionCallbacks.push(callback);
    // Immediately call with current status
    callback(this.connected);
    return () => {
      const index = this.connectionCallbacks.indexOf(callback);
      if (index > -1) {
        this.connectionCallbacks.splice(index, 1);
      }
    };
  }

  isConnected(): boolean {
    return this.connected;
  }

  getIsConnecting(): boolean {
    return this.isConnecting;
  }

  private notifyMessageCallbacks(message: ChatMessage): void {
    this.messageCallbacks.forEach(callback => {
      try {
        callback(message);
      } catch {
        // Error in message callback
      }
    });
  }

  private notifyStatusCallbacks(status: unknown): void {
    this.statusCallbacks.forEach(callback => {
      try {
        callback(status);
      } catch {
        // Error in status callback
      }
    });
  }

  private notifyConnectionCallbacks(connected: boolean): void {
    this.connectionCallbacks.forEach(callback => {
      try {
        callback(connected);
      } catch {
        // Error in connection callback
      }
    });
  }

  // Debug method to check callback counts
  getCallbackCounts(): { message: number; status: number; connection: number } {
    return {
      message: this.messageCallbacks.length,
      status: this.statusCallbacks.length,
      connection: this.connectionCallbacks.length
    };
  }

  // Force reconnection with fresh token (useful for user switches)
  async forceReconnect(): Promise<void> {
    this.disconnect();
    // Clear the connection promise to allow fresh connection
    this.connectionPromise = null;
    // Clear cached token to force refresh
    this.lastToken = null;
    await this.connect();
  }

  // Clear all cached data (for user logout/switch)
  clearCache(): void {
    this.disconnect();
    this.lastToken = null;
    this.messageCallbacks = [];
    this.statusCallbacks = [];
    this.connectionCallbacks = [];
    this.connected = false;
    this.isConnecting = false;
    this.connectionPromise = null;
    this.workspaceId = null;
  }

}

// Singleton instance - lazy initialization
let webSocketServiceInstance: WebSocketService | null = null;

export const getWebSocketService = (): WebSocketService => {
  if (!webSocketServiceInstance) {
    webSocketServiceInstance = new WebSocketService();
  }
  return webSocketServiceInstance;
};

// Clear WebSocket service instance (for logout)
export const clearWebSocketServiceInstance = (): void => {
  if (webSocketServiceInstance) {
    webSocketServiceInstance.clearCache();
    webSocketServiceInstance = null;
  }
};

// Force complete reinitialization (for debugging)
export const forceWebSocketReinitialization = (): void => {
  if (webSocketServiceInstance) {
    webSocketServiceInstance.clearCache();
    webSocketServiceInstance = null;
  }
};

// For backward compatibility
export const webSocketService = getWebSocketService();
