'use client';

import Link from 'next/link';
import { GitCompare } from 'lucide-react';
import { useDrift } from '@/context/DriftContext';
import { deriveComparisonMatrix } from '@/lib/derived';
import { PageHeader, SectionHeading } from '@/components/ui/PageHeader';
import { DriftComparisonPanel } from '@/components/ui/DriftComparisonPanel';
import { EmptyState, ErrorState, TableSkeleton } from '@/components/ui/StateViews';
import { MODULE_LINKS } from '@/lib/modules';

export default function ComparePage() {
  const { snapshots, dataMode, apiError, loading, refreshAll } = useDrift();
  const rows = deriveComparisonMatrix(snapshots);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Comparison Matrix"
        subtitle="Side-by-side comparison of the latest dev, staging, and prod snapshots using the same versioned snapshot contract as the drift engine."
        badge={<span className="rounded border border-hairline bg-elevated px-2 py-0.5 font-mono text-[11px] text-secondary">{rows.length} rows</span>}
      />

      {dataMode === 'fallback' && apiError && (
        <ErrorState message={apiError} onRetry={() => void refreshAll()} />
      )}

      <SectionHeading
        title="Configuration Differences"
        description="Environment key values are represented by presence and SHA-256 fingerprint prefix only."
      />

      {loading ? (
        <TableSkeleton rows={8} />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={GitCompare}
          title="Not enough snapshots to compare"
          description="Comparison requires snapshots from at least one environment. Run a demo simulation or ingest snapshots."
          action={
            <Link
              href="/demo"
              className="focus-ring inline-flex h-8 items-center rounded-md bg-brand-primary px-3 text-xs font-medium text-white"
            >
              Open demo simulation
            </Link>
          }
        />
      ) : (
        <DriftComparisonPanel rows={rows} pageSize={15} />
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {MODULE_LINKS.map((module) => (
          <Link
            key={module.slug}
            href={`/module/${module.slug}`}
            className="dg-panel focus-ring p-3 hover:bg-hover/50"
          >
            <p className="text-xs font-semibold text-ink">{module.label}</p>
            <p className="mt-1 text-[11px] text-muted">{module.description}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
