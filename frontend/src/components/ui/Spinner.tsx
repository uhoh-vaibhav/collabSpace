import { Loader2 } from 'lucide-react';

export function PageLoader({ label = 'Loading CollabSpace...' }: { label?: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[var(--bg-app)] text-[var(--text-secondary)]">
      <Loader2 className="h-6 w-6 animate-spin text-[var(--accent)]" aria-hidden="true" />
      <p className="text-sm">{label}</p>
    </div>
  );
}
