import axios, { AxiosError } from 'axios';
import { notify } from './notify';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/+$/, '');
const SESSION_TOKEN_KEY = 'agcn_tab_session_token';

export const apiClient = axios.create({
  baseURL: API_BASE,
  withCredentials: true,
  withXSRFToken: true,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  },
});

let memorySessionToken: string | null = (() => {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage.getItem(SESSION_TOKEN_KEY) : null;
  } catch {
    return null;
  }
})();

export function setMemorySessionToken(token: string | null): void {
  memorySessionToken = token;
  try {
    if (typeof window !== 'undefined') {
      if (token) {
        window.sessionStorage.setItem(SESSION_TOKEN_KEY, token);
      } else {
        window.sessionStorage.removeItem(SESSION_TOKEN_KEY);
      }
    }
  } catch {
    // Ignore restricted storage environments
  }
}

export function getMemorySessionToken(): string | null {
  return memorySessionToken;
}

apiClient.interceptors.request.use((config) => {
  if (memorySessionToken) {
    config.headers.Authorization = `Bearer ${memorySessionToken}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    const status = error.response?.status;
    const reqUrl = error.config?.url ?? '';
    if (status === 401 && !reqUrl.includes('/auth/login') && !reqUrl.includes('/auth/me')) {
      setMemorySessionToken(null);
      notify.error('Your session has expired. Please sign in again.');
    }
    return Promise.reject(error);
  }
);

export function extractFieldErrors(err: unknown): Record<string, string> {
  if (err instanceof AxiosError) {
    const data = err.response?.data as { errors?: Record<string, string[]> } | undefined;
    if (data?.errors && typeof data.errors === 'object') {
      const mapped: Record<string, string> = {};
      for (const [key, msgs] of Object.entries(data.errors)) {
        if (Array.isArray(msgs) && msgs[0]) {
          mapped[key] = msgs[0];
        }
      }
      return mapped;
    }
  }
  return {};
}

export function extractApiError(
  err: unknown,
  fallback = 'Unable to complete your request. Please try again.'
): string {
  if (err instanceof AxiosError) {
    if (!err.response) {
      return 'Unable to connect to the server. Check your internet connection and try again.';
    }
    const status = err.response.status;
    if (status === 401) {
      return 'Your session has expired. Please sign in again.';
    }
    if (status === 403) {
      return 'You do not have permission to perform this action.';
    }
    if (status === 404) {
      return 'The requested record could not be found.';
    }
    if (status === 429) {
      return 'Too many requests. Please wait a moment before trying again.';
    }
    if (status >= 500) {
      return 'Something went wrong on our side. Please try again.';
    }

    const data = err.response.data as
      | { message?: string; errors?: Record<string, string[]> }
      | undefined;

    if (data?.errors) {
      const firstField = Object.values(data.errors)[0];
      if (firstField?.[0]) return firstField[0];
    }
    if (data?.message && !/SQLSTATE|Exception|Stack trace/i.test(data.message)) {
      return data.message;
    }
  }
  return fallback;
}

export async function initializeCsrfCookie(): Promise<void> {
  try {
    const apiOrigin = API_BASE.startsWith('http') ? new URL(API_BASE).origin : '';
    await axios.get(`${apiOrigin}/sanctum/csrf-cookie`, { withCredentials: true });
  } catch {
    // Graceful fallback when operating in cross-origin Bearer session mode
  }
}
