import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { workspaceApi } from '../../services/workspaceApi';
import type { Workspace } from '../../types/workspace';

interface SidebarProps {
  currentUser?: any; // We'll replace this with proper User type later
}

const Sidebar: React.FC<SidebarProps> = ({ currentUser }) => {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    loadWorkspaces();
  }, []);

  const loadWorkspaces = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const data = await workspaceApi.getAllWorkspaces();
      setWorkspaces(data);
    } catch (err: any) {
      setError('Failed to load workspaces');
      console.error('Error loading workspaces:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSearch = async (query: string) => {
    setSearchQuery(query);
    if (query.trim() === '') {
      loadWorkspaces();
      return;
    }

    try {
      const data = await workspaceApi.searchWorkspaces(query);
      setWorkspaces(data);
    } catch (err: any) {
      console.error('Error searching workspaces:', err);
    }
  };

  const handleLogout = async () => {
    try {
      // Use the proper logout function that includes WebSocket cache clearing
      const { authApi } = await import('../../services/api');
      await authApi.logout();
      
      // Navigate to home page
      navigate('/');
    } catch (error) {
      console.error('Error during logout:', error);
      
      // Fallback: manual cleanup if API logout fails
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
      localStorage.removeItem('user');
      
      // Clear WebSocket cache manually
      try {
        const { clearWebSocketServiceInstance } = await import('../../services/websocketService');
        clearWebSocketServiceInstance();
        console.log('✅ Manual WebSocket cache clearing completed');
      } catch (e) {
        console.log('WebSocket service not available during logout');
      }
      
      navigate('/');
    }
  };

  return (
    <div className="w-64 bg-white border-r border-gray-200 h-screen flex flex-col">
      {/* Header */}
      <div className="p-4 border-b border-gray-200">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-xl font-bold text-gray-800">Collaborate</h1>
          <button
            onClick={handleLogout}
            className="text-gray-500 hover:text-gray-700 p-1 rounded"
            title="Logout"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
          </button>
        </div>

        {/* Search Bar */}
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <svg className="h-4 w-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
          <input
            type="text"
            placeholder="Search workspaces..."
            value={searchQuery}
            onChange={(e) => handleSearch(e.target.value)}
            className="w-full pl-10 pr-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
          />
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto">
        <div className="p-4 space-y-1">
          {/* Dashboard Link */}
          <Link
            to="/dashboard"
            className="flex items-center px-3 py-2 text-sm font-medium text-gray-700 rounded-lg hover:bg-gray-100"
          >
            <svg className="w-4 h-4 mr-3 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2H5a2 2 0 00-2-2z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5a2 2 0 012-2h4a2 2 0 012 2v2H8V5z" />
            </svg>
            Dashboard
          </Link>

          {/* Pending Invitations */}
          <Link
            to="/invitations"
            className="flex items-center px-3 py-2 text-sm font-medium text-gray-700 rounded-lg hover:bg-gray-100"
          >
            <svg className="w-4 h-4 mr-3 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 12a4 4 0 10-8 0 4 4 0 008 0zm0 0v1.5a2.5 2.5 0 005 0V12a9 9 0 10-9 9m4.5-1.206a8.959 8.959 0 01-4.5 1.207" />
            </svg>
            Pending Invitations
          </Link>
        </div>

        {/* Workspaces Section */}
        <div className="px-4 py-2">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
              Workspaces
            </h3>
            <button
              onClick={loadWorkspaces}
              className="text-gray-400 hover:text-gray-600 p-1 rounded"
              title="Refresh workspaces"
            >
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
            </button>
          </div>

          {/* Loading State */}
          {isLoading && (
            <div className="flex items-center justify-center py-4">
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600"></div>
            </div>
          )}

          {/* Error State */}
          {error && (
            <div className="text-xs text-red-600 py-2 px-3 bg-red-50 rounded-lg">
              {error}
            </div>
          )}

          {/* Workspaces List */}
          {!isLoading && !error && (
            <div className="space-y-1">
              {workspaces.length === 0 ? (
                <p className="text-xs text-gray-500 py-2 px-3">
                  {searchQuery ? 'No workspaces found' : 'No workspaces yet'}
                </p>
              ) : (
                workspaces.map((workspace) => (
                  <Link
                    key={workspace.id}
                    to={`/workspace/${workspace.id}`}
                    className="flex items-center px-3 py-2 text-sm text-gray-700 rounded-lg hover:bg-gray-100 group"
                  >
                    <div className="w-2 h-2 bg-blue-500 rounded-full mr-3 flex-shrink-0"></div>
                    <span className="truncate flex-1">{workspace.name}</span>
                    {workspace.owner?.id === currentUser?.id && (
                      <svg className="w-3 h-3 text-gray-400 ml-1 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M9 2a1 1 0 000 2h2a1 1 0 100-2H9z" clipRule="evenodd" />
                        <path fillRule="evenodd" d="M4 5a2 2 0 012-2v1a1 1 0 001 1h6a1 1 0 001-1V3a2 2 0 012 2v6.5a1.5 1.5 0 01-1.5 1.5h-7A1.5 1.5 0 015 11.5V5z" clipRule="evenodd" />
                      </svg>
                    )}
                  </Link>
                ))
              )}
            </div>
          )}
        </div>
      </nav>
    </div>
  );
};

export default Sidebar;
