import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageLoader } from '../components/ui/Spinner';
import { useAuthStore } from '../store/auth.store';

export function OAuthCallbackPage() {
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const navigate = useNavigate();
  const startedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    bootstrap().then(() => {
      const authenticated = useAuthStore.getState().status === 'authenticated';
      navigate(authenticated ? '/app' : '/login?error=oauth_session_failed', { replace: true });
    });
  }, [bootstrap, navigate]);

  return <PageLoader label="Completing Google sign-in..." />;
}
