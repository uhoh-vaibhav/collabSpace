const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:5000/api/v1';

let accessToken = '';
let pendingRefresh: Promise<boolean> | null = null;

export class ApiError extends Error {
  status: number;
  issues?: Array<{ path?: (string | number)[]; message: string }>;

  constructor(
    message: string,
    status: number,
    issues?: Array<{ path?: (string | number)[]; message: string }>,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.issues = issues;
  }
}

export function getApiBaseUrl() {
  return API_BASE;
}

export function setAccessToken(token: string) {
  accessToken = token;
}

export function clearAccessToken() {
  accessToken = '';
}

export function getAccessToken() {
  return accessToken;
}

async function send(path: string, method = 'GET', body?: unknown) {
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const json = res.status === 204 ? {} : await res.json().catch(() => ({}));
  if (json?.data?.accessToken) {
    accessToken = json.data.accessToken as string;
  }
  return { res, json };
}

// Single in-flight refresh prevents rotating-token race conditions
export function refreshSession(): Promise<boolean> {
  pendingRefresh ??= send('/auth/refresh', 'POST')
    .then((r) => {
      if (!r.res.ok) accessToken = '';
      return r.res.ok;
    })
    .catch(() => {
      accessToken = '';
      return false;
    })
    .finally(() => {
      pendingRefresh = null;
    });
  return pendingRefresh;
}

export async function api<T = unknown>(path: string, method = 'GET', body?: unknown): Promise<T> {
  let result = await send(path, method, body);
  if (result.res.status === 401 && !path.startsWith('/auth/') && (await refreshSession())) {
    result = await send(path, method, body);
  }
  if (!result.res.ok) {
    throw new ApiError(
      result.json?.message ?? 'Request failed',
      result.res.status,
      result.json?.errors,
    );
  }
  return result.json?.data as T;
}

export async function apiMessage(path: string, method = 'POST', body?: unknown): Promise<string> {
  const result = await send(path, method, body);
  if (!result.res.ok) {
    throw new ApiError(
      result.json?.message ?? 'Request failed',
      result.res.status,
      result.json?.errors,
    );
  }
  return (result.json?.message as string) ?? 'Done';
}
