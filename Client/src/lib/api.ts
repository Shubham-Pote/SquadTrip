import type { ApiErrorBody } from '../../../Shared/types';
import { getToken } from './session';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly issues?: string[],
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

type RequestOptions = { body?: unknown; auth?: boolean };

export async function apiRequest<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
  const useAuth = options.auth !== false;
  const token = useAuth ? getToken() : null;
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';

  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      cache: 'no-store',
    });
  } catch {
    throw new ApiError(0, 'network_error', 'Could not reach the server. Check that the API is running.');
  }

  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const body = (data ?? {}) as Partial<ApiErrorBody>;
    if (response.status === 401 && token) {
      window.dispatchEvent(new CustomEvent('squadtrip:unauthorized'));
    }
    throw new ApiError(
      response.status,
      body.error ?? 'request_failed',
      body.message ?? `Request failed (${response.status}).`,
      body.issues,
    );
  }
  return data as T;
}

export const api = {
  get: <T,>(path: string, options?: RequestOptions) => apiRequest<T>('GET', path, options),
  post: <T,>(path: string, body?: unknown, options?: RequestOptions) => apiRequest<T>('POST', path, { ...options, body }),
  put: <T,>(path: string, body?: unknown, options?: RequestOptions) => apiRequest<T>('PUT', path, { ...options, body }),
  patch: <T,>(path: string, body?: unknown, options?: RequestOptions) => apiRequest<T>('PATCH', path, { ...options, body }),
};

export function errorText(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.issues && error.issues.length > 0) return `${error.message} ${error.issues[0]}`;
    return error.message;
  }
  return 'Something went wrong. Please try again.';
}

export function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}
