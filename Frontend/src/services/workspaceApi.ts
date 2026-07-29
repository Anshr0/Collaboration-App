import api from './api';
import type { 
  Workspace, 
  WorkspaceMember, 
  Invitation, 
  CreateWorkspaceRequest, 
  InviteUserRequest 
} from '../types/workspace';

export const workspaceApi = {
  // Get all workspaces (owned and member of)
  getAllWorkspaces: async (): Promise<Workspace[]> => {
    const response = await api.get('/workspaces');
    return response.data;
  },

  // Get workspaces by name search
  searchWorkspaces: async (name: string): Promise<Workspace[]> => {
    const response = await api.get(`/workspaces?name=${encodeURIComponent(name)}`);
    return response.data;
  },

  // Get specific workspace
  getWorkspace: async (workspaceId: number): Promise<Workspace> => {
    const response = await api.get(`/workspaces/${workspaceId}`);
    return response.data;
  },

  // Create new workspace
  createWorkspace: async (data: CreateWorkspaceRequest): Promise<Workspace> => {
    const response = await api.post('/workspaces', data);
    return response.data;
  },

  // Update workspace (owner only)
  updateWorkspace: async (workspaceId: number, data: Partial<Workspace>): Promise<Workspace> => {
    const response = await api.put(`/workspaces/${workspaceId}`, data);
    return response.data;
  },

  // Delete workspace (owner only)
  deleteWorkspace: async (workspaceId: number): Promise<void> => {
    await api.delete(`/workspaces/${workspaceId}`);
  },

  // Get workspace members
  getWorkspaceMembers: async (workspaceId: number): Promise<WorkspaceMember[]> => {
    const response = await api.get(`/workspaces/${workspaceId}/members`);
    return response.data;
  },

  // Search workspace members by name
  searchWorkspaceMembers: async (workspaceId: number, name: string): Promise<WorkspaceMember[]> => {
    const response = await api.get(`/workspaces/${workspaceId}/members?name=${encodeURIComponent(name)}`);
    return response.data;
  },

  // Get specific workspace member
  getWorkspaceMember: async (workspaceId: number, userId: number): Promise<WorkspaceMember> => {
    const response = await api.get(`/workspaces/${workspaceId}/members/${userId}`);
    return response.data;
  },

  // Update workspace member role (owner only)
  updateMemberRole: async (workspaceId: number, userId: number, role: string): Promise<WorkspaceMember> => {
    const response = await api.put(`/workspaces/${workspaceId}/members/${userId}/role`, { role });
    return response.data;
  },

  // Remove workspace member (owner only)
  removeMember: async (workspaceId: number, userId: number): Promise<void> => {
    await api.delete(`/workspaces/${workspaceId}/members/${userId}`);
  },

  // Invite user to workspace (owner only)
  inviteUser: async (workspaceId: number, data: InviteUserRequest): Promise<Invitation> => {
    // Backend now expects a simple InviteUserRequest with username
    const response = await api.post(`/workspaces/${workspaceId}/invite`, data);
    return response.data;
  },

  // Get pending invitations for current user
  getPendingInvitations: async (userId: number): Promise<Invitation[]> => {
    const response = await api.get(`/workspaces/invitations/${userId}`);
    return response.data;
  },

  // Accept invitation
  acceptInvitation: async (invitationId: number): Promise<WorkspaceMember> => {
    const response = await api.post(`/workspaces/invitations/${invitationId}/accept`);
    return response.data;
  },

  // Decline invitation
  declineInvitation: async (invitationId: number): Promise<void> => {
    await api.post(`/workspaces/invitations/${invitationId}/decline`);
  },
};

export default workspaceApi;
