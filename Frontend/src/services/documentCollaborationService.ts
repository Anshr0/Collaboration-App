import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';
import { documentApi } from './documentApi';
import type { DocumentCollaborationState, CollaborationUser } from '../types/document';

class DocumentCollaborationService {
  private providers: Map<number, WebsocketProvider> = new Map();
  private documents: Map<number, Y.Doc> = new Map();
  private listeners: Map<number, Set<(state: DocumentCollaborationState) => void>> = new Map();
  private userColors: string[] = [
    '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7',
    '#DDA0DD', '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E9'
  ];

  private getWebSocketUrl(): string {
    const token = localStorage.getItem('accessToken');
    const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsHost = window.location.hostname === 'localhost' ? 'localhost:8080' : window.location.host;
    return `${wsProtocol}//${wsHost}/ws-document?token=${encodeURIComponent(token || '')}`;
  }

  private getUserColor(userId: number): string {
    return this.userColors[userId % this.userColors.length];
  }

  private getCurrentUser(): CollaborationUser {
    const userData = localStorage.getItem('user');
    if (userData) {
      const user = JSON.parse(userData);
      return {
        id: user.id,
        name: `${user.firstName} ${user.lastName}`,
        color: this.getUserColor(user.id)
      };
    }
    return {
      id: 0,
      name: 'Anonymous',
      color: '#999999'
    };
  }

  private notifyListeners(documentId: number, state: DocumentCollaborationState) {
    const documentListeners = this.listeners.get(documentId);
    if (documentListeners) {
      documentListeners.forEach(listener => listener(state));
    }
  }

  private createInitialState(): DocumentCollaborationState {
    return {
      isConnected: false,
      isLoading: true,
      error: null,
      onlineUsers: []
    };
  }

  async connectToDocument(documentId: number): Promise<Y.Doc> {
    // Check if already connected
    if (this.documents.has(documentId)) {
      return this.documents.get(documentId)!;
    }

    const ydoc = new Y.Doc();
    this.documents.set(documentId, ydoc);

    // Initialize listeners set for this document
    if (!this.listeners.has(documentId)) {
      this.listeners.set(documentId, new Set());
    }

    // Notify initial loading state
    this.notifyListeners(documentId, this.createInitialState());

    try {
      // Try to load existing document state from backend
      try {
        console.log('Attempting to load document state from backend...');
        const documentState = await documentApi.getDocumentState(documentId);
        
        // Apply snapshot if it exists
        if (documentState.snapshot) {
          const snapshotData = Uint8Array.from(atob(documentState.snapshot), c => c.charCodeAt(0));
          Y.applyUpdate(ydoc, snapshotData);
        }

        // Apply updates if they exist
        if (documentState.updates && documentState.updates.length > 0) {
          documentState.updates.forEach(updateBase64 => {
            const updateData = Uint8Array.from(atob(updateBase64), c => c.charCodeAt(0));
            Y.applyUpdate(ydoc, updateData);
          });
        }

        console.log('Document state loaded successfully from backend');
      } catch (backendError) {
        console.warn('Backend not available, creating local document:', backendError);
        // Initialize with default content if backend is not available
        const text = ydoc.getText('content');
        if (text.length === 0) {
          text.insert(0, 'Start writing your document...');
        }
      }

      // Try to create WebSocket provider for real-time collaboration
      try {
        const wsUrl = this.getWebSocketUrl();
        console.log('Attempting WebSocket connection to:', wsUrl);
        const provider = new WebsocketProvider(wsUrl, `document-${documentId}`, ydoc);
        this.providers.set(documentId, provider);

        // Set up connection event listeners
        provider.on('status', (event: { status: string }) => {
          const isConnected = event.status === 'connected';
          console.log('WebSocket status changed:', event.status);
          this.notifyListeners(documentId, {
            isConnected,
            isLoading: false,
            error: isConnected ? null : 'Connection lost',
            onlineUsers: this.getOnlineUsers(documentId)
          });
        });

        provider.on('connection-error', () => {
          console.warn('WebSocket connection error');
          this.notifyListeners(documentId, {
            isConnected: false,
            isLoading: false,
            error: 'Connection error',
            onlineUsers: []
          });
        });

        // Set up awareness for user presence
        const currentUser = this.getCurrentUser();
        provider.awareness.setLocalStateField('user', currentUser);

        provider.awareness.on('change', () => {
          this.notifyListeners(documentId, {
            isConnected: provider.wsconnected,
            isLoading: false,
            error: null,
            onlineUsers: this.getOnlineUsers(documentId)
          });
        });

        // Give WebSocket a moment to connect
        setTimeout(() => {
          if (!provider.wsconnected) {
            console.warn('WebSocket failed to connect, working in offline mode');
            this.notifyListeners(documentId, {
              isConnected: false,
              isLoading: false,
              error: null,
              onlineUsers: []
            });
          }
        }, 2000);

      } catch (wsError) {
        console.warn('WebSocket setup failed, working in offline mode:', wsError);
        this.notifyListeners(documentId, {
          isConnected: false,
          isLoading: false,
          error: null,
          onlineUsers: []
        });
      }

      return ydoc;
    } catch (error) {
      console.error('Failed to initialize document:', error);
      this.notifyListeners(documentId, {
        isConnected: false,
        isLoading: false,
        error: error instanceof Error ? error.message : 'Failed to load document',
        onlineUsers: []
      });
      throw error;
    }
  }

  private getOnlineUsers(documentId: number): CollaborationUser[] {
    const provider = this.providers.get(documentId);
    if (!provider) return [];

    const users: CollaborationUser[] = [];
    provider.awareness.getStates().forEach((state, clientId) => {
      if (state.user && clientId !== provider.awareness.clientID) {
        users.push(state.user);
      }
    });

    return users;
  }

  disconnectFromDocument(documentId: number): void {
    const provider = this.providers.get(documentId);
    if (provider) {
      provider.destroy();
      this.providers.delete(documentId);
    }

    const ydoc = this.documents.get(documentId);
    if (ydoc) {
      ydoc.destroy();
      this.documents.delete(documentId);
    }

    // Clear listeners
    this.listeners.delete(documentId);
  }

  onStateChange(documentId: number, listener: (state: DocumentCollaborationState) => void): () => void {
    if (!this.listeners.has(documentId)) {
      this.listeners.set(documentId, new Set());
    }

    const documentListeners = this.listeners.get(documentId)!;
    documentListeners.add(listener);

    // Return unsubscribe function
    return () => {
      documentListeners.delete(listener);
    };
  }

  getDocument(documentId: number): Y.Doc | null {
    return this.documents.get(documentId) || null;
  }

  isConnected(documentId: number): boolean {
    const wsProvider = this.providers.get(documentId);
    return wsProvider ? wsProvider.wsconnected : false;
  }

  // Save document snapshot (called periodically or on significant changes)
  async saveSnapshot(documentId: number): Promise<void> {
    const ydoc = this.documents.get(documentId);
    if (!ydoc) return;

    const snapshot = Y.encodeStateAsUpdate(ydoc);
    const snapshotBase64 = btoa(String.fromCharCode(...snapshot));

    // Send snapshot to backend via WebSocket
    const wsProvider = this.providers.get(documentId);
    if (wsProvider && wsProvider.wsconnected) {
      // This would be handled by the WebSocket message mapping in the backend
      // The backend DocumentCollaborationController handles snapshot saving
      wsProvider.ws?.send(JSON.stringify({
        type: 'snapshot',
        documentId,
        snapshot: snapshotBase64
      }));
    }
  }

  // Clean up all connections (call on app unmount)
  destroy(): void {
    this.providers.forEach((_, documentId) => {
      this.disconnectFromDocument(documentId);
    });
    this.providers.clear();
    this.documents.clear();
    this.listeners.clear();
  }
}

// Export singleton instance
export const documentCollaborationService = new DocumentCollaborationService();
export default documentCollaborationService;
