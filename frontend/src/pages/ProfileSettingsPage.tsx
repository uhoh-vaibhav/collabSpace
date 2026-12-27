import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Laptop, MailWarning, ShieldCheck, Trash2 } from 'lucide-react';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { PasswordInput } from '../components/ui/PasswordInput';
import { authService } from '../services/auth.service';
import { useAuthStore } from '../store/auth.store';
import { useThemeStore } from '../store/theme.store';
import type { SessionInfo, ThemePreference } from '../types/auth';

export function ProfileSettingsPage() {
  const user = useAuthStore((s) => s.user);
  const updateProfile = useAuthStore((s) => s.updateProfile);
  const logout = useAuthStore((s) => s.logout);
  const theme = useThemeStore((s) => s.theme);
  const setTheme = useThemeStore((s) => s.setTheme);

  const [draft, setDraft] = useState<{ name?: string; avatar?: string; timezone?: string }>({});
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState('');
  const [passwordErr, setPasswordErr] = useState('');

  const [sessions, setSessions] = useState<SessionInfo[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [sessionsErr, setSessionsErr] = useState('');

  useEffect(() => {
    let active = true;
    authService
      .listSessions()
      .then((res) => {
        if (active) setSessions(res.sessions);
      })
      .catch((err) => {
        if (active) setSessionsErr((err as Error).message);
      })
      .finally(() => {
        if (active) setLoadingSessions(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (!user) return null;

  const nameValue = draft.name ?? user.name;
  const avatarValue = draft.avatar ?? user.avatar;
  const timezoneValue = draft.timezone ?? user.preferences?.timezone ?? 'UTC';

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    setProfileMsg('');
    setProfileErr('');
    setSavingProfile(true);
    try {
      await updateProfile({
        name: nameValue.trim(),
        avatar: avatarValue.trim(),
        preferences: { theme, timezone: timezoneValue.trim() || 'UTC' },
      });
      setDraft({});
      setProfileMsg('Profile updated.');
    } catch (err) {
      setProfileErr((err as Error).message);
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    setPasswordMsg('');
    setPasswordErr('');
    setSavingPassword(true);
    try {
      const msg = await authService.changePassword({
        currentPassword: user?.hasPassword ? currentPassword : undefined,
        newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setPasswordMsg(msg);
      await useAuthStore.getState().refreshUser();
      const updated = await authService.listSessions();
      setSessions(updated.sessions);
    } catch (err) {
      setPasswordErr((err as Error).message);
    } finally {
      setSavingPassword(false);
    }
  }

  async function handleRevokeSession(session: SessionInfo) {
    setSessionsErr('');
    try {
      await authService.revokeSession(session.id);
      if (session.current) {
        await logout();
        return;
      }
      setSessions((prev) => prev.filter((s) => s.id !== session.id));
    } catch (err) {
      setSessionsErr((err as Error).message);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
          Account & Security
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Manage your profile, appearance, password, and active login sessions.
        </p>
      </div>

      <Card className="p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">Profile</h2>
          <div className="flex items-center gap-2 text-xs">
            {user.emailVerified ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--success-soft)] px-2.5 py-1 font-medium text-[var(--success)]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Verified email
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--warning-soft)] px-2.5 py-1 font-medium text-[var(--warning)]">
                <MailWarning className="h-3.5 w-3.5" />
                Email not verified
              </span>
            )}
            {user.googleLinked && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2.5 py-1 font-medium text-[var(--accent)]">
                <ShieldCheck className="h-3.5 w-3.5" />
                Google linked
              </span>
            )}
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-4">
          {profileMsg && <Alert variant="success">{profileMsg}</Alert>}
          {profileErr && <Alert variant="error">{profileErr}</Alert>}

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Full name"
              value={nameValue}
              onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
              required
              minLength={2}
              maxLength={60}
            />
            <Input label="Email address" value={user.email} disabled />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Avatar URL"
              type="url"
              placeholder="https://example.com/avatar.png"
              value={avatarValue}
              onChange={(e) => setDraft((d) => ({ ...d, avatar: e.target.value }))}
            />
            <Input
              label="Timezone"
              placeholder="Asia/Kolkata"
              value={timezoneValue}
              onChange={(e) => setDraft((d) => ({ ...d, timezone: e.target.value }))}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="theme-select"
              className="text-sm font-medium text-[var(--text-primary)]"
            >
              Theme preference
            </label>
            <select
              id="theme-select"
              value={theme}
              onChange={(e) => setTheme(e.target.value as ThemePreference, { syncProfile: true })}
              className="h-10 max-w-xs rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
            >
              <option value="system">System default</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </div>

          <div className="flex justify-end">
            <Button type="submit" loading={savingProfile}>
              Save changes
            </Button>
          </div>
        </form>
      </Card>

      <Card className="p-6">
        <h2 className="mb-1 text-base font-semibold text-[var(--text-primary)]">
          {user.hasPassword ? 'Change password' : 'Set a password'}
        </h2>
        <p className="mb-4 text-sm text-[var(--text-secondary)]">
          {user.hasPassword
            ? 'Updating your password revokes your other active sessions.'
            : 'Your account currently uses Google Sign-In. You can also set a password.'}
        </p>

        <form onSubmit={handleChangePassword} className="space-y-4">
          {passwordMsg && <Alert variant="success">{passwordMsg}</Alert>}
          {passwordErr && <Alert variant="error">{passwordErr}</Alert>}

          <div className="grid gap-4 sm:grid-cols-2">
            {user.hasPassword && (
              <PasswordInput
                label="Current password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
            )}
            <PasswordInput
              label="New password"
              autoComplete="new-password"
              hint="Minimum 8 characters."
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              minLength={8}
            />
          </div>

          <div className="flex justify-end">
            <Button type="submit" loading={savingPassword}>
              {user.hasPassword ? 'Update password' : 'Set password'}
            </Button>
          </div>
        </form>
      </Card>

      <Card className="p-6">
        <h2 className="mb-1 text-base font-semibold text-[var(--text-primary)]">Active sessions</h2>
        <p className="mb-4 text-sm text-[var(--text-secondary)]">
          Devices currently signed in to your CollabSpace account.
        </p>

        {sessionsErr && (
          <Alert variant="error" className="mb-4">
            {sessionsErr}
          </Alert>
        )}

        {loadingSessions ? (
          <p className="text-sm text-[var(--text-muted)]">Loading sessions...</p>
        ) : sessions.length === 0 ? (
          <p className="text-sm text-[var(--text-muted)]">No active sessions found.</p>
        ) : (
          <ul className="divide-y divide-[var(--border-default)]">
            {sessions.map((session) => (
              <li
                key={session.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="flex items-start gap-3">
                  <Laptop className="mt-0.5 h-4 w-4 text-[var(--text-muted)]" />
                  <div>
                    <div className="flex items-center gap-2 text-sm font-medium text-[var(--text-primary)]">
                      <span className="max-w-md truncate">{session.userAgent}</span>
                      {session.current && (
                        <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-xs font-medium text-[var(--accent)]">
                          Current
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--text-muted)]">
                      Last active {new Date(session.lastUsedAt).toLocaleString()}
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  onClick={() => handleRevokeSession(session)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Revoke
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
