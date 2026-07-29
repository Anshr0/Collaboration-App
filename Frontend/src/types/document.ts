export interface Document {
  id: number;
  name: string;
  content?: string;
  workspace: {
    id: number;
    name: string;
  };
  createdBy: {
    id: number;
    firstName: string;
    lastName: string;
    username?: string;
    email?: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface CreateDocumentRequest {
  name: string;
  content?: string;
}

export interface UpdateDocumentRequest {
  name: string;
}

export interface DocumentStateResponse {
  snapshot: string | null;
  updates: string[];
}

export interface DocumentEditMessage {
  documentId: number;
  update: string;
}

export interface DocumentSnapshotMessage {
  documentId: number;
  snapshot: string;
}

// Yjs-related types for document collaboration
export interface DocumentCollaborationState {
  isConnected: boolean;
  isLoading: boolean;
  error: string | null;
  onlineUsers: CollaborationUser[];
}

export interface CollaborationUser {
  id: number;
  name: string;
  color: string;
  cursor?: {
    position: number;
    selection?: {
      from: number;
      to: number;
    };
  };
}

export interface DocumentPermissions {
  canView: boolean;
  canEdit: boolean;
  canDelete: boolean;
  userRole: 'OWNER' | 'EDITOR' | 'VIEWER';
}






