import { create } from 'zustand';
import { authService } from '../services/auth.service';
import type { ThemePreference } from '../types/auth';

const STORAGE_KEY = 'collabspace-theme';

function readStoredTheme(): ThemePreference {
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    if (val === 'light' || val === 'dark' || val === 'system') return val;
  } catch {
    // ignore storage errors in restricted environments
  }
  return 'system';
}

function getSystemDark(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function resolveTheme(preference: ThemePreference): 'light' | 'dark' {
  if (preference === 'system') return getSystemDark() ? 'dark' : 'light';
  return preference;
}

function applyThemeToDom(preference: ThemePreference): 'light' | 'dark' {
  const resolved = resolveTheme(preference);
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.classList.toggle('dark', resolved === 'dark');
    root.setAttribute('data-theme', resolved);
    root.style.colorScheme = resolved;
  }
  return resolved;
}

interface ThemeState {
  theme: ThemePreference;
  resolvedTheme: 'light' | 'dark';
  initialized: boolean;
  initThemeListener: () => void;
  setTheme: (theme: ThemePreference, options?: { syncProfile?: boolean }) => void;
  hydrateFromProfile: (theme?: ThemePreference) => void;
}

let unbindMedia: (() => void) | null = null;

export const useThemeStore = create<ThemeState>((set, get) => {
  const initialTheme = readStoredTheme();
  const initialResolved = applyThemeToDom(initialTheme);

  return {
    theme: initialTheme,
    resolvedTheme: initialResolved,
    initialized: false,

    initThemeListener() {
      if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
        set({ initialized: true });
        return;
      }
      unbindMedia?.();
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      const onChange = () => {
        const current = get().theme;
        if (current === 'system') {
          set({ resolvedTheme: applyThemeToDom('system') });
        }
      };
      mq.addEventListener('change', onChange);
      unbindMedia = () => mq.removeEventListener('change', onChange);
      set({ initialized: true, resolvedTheme: applyThemeToDom(get().theme) });
    },

    setTheme(theme, options) {
      try {
        localStorage.setItem(STORAGE_KEY, theme);
      } catch {
        // ignore storage failures
      }
      const resolvedTheme = applyThemeToDom(theme);
      set({ theme, resolvedTheme });

      if (options?.syncProfile) {
        void authService.updateMe({ theme }).catch(() => {
          // non-blocking preference sync
        });
      }
    },

    hydrateFromProfile(profileTheme) {
      if (!profileTheme) return;
      try {
        localStorage.setItem(STORAGE_KEY, profileTheme);
      } catch {
        // ignore storage failures
      }
      const resolvedTheme = applyThemeToDom(profileTheme);
      set({ theme: profileTheme, resolvedTheme });
    },
  };
});
