const DEFAULT_API_BASE_URL = '/api';

let cachedCsrfToken: string | null = null;

export function getApiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_BASE_URL;
  if (typeof configured === 'string' && configured.trim().length > 0) {
    return configured.trim().replace(/\/+$/, '');
  }
  return DEFAULT_API_BASE_URL;
}

export function setCsrfToken(token: string | null): void {
  cachedCsrfToken = token;
}

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function fetchCsrfToken(signal?: AbortSignal): Promise<string> {
  const response = await fetch(`${getApiBaseUrl()}/auth/csrf`, {
    method: 'GET',
    credentials: 'include',
    headers: { Accept: 'application/json' },
    signal,
  });

  if (!response.ok) {
    throw new ApiError(response.status, 'Unable to initialize security token');
  }

  const data = (await response.json()) as { csrf_token: string };
  cachedCsrfToken = data.csrf_token;
  return data.csrf_token;
}

async function ensureCsrfToken(signal?: AbortSignal): Promise<string> {
  if (cachedCsrfToken) {
    return cachedCsrfToken;
  }
  return fetchCsrfToken(signal);
}

async function parseErrorMessage(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { detail?: unknown };
    if (typeof data.detail === 'string' && data.detail.trim().length > 0) {
      return data.detail;
    }
    if (Array.isArray(data.detail) && data.detail.length > 0) {
      const first = data.detail[0] as { msg?: unknown } | undefined;
      if (first && typeof first.msg === 'string') {
        return first.msg;
      }
    }
  } catch {
    // Ignore non-JSON error responses
  }
  return `Request failed (${response.status})`;
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
  retryOnUnauthorized?: boolean;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const method = options.method ?? 'GET';
  const isMutation = method !== 'GET';
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (isMutation) {
    headers['X-CSRF-Token'] = await ensureCsrfToken(options.signal);
  }

  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    method,
    credentials: 'include',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    signal: options.signal,
  });

  if (response.status === 401 && options.retryOnUnauthorized) {
    const csrf = await ensureCsrfToken(options.signal);
    const refreshRes = await fetch(`${getApiBaseUrl()}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        'X-CSRF-Token': csrf,
      },
      signal: options.signal,
    });

    if (refreshRes.ok) {
      const refreshed = (await refreshRes.json()) as { csrf_token?: string };
      if (refreshed.csrf_token) {
        cachedCsrfToken = refreshed.csrf_token;
      }
      return apiRequest<T>(path, { ...options, retryOnUnauthorized: false });
    }
  }

  if (!response.ok) {
    throw new ApiError(response.status, await parseErrorMessage(response));
  }

  return (await response.json()) as T;
}
