'use client';

import { MetricSkeletonGrid, TableSkeleton, ChartSkeleton } from '@/components/ui/StateViews';

export default function Loading() {
  return (
    <div className="space-y-6" aria-busy="true">
      <div className="space-y-2">
        <div className="skeleton h-7 w-56" />
        <div className="skeleton h-4 w-96 max-w-full" />
      </div>
      <MetricSkeletonGrid />
      <div className="grid gap-4 lg:grid-cols-2">
        <ChartSkeleton />
        <ChartSkeleton />
      </div>
      <TableSkeleton rows={5} />
    </div>
  );
}
