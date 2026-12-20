export function KpiSkeletonGrid() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-busy="true" aria-label="Loading metrics">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="dg-panel p-5">
          <div className="skeleton h-3 w-24" />
          <div className="skeleton mt-3 h-8 w-28" />
          <div className="skeleton mt-2 h-3 w-36" />
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="dg-panel overflow-hidden p-5" aria-busy="true" aria-label="Loading table">
      <div className="skeleton h-4 w-40" />
      <div className="mt-4 space-y-3">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="skeleton h-10 w-full" />
        ))}
      </div>
    </div>
  );
}
