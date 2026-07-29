import { useState } from 'react';
import type { WorkspaceMember } from '../../types/workspace';
import { Role } from '../../types/workspace';

interface MembersListProps {
  members: WorkspaceMember[];
  currentUserId: number;
  currentUser?: { id: number; firstName?: string; lastName?: string; username?: string; email?: string };
  isOwner: boolean;
  onRoleUpdate: (userId: number, newRole: string) => Promise<void>;
  onRemoveMember: (userId: number) => Promise<void>;
}

const MembersList = ({ 
  members, 
  currentUserId, 
  currentUser,
  isOwner, 
  onRoleUpdate, 
  onRemoveMember 
}: MembersListProps) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [updatingRoles, setUpdatingRoles] = useState<Set<number>>(new Set());
  const [removingMembers, setRemovingMembers] = useState<Set<number>>(new Set());

  // Helper function to get member display info
  const getMemberDisplayInfo = (member: WorkspaceMember) => {
    if (member.user) {
      return {
        firstName: member.user.firstName || 'Unknown',
        lastName: member.user.lastName || '',
        username: member.user.username || member.user.email || 'Unknown',
        userId: member.user.id,
        isCurrentUser: member.user.id === currentUserId
      };
    }
    
    // Fallback for null user - assume it's the current user if it's the OWNER
    if (member.role === 'OWNER' && currentUser) {
      return {
        firstName: currentUser.firstName || 'Unknown',
        lastName: currentUser.lastName || '',
        username: currentUser.username || currentUser.email || 'Unknown',
        userId: currentUserId,
        isCurrentUser: true
      };
    }
    
    // Fallback for unknown member
    return {
      firstName: 'Unknown',
      lastName: 'User',
      username: 'Unknown',
      userId: 0,
      isCurrentUser: false
    };
  };

  // Filter members based on search query
  const filteredMembers = members.filter(member => {
    // If member.user is null, show it only if no search query or it's an OWNER
    if (!member.user) {
      // Show null user members if:
      // 1. No search query (show all members)
      // 2. Or if it's an OWNER role (important to show)
      return !searchQuery || member.role === 'OWNER';
    }
    
    const fullName = `${member.user.firstName || ''} ${member.user.lastName || ''}`.toLowerCase();
    const username = member.user.username?.toLowerCase() || '';
    const email = member.user.email?.toLowerCase() || '';
    const query = searchQuery.toLowerCase();
    
    return fullName.includes(query) || username.includes(query) || email.includes(query);
  });

  const handleRoleChange = async (userId: number, newRole: string) => {
    if (updatingRoles.has(userId)) return;
    
    setUpdatingRoles(prev => new Set(prev).add(userId));
    try {
      await onRoleUpdate(userId, newRole);
    } finally {
      setUpdatingRoles(prev => {
        const next = new Set(prev);
        next.delete(userId);
        return next;
      });
    }
  };

  const handleRemoveMember = async (userId: number) => {
    if (removingMembers.has(userId)) return;
    
    const confirmRemove = window.confirm('Are you sure you want to remove this member from the workspace?');
    if (!confirmRemove) return;
    
    setRemovingMembers(prev => new Set(prev).add(userId));
    try {
      await onRemoveMember(userId);
    } finally {
      setRemovingMembers(prev => {
        const next = new Set(prev);
        next.delete(userId);
        return next;
      });
    }
  };

  const getRoleBadgeColor = (role: string) => {
    switch (role) {
      case Role.OWNER:
        return 'bg-purple-100 text-purple-800';
      case Role.EDITOR:
        return 'bg-green-100 text-green-800';
      case Role.VIEWER:
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getRoleDisplayName = (role: string) => {
    switch (role) {
      case Role.OWNER:
        return 'Owner';
      case Role.EDITOR:
        return 'Editor';
      case Role.VIEWER:
        return 'Viewer';
      default:
        return role;
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Search Bar */}
      <div className="p-4 border-b border-gray-200">
        <div className="relative">
          <input
            type="text"
            placeholder="Search members..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
          <svg 
            className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" 
            fill="none" 
            stroke="currentColor" 
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </div>
      </div>

      {/* Members Header */}
      <div className="px-4 py-3 border-b border-gray-200 bg-gray-50">
        <h3 className="text-sm font-semibold text-gray-900">
          Members ({filteredMembers.length})
        </h3>
      </div>

      {/* Members List */}
      <div className="flex-1 overflow-y-auto">
        {filteredMembers.length === 0 ? (
          <div className="p-4 text-center text-gray-500">
            {searchQuery ? 'No members found matching your search.' : 'No members in this workspace.'}
          </div>
        ) : (
          <div className="space-y-2 p-4">
            {filteredMembers.map((member) => {
              const displayInfo = getMemberDisplayInfo(member);
              
              return (
                <div
                  key={member.id}
                  className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                >
                  <div className="flex items-center space-x-3 flex-1 min-w-0">
                    {/* Avatar with Online Status */}
                    <div className="relative flex-shrink-0">
                      <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center text-white text-sm font-medium">
                      {displayInfo.firstName[0]}{displayInfo.lastName[0]}
                      </div>
                      {/* Online Status Indicator */}
                      <div className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white ${
                        member.isOnline ? 'bg-green-400' : 'bg-gray-300'
                      }`} title={member.isOnline ? 'Online' : 'Offline'}></div>
                    </div>
                    
                    {/* Member Info */}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">
                        {displayInfo.firstName} {displayInfo.lastName}
                        {displayInfo.isCurrentUser && (
                          <span className="text-blue-600 ml-1">(You)</span>
                        )}
                      </p>
                      <p className="text-xs text-gray-500 truncate">
                        {displayInfo.username}
                      </p>
                    </div>
                  </div>

                  {/* Role and Actions */}
                  <div className="flex items-center space-x-2">
                    {/* Role Badge/Selector */}
                    {isOwner && displayInfo.userId !== currentUserId && member.role !== Role.OWNER ? (
                      <select
                        value={member.role}
                        onChange={(e) => handleRoleChange(displayInfo.userId, e.target.value)}
                        disabled={updatingRoles.has(displayInfo.userId)}
                        className="text-xs border border-gray-300 rounded px-2 py-1 focus:ring-1 focus:ring-blue-500 focus:border-transparent"
                      >
                        <option value={Role.EDITOR}>Editor</option>
                        <option value={Role.VIEWER}>Viewer</option>
                      </select>
                    ) : (
                      <span className={`px-2 py-1 text-xs font-medium rounded-full ${getRoleBadgeColor(member.role)}`}>
                        {getRoleDisplayName(member.role)}
                      </span>
                    )}

                    {/* Remove Member Button (only for owner, not themselves) */}
                    {isOwner && displayInfo.userId !== currentUserId && member.role !== Role.OWNER && (
                      <button
                        onClick={() => handleRemoveMember(displayInfo.userId)}
                        disabled={removingMembers.has(displayInfo.userId)}
                        className="p-1 text-red-400 hover:text-red-600 transition-colors disabled:opacity-50"
                        title="Remove member"
                      >
                        {removingMembers.has(displayInfo.userId) ? (
                          <div className="w-4 h-4 border-2 border-red-600 border-t-transparent rounded-full animate-spin"></div>
                        ) : (
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        )}
                      </button>
                    )}

                    {/* Loading indicator for role updates */}
                    {updatingRoles.has(displayInfo.userId) && (
                      <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default MembersList;



