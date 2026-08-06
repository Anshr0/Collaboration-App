import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import Sidebar from '../components/layout/Sidebar';
import CreateWorkspaceModal from '../components/workspace/CreateWorkspaceModal';
import WorkspaceCard from '../components/workspace/WorkspaceCard';
import { workspaceApi } from '../services/workspaceApi';
import { userApi } from '../services/api';
import type { Workspace } from '../types/workspace';
import type { User } from '../types/auth';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

const DashboardPage: React.FC = () => {
  useDocumentTitle('Dashboard');
  const navigate = useNavigate();
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [recentWorkspaces, setRecentWorkspaces] = useState<Workspace[]>([]);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<User | null>(null);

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

  useEffect(() => {
    // Only load workspaces after we have the current user
    if (currentUser) {
      loadWorkspaces();
    }
  }, [currentUser]);

  const loadWorkspaces = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const data = await workspaceApi.getAllWorkspaces();
      setWorkspaces(data);
      // Show most recent 6 workspaces
      setRecentWorkspaces(data.slice(0, 6));
    } catch {
      setError('Failed to load workspaces');
    } finally {
      setIsLoading(false);
    }
  };

  const handleWorkspaceCreated = () => {
    loadWorkspaces();
  };

  const handleDeleteWorkspace = async (workspaceId: number) => {
    if (!window.confirm('Are you sure you want to delete this workspace? This action cannot be undone.')) {
      return;
    }

    try {
      await workspaceApi.deleteWorkspace(workspaceId);
      loadWorkspaces();
    } catch (err) {
      const responseMessage = axios.isAxiosError<{ message?: string }>(err) ? err.response?.data?.message : undefined;
      const fallbackMessage = err instanceof Error ? err.message : 'Unknown error';
      alert('Failed to delete workspace: ' + (responseMessage || fallbackMessage));
    }
  };

  // Show loading if we don't have currentUser yet
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-2 text-gray-600">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar */}
      <Sidebar currentUser={currentUser} />

      {/* Main Content */}
      <div className="flex-1 overflow-auto">
        {/* Header */}
        <header className="bg-white border-b border-gray-200 px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-800">Dashboard</h1>
              <p className="text-gray-600">Manage your workspaces and collaborate with your team</p>
            </div>
            <button
              onClick={() => setIsCreateModalOpen(true)}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition-colors duration-200 flex items-center"
            >
              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Create Workspace
            </button>
          </div>
        </header>

        {/* Content */}
        <div className="p-6">
          {/* Recent Workspaces Section */}
          <div className="mb-8">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-semibold text-gray-800">Recent Workspaces</h2>
              {workspaces.length > 6 && (
                <button className="text-blue-600 hover:text-blue-700 font-medium">
                  View all workspaces
                </button>
              )}
            </div>

            {/* Loading State */}
            {isLoading && (
              <div className="flex items-center justify-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                <span className="ml-3 text-gray-600">Loading workspaces...</span>
              </div>
            )}

            {/* Error State */}
            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
                {error}
              </div>
            )}

            {/* Empty State */}
            {!isLoading && !error && workspaces.length === 0 && (
              <div className="text-center py-12">
                <div className="w-24 h-24 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <svg className="w-12 h-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-2m-2 0H7m5 0v-9a2 2 0 00-2-2H8a2 2 0 00-2 2v9m8 0V9a2 2 0 012-2h2a2 2 0 012 2v9" />
                  </svg>
                </div>
                <h3 className="text-lg font-medium text-gray-800 mb-2">No workspaces yet</h3>
                <p className="text-gray-600 mb-6">
                  Create your first workspace to start collaborating with your team
                </p>
                <button
                  onClick={() => setIsCreateModalOpen(true)}
                  className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition-colors duration-200"
                >
                  Create Your First Workspace
                </button>
              </div>
            )}

            {/* Workspaces Grid */}
            {!isLoading && !error && recentWorkspaces.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {recentWorkspaces.map((workspace) => (
                  <WorkspaceCard
                    key={workspace.id}
                    workspace={workspace}
                    isOwner={(() => {
                      // Primary check: workspace.owner.id
                      if (workspace.owner?.id && currentUser?.id) {
                        return workspace.owner.id === currentUser.id || 
                               workspace.owner.id === parseInt(currentUser.id.toString()) ||
                               parseInt(workspace.owner.id.toString()) === currentUser.id;
                      }
                      
                      // Fallback: Assume ownership if no workspace.owner (backend lazy loading issue)
                      // This is a reasonable assumption for newly created workspaces
                      if (!workspace.owner && currentUser?.id) {
                        return true; // Assume current user is owner for workspaces with null owner
                      }
                      
                      return false;
                    })()}
                    currentUser={currentUser}
                    onDelete={() => handleDeleteWorkspace(workspace.id)}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Quick Actions */}
          <div className="grid md:grid-cols-3 gap-6">
            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
              <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center mb-4">
                <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-2m-2 0H7m5 0v-9a2 2 0 00-2-2H8a2 2 0 00-2 2v9m8 0V9a2 2 0 012-2h2a2 2 0 012 2v9" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-gray-800 mb-2">Create Workspace</h3>
              <p className="text-gray-600 mb-4">Set up a new workspace for your team projects</p>
              <button
                onClick={() => setIsCreateModalOpen(true)}
                className="text-blue-600 hover:text-blue-700 font-medium"
              >
                Get started →
              </button>
            </div>

            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
              <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center mb-4">
                <svg className="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 12a4 4 0 10-8 0 4 4 0 008 0zm0 0v1.5a2.5 2.5 0 005 0V12a9 9 0 10-9 9m4.5-1.206a8.959 8.959 0 01-4.5 1.207" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-gray-800 mb-2">Pending Invitations</h3>
              <p className="text-gray-600 mb-4">Check and respond to workspace invitations</p>
              <button className="text-purple-600 hover:text-purple-700 font-medium">
                View invitations →
              </button>
            </div>

            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
              <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center mb-4">
                <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-gray-800 mb-2">Recent Documents</h3>
              <p className="text-gray-600 mb-4">Continue working on your latest documents</p>
              <button className="text-green-600 hover:text-green-700 font-medium">
                Browse documents →
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Create Workspace Modal */}
      <CreateWorkspaceModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onWorkspaceCreated={handleWorkspaceCreated}
      />
    </div>
  );
};

export default DashboardPage;