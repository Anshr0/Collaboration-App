import React from 'react';
import { Link } from 'react-router-dom';
import type { Workspace } from '../../types/workspace';

interface WorkspaceCardProps {
  workspace: Workspace;
  isOwner: boolean;
  currentUser?: { id: number; firstName?: string; lastName?: string; username?: string; email?: string };
  onEdit?: () => void;
  onDelete?: () => void;
}

const WorkspaceCard: React.FC<WorkspaceCardProps> = ({
  workspace,
  isOwner,
  currentUser,
  onEdit,
  onDelete,
}) => {
  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const getOwnerDisplayName = () => {
    // If workspace.owner exists, use it
    if (workspace.owner) {
      return workspace.owner.fullName || workspace.owner.username || workspace.owner.email || 'Unknown';
    }
    
    // If no workspace.owner but isOwner is true, use current user
    if (isOwner && currentUser) {
      const firstName = currentUser.firstName || '';
      const lastName = currentUser.lastName || '';
      
      // Only use full name if we have meaningful names (not generic "User" or empty)
      if (firstName && lastName && firstName !== 'User') {
        return `${firstName} ${lastName}`;
      } else if (firstName && firstName !== 'User') {
        return firstName;
      }
      
      // Fall back to username or email
      return currentUser.username || currentUser.email || 'Unknown';
    }
    
    // Default fallback
    return 'Unknown';
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow duration-200">
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div className="flex-1">
          <div className="flex items-center mb-2">
            <div className="w-3 h-3 bg-blue-500 rounded-full mr-3"></div>
            <h3 className="text-lg font-semibold text-gray-800 truncate">
              {workspace.name}
            </h3>
            {isOwner && (
              <span className="ml-2 px-2 py-1 bg-blue-100 text-blue-800 text-xs font-medium rounded-full">
                Owner
              </span>
            )}
          </div>
          <p className="text-sm text-gray-500">
            Created {formatDate(workspace.createdAt)}
          </p>
        </div>

        {/* Actions Menu */}
        {isOwner && (onEdit || onDelete) && (
          <div className="flex items-center space-x-2">
            {onEdit && (
              <button
                onClick={onEdit}
                className="p-2 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-50"
                title="Edit workspace"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                </svg>
              </button>
            )}
            {onDelete && (
              <button
                onClick={onDelete}
                className="p-2 text-gray-400 hover:text-red-600 rounded-lg hover:bg-gray-50"
                title="Delete workspace"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between pt-4 border-t border-gray-100">
        <div className="flex items-center text-sm text-gray-500">
          <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
          </svg>
          <span>Owner: {getOwnerDisplayName()}</span>
        </div>

        <Link
          to={`/workspace/${workspace.id}`}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition-colors duration-200"
        >
          Open
        </Link>
      </div>
    </div>
  );
};

export default WorkspaceCard;
