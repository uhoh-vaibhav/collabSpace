import { Navigate, Outlet } from 'react-router-dom';
import { PageLoader } from '../components/ui/Spinner';
import { useAuthStore } from '../store/auth.store';

export function GuestRoute() {
  const status = useAuthStore((s) => s.status);

  if (status === 'idle' || status === 'loading') {
    return <PageLoader />;
  }

  if (status === 'authenticated') {
    return <Navigate to="/app" replace />;
  }

  return <Outlet />;
}
