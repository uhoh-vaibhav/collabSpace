import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';

export function createMatchMediaMock(initialDark = false) {
  let dark = initialDark;
  const listeners = new Set<(e: MediaQueryListEvent) => void>();

  const mock = vi.fn().mockImplementation((query: string) => ({
    matches: query === '(prefers-color-scheme: dark)' ? dark : false,
    media: query,
    onchange: null,
    addEventListener: (_event: string, cb: (e: MediaQueryListEvent) => void) => listeners.add(cb),
    removeEventListener: (_event: string, cb: (e: MediaQueryListEvent) => void) =>
      listeners.delete(cb),
    dispatchEvent: vi.fn(),
  }));

  return {
    mock,
    setDark(next: boolean) {
      dark = next;
      const evt = { matches: dark, media: '(prefers-color-scheme: dark)' } as MediaQueryListEvent;
      listeners.forEach((cb) => cb(evt));
    },
  };
}

beforeEach(() => {
  localStorage.clear();
  document.documentElement.classList.remove('dark');
  document.documentElement.style.colorScheme = '';
  window.matchMedia = createMatchMediaMock(false).mock as unknown as typeof window.matchMedia;
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
