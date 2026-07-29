import api from './api';
import type { ChatMessage } from '../types/chat';

export const chatApi = {
  // Get chat messages for a workspace
  getMessages: async (workspaceId: number): Promise<ChatMessage[]> => {
    const response = await api.get(`/workspaces/${workspaceId}/messages`);
    return response.data;
  },
};

export default chatApi;
