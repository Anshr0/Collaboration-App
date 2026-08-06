import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { workspaceApi } from '../services/workspaceApi';
import { userApi } from '../services/api';
import type { Workspace, WorkspaceMember } from '../types/workspace';
import type { Document } from '../types/document';
import type { User } from '../types/auth';
import MembersList from '../components/workspace/MembersList';
import InviteUserModal from '../components/workspace/InviteUserModal';
import ChatRoom from '../components/workspace/ChatRoom';
import DocumentList from '../components/document/DocumentList';
import CreateDocumentModal from '../components/document/CreateDocumentModal';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

const WorkspacePage = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  useDocumentTitle(workspace?.name ?? 'Workspace');
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [showCreateDocumentModal, setShowCreateDocumentModal] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState<'documents' | 'chat'>('documents');
  const [searchQuery, setSearchQuery] = useState('');

  // Load current user
  useEffect(() => {
    const loadCurrentUser = async () => {
      const token = localStorage.getItem('accessToken');
      
      if (!token) {
        navigate('/login');
        return;
      }

      // Try to get user from localStorage first
      const userStr = localStorage.getItem('user');
      if (userStr) {
        try {
          const user = JSON.parse(userStr);
          setCurrentUser(user);
          return;
        } catch {
          // Failed to parse user from localStorage
        }
      }

      // If no user in localStorage, get from backend API (most reliable)
      try {
        const user = await userApi.getCurrentUserFromAPI();
        setCurrentUser(user);
        localStorage.setItem('user', JSON.stringify(user));
      } catch {
        navigate('/login');
      }
    };

    loadCurrentUser();
  }, [navigate]);
  
  // Determine if current user is owner with multiple fallback checks
  const isOwner = (() => {
    if (!workspace || !currentUser) {
      return false;
    }
    
    // Primary check: workspace.owner.id
    if (workspace.owner?.id && currentUser.id) {
      const ownerId = workspace.owner.id;
      const userId = currentUser.id;
      
      if (ownerId === userId || 
          ownerId === parseInt(userId.toString()) ||
          parseInt(ownerId.toString()) === userId) {
        return true;
      }
    }
    
    // Fallback 1: Check if user is in members list with OWNER role
    const ownerMember = members.find(member => {
      const isOwnerRole = member.role === 'OWNER';
      
      // If member.user exists, check user ID
      if (member.user?.id && currentUser.id) {
        const idsMatch = member.user.id === currentUser.id ||
                        member.user.id === parseInt(currentUser.id.toString()) ||
                        parseInt(member.user.id.toString()) === currentUser.id;
        
        return isOwnerRole && idsMatch;
      }
      
      // Fallback: If there's only one OWNER member and member.user is null,
      // and we just created this workspace, assume it's us
      if (isOwnerRole && !member.user && members.filter(m => m.role === 'OWNER').length === 1) {
        return true;
      }
      
      return false;
    });
    
    if (ownerMember) {
      return true;
    }
    
    // Fallback 2: If no explicit owner found but user is the only member, assume ownership
    if (members.length === 1 && members[0]?.user?.id === currentUser.id) {
      return true;
    }
    
    return false;
  })();

  useEffect(() => {
    if (!id) {
      navigate('/dashboard');
      return;
    }

    // Don't load workspace data until we have current user
    if (!currentUser) {
      return;
    }

    const fetchWorkspaceData = async () => {
      try {
        setLoading(true);
        
        const [workspaceData, membersData] = await Promise.all([
          workspaceApi.getWorkspace(parseInt(id)),
          workspaceApi.getWorkspaceMembers(parseInt(id))
        ]);
        
        setWorkspace(workspaceData);
        setMembers(membersData);
      } catch (err) {
        if (axios.isAxiosError<{ message?: string }>(err)) {
          setError(err.response?.data?.message || 'Failed to load workspace');

          // If workspace not found or access denied, redirect to dashboard
          if (err.response?.status === 404 || err.response?.status === 403) {
            navigate('/dashboard');
          }
        } else {
          setError('Failed to load workspace');
        }
      } finally {
        setLoading(false);
      }
    };

    fetchWorkspaceData();
  }, [id, navigate, currentUser]);

  const handleInviteSuccess = async () => {
    // Refresh members list after successful invite
    try {
      const updatedMembers = await workspaceApi.getWorkspaceMembers(parseInt(id!));
      setMembers(updatedMembers);
    } catch {
      // Error refreshing members
    }
  };

  const handleRoleUpdate = async (userId: number, newRole: string) => {
    try {
      await workspaceApi.updateMemberRole(parseInt(id!), userId, newRole);
      // Refresh members list
      const updatedMembers = await workspaceApi.getWorkspaceMembers(parseInt(id!));
      setMembers(updatedMembers);
    } catch (err) {
      const message = axios.isAxiosError<{ message?: string }>(err) ? err.response?.data?.message : undefined;
      setError(message || 'Failed to update member role');
    }
  };

  const handleRemoveMember = async (userId: number) => {
    try {
      await workspaceApi.removeMember(parseInt(id!), userId);
      // Refresh members list
      const updatedMembers = await workspaceApi.getWorkspaceMembers(parseInt(id!));
      setMembers(updatedMembers);
    } catch (err) {
      const message = axios.isAxiosError<{ message?: string }>(err) ? err.response?.data?.message : undefined;
      setError(message || 'Failed to remove member');
    }
  };

  const handleDocumentSelect = (document: Document) => {
    navigate(`/workspace/${id}/document/${document.id}`);
  };

  const handleDocumentCreated = (document: Document) => {
    // Navigate to the new document
    navigate(`/workspace/${id}/document/${document.id}`);
  };

  // Get current user's role in workspace
  const getCurrentUserRole = (): 'OWNER' | 'EDITOR' | 'VIEWER' => {
    if (isOwner) return 'OWNER';
    
    const userMember = members.find(member => 
      member.user?.id === currentUser?.id
    );
    
    return userMember?.role || 'VIEWER';
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-2 text-gray-600">Loading workspace...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="text-red-500 text-xl mb-4">⚠️</div>
          <h2 className="text-lg font-semibold text-gray-900 mb-2">Error Loading Workspace</h2>
          <p className="text-gray-600 mb-4">{error}</p>
          <button
            onClick={() => navigate('/dashboard')}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  if (!workspace || !currentUser) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-2 text-gray-600">Loading workspace...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="flex">
        {/* Left Sidebar - Members Management */}
        <div className="w-80 bg-white border-r border-gray-200 min-h-screen">
          <div className="p-6 border-b border-gray-200">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h1 className="text-xl font-bold text-gray-900">{workspace.name}</h1>
                <p className="text-sm text-gray-500">
                  Owner: {workspace.owner?.firstName || workspace.owner?.username || workspace.owner?.email || 
                    (isOwner ? 'You' : 'Unknown')} {workspace.owner?.lastName || ''}
                </p>
              </div>
              <button
                onClick={() => navigate('/dashboard')}
                className="p-2 text-gray-400 hover:text-gray-600 transition-colors"
                title="Back to Dashboard"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
              </button>
            </div>

            {isOwner && (
              <button
                onClick={() => setShowInviteModal(true)}
                className="w-full px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors flex items-center justify-center gap-2"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
                Invite Member
              </button>
            )}
          </div>

          <MembersList
            members={members}
            currentUserId={currentUser.id}
            currentUser={currentUser}
            isOwner={isOwner}
            onRoleUpdate={handleRoleUpdate}
            onRemoveMember={handleRemoveMember}
          />
        </div>

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col">
          {/* Tab Navigation */}
          <div className="border-b border-gray-200 bg-white px-6">
            <nav className="flex space-x-8">
              <button
                onClick={() => setActiveTab('documents')}
                className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                  activeTab === 'documents'
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                <div className="flex items-center">
                  <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  Documents
                </div>
              </button>
              <button
                onClick={() => setActiveTab('chat')}
                className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                  activeTab === 'chat'
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                <div className="flex items-center">
                  <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                  </svg>
                  Chat
                  {members.length > 1 && (
                    <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                      {members.filter(m => m.user).length} members
                    </span>
                  )}
                </div>
              </button>
            </nav>
          </div>

          {/* Tab Content */}
          <div className="flex-1 overflow-hidden">
            {activeTab === 'documents' && (
              <div className="h-full flex flex-col">
                {/* Documents Header */}
                <div className="bg-white border-b border-gray-200 px-6 py-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-4">
                      <h2 className="text-lg font-semibold text-gray-900">Documents</h2>
                      <div className="relative">
                        <input
                          type="text"
                          placeholder="Search documents..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className="pl-10 pr-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        />
                        <svg className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 transform -translate-y-1/2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                        </svg>
                      </div>
                    </div>
                    
                    {(getCurrentUserRole() === 'OWNER' || getCurrentUserRole() === 'EDITOR') && (
                      <button
                        onClick={() => setShowCreateDocumentModal(true)}
                        className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors flex items-center space-x-2"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                        </svg>
                        <span>New Document</span>
                      </button>
                    )}
              </div>
            </div>

                {/* Documents List */}
                <div className="flex-1 overflow-auto p-6">
                  <DocumentList
                    workspaceId={parseInt(id!)}
                    onDocumentSelect={handleDocumentSelect}
                    onDocumentCreate={() => setShowCreateDocumentModal(true)}
                    searchQuery={searchQuery}
                    userRole={getCurrentUserRole()}
                  />
                </div>
              </div>
            )}

            {activeTab === 'chat' && (
              <div className="h-full">
                {members.length > 1 ? (
                  <ChatRoom
                    workspaceId={parseInt(id!)}
                    currentUser={currentUser}
                    isVisible={true}
                  />
                ) : (
                  <div className="h-full flex items-center justify-center p-8">
                    <div className="text-center">
                      <div className="text-6xl mb-4">💬</div>
                      <h2 className="text-2xl font-bold text-gray-900 mb-2">Chat Requires Multiple Members</h2>
                      <p className="text-gray-600 mb-6">
                        Invite other users to this workspace to start chatting with your team.
                      </p>
                      {isOwner && (
                        <button
                          onClick={() => setShowInviteModal(true)}
                          className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition-colors"
                        >
                          Invite Members
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Invite User Modal */}
      {showInviteModal && (
        <InviteUserModal
          workspaceId={parseInt(id!)}
          onClose={() => setShowInviteModal(false)}
          onInviteSuccess={handleInviteSuccess}
        />
      )}

      {/* Create Document Modal */}
      {showCreateDocumentModal && (
        <CreateDocumentModal
          isOpen={showCreateDocumentModal}
          onClose={() => setShowCreateDocumentModal(false)}
          onDocumentCreated={handleDocumentCreated}
          workspaceId={parseInt(id!)}
        />
      )}
    </div>
  );
};

export default WorkspacePage;
