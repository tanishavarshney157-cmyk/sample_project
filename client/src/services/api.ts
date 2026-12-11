import { useAppStore } from '../store/useAppStore';

function resolveApiBase(): string {
  const raw = (import.meta.env.VITE_API_URL || '/api/v1').trim();
  const withoutTrailing = raw.replace(/\/+$/, '');
  if (!withoutTrailing) return '/api/v1';
  // Prevent accidental /api/v1/api/v1 duplication
  return withoutTrailing.replace(/(\/api\/v1)+$/, '/api/v1');
}

const API_BASE = resolveApiBase();

export function getApiBaseUrl(): string {
  return API_BASE;
}

function normalizeEndpointPath(path: string): string {
  const withSlash = path.startsWith('/') ? path : `/${path}`;
  return withSlash.replace(/^\/api\/v1(?=\/|$)/, '') || '/';
}

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;
  constructor(message: string, status: number, code: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function rawFetch<T>(path: string, init: RequestInit = {}, retried = false): Promise<T> {
  const state = useAppStore.getState();
  const headers = new Headers(init.headers);
  const endpoint = normalizeEndpointPath(path);

  if (!(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (state.accessToken) {
    headers.set('Authorization', `Bearer ${state.accessToken}`);
  }
  if (state.guestToken) {
    headers.set('X-Guest-Token', state.guestToken);
  }

  const res = await fetch(`${API_BASE}${endpoint}`, {
    ...init,
    headers,
    credentials: 'include',
  });

  if (
    res.status === 401 &&
    !retried &&
    !endpoint.includes('/auth/refresh') &&
    !endpoint.includes('/auth/login')
  ) {
    const refreshRes = await fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    });
    if (refreshRes.ok) {
      const refreshJson = await refreshRes.json();
      if (refreshJson?.data?.accessToken) {
        useAppStore.getState().setAuth(refreshJson.data.user, refreshJson.data.accessToken);
        return rawFetch<T>(path, init, true);
      }
    } else if (state.accessToken) {
      useAppStore.getState().clearAuth();
    }
  }

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    if (!res.ok) throw new ApiError('Server error', res.status, 'SERVER_ERROR');
    return (await res.text()) as unknown as T;
  }

  const json = await res.json();
  if (!res.ok || json.success === false) {
    throw new ApiError(
      json.message || 'Request failed',
      res.status,
      json.code || 'API_ERROR',
      json.details
    );
  }
  return json as T;
}

export const api = {
  get: <T>(path: string) => rawFetch<T>(path, { method: 'GET' }),
  post: <T>(path: string, body?: unknown) =>
    rawFetch<T>(path, {
      method: 'POST',
      body: body instanceof FormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
    }),
  patch: <T>(path: string, body?: unknown) =>
    rawFetch<T>(path, {
      method: 'PATCH',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),
  put: <T>(path: string, body?: unknown) =>
    rawFetch<T>(path, {
      method: 'PUT',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),
  delete: <T>(path: string) => rawFetch<T>(path, { method: 'DELETE' }),
};
