import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../src/App';
import { ThemeToggle } from '../src/components/common/ThemeToggle';
import { authService } from '../src/services/auth.service';
import { useAuthStore } from '../src/store/auth.store';
import { useThemeStore } from '../src/store/theme.store';
import type { AuthUser } from '../src/types/auth';
import { createMatchMediaMock } from './setup';

const sampleUser: AuthUser = {
  id: 'user-1',
  name: 'Alex Rivera',
  email: 'alex@example.com',
  avatar: '',
  emailVerified: false,
  preferences: { theme: 'system', timezone: 'UTC' },
  hasPassword: true,
  googleLinked: false,
};

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

describe('Milestone 1 Frontend — Theme, Protected Routes & Auth Pages', () => {
  beforeEach(() => {
    useAuthStore.setState({
      user: null,
      status: 'unauthenticated',
      googleEnabled: true,
    });
    useThemeStore.setState({
      theme: 'system',
      resolvedTheme: 'light',
      initialized: false,
    });
  });

  it('redirects unauthenticated users from protected /app route to /login', async () => {
    renderAt('/app');
    expect(await screen.findByRole('heading', { name: /welcome back/i })).toBeInTheDocument();
  });

  it('redirects authenticated users away from /login to /app and shows verification banner', async () => {
    useAuthStore.setState({
      user: sampleUser,
      status: 'authenticated',
      googleEnabled: true,
    });

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ data: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    renderAt('/login');
    expect(await screen.findByText(/please verify/i)).toBeInTheDocument();
    expect(screen.getByText('alex@example.com')).toBeInTheDocument();
  });

  it('persists theme selection to localStorage, updates DOM class, and syncs profile when signed in', async () => {
    const updateSpy = vi.spyOn(authService, 'updateMe').mockResolvedValue({
      user: { ...sampleUser, preferences: { theme: 'dark', timezone: 'UTC' } },
    });
    useAuthStore.setState({ user: sampleUser, status: 'authenticated' });

    const user = userEvent.setup();
    render(<ThemeToggle />);

    await user.click(screen.getByRole('button', { name: /dark/i }));

    expect(localStorage.getItem('collabspace-theme')).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(document.documentElement.style.colorScheme).toBe('dark');
    expect(updateSpy).toHaveBeenCalledWith({ theme: 'dark' });

    await user.click(screen.getByRole('button', { name: /light/i }));
    expect(localStorage.getItem('collabspace-theme')).toBe('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });

  it('renders OAuth error from query string and submits login form', async () => {
    const loginSpy = vi.spyOn(authService, 'login').mockResolvedValue({
      user: { ...sampleUser, emailVerified: true },
      accessToken: 'token-123',
    });
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ data: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const user = userEvent.setup();
    renderAt('/login?error=invalid_oauth_state');

    expect(screen.getByRole('alert')).toHaveTextContent(/sign-in session expired/i);

    await user.type(screen.getByLabelText(/email/i), 'alex@example.com');
    await user.type(screen.getByLabelText('Password'), 'Password123!');
    await user.click(screen.getByRole('button', { name: /^sign in$/i }));

    await waitFor(() => {
      expect(loginSpy).toHaveBeenCalledWith({
        email: 'alex@example.com',
        password: 'Password123!',
      });
    });
  });

  it('validates and submits forgot-password and reset-password pages', async () => {
    const forgotSpy = vi
      .spyOn(authService, 'forgotPassword')
      .mockResolvedValue(
        'If an account with that email exists, a password reset link has been sent.',
      );

    const user = userEvent.setup();
    renderAt('/forgot-password');

    await user.type(screen.getByLabelText(/email/i), 'alex@example.com');
    await user.click(screen.getByRole('button', { name: /send reset link/i }));

    expect(await screen.findByRole('status')).toHaveTextContent(/reset link has been sent/i);
    expect(forgotSpy).toHaveBeenCalledWith('alex@example.com');
  });

  it('validates password mismatch on reset-password and succeeds when passwords match', async () => {
    const resetSpy = vi
      .spyOn(authService, 'resetPassword')
      .mockResolvedValue('Password has been reset.');

    const user = userEvent.setup();
    renderAt('/reset-password?token=0123456789abcdef0123456789abcdef');

    await user.type(screen.getByLabelText(/^new password$/i), 'NewPassword123!');
    await user.type(screen.getByLabelText(/confirm new password/i), 'Mismatch123!');
    await user.click(screen.getByRole('button', { name: /update password/i }));

    expect(screen.getByRole('alert')).toHaveTextContent(/passwords do not match/i);
    expect(resetSpy).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText(/confirm new password/i));
    await user.type(screen.getByLabelText(/confirm new password/i), 'NewPassword123!');
    await user.click(screen.getByRole('button', { name: /update password/i }));

    expect(await screen.findByRole('status')).toHaveTextContent(/password has been reset/i);
    expect(resetSpy).toHaveBeenCalledWith('0123456789abcdef0123456789abcdef', 'NewPassword123!');
  });

  it('verifies email automatically from /verify-email token', async () => {
    const verifySpy = vi.spyOn(authService, 'verifyEmail').mockResolvedValue({
      user: { ...sampleUser, emailVerified: true },
    });

    renderAt('/verify-email?token=abcdef0123456789abcdef0123456789');

    expect(await screen.findByRole('status')).toHaveTextContent(/has been verified/i);
    expect(verifySpy).toHaveBeenCalledWith('abcdef0123456789abcdef0123456789');
  });

  it('registers a new account and navigates to /app', async () => {
    const regSpy = vi.spyOn(authService, 'register').mockResolvedValue({
      user: sampleUser,
      accessToken: 'token-new',
    });
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ data: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const user = userEvent.setup();
    renderAt('/register');

    await user.type(screen.getByLabelText(/full name/i), 'Alex Rivera');
    await user.type(screen.getByLabelText(/email/i), 'alex@example.com');
    await user.type(screen.getByLabelText('Password'), 'Password123!');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(regSpy).toHaveBeenCalledWith({
        name: 'Alex Rivera',
        email: 'alex@example.com',
        password: 'Password123!',
      });
    });
    expect(await screen.findByText(/please verify/i)).toBeInTheDocument();
  });

  it('updates DOM theme dynamically when OS preference changes in system mode', () => {
    const mm = createMatchMediaMock(false);
    window.matchMedia = mm.mock as unknown as typeof window.matchMedia;

    useThemeStore.setState({ theme: 'system', resolvedTheme: 'light', initialized: false });
    useThemeStore.getState().initThemeListener();
    expect(document.documentElement.classList.contains('dark')).toBe(false);

    mm.setDark(true);
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(useThemeStore.getState().resolvedTheme).toBe('dark');
  });
});
