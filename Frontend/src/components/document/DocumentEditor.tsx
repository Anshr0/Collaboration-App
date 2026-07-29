import React, { useEffect, useState, useCallback } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Collaboration from '@tiptap/extension-collaboration';
import CollaborationCursor from '@tiptap/extension-collaboration-cursor';
import Color from '@tiptap/extension-color';
import TextStyle from '@tiptap/extension-text-style';
import Highlight from '@tiptap/extension-highlight';
import * as Y from 'yjs';
import { documentCollaborationService } from '../../services/documentCollaborationService';
import type { DocumentCollaborationState } from '../../types/document';

interface DocumentEditorProps {
  documentId: number;
  isReadOnly?: boolean;
  onSave?: () => void;
  className?: string;
}

const DocumentEditor: React.FC<DocumentEditorProps> = ({
  documentId,
  isReadOnly = false,
  onSave,
  className = ''
}) => {
  const [ydoc, setYdoc] = useState<Y.Doc | null>(null);
  const [collaborationState, setCollaborationState] = useState<DocumentCollaborationState>({
    isConnected: false,
    isLoading: true,
    error: null,
    onlineUsers: []
  });

  // Get current user info
  const getCurrentUser = () => {
    const userData = localStorage.getItem('user');
    return userData ? JSON.parse(userData) : { id: 0, firstName: 'Anonymous', lastName: '' };
  };

  const getUserColor = (userId: number): string => {
    const colors = [
      '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7',
      '#DDA0DD', '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E9'
    ];
    return colors[userId % colors.length];
  };

  // Create editor only when ydoc is available
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        history: false, // Disable built-in history, Yjs handles this
      }),
      ...(ydoc ? [
        Collaboration.configure({
          document: ydoc,
        }),
        CollaborationCursor.configure({
          provider: null,
          user: (() => {
            const user = getCurrentUser();
            return {
              name: `${user.firstName} ${user.lastName}`,
              color: getUserColor(user.id),
            };
          })(),
        }),
      ] : []),
      Color,
      TextStyle,
      Highlight.configure({
        multicolor: true,
      }),
    ],
    editable: !isReadOnly,
    content: '<p>Start writing your document...</p>',
  }, [ydoc]); // Recreate editor when ydoc changes

  // Initialize document collaboration
  useEffect(() => {
    let unsubscribe: (() => void) | null = null;

    const initializeDocument = async () => {
      try {
        console.log('Initializing document collaboration for document:', documentId);
        
        // Try to connect to document collaboration service
        const doc = await documentCollaborationService.connectToDocument(documentId);
        console.log('Document collaboration initialized successfully');
        setYdoc(doc);

        // Subscribe to collaboration state changes
        unsubscribe = documentCollaborationService.onStateChange(documentId, (state) => {
          console.log('Collaboration state changed:', state);
          setCollaborationState(state);
        });
      } catch (error) {
        console.error('Failed to initialize document collaboration:', error);
        
        // If backend is not available, create a local-only document
        console.log('Creating local-only document (backend not available)');
        const localDoc = new Y.Doc();
        setYdoc(localDoc);
        
        setCollaborationState({
          isConnected: false,
          isLoading: false,
          error: 'Backend not available - working in offline mode',
          onlineUsers: []
        });
      }
    };

    initializeDocument();

    return () => {
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, [documentId]);

  // Auto-save functionality
  useEffect(() => {
    if (!editor || isReadOnly) return;

    const saveInterval = setInterval(() => {
      if (documentCollaborationService.isConnected(documentId)) {
        documentCollaborationService.saveSnapshot(documentId);
        onSave?.();
      }
    }, 30000); // Save every 30 seconds

    return () => clearInterval(saveInterval);
  }, [editor, documentId, isReadOnly, onSave]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (editor) {
        editor.destroy();
      }
      documentCollaborationService.disconnectFromDocument(documentId);
    };
  }, [editor, documentId]);

  const handleManualSave = useCallback(() => {
    if (documentCollaborationService.isConnected(documentId)) {
      documentCollaborationService.saveSnapshot(documentId);
      onSave?.();
    } else {
      console.log('Manual save requested (offline mode)');
      onSave?.();
    }
  }, [documentId, onSave]);

  if (collaborationState.isLoading) {
    return (
      <div className={`flex items-center justify-center p-8 ${className}`}>
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        <span className="ml-3 text-gray-600">Loading document...</span>
      </div>
    );
  }

  // Don't show error for offline mode, just show a warning
  const isOfflineMode = collaborationState.error?.includes('Backend not available');

  return (
    <div className={`document-editor ${className}`}>
      {/* Toolbar */}
      {!isReadOnly && editor && (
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
            title="Save"
          >
            Save
          </button>
        </div>
      )}

      {/* Connection Status */}
      <div className="px-3 py-2 bg-gray-50 border-b border-gray-200 flex items-center justify-between text-sm">
        <div className="flex items-center space-x-2">
          <div className={`w-2 h-2 rounded-full ${collaborationState.isConnected ? 'bg-green-500' : isOfflineMode ? 'bg-yellow-500' : 'bg-red-500'}`}></div>
          <span className="text-gray-600">
            {collaborationState.isConnected 
              ? 'Connected' 
              : isOfflineMode 
                ? 'Offline Mode' 
                : 'Disconnected'
            }
          </span>
          {isOfflineMode && (
            <span className="text-xs text-yellow-600 bg-yellow-100 px-2 py-1 rounded">
              Backend not available
            </span>
          )}
        </div>
        
        {collaborationState.onlineUsers.length > 0 && (
          <div className="flex items-center space-x-2">
            <span className="text-gray-600">Online:</span>
            <div className="flex -space-x-1">
              {collaborationState.onlineUsers.slice(0, 5).map((user) => (
                <div
                  key={user.id}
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
        {editor ? (
          <EditorContent 
            editor={editor} 
            className="prose prose-sm sm:prose lg:prose-lg xl:prose-xl mx-auto p-6 focus:outline-none min-h-[400px]"
          />
        ) : (
          <div className="flex items-center justify-center p-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            <span className="ml-3 text-gray-600">Initializing editor...</span>
          </div>
        )}
      </div>

      {/* Error Display (only for non-offline errors) */}
      {collaborationState.error && !isOfflineMode && (
        <div className="p-4 bg-red-50 border-t border-red-200">
          <div className="flex items-center">
            <svg className="w-5 h-5 text-red-400 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span className="text-red-800 text-sm">{collaborationState.error}</span>
          </div>
        </div>
      )}
    </div>
  );
};

export default DocumentEditor;