import { create } from 'zustand';
import { apiClient, initializeCsrfCookie, setMemorySessionToken } from '../lib/api';
import { notify } from '../lib/notify';
import type { AuthUser } from '../types/domain';

interface AuthState {
  user: AuthUser | null;
  loading: boolean;
  initialized: boolean;
  mfaRequired: boolean;
  mfaChallengeToken: string | null;
  fetchMe: () => Promise<void>;
  login: (email: string, password: string) => Promise<{ mfaRequired: boolean }>;
  verifyMfa: (code: string) => Promise<void>;
  logout: () => Promise<void>;
  hasPermission: (perm: string) => boolean;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  loading: false,
  initialized: false,
  mfaRequired: false,
  mfaChallengeToken: null,

  fetchMe: async () => {
    set({ loading: true });
    try {
      const res = await apiClient.get<{ data: AuthUser }>('/auth/me');
      set({ user: res.data.data, initialized: true, loading: false, mfaRequired: false });
    } catch {
      set({ user: null, initialized: true, loading: false });
    }
  },

  login: async (email, password) => {
    set({ loading: true });
    try {
      await initializeCsrfCookie();
      const res = await apiClient.post<{
        mfa_required?: boolean;
        challenge_token?: string;
        token?: string;
        data?: AuthUser;
      }>('/auth/login', { email, password });

      if (res.data.mfa_required) {
        set({
          loading: false,
          mfaRequired: true,
          mfaChallengeToken: res.data.challenge_token ?? null,
        });
        return { mfaRequired: true };
      }

      if (res.data.token) {
        setMemorySessionToken(res.data.token);
      }
      set({
        user: res.data.data ?? null,
        loading: false,
        initialized: true,
        mfaRequired: false,
        mfaChallengeToken: null,
      });
      return { mfaRequired: false };
    } catch (err) {
      set({ loading: false });
      throw err;
    }
  },

  verifyMfa: async (code) => {
    set({ loading: true });
    try {
      const challengeToken = get().mfaChallengeToken;
      const res = await apiClient.post<{ token?: string; data: AuthUser }>('/auth/mfa/verify', {
        challenge_token: challengeToken,
        code,
      });
      if (res.data.token) {
        setMemorySessionToken(res.data.token);
      }
      set({
        user: res.data.data,
        loading: false,
        mfaRequired: false,
        mfaChallengeToken: null,
      });
    } catch (err) {
      set({ loading: false });
      throw err;
    }
  },

  logout: async () => {
    try {
      await apiClient.post('/auth/logout');
    } finally {
      setMemorySessionToken(null);
      set({ user: null, mfaRequired: false, mfaChallengeToken: null });
      notify.success('Logout successful.');
    }
  },

  hasPermission: (perm) => {
    const u = get().user;
    if (!u) return false;
    return u.permissions.includes(perm) || u.permissions.includes('*');
  },
}));
