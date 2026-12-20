'use client';

export function ErrorBanner({ message, retry }: { message: string; retry: () => void }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-lg border border-rose-400/25 bg-rose-400/5 px-4 py-3 text-sm text-rose-200" role="alert">
      <span>{message}</span>
      <button type="button" onClick={retry} className="focus-ring rounded border border-rose-400/30 px-2 py-1 text-xs hover:bg-rose-400/10">
        Retry
      </button>
    </div>
  );
}
