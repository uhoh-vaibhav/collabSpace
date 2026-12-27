import { Link } from 'react-router-dom';
import { FileQuestion } from 'lucide-react';
import { Card } from '../components/ui/Card';
import { useAuthStore } from '../store/auth.store';

export function NotFoundPage() {
  const authenticated = useAuthStore((s) => s.status === 'authenticated');
  const homePath = authenticated ? '/app' : '/login';
  const homeLabel = authenticated ? 'Go to workspaces' : 'Go to sign in';

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg-app)] px-4 py-12">
      <Card className="w-full max-w-md p-8 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">
          <FileQuestion className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="text-xl font-semibold text-[var(--text-primary)]">Page not found</h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          The page you are looking for does not exist or may have moved.
        </p>
        <Link
          to={homePath}
          className="mt-6 inline-flex items-center justify-center rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-foreground)] no-underline hover:bg-[var(--accent-hover)]"
        >
          {homeLabel}
        </Link>
      </Card>
    </div>
  );
}
