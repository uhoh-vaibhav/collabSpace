import { create } from 'zustand';
import { refreshSession } from '../services/api';
import { authService } from '../services/auth.service';
import type { AuthUser, UserPreferences } from '../types/auth';
import { useThemeStore } from './theme.store';

export type AuthStatus = 'idle' | 'loading' | 'authenticated' | 'unauthenticated';

interface AuthState {
  user: AuthUser | null;
  status: AuthStatus;
  googleEnabled: boolean;
  bootstrap: () => Promise<void>;
  login: (data: { email: string; password: string }) => Promise<AuthUser>;
  register: (data: { name: string; email: string; password: string }) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<AuthUser | null>;
  updateProfile: (data: {
    name?: string;
    avatar?: string;
    preferences?: Partial<UserPreferences>;
  }) => Promise<AuthUser>;
  setUser: (user: AuthUser | null) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  status: 'idle',
  googleEnabled: false,

  async bootstrap() {
    set({ status: 'loading' });
    const [providersResult, refreshed] = await Promise.all([
      authService.getProviders().catch(() => ({ google: false })),
      refreshSession(),
    ]);

    if (!refreshed) {
      set({
        user: null,
        status: 'unauthenticated',
        googleEnabled: providersResult.google,
      });
      return;
    }

    try {
      const { user } = await authService.getMe();
      useThemeStore.getState().hydrateFromProfile(user.theme ?? user.preferences?.theme);
      set({
        user,
        status: 'authenticated',
        googleEnabled: providersResult.google,
      });
    } catch {
      set({
        user: null,
        status: 'unauthenticated',
        googleEnabled: providersResult.google,
      });
    }
  },

  async login(data) {
    const { user } = await authService.login(data);
    useThemeStore.getState().hydrateFromProfile(user.preferences?.theme);
    set({ user, status: 'authenticated' });
    return user;
  },

  async register(data) {
    const { user } = await authService.register(data);
    useThemeStore.getState().hydrateFromProfile(user.preferences?.theme);
    set({ user, status: 'authenticated' });
    return user;
  },

  async logout() {
    await authService.logout();
    set({ user: null, status: 'unauthenticated' });
  },

  async refreshUser() {
    try {
      const { user } = await authService.getMe();
      useThemeStore.getState().hydrateFromProfile(user.theme ?? user.preferences?.theme);
      set({ user, status: 'authenticated' });
      return user;
    } catch {
      return null;
    }
  },

  async updateProfile(data) {
    const { user } = await authService.updateMe(data);
    if (data.preferences?.theme) {
      useThemeStore.getState().hydrateFromProfile(user.theme ?? user.preferences?.theme);
    }
    set({ user });
    return user;
  },

  setUser(user) {
    set({ user, status: user ? 'authenticated' : 'unauthenticated' });
  },
}));
