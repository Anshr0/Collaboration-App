import React, { useState, useEffect, useRef } from 'react';
import type { ChatMessage } from '../../types/chat';
import type { User } from '../../types/auth';

// Lazy import WebSocket service to prevent initialization issues
const getWebSocketService = async () => {
  try {
    const { webSocketService } = await import('../../services/websocketService');
    return webSocketService;
  } catch {
    return null;
  }
};

const getChatApi = async () => {
  try {
    const { chatApi } = await import('../../services/chatApi');
    return chatApi;
  } catch {
    return null;
  }
};

interface ChatRoomProps {
  workspaceId: number;
  currentUser: User;
  isVisible: boolean;
}

const ChatRoom: React.FC<ChatRoomProps> = ({ workspaceId, currentUser, isVisible }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [isConnected, setIsConnected] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [isConnecting, setIsConnecting] = useState(false);

  // Auto-scroll to bottom when new messages arrive
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Load existing messages and connect to WebSocket
  useEffect(() => {
    if (!isVisible || !workspaceId || !currentUser) return;

    let unsubscribeMessage: (() => void) | null = null;
    let unsubscribeConnection: (() => void) | null = null;
    let unsubscribeStatus: (() => void) | null = null;

    const initializeChat = async () => {
      if (isConnecting) {
        return;
      }

      try {
        setIsConnecting(true);
        setIsLoading(true);
        setError(null);

        // Load existing messages
        const chatApiService = await getChatApi();
        if (chatApiService) {
          try {
            const existingMessages = await chatApiService.getMessages(workspaceId);
            setMessages(existingMessages);
          } catch {
            // Failed to load messages, continue with WebSocket connection
          }
        }

        // Connect to WebSocket
        const webSocketServiceInstance = await getWebSocketService();
        if (webSocketServiceInstance) {
          await webSocketServiceInstance.connect();

          // Ensure connection is fully established before joining
          if (!webSocketServiceInstance.isConnected()) {
            throw new Error('WebSocket connection failed');
          }

          // Join workspace chat (this clears existing callbacks)
          webSocketServiceInstance.joinWorkspace(workspaceId);

          // Set up WebSocket event listeners
          unsubscribeMessage = webSocketServiceInstance.onMessage((message: ChatMessage) => {
            setMessages(prev => [...prev, message]);
          });

          unsubscribeConnection = webSocketServiceInstance.onConnectionChange((connected: boolean) => {
            setIsConnected(connected);
            if (!connected) {
              setError('Connection lost. Reconnecting...');
              setIsLoading(true); // Show loading during reconnection
            } else {
              setError(null);
              setIsLoading(false); // Hide loading when connected
            }
          });

          unsubscribeStatus = webSocketServiceInstance.onStatus(() => {
            // Handle join/leave notifications
          });
        }

        setIsLoading(false);
      } catch (err) {
        const message = err instanceof Error && err.message ? err.message : 'Please try again.';
        setError(`Failed to load chat: ${message}`);
        setIsLoading(false);
      } finally {
        setIsConnecting(false);
      }
    };

    initializeChat();

    // Cleanup on unmount or workspace change
    return () => {
      if (unsubscribeMessage) unsubscribeMessage();
      if (unsubscribeConnection) unsubscribeConnection();
      if (unsubscribeStatus) unsubscribeStatus();
      
      getWebSocketService().then(service => {
        if (service) {
          service.leaveWorkspace();
        }
      }).catch(() => {
        // Error leaving workspace
      });
    };
  }, [workspaceId, currentUser, isVisible]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!newMessage.trim() || !isConnected) return;

    try {
      const webSocketServiceInstance = await getWebSocketService();
      if (webSocketServiceInstance) {
        webSocketServiceInstance.sendMessage(workspaceId, newMessage.trim());
        setNewMessage('');
        inputRef.current?.focus();
      } else {
        setError('WebSocket service not available');
      }
    } catch {
      setError('Failed to send message. Please try again.');
    }
  };

  const formatMessageTime = (timestamp: string) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const getMessageSender = (message: ChatMessage) => {
    if (message.senderId === currentUser?.id) {
      return 'You';
    }
    
    if (message.senderFirstName && message.senderLastName) {
      return `${message.senderFirstName} ${message.senderLastName}`;
    }
    
    if (message.senderFirstName) {
      return message.senderFirstName;
    }
    
    return message.senderUsername || 'Unknown User';
  };

  if (!isVisible) {
    return null;
  }

  return (
    <div className="flex flex-col h-full bg-white">
      {/* Chat Header */}
      <div className="flex items-center justify-between p-4 border-b border-gray-200 bg-gray-50">
        <div className="flex items-center">
          <div className="w-3 h-3 rounded-full mr-2 flex-shrink-0" 
               style={{ backgroundColor: isConnected ? '#10b981' : '#ef4444' }}></div>
          <h3 className="font-semibold text-gray-900">Workspace Chat</h3>
        </div>
        <div className="text-xs text-gray-500">
          {isConnected ? 'Connected' : 'Connecting...'}
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {isLoading && (
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
            <span className="ml-2 text-gray-600">Loading messages...</span>
          </div>
        )}

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-lg text-sm">
            {error}
          </div>
        )}

        {!isLoading && messages.length === 0 && (
          <div className="text-center py-8 text-gray-500">
            <div className="text-4xl mb-2">💬</div>
            <p className="text-sm">No messages yet. Start the conversation!</p>
          </div>
        )}

        {messages.map((message, index) => {
          const isOwnMessage = message.senderId === currentUser?.id;
          const showSender = index === 0 || messages[index - 1]?.senderId !== message.senderId;
          
          return (
            <div key={`message-${message.id}-${index}`} className={`flex ${isOwnMessage ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-xs lg:max-w-md px-4 py-2 rounded-lg ${
                isOwnMessage 
                  ? 'bg-blue-600 text-white' 
                  : 'bg-gray-100 text-gray-900'
              }`}>
                {showSender && !isOwnMessage && (
                  <div className="text-xs font-medium mb-1 opacity-75">
                    {getMessageSender(message)}
                  </div>
                )}
                <div className="text-sm">{message.content}</div>
                <div className={`text-xs mt-1 ${isOwnMessage ? 'text-blue-100' : 'text-gray-500'}`}>
                  {formatMessageTime(message.sentAt)}
                </div>
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      {/* Message Input */}
      <form onSubmit={handleSendMessage} className="p-4 border-t border-gray-200 bg-gray-50">
        <div className="flex space-x-2">
          <input
            ref={inputRef}
            type="text"
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            placeholder={isConnected ? "Type a message..." : "Connecting..."}
            disabled={!isConnected}
            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100 disabled:cursor-not-allowed"
          />
          <button
            type="submit"
            disabled={!newMessage.trim() || !isConnected}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
            </svg>
          </button>
        </div>
      </form>
    </div>
  );
};

export default ChatRoom;
