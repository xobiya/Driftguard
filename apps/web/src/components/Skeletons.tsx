export function KpiSkeletonGrid() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="dg-panel animate-pulse p-5">
          <div className="h-3 w-24 rounded bg-slate-800" />
          <div className="mt-3 h-7 w-28 rounded bg-slate-800" />
          <div className="mt-2 h-3 w-36 rounded bg-slate-800/70" />
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="dg-panel overflow-hidden p-5">
      <div className="h-4 w-40 animate-pulse rounded bg-slate-800" />
      <div className="mt-4 space-y-3">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="h-10 w-full animate-pulse rounded-lg bg-slate-800/60" />
        ))}
      </div>
    </div>
  );
}
