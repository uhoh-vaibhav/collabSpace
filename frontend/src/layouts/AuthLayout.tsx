import type { ReactNode } from 'react';
import { Layers } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ThemeToggle } from '../components/common/ThemeToggle';
import { Card } from '../components/ui/Card';

export function AuthLayout({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-app)]">
      <header className="flex items-center justify-between px-6 py-4">
        <Link
          to="/login"
          className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)] no-underline"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--accent)] text-[var(--accent-foreground)]">
            <Layers className="h-4 w-4" aria-hidden="true" />
          </span>
          CollabSpace
        </Link>
        <ThemeToggle />
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-8">
        <div className="w-full max-w-md">
          <Card className="p-6 sm:p-8">
            <div className="mb-6">
              <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
                {title}
              </h1>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">{subtitle}</p>
            </div>
            {children}
          </Card>
        </div>
      </main>
    </div>
  );
}
