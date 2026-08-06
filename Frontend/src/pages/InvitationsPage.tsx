import React, { useState, useEffect } from 'react';
import axios from 'axios';
import Sidebar from '../components/layout/Sidebar';
import { workspaceApi } from '../services/workspaceApi';
import { userApi } from '../services/api';
import type { Invitation } from '../types/workspace';
import type { User } from '../types/auth';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

const InvitationsPage: React.FC = () => {
  useDocumentTitle('Invitations');
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [processingIds, setProcessingIds] = useState<Set<number>>(new Set());
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  useEffect(() => {
    loadCurrentUser();
  }, []);

  const loadCurrentUser = async () => {
    try {
      // Try to get user from localStorage first
      const storedUser = localStorage.getItem('user');
      if (storedUser) {
        const user = JSON.parse(storedUser);
        setCurrentUser(user);
        loadInvitations(user.id);
        return;
      }

      // If not in localStorage, get from API
      const user = await userApi.getCurrentUserFromAPI();
      setCurrentUser(user);
      loadInvitations(user.id);
    } catch (err) {
      console.error('Failed to get current user:', err);
      setError('Failed to load user information');
      setIsLoading(false);
    }
  };

  const loadInvitations = async (userId: number) => {
    try {
      setIsLoading(true);
      setError(null);
      const data = await workspaceApi.getPendingInvitations(userId);
      setInvitations(data);
    } catch (err) {
      setError('Failed to load invitations');
      console.error('Error loading invitations:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAcceptInvitation = async (invitationId: number) => {
    try {
      setProcessingIds(prev => new Set(prev).add(invitationId));
      await workspaceApi.acceptInvitation(invitationId);
      if (currentUser) {
        loadInvitations(currentUser.id); // Refresh the list
      }
    } catch (err) {
      let errorMessage: string;
      if (axios.isAxiosError<string | { message?: string }>(err)) {
        const data = err.response?.data;
        errorMessage = typeof data === 'string' ? data : data?.message || err.message;
      } else {
        errorMessage = err instanceof Error ? err.message : 'Unknown error';
      }
      alert('Failed to accept invitation: ' + errorMessage);
    } finally {
      setProcessingIds(prev => {
        const newSet = new Set(prev);
        newSet.delete(invitationId);
        return newSet;
      });
    }
  };

  const handleDeclineInvitation = async (invitationId: number) => {
    try {
      setProcessingIds(prev => new Set(prev).add(invitationId));
      await workspaceApi.declineInvitation(invitationId);
      if (currentUser) {
        loadInvitations(currentUser.id); // Refresh the list
      }
    } catch (err) {
      let errorMessage: string;
      if (axios.isAxiosError<string | { message?: string }>(err)) {
        const data = err.response?.data;
        errorMessage = typeof data === 'string' ? data : data?.message || err.message;
      } else {
        errorMessage = err instanceof Error ? err.message : 'Unknown error';
      }
      alert('Failed to decline invitation: ' + errorMessage);
    } finally {
      setProcessingIds(prev => {
        const newSet = new Set(prev);
        newSet.delete(invitationId);
        return newSet;
      });
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const isExpired = (invitation: Invitation) => {
    // For now, we'll consider invitations that are accepted as "expired" (no longer pending)
    // In a real implementation, you might want to add an expiresAt field to the backend
    return invitation.isAccepted;
  };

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
              <h1 className="text-2xl font-bold text-gray-800">Pending Invitations</h1>
              <p className="text-gray-600">Manage your workspace invitations</p>
            </div>
            <button
              onClick={() => currentUser && loadInvitations(currentUser.id)}
              className="px-4 py-2 text-gray-600 hover:text-gray-800 border border-gray-300 rounded-lg transition-colors duration-200 flex items-center"
            >
              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              Refresh
            </button>
          </div>
        </header>

        {/* Content */}
        <div className="p-6">
          {/* Loading State */}
          {isLoading && (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
              <span className="ml-3 text-gray-600">Loading invitations...</span>
            </div>
          )}

          {/* Error State */}
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-6">
              {error}
            </div>
          )}

          {/* Empty State */}
          {!isLoading && !error && invitations.length === 0 && (
            <div className="text-center py-12">
              <div className="w-24 h-24 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-12 h-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 12a4 4 0 10-8 0 4 4 0 008 0zm0 0v1.5a2.5 2.5 0 005 0V12a9 9 0 10-9 9m4.5-1.206a8.959 8.959 0 01-4.5 1.207" />
                </svg>
              </div>
              <h3 className="text-lg font-medium text-gray-800 mb-2">No pending invitations</h3>
              <p className="text-gray-600">
                You don't have any pending workspace invitations at the moment
              </p>
            </div>
          )}

          {/* Invitations List */}
          {!isLoading && !error && invitations.length > 0 && (
            <div className="space-y-4">
              {invitations.map((invitation) => (
                <div
                  key={invitation.id}
                  className={`bg-white rounded-xl shadow-sm border p-6 ${
                    isExpired(invitation) ? 'border-red-200 bg-red-50' : 'border-gray-200'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center mb-2">
                        <div className="w-3 h-3 bg-blue-500 rounded-full mr-3"></div>
                        <h3 className="text-lg font-semibold text-gray-800">
                          {invitation.workspace.name}
                        </h3>
                        {isExpired(invitation) && (
                          <span className="ml-2 px-2 py-1 bg-red-100 text-red-800 text-xs font-medium rounded-full">
                            Expired
                          </span>
                        )}
                      </div>
                      
                      <div className="space-y-1 text-sm text-gray-600">
                        <p>
                          <span className="font-medium">Invited by:</span> {invitation.inviter.fullName}
                        </p>
                        <p>
                          <span className="font-medium">Workspace owner:</span> {invitation.workspace.owner.fullName}
                        </p>
                        <p>
                          <span className="font-medium">Invited on:</span> {formatDate(invitation.createdAt)}
                        </p>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center space-x-3 ml-4">
                      {!isExpired(invitation) && (
                        <>
                          <button
                            onClick={() => handleDeclineInvitation(invitation.id)}
                            disabled={processingIds.has(invitation.id)}
                            className="px-4 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 font-medium rounded-lg transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            {processingIds.has(invitation.id) ? (
                              <div className="flex items-center">
                                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-gray-700 mr-2"></div>
                                Declining...
                              </div>
                            ) : (
                              'Decline'
                            )}
                          </button>
                          
                          <button
                            onClick={() => handleAcceptInvitation(invitation.id)}
                            disabled={processingIds.has(invitation.id)}
                            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            {processingIds.has(invitation.id) ? (
                              <div className="flex items-center">
                                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                                Accepting...
                              </div>
                            ) : (
                              'Accept'
                            )}
                          </button>
                        </>
                      )}
                      
                      {isExpired(invitation) && (
                        <span className="text-sm text-red-600 font-medium">
                          This invitation has expired
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default InvitationsPage;
