const ACCESS_TOKEN_KEY = 'smartedu_access_token';
const REFRESH_TOKEN_KEY = 'smartedu_refresh_token';

const configuredBase = (import.meta.env.VITE_API_URL as string | undefined)?.trim();
export const API_BASE_URL = configuredBase ? configuredBase.replace(/\/$/, '') : '';

export class SmartEduApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function getStoredAccessToken(): string | null {
  try {
    return window.localStorage.getItem(ACCESS_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function getStoredRefreshToken(): string | null {
  try {
    return window.localStorage.getItem(REFRESH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredTokens(accessToken: string, refreshToken: string): void {
  try {
    window.localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
    window.localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
  } catch {
    // ignore storage errors
  }
}

export function clearStoredTokens(): void {
  try {
    window.localStorage.removeItem(ACCESS_TOKEN_KEY);
    window.localStorage.removeItem(REFRESH_TOKEN_KEY);
  } catch {
    // ignore storage errors
  }
}

async function tryRefreshAccessToken(): Promise<string | null> {
  const refreshToken = getStoredRefreshToken();
  if (!refreshToken) return null;

  try {
    const res = await fetch(`${API_BASE_URL}/api/v1/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    if (!res.ok) {
      clearStoredTokens();
      return null;
    }
    const json = (await res.json()) as {
      data?: { accessToken: string; refreshToken: string };
    };
    if (json.data?.accessToken && json.data?.refreshToken) {
      setStoredTokens(json.data.accessToken, json.data.refreshToken);
      return json.data.accessToken;
    }
    return null;
  } catch {
    return null;
  }
}

export async function apiRequest<T>(
  path: string,
  init: RequestInit & { isFormData?: boolean; skipAuthRetry?: boolean } = {},
): Promise<T> {
  const token = getStoredAccessToken();
  const headers: Record<string, string> = {
    ...(init.isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(init.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
  });

  if (response.status === 401 && !init.skipAuthRetry && !path.startsWith('/api/v1/auth/login')) {
    const renewed = await tryRefreshAccessToken();
    if (renewed) {
      return apiRequest<T>(path, { ...init, skipAuthRetry: true });
    }
  }

  const json = (await response.json().catch(() => ({}))) as {
    data?: T;
    error?: { code?: string; message?: string; details?: unknown };
  };

  if (!response.ok) {
    // Attendance verify endpoint returns structured { data: { outcome: 'REJECTED', reason } } on 400
    if (json.data && typeof json.data === 'object' && 'reason' in (json.data as Record<string, unknown>)) {
      const reason = String((json.data as Record<string, unknown>).reason);
      throw new SmartEduApiError(response.status, 'VERIFICATION_REJECTED', reason, json.data);
    }
    const isHtmlOrEmptyStatic404 =
      response.status === 404 && !json.error?.code;
    throw new SmartEduApiError(
      response.status,
      isHtmlOrEmptyStatic404 ? 'BACKEND_UNREACHABLE' : (json.error?.code ?? 'REQUEST_FAILED'),
      json.error?.message ?? `Request failed (${response.status})`,
      json.error?.details,
    );
  }

  if (json.data === undefined) {
    throw new SmartEduApiError(503, 'BACKEND_UNREACHABLE', 'Backend API is not available in static hosting mode');
  }

  return json.data as T;
}

export async function downloadAuthenticatedFile(relativeUrl: string, fileName: string): Promise<void> {
  const token = getStoredAccessToken();
  const response = await fetch(`${API_BASE_URL}${relativeUrl}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });

  if (!response.ok) {
    throw new SmartEduApiError(response.status, 'DOWNLOAD_FAILED', 'Unable to download file');
  }

  const blob = await response.blob();
  const blobUrl = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(blobUrl);
}
