import axios, { AxiosError } from 'axios';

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

// Tab-scoped session token for cross-origin Vercel <-> WhoGoHost deployments
// (strictly stored in sessionStorage/memory — NEVER in localStorage per SRS §6.4).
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

export function extractApiError(err: unknown): string {
  if (err instanceof AxiosError) {
    const data = err.response?.data as
      | { message?: string; errors?: Record<string, string[]> }
      | undefined;
    if (data?.errors) {
      const firstField = Object.values(data.errors)[0];
      if (firstField?.[0]) return firstField[0];
    }
    if (data?.message) return data.message;
    if (err.response?.status === 403) {
      return 'Access denied: this action or organizational unit is outside your authorized scope.';
    }
    if (err.response?.status === 429) {
      return 'Too many requests. Please wait briefly before trying again.';
    }
  }
  return 'An unexpected communication error occurred. Please check your connection and retry.';
}

export async function initializeCsrfCookie(): Promise<void> {
  try {
    const apiOrigin = API_BASE.startsWith('http') ? new URL(API_BASE).origin : '';
    await axios.get(`${apiOrigin}/sanctum/csrf-cookie`, { withCredentials: true });
  } catch {
    // Graceful fallback when operating in cross-origin Bearer session mode
  }
}
