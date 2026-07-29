export interface LoginRequest {
  username: string;
  password: string;
}

export interface RegisterRequest {
  username: string;
  password: string;
  firstName: string;
  lastName: string;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
}

export interface User {
  id: number;
  email: string;
  username?: string;
  firstName: string;
  lastName: string;
  fullName: string;
  isOnline: boolean;
  createdAt: string;
  updatedAt?: string;
}