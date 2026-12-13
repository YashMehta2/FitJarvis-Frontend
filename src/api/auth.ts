import { apiRequest, setCsrfToken } from './client';

export interface UserPublic {
  id: number;
  email: string;
  created_at: string;
}

export interface AuthResponse {
  user: UserPublic;
  csrf_token: string;
}

export interface AccountExport {
  user: UserPublic;
  notes: Array<{
    id: number;
    title: string;
    body: string;
    created_at: string;
  }>;
  exported_at: string;
}

export async function fetchMe(signal?: AbortSignal): Promise<UserPublic> {
  return apiRequest<UserPublic>('/auth/me', {
    method: 'GET',
    signal,
    retryOnUnauthorized: true,
  });
}

export async function signup(email: string, password: string): Promise<UserPublic> {
  const data = await apiRequest<AuthResponse>('/auth/signup', {
    method: 'POST',
    body: { email, password },
  });
  setCsrfToken(data.csrf_token);
  return data.user;
}

export async function login(email: string, password: string): Promise<UserPublic> {
  const data = await apiRequest<AuthResponse>('/auth/login', {
    method: 'POST',
    body: { email, password },
  });
  setCsrfToken(data.csrf_token);
  return data.user;
}

export async function logout(): Promise<void> {
  await apiRequest<{ detail: string }>('/auth/logout', { method: 'POST' });
  setCsrfToken(null);
}

export async function exportMyData(): Promise<AccountExport> {
  return apiRequest<AccountExport>('/auth/export', {
    method: 'GET',
    retryOnUnauthorized: true,
  });
}

export async function deleteAccount(password: string): Promise<void> {
  await apiRequest<{ detail: string }>('/auth/account', {
    method: 'DELETE',
    body: { password },
    retryOnUnauthorized: true,
  });
  setCsrfToken(null);
}
