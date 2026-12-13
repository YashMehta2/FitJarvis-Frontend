import { apiRequest } from './client';

export interface HealthResponse {
  status: string;
  service: string;
  version: string;
}

export function fetchHealth(signal?: AbortSignal): Promise<HealthResponse> {
  return apiRequest<HealthResponse>('/health', { method: 'GET', signal });
}
