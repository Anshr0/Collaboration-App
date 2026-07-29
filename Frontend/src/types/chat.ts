export interface ChatMessage {
  id?: number;
  workspaceId: number;
  senderId: number;
  content: string;
  senderUsername?: string;
  senderFirstName?: string;
  senderLastName?: string;
  sentAt: string;
}

export interface ChatMessageDto {
  workspaceId: number;
  content: string;
}

export interface ChatUser {
  id: number;
  username?: string;
  firstName?: string;
  lastName?: string;
  isOnline?: boolean;
}
