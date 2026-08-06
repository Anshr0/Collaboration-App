import axios from 'axios';
import type { LoginRequest, RegisterRequest, AuthResponse } from '../types/auth';

// Base API URL - set VITE_API_BASE_URL in production (e.g. Vercel), defaults to local backend
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api/v1';

// Create axios instance
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add token to requests if available
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle token refresh on 401 errors
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      // Try to refresh token
      const refreshToken = localStorage.getItem('refreshToken');
      if (refreshToken) {
        try {
          const response = await axios.post(`${API_BASE_URL}/auth/refresh-token`, {}, {
            headers: { Authorization: `Bearer ${refreshToken}` }
          });
          const { accessToken } = response.data;
          localStorage.setItem('accessToken', accessToken);
          // Retry original request
          error.config.headers.Authorization = `Bearer ${accessToken}`;
          return axios.request(error.config);
        } catch {
        // Refresh failed, logout user
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
        localStorage.removeItem('user');
        
        // Clear WebSocket service cache
        try {
          const { clearWebSocketServiceInstance } = await import('./websocketService');
          clearWebSocketServiceInstance();
        } catch {
          console.log('WebSocket service not available during logout');
        }
        
        window.location.href = '/login';
        }
      }
    }
    return Promise.reject(error);
  }
);

// User API functions
export const userApi = {
  // Get current user info from JWT payload
  getCurrentUser: async () => {
    const token = localStorage.getItem('accessToken');
    if (!token) throw new Error('No access token');
    
    try {
      // Decode JWT payload to get user info
      const base64Url = token.split('.')[1];
      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
      const jsonPayload = decodeURIComponent(
        atob(base64)
          .split('')
          .map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
          .join('')
      );
      const payload = JSON.parse(jsonPayload);
      
      // Extract user info from JWT payload
      // Spring Security JWT typically only has subject (sub) as username
      // We need to create a minimal user object with the username
      return {
        id: payload.userId || payload.id || null, // Don't fallback to hardcoded ID
        username: payload.sub || 'user',
        email: payload.email || payload.sub || 'user@example.com',
        firstName: payload.firstName || 'User',
        lastName: payload.lastName || '',
        fullName: payload.fullName || `${payload.firstName || 'User'} ${payload.lastName || ''}`.trim(),
      };
    } catch (error) {
      console.error('Error decoding JWT:', error);
      // Don't return a fallback user object with hardcoded ID
      // Instead, throw the error so the calling code can handle it properly
      throw new Error('Failed to decode JWT token');
    }
  },
  
  // Get user info from backend endpoint
  getCurrentUserFromAPI: async () => {
    const response = await api.get('/auth/me');
    return response.data;
  },
};

export const authApi = {
  // Login with username/password
  login: async (credentials: LoginRequest): Promise<AuthResponse> => {
    const response = await api.post('/auth/authenticate', credentials);
    return response.data;
  },

  // Register new user
  register: async (userData: RegisterRequest): Promise<AuthResponse> => {
    const response = await api.post('/auth/register', userData);
    return response.data;
  },

  // Logout
  logout: async (): Promise<void> => {
    await api.post('/auth/logout');
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('user');
    
    // Clear WebSocket service cache to prevent token issues on next login
    const { clearWebSocketServiceInstance } = await import('./websocketService');
    clearWebSocketServiceInstance();
  },

  // Google OAuth2 login URL
  getGoogleLoginUrl: (): string => {
    return `${API_BASE_URL.replace('/api/v1', '')}/oauth2/authorization/google`;
  },
};

export default api;