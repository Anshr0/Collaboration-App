import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import CollaborativeDocumentEditor from '../components/document/CollaborativeDocumentEditor';
import { documentApi } from '../services/documentApi';
import { workspaceApi } from '../services/workspaceApi';
import type { Document } from '../types/document';
import type { WorkspaceMember } from '../types/workspace';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

interface WorkspaceInfo {
  id: number;
  name: string;
  owner?: {
    id: number;
    firstName?: string;
    lastName?: string;
  };
}

const DocumentPage: React.FC = () => {
  const { workspaceId, documentId } = useParams<{ workspaceId: string; documentId: string }>();
  const navigate = useNavigate();

  const [document, setDocument] = useState<Document | null>(null);
  const [workspace, setWorkspace] = useState<WorkspaceInfo | null>(null);
  useDocumentTitle(document?.name ?? 'Document');
  const [userRole, setUserRole] = useState<'OWNER' | 'EDITOR' | 'VIEWER' | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!workspaceId || !documentId) {
      navigate('/dashboard');
      return;
    }

    loadDocumentAndWorkspace();
  }, [workspaceId, documentId, navigate]);

  const loadDocumentAndWorkspace = async () => {
    try {
      setLoading(true);
      setError(null);

      try {
        const [docResponse, workspaceResponse, membersResponse] = await Promise.all([
          documentApi.getDocument(parseInt(workspaceId!), parseInt(documentId!)),
          workspaceApi.getWorkspace(parseInt(workspaceId!)),
          workspaceApi.getWorkspaceMembers(parseInt(workspaceId!))
        ]);

        setDocument(docResponse);
        setWorkspace(workspaceResponse);

        // Determine user role
        const currentUser = JSON.parse(localStorage.getItem('user') || '{}');
        const userMember = membersResponse.find((member: WorkspaceMember) => 
          member.user?.id === currentUser.id
        );
        
        if (userMember) {
          setUserRole(userMember.role);
        } else {
          throw new Error('You are not a member of this workspace');
        }
      } catch (backendError) {
        console.warn('Backend not available, using offline mode:', backendError);
        
        // Create mock data for offline mode
        setDocument({
          id: parseInt(documentId!),
          name: `Document ${documentId}`,
          workspace: {
            id: parseInt(workspaceId!),
            name: `Workspace ${workspaceId}`
          },
          createdBy: {
            id: 1,
            firstName: 'Demo',
            lastName: 'User',
            username: 'demo'
          },
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        });
        
        setWorkspace({
          id: parseInt(workspaceId!),
          name: `Workspace ${workspaceId}`,
          owner: {
            id: 1,
            firstName: 'Demo',
            lastName: 'User'
          }
        });
        
        setUserRole('EDITOR'); // Default to editor in offline mode
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load document');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = () => {
    // Auto-save is handled by the DocumentEditor component
  };

  const handleGoBack = () => {
    navigate(`/workspace/${workspaceId}`);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading document...</p>
        </div>
      </div>
    );
  }

  if (error || !document || !workspace) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center max-w-md">
          <div className="text-red-600 mb-4">
            <svg className="w-16 h-16 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.732-.833-2.5 0L4.268 18.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">Document Not Found</h2>
            <p className="text-gray-600 mb-6">{error || 'The document you\'re looking for doesn\'t exist or you don\'t have permission to view it.'}</p>
          </div>
          <div className="space-x-3">
            <button
              onClick={handleGoBack}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
            >
              Back to Workspace
            </button>
            <button
              onClick={() => navigate('/dashboard')}
              className="px-4 py-2 bg-gray-300 text-gray-700 rounded-md hover:bg-gray-400 transition-colors"
            >
              Go to Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isReadOnly = userRole === 'VIEWER';

  return (
    <div className="min-h-screen bg-white flex flex-col">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <button
              onClick={handleGoBack}
              className="p-2 text-gray-400 hover:text-gray-600 transition-colors"
              title="Back to workspace"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <div>
              <h1 className="text-xl font-semibold text-gray-900">{document.name}</h1>
              <p className="text-sm text-gray-600">
                in <span className="font-medium">{workspace.name}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            {isReadOnly && (
              <span className="px-3 py-1 bg-yellow-100 text-yellow-800 text-sm font-medium rounded-full">
                Read Only
              </span>
            )}
            <span className="px-3 py-1 bg-blue-100 text-blue-800 text-sm font-medium rounded-full">
              {userRole}
            </span>
          </div>
        </div>
      </div>

      {/* Document Editor */}
      <div className="flex-1 overflow-hidden">
        <CollaborativeDocumentEditor
          documentId={parseInt(documentId!)}
          isReadOnly={isReadOnly}
          onSave={handleSave}
          className="h-full flex flex-col"
        />
      </div>
    </div>
  );
};

export default DocumentPage;
