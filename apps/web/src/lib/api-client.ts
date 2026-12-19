import { ApiError } from './api-error';
import { getAccessToken, setAccessToken } from './auth-token';

const API_URL = `${import.meta.env.VITE_API_URL}/api/v1`;

// Routes excluded from the 401-retry: a 401 here means "not logged in" /
// "bad credentials", not "token expired" — retrying would just loop.
const AUTH_RETRY_EXCLUDED = ['/auth/login', '/auth/refresh'];

type ApiErrorBody = { statusCode: number; code: string; message: string; details?: unknown };

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

type RequestOptions = Omit<RequestInit, 'body'> & {
  body?: unknown;
  // 'blob' returns the raw response (file downloads); errors are still parsed as JSON
  responseType?: 'json' | 'blob';
};

async function request<T>(path: string, options: RequestOptions): Promise<T> {
  const { body, headers, responseType, ...rest } = options;
  const token = getAccessToken();

  const res = await fetch(`${API_URL}${path}`, {
    ...rest,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    // sends the httpOnly refresh cookie set by apps/api
    credentials: 'include',
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (res.ok && responseType === 'blob') {
    return (await res.blob()) as T;
  }

  // No body to parse for empty responses (e.g. 202 Accepted, 204 No Content)
  const text = await res.text();

  if (!res.ok) {
    // Gateways and proxies can answer with HTML or nothing; still surface a proper ApiError.
    const error = parseJson(text) as Partial<ApiErrorBody> | null;
    throw new ApiError(
      error?.statusCode ?? res.status,
      error?.code ?? 'UNKNOWN_ERROR',
      error?.message ?? (res.statusText || 'Request failed'),
      error?.details,
    );
  }

  const data = text ? JSON.parse(text) : null;

  return data as T;
}

// Shared across callers so concurrent 401s trigger one /auth/refresh, not one each.
let refreshPromise: Promise<string> | null = null;

function refreshAccessToken(): Promise<string> {
  refreshPromise ??= request<{ accessToken: string }>('/auth/refresh', { method: 'POST' })
    .then(({ accessToken }) => {
      setAccessToken(accessToken);
      return accessToken;
    })
    .catch((err) => {
      setAccessToken(null);
      throw err;
    })
    .finally(() => {
      refreshPromise = null;
    });

  return refreshPromise;
}

export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  try {
    return await request<T>(path, options);
  } catch (err) {
    const canRetry =
      err instanceof ApiError && err.status === 401 && !AUTH_RETRY_EXCLUDED.includes(path);
    if (!canRetry) {
      throw err;
    }

    await refreshAccessToken();
    return request<T>(path, options);
  }
}
