import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { Alert } from '../components/ui/Alert';
import { AuthLayout } from '../layouts/AuthLayout';
import { authService } from '../services/auth.service';
import { useAuthStore } from '../store/auth.store';

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const status = useAuthStore((s) => s.status);
  const setUser = useAuthStore((s) => s.setUser);

  const [state, setState] = useState<'verifying' | 'verified' | 'error'>(
    token ? 'verifying' : 'error',
  );
  const [message, setMessage] = useState(
    token ? '' : 'This verification link is missing a token or is invalid.',
  );
  const startedRef = useRef(false);

  useEffect(() => {
    if (!token || startedRef.current) return;
    startedRef.current = true;

    authService
      .verifyEmail(token)
      .then(({ user }) => {
        if (useAuthStore.getState().status === 'authenticated') {
          setUser(user);
        }
        setState('verified');
        setMessage('Your email address has been verified.');
      })
      .catch((err) => {
        setState('error');
        setMessage((err as Error).message || 'Verification failed.');
      });
  }, [token, setUser]);

  const targetPath = status === 'authenticated' ? '/app' : '/login';
  const targetLabel = status === 'authenticated' ? 'Go to workspace' : 'Continue to sign in';

  return (
    <AuthLayout title="Email verification" subtitle="Confirming your CollabSpace email address">
      {state === 'verifying' && (
        <div className="flex flex-col items-center gap-3 py-6 text-sm text-[var(--text-secondary)]">
          <Loader2 className="h-6 w-6 animate-spin text-[var(--accent)]" aria-hidden="true" />
          <p>Verifying your email...</p>
        </div>
      )}

      {state === 'verified' && (
        <div className="space-y-4">
          <Alert variant="success">{message}</Alert>
          <Link
            to={targetPath}
            className="inline-flex w-full items-center justify-center rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-foreground)] no-underline hover:bg-[var(--accent-hover)]"
          >
            {targetLabel}
          </Link>
        </div>
      )}

      {state === 'error' && (
        <div className="space-y-4">
          <Alert variant="error">{message}</Alert>
          <Link
            to={targetPath}
            className="inline-flex w-full items-center justify-center rounded-lg border border-[var(--border-default)] bg-[var(--bg-elevated)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] no-underline hover:bg-[var(--bg-subtle)]"
          >
            {targetLabel}
          </Link>
        </div>
      )}
    </AuthLayout>
  );
}
