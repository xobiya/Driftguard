'use client';

import { useEffect } from 'react';
import { ErrorState } from '@/components/ui/StateViews';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight text-ink">Something went wrong</h1>
      <ErrorState
        title="This view failed to render"
        message={error.message || 'An unexpected error occurred while loading this page.'}
        onRetry={reset}
      />
    </div>
  );
}
