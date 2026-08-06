import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Color from '@tiptap/extension-color';
import TextStyle from '@tiptap/extension-text-style';
import Highlight from '@tiptap/extension-highlight';
// import { Collaboration } from '@tiptap/extension-collaboration'; // Disabled - using HTML-based sync instead
// import { CollaborationCursor } from '@tiptap/extension-collaboration-cursor'; // Temporarily disabled due to awareness issues
import * as Y from 'yjs';
import { Client } from '@stomp/stompjs';
import type { StompSubscription } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import type { Editor } from '@tiptap/core';
import { documentApi } from '../../services/documentApi';
import type { DocumentCollaborationState } from '../../types/document';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api/v1';
const WS_BASE_URL = import.meta.env.VITE_WS_BASE_URL || 'http://localhost:8080';

interface CollaborativeDocumentEditorProps {
  documentId: number;
  isReadOnly?: boolean;
  onSave?: () => void;
  className?: string;
}

const CollaborativeDocumentEditor: React.FC<CollaborativeDocumentEditorProps> = ({
  documentId,
  isReadOnly = false,
  onSave,
  className = ''
}) => {
  const [ydoc, setYdoc] = useState<Y.Doc | null>(null);
  const [stompClient, setStompClient] = useState<Client | null>(null);
  const [collaborationState, setCollaborationState] = useState<DocumentCollaborationState>({
    isConnected: false,
    isLoading: true,
    error: null,
    onlineUsers: []
  });

  const editorRef = useRef<Editor | null>(null);
  const subscriptionsRef = useRef<StompSubscription[]>([]);
  const [pendingContent, setPendingContent] = useState<string | null>(null);
  const isApplyingRemoteUpdate = useRef(false);
  const [isEditorReady, setIsEditorReady] = useState(false);


  // Initialize Yjs document
  useEffect(() => {
    // Clear any existing ydoc first
    setYdoc(null);
    
    // Small delay to ensure cleanup completes
    const timer = setTimeout(() => {
      const doc = new Y.Doc();
      setYdoc(doc);
    }, 100);

    return () => {
      clearTimeout(timer);
      setYdoc(prev => {
        if (prev) {
          prev.destroy();
        }
        return null;
      });
    };
  }, [documentId]);

  // Initialize STOMP WebSocket connection
  useEffect(() => {
    if (!ydoc) return;

    setCollaborationState(prev => ({ ...prev, isLoading: true, error: null }));

    let client: Client | null = null;
    const updateHandler: ((update: Uint8Array, origin: unknown) => void) | null = null;

    const initializeConnection = async () => {
      try {
        // Load initial document state
        try {
          const documentState = await documentApi.getDocumentState(documentId);
          
          // Apply snapshot if available
          if (documentState.snapshot) {
            const snapshotBytes = Uint8Array.from(atob(documentState.snapshot), c => c.charCodeAt(0));
            Y.applyUpdate(ydoc, snapshotBytes);
          }

          // Apply updates if available
          if (documentState.updates && documentState.updates.length > 0) {
            documentState.updates.forEach((update) => {
              const updateBytes = Uint8Array.from(atob(update), c => c.charCodeAt(0));
              Y.applyUpdate(ydoc, updateBytes);
            });
          }

          // Load content from Yjs into the editor
          const documentField = ydoc.getText('editor-content');
          if (documentField.length > 0) {
            // Set the editor content from Yjs (should be HTML)
            const loadedContent = documentField.toString();
            // Set pending content to be loaded when editor is ready
            setPendingContent(loadedContent);
          } else {
            // Add initial content if document is empty
            documentField.insert(0, 'Welcome to your collaborative document! Start typing to see real-time collaboration in action.');
            setPendingContent('<p>Welcome to your collaborative document! Start typing to see real-time collaboration in action.</p>');
          }
        } catch {
          // Add fallback content to the 'editor-content' field (matching Collaboration extension)
          const documentField = ydoc.getText('editor-content');
          if (documentField.length === 0) {
            documentField.insert(0, 'Welcome to your collaborative document! Start typing to begin real-time collaboration.');
            setPendingContent('<p>Welcome to your collaborative document! Start typing to begin real-time collaboration.</p>');
          }
        }

        // Check if backend is reachable before attempting WebSocket connection
        try {
          const healthCheck = await fetch(`${API_BASE_URL}/auth/me`, {
            headers: {
              'Authorization': `Bearer ${localStorage.getItem('accessToken')}`
            }
          });

          if (!healthCheck.ok && healthCheck.status !== 401) {
            throw new Error(`Backend not reachable (HTTP ${healthCheck.status})`);
          }
        } catch {
          throw new Error('Backend server not reachable - please ensure it is running and accessible');
        }

        // Create STOMP client
        const token = localStorage.getItem('accessToken');
        
        if (!token) {
          throw new Error('No authentication token found');
        }

        const wsUrl = `${WS_BASE_URL}/ws-document?token=${encodeURIComponent(token)}`;
        
        const socket = new SockJS(wsUrl);
        
        // Add SockJS event listeners for debugging
        socket.onopen = () => {
          // SockJS connection opened
        };
        
        socket.onclose = () => {
          // SockJS connection closed
        };

        socket.onerror = () => {
          // SockJS connection error
        };

        client = new Client({
          webSocketFactory: () => {
            return socket;
          },
          connectHeaders: {
            'Authorization': `Bearer ${token}`
          },
          debug: () => {
            // Disable debug logging
          },
          reconnectDelay: 5000,
          heartbeatIncoming: 4000,
          heartbeatOutgoing: 4000,
          onStompError: () => {
            // STOMP Error
          }
        });


        // Set connection timeout
        const connectionTimeout = setTimeout(() => {
          if (client && !client.connected) {
            setCollaborationState(prev => ({ 
              ...prev, 
              isConnected: false, 
              isLoading: false, 
              error: 'Connection timeout - backend unavailable' 
            }));
            client.deactivate();
          }
        }, 10000); // 10 second timeout

        client.onConnect = () => {
          clearTimeout(connectionTimeout);

          setCollaborationState(prev => ({
            ...prev, 
            isConnected: true, 
            isLoading: false, 
            error: null 
          }));

          // WebSocket subscription is now handled in a separate useEffect after editor is ready
        };

        client.onStompError = (frame) => {
          clearTimeout(connectionTimeout);
          const errorMsg = frame.headers['message'] || 'STOMP connection failed';
          setCollaborationState(prev => ({ 
            ...prev, 
            isConnected: false, 
            isLoading: false, 
            error: `STOMP Error: ${errorMsg}` 
          }));
        };

        client.onWebSocketError = () => {
          clearTimeout(connectionTimeout);
          setCollaborationState(prev => ({ 
            ...prev, 
            isConnected: false, 
            isLoading: false, 
            error: 'WebSocket connection failed - check if backend is running on port 8080' 
          }));
        };

        client.onDisconnect = () => {
          clearTimeout(connectionTimeout);
          setCollaborationState(prev => ({ 
            ...prev, 
            isConnected: false 
          }));
        };

        // Connect
        if (client) {
          client.activate();
          setStompClient(client);
        }

      } catch (error) {
        setCollaborationState(prev => ({ 
          ...prev, 
          isLoading: false, 
          error: error instanceof Error ? error.message : 'Failed to connect' 
        }));
      }
    };

    initializeConnection();

    return () => {
      if (updateHandler) {
        ydoc.off('update', updateHandler);
      }
      subscriptionsRef.current.forEach(sub => sub.unsubscribe());
      subscriptionsRef.current = [];
      if (client) {
        client.deactivate();
      }
    };
  }, [ydoc, documentId]);

  // Set up WebSocket subscription after both editor and STOMP client are ready
  useEffect(() => {
    // Use React state for connection status since it's more reliable for effect triggers
    if (!collaborationState.isConnected || !stompClient || !isEditorReady || !editorRef.current || editorRef.current.isDestroyed) {
      return;
    }

    // Subscribe to document HTML content updates
    const updateSubscription = stompClient.subscribe(`/topic/document/${documentId}/html-updates`, (message) => {
      try {
        const updateMessage = JSON.parse(message.body);
        
        // Apply the HTML content to the editor (if it's different from current content)
        const currentEditor = editorRef.current;
        if (updateMessage.content && currentEditor && !currentEditor.isDestroyed) {
          const currentContent = currentEditor.getHTML();
          
          if (currentContent !== updateMessage.content) {
            // Set flag to prevent sending updates while applying remote content
            isApplyingRemoteUpdate.current = true;
            
            try {
              // Use setContent and force editor to update
              currentEditor.commands.setContent(updateMessage.content);
              
              // Force the editor to re-render
              if (currentEditor.view && currentEditor.view.dom) {
                currentEditor.view.dom.dispatchEvent(new Event('input', { bubbles: true }));
              }
              
              // Verify the content was actually applied
              setTimeout(() => {
                isApplyingRemoteUpdate.current = false;
              }, 100);
              
            } catch {
              isApplyingRemoteUpdate.current = false;
            }
          }
        }
      } catch {
        // Error processing HTML content update
      }
    });

    return () => {
      if (updateSubscription) {
        updateSubscription.unsubscribe();
      }
    };
  }, [stompClient, isEditorReady, collaborationState.isConnected, documentId]);

  // Create TipTap editor with conditional collaboration
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        // Disable history when using collaboration, enable otherwise
        history: ydoc ? false : {},
      }),
      Color,
      TextStyle,
      Highlight.configure({
        multicolor: true,
      }),
      // Temporarily disable TipTap collaboration to avoid field conflicts
      // We'll handle real-time sync manually through WebSocket
      // ...(ydoc ? [
      //   Collaboration.configure({
      //     document: ydoc,
      //     field: 'editor-content',
      //   }),
      // ] : []),
    ],
    editable: !isReadOnly,
    content: '<h1>Welcome to Your Document</h1><p>Start writing your content here. This is a collaborative document editor.</p><p>Real-time collaboration will be enabled once the backend connection is established.</p>',
    onCreate: ({ editor }) => {
      editorRef.current = editor;
      setIsEditorReady(true);
    },
    onUpdate: ({ editor }) => {
      // Handle real-time updates manually since we disabled TipTap collaboration
      
      // Don't send updates if we're currently applying a remote update
      if (isApplyingRemoteUpdate.current) {
        return;
      }
      
      // Debounce updates to avoid too many WebSocket messages
      const currentStompClient = stompClient;
      if (currentStompClient?.active && ydoc) {
        const win = window as unknown as { updateTimeout?: ReturnType<typeof setTimeout> };
        clearTimeout(win.updateTimeout);
        win.updateTimeout = setTimeout(() => {
          const htmlContent = editor.getHTML();

          // Create a simple update message with the HTML content
          const message = {
            documentId: documentId,
            content: htmlContent,
            timestamp: new Date().toISOString()
          };

          try {
            currentStompClient.publish({
              destination: `/app/document/${documentId}/edit-html`,
              body: JSON.stringify(message)
            });
          } catch {
            // Failed to send HTML update
          }
        }, 300); // Reduced debounce to 300ms for faster updates
      }
    },
  }, [ydoc, isReadOnly]);

  // Handle setting content when editor becomes ready
  useEffect(() => {
    if (editor && pendingContent) {
      const contentToSet = pendingContent.startsWith('<') ? pendingContent : `<p>${pendingContent}</p>`;
      editor.commands.setContent(contentToSet);
      setPendingContent(null); // Clear pending content
    }
  }, [editor, pendingContent]);

  const handleManualSave = useCallback(async () => {
    if (!editor) {
      return;
    }

    try {
      if (stompClient?.connected) {
        // Create a temporary Yjs document with the current editor content
        const tempDoc = new Y.Doc();
        const documentField = tempDoc.getText('editor-content');
        
        // Save the HTML content (not just plain text) for better preservation
        const htmlContent = editor.getHTML();
        documentField.insert(0, htmlContent);
        
        // Save the Yjs snapshot
        const snapshot = Y.encodeStateAsUpdate(tempDoc);
        const snapshotBase64 = btoa(String.fromCharCode(...snapshot));
        
        const message = {
          documentId: documentId,
          snapshot: snapshotBase64,
          timestamp: new Date().toISOString()
        };

        stompClient.publish({
          destination: `/app/document/${documentId}/snapshot`,
          body: JSON.stringify(message)
        });
      }
      
      onSave?.();
    } catch {
      // Failed to save document
    }
  }, [stompClient, documentId, onSave, editor]);

  if (!editor) {
    return (
      <div className={`flex items-center justify-center p-8 ${className}`}>
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        <span className="ml-3 text-gray-600">Initializing editor...</span>
      </div>
    );
  }

  return (
    <div className={`collaborative-document-editor ${className}`}>
      {/* Toolbar */}
      {!isReadOnly && (
        <div className="border-b border-gray-200 p-3 flex items-center space-x-2 bg-gray-50">
          <button
            onClick={() => editor.chain().focus().toggleBold().run()}
            className={`p-2 rounded ${editor.isActive('bold') ? 'bg-blue-100 text-blue-600' : 'hover:bg-gray-200'}`}
            title="Bold"
          >
            <strong>B</strong>
          </button>
          <button
            onClick={() => editor.chain().focus().toggleItalic().run()}
            className={`p-2 rounded ${editor.isActive('italic') ? 'bg-blue-100 text-blue-600' : 'hover:bg-gray-200'}`}
            title="Italic"
          >
            <em>I</em>
          </button>
          <button
            onClick={() => editor.chain().focus().toggleStrike().run()}
            className={`p-2 rounded ${editor.isActive('strike') ? 'bg-blue-100 text-blue-600' : 'hover:bg-gray-200'}`}
            title="Strikethrough"
          >
            <s>S</s>
          </button>
          <div className="w-px h-6 bg-gray-300"></div>
          <button
            onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
            className={`p-2 rounded ${editor.isActive('heading', { level: 1 }) ? 'bg-blue-100 text-blue-600' : 'hover:bg-gray-200'}`}
            title="Heading 1"
          >
            H1
          </button>
          <button
            onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
            className={`p-2 rounded ${editor.isActive('heading', { level: 2 }) ? 'bg-blue-100 text-blue-600' : 'hover:bg-gray-200'}`}
            title="Heading 2"
          >
            H2
          </button>
          <div className="w-px h-6 bg-gray-300"></div>
          <button
            onClick={() => editor.chain().focus().toggleBulletList().run()}
            className={`p-2 rounded ${editor.isActive('bulletList') ? 'bg-blue-100 text-blue-600' : 'hover:bg-gray-200'}`}
            title="Bullet List"
          >
            •
          </button>
          <button
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
            className={`p-2 rounded ${editor.isActive('orderedList') ? 'bg-blue-100 text-blue-600' : 'hover:bg-gray-200'}`}
            title="Numbered List"
          >
            1.
          </button>
          <div className="flex-1"></div>
          
          <button
            onClick={handleManualSave}
            className="px-3 py-1 bg-blue-600 text-white rounded text-sm hover:bg-blue-700 transition-colors"
            title="Save Document"
            disabled={!collaborationState.isConnected}
          >
            Save
          </button>
        </div>
      )}

      {/* Status Bar */}
      <div className="px-3 py-2 bg-gray-50 border-b border-gray-200 flex items-center justify-between text-sm">
        <div className="flex items-center space-x-2">
          <div className={`w-2 h-2 rounded-full ${
            collaborationState.isLoading 
              ? 'bg-yellow-500' 
              : collaborationState.isConnected 
                ? 'bg-green-500' 
                : 'bg-red-500'
          }`}></div>
          <span className="text-gray-600">
            {collaborationState.isLoading 
              ? 'Connecting...' 
              : collaborationState.isConnected 
                ? 'Real-time Collaboration Active' 
                : 'Disconnected'
            }
          </span>
          {collaborationState.error && (
            <span className="text-xs text-red-600 bg-red-100 px-2 py-1 rounded">
              {collaborationState.error}
            </span>
          )}
          {collaborationState.isConnected && (
            <span className="text-xs text-green-600 bg-green-100 px-2 py-1 rounded">
              Live Collaboration
            </span>
          )}
        </div>
        
        {collaborationState.onlineUsers.length > 0 && (
          <div className="flex items-center space-x-2">
            <span className="text-gray-600">Online:</span>
            <div className="flex -space-x-1">
              {collaborationState.onlineUsers.slice(0, 5).map((user, index) => (
                <div
                  key={`${user.id}-${index}`}
                  className="w-6 h-6 rounded-full border-2 border-white flex items-center justify-center text-xs font-medium text-white"
                  style={{ backgroundColor: user.color }}
                  title={user.name}
                >
                  {user.name.charAt(0).toUpperCase()}
                </div>
              ))}
              {collaborationState.onlineUsers.length > 5 && (
                <div className="w-6 h-6 rounded-full border-2 border-white bg-gray-500 flex items-center justify-center text-xs font-medium text-white">
                  +{collaborationState.onlineUsers.length - 5}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Editor Content */}
      <div className="flex-1 overflow-auto">
        <EditorContent 
          editor={editor} 
          className="prose prose-sm sm:prose lg:prose-lg xl:prose-xl mx-auto p-6 focus:outline-none min-h-[400px] max-w-none"
        />
      </div>
    </div>
  );
};

export default CollaborativeDocumentEditor;
