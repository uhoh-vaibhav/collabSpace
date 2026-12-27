import type {
  AuthProviders,
  AuthResponse,
  AuthUser,
  SessionInfo,
  UserPreferences,
} from '../types/auth';
import { api, apiMessage, clearAccessToken, getApiBaseUrl } from './api';

export const authService = {
  getProviders() {
    return api<AuthProviders>('/auth/providers');
  },

  register(data: { name: string; email: string; password: string }) {
    return api<AuthResponse>('/auth/register', 'POST', data);
  },

  login(data: { email: string; password: string }) {
    return api<AuthResponse>('/auth/login', 'POST', data);
  },

  async logout() {
    try {
      await api('/auth/logout', 'POST');
    } finally {
      clearAccessToken();
    }
  },

  getMe() {
    return api<{ user: AuthUser }>('/auth/me');
  },

  updateMe(data: {
    name?: string;
    avatar?: string;
    theme?: UserPreferences['theme'];
    preferences?: Partial<UserPreferences>;
  }) {
    return api<{ user: AuthUser }>('/auth/me', 'PATCH', data);
  },

  verifyEmail(token: string) {
    return api<{ user: AuthUser }>('/auth/verify-email', 'POST', { token });
  },

  resendVerification() {
    return api<{ alreadyVerified: boolean }>('/auth/resend-verification', 'POST');
  },

  forgotPassword(email: string) {
    return apiMessage('/auth/forgot-password', 'POST', { email });
  },

  resetPassword(token: string, password: string) {
    return apiMessage('/auth/reset-password', 'POST', { token, password });
  },

  changePassword(data: { currentPassword?: string; newPassword: string }) {
    return apiMessage('/auth/change-password', 'POST', data);
  },

  listSessions() {
    return api<{ sessions: SessionInfo[] }>('/auth/sessions');
  },

  revokeSession(sessionId: string) {
    return api<void>(`/auth/sessions/${sessionId}`, 'DELETE');
  },

  getGoogleAuthUrl() {
    return `${getApiBaseUrl()}/auth/google`;
  },
};
