import api from './api';
import type { Document, CreateDocumentRequest, UpdateDocumentRequest, DocumentStateResponse } from '../types/document';

export const documentApi = {
  // Get all documents in a workspace
  getDocuments: async (workspaceId: number, name?: string): Promise<Document[]> => {
    const params = name ? { name } : {};
    const response = await api.get(`/workspaces/${workspaceId}/documents`, { params });
    return response.data;
  },

  // Get a specific document
  getDocument: async (workspaceId: number, documentId: number): Promise<Document> => {
    const response = await api.get(`/workspaces/${workspaceId}/documents/${documentId}`);
    return response.data;
  },

  // Create a new document
  createDocument: async (workspaceId: number, document: CreateDocumentRequest): Promise<Document> => {
    const response = await api.post(`/workspaces/${workspaceId}/documents`, document);
    return response.data;
  },

  // Update document name
  updateDocument: async (workspaceId: number, documentId: number, document: UpdateDocumentRequest): Promise<Document> => {
    const response = await api.put(`/workspaces/${workspaceId}/documents/${documentId}`, document);
    return response.data;
  },

  // Delete a document
  deleteDocument: async (workspaceId: number, documentId: number): Promise<void> => {
    await api.delete(`/workspaces/${workspaceId}/documents/${documentId}`);
  },

  // Get document state (snapshot + updates) for collaboration
  getDocumentState: async (documentId: number): Promise<DocumentStateResponse> => {
    const response = await api.get(`/documents/${documentId}/state`);
    return response.data;
  },
};

export default documentApi;
