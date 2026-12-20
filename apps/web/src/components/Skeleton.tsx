export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`skeleton ${className}`} aria-hidden="true" />;
}

export function PanelSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="panel space-y-3 p-5" aria-busy="true" aria-label="Loading panel">
      <Skeleton className="h-4 w-32" />
      <Skeleton className="h-8 w-20" />
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-3 w-full" />
      ))}
    </div>
  );
}
