import type { AuthResponse, UserProfile } from '../../types/api';
import { apiFetch } from './client';

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export function registerUser(payload: RegisterPayload): Promise<AuthResponse> {
  return apiFetch<AuthResponse>('/api/auth/register', {
    method: 'POST',
    body: payload
  });
}

export function loginUser(payload: LoginPayload): Promise<AuthResponse> {
  return apiFetch<AuthResponse>('/api/auth/login', {
    method: 'POST',
    body: payload
  });
}

export function fetchCurrentUser(
  token: string,
  onUnauthorized?: () => void
): Promise<{ user: UserProfile }> {
  return apiFetch<{ user: UserProfile }>('/api/auth/me', {
    method: 'GET',
    token,
    onUnauthorized
  });
}
