import { useState } from 'react';
import { Layers, LogOut, MailWarning, Settings, LayoutDashboard } from 'lucide-react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { ThemeToggle } from '../components/common/ThemeToggle';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { authService } from '../services/auth.service';
import { useAuthStore } from '../store/auth.store';

export function AppLayout() {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const navigate = useNavigate();

  const [resending, setResending] = useState(false);
  const [verifyNotice, setVerifyNotice] = useState('');
  const [verifyError, setVerifyError] = useState('');

  async function handleLogout() {
    await logout();
    navigate('/login', { replace: true });
  }

  async function handleResendVerification() {
    setResending(true);
    setVerifyNotice('');
    setVerifyError('');
    try {
      const res = await authService.resendVerification();
      setVerifyNotice(
        res.alreadyVerified
          ? 'Your email is already verified.'
          : 'Verification link sent. Check your inbox (or server console in local dev).',
      );
    } catch (err) {
      setVerifyError((err as Error).message);
    } finally {
      setResending(false);
    }
  }

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors no-underline ${
      isActive
        ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
    }`;

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-app)]">
      <header className="sticky top-0 z-20 border-b border-[var(--border-default)] bg-[var(--bg-surface)]/95 backdrop-blur-xs">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-4">
            <Link
              to="/app"
              className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)] no-underline"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--accent)] text-[var(--accent-foreground)]">
                <Layers className="h-4 w-4" aria-hidden="true" />
              </span>
              <span>CollabSpace</span>
            </Link>

            <nav aria-label="Primary navigation" className="flex items-center gap-1">
              <NavLink to="/app" end className={navLinkClass}>
                <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                <span>Workspaces</span>
              </NavLink>
              <NavLink to="/app/settings" className={navLinkClass}>
                <Settings className="h-4 w-4" aria-hidden="true" />
                <span>Account</span>
              </NavLink>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <ThemeToggle />
            {user && (
              <div className="hidden items-center gap-2 md:flex">
                {user.avatar ? (
                  <img
                    src={user.avatar}
                    alt={user.name}
                    className="h-7 w-7 rounded-full border border-[var(--border-default)] object-cover"
                  />
                ) : (
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--accent-soft)] text-xs font-semibold text-[var(--accent)]">
                    {user.name.slice(0, 1).toUpperCase()}
                  </span>
                )}
                <span className="max-w-36 truncate text-sm font-medium text-[var(--text-primary)]">
                  {user.name}
                </span>
              </div>
            )}
            <Button variant="ghost" size="sm" onClick={handleLogout} aria-label="Log out">
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Log out</span>
            </Button>
          </div>
        </div>
      </header>

      {user && !user.emailVerified && (
        <div className="border-b border-[var(--warning)]/25 bg-[var(--warning-soft)] px-4 py-2.5">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 text-sm text-[var(--text-primary)]">
            <div className="flex items-center gap-2">
              <MailWarning className="h-4 w-4 shrink-0 text-[var(--warning)]" aria-hidden="true" />
              <span>
                Please verify <strong>{user.email}</strong> to secure your account.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                loading={resending}
                onClick={handleResendVerification}
              >
                Resend verification email
              </Button>
            </div>
          </div>
          {verifyNotice && (
            <div className="mx-auto mt-2 max-w-7xl">
              <Alert variant="success">{verifyNotice}</Alert>
            </div>
          )}
          {verifyError && (
            <div className="mx-auto mt-2 max-w-7xl">
              <Alert variant="error">{verifyError}</Alert>
            </div>
          )}
        </div>
      )}

      <div className="flex-1">
        <Outlet />
      </div>
    </div>
  );
}
