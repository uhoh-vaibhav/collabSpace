export type ThemePreference = 'light' | 'dark' | 'system';

export interface UserPreferences {
  theme: ThemePreference;
  timezone: string;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  avatar: string;
  emailVerified: boolean;
  theme?: ThemePreference;
  preferences: UserPreferences;
  hasPassword: boolean;
  googleLinked: boolean;
}

export interface AuthResponse {
  user: AuthUser;
  accessToken: string;
}

export interface SessionInfo {
  id: string;
  userAgent: string;
  lastUsedAt: string;
  createdAt: string;
  expiresAt: string;
  current: boolean;
}

export interface AuthProviders {
  google: boolean;
}
