import type { User } from './auth';

export interface Workspace {
  id: number;
  name: string;
  owner: User;
  createdAt: string;
  updatedAt?: string;
}

export interface WorkspaceMember {
  id: number;
  workspace: Workspace;
  user: User;
  role: Role;
  joinedAt: string;
  isOnline?: boolean;
}

export interface Invitation {
  id: number;
  workspace: Workspace;
  invitedUser: User;
  inviter: User;
  isAccepted: boolean;
  createdAt: string;
  acceptedAt?: string;
}

export interface CreateWorkspaceRequest {
  name: string;
}

export interface InviteUserRequest {
  usernameOrEmail: string;
}

export const Role = {
  OWNER: 'OWNER',
  EDITOR: 'EDITOR',
  VIEWER: 'VIEWER'
} as const;

export type Role = typeof Role[keyof typeof Role];

export const InvitationStatus = {
  PENDING: 'PENDING',
  ACCEPTED: 'ACCEPTED',
  DECLINED: 'DECLINED',
  EXPIRED: 'EXPIRED'
} as const;

export type InvitationStatus = typeof InvitationStatus[keyof typeof InvitationStatus];
