import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { PasswordInput } from '../components/ui/PasswordInput';
import { GoogleButton } from '../features/auth/GoogleButton';
import { AuthLayout } from '../layouts/AuthLayout';
import { useAuthStore } from '../store/auth.store';

const OAUTH_ERROR_MESSAGES: Record<string, string> = {
  google_not_configured: 'Google Sign-In is not configured on the server yet.',
  google_access_denied: 'Google Sign-In was cancelled.',
  invalid_oauth_state: 'Your sign-in session expired or could not be verified. Please try again.',
  verify_email_before_google_link:
    'An unverified account with this email already exists. Log in with your password and verify your email before linking Google.',
  google_auth_failed: 'Google authentication failed. Please try again.',
  oauth_session_failed: 'Could not establish a session from Google login. Please try again.',
};

export function LoginPage() {
  const login = useAuthStore((s) => s.login);
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const oauthError = searchParams.get('error');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(
    oauthError ? (OAUTH_ERROR_MESSAGES[oauthError] ?? 'Authentication failed.') : '',
  );

  const destination =
    (location.state as { from?: { pathname?: string } } | null)?.from?.pathname || '/app';

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login({ email: email.trim(), password });
      navigate(destination, { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout title="Welcome back" subtitle="Sign in to your CollabSpace workspace">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <Alert variant="error">{error}</Alert>}

        <Input
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@company.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />

        <div className="space-y-1.5">
          <PasswordInput
            label="Password"
            name="password"
            autoComplete="current-password"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <div className="flex justify-end">
            <Link
              to="/forgot-password"
              className="text-xs font-medium text-[var(--accent)] hover:underline"
            >
              Forgot password?
            </Link>
          </div>
        </div>

        <Button type="submit" fullWidth loading={submitting}>
          Sign in
        </Button>

        <div className="relative py-2">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-[var(--border-default)]" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-[var(--bg-surface)] px-2 text-[var(--text-muted)]">or</span>
          </div>
        </div>

        <GoogleButton />
      </form>

      <p className="mt-6 text-center text-sm text-[var(--text-secondary)]">
        Don&apos;t have an account?{' '}
        <Link to="/register" className="font-medium text-[var(--accent)] hover:underline">
          Create account
        </Link>
      </p>
    </AuthLayout>
  );
}
