'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import { useDrift } from '@/context/DriftContext';
import { deriveComparisonMatrix } from '@/lib/derived';
import { getModule, MODULE_LINKS } from '@/lib/modules';
import { PageHeader } from '@/components/ui/PageHeader';
import { DriftComparisonPanel } from '@/components/ui/DriftComparisonPanel';
import { EmptyState, TableSkeleton } from '@/components/ui/StateViews';

export default function ModuleDetailPage() {
  const params = useParams<{ slug: string }>();
  const module = getModule(params.slug ?? '');
  const { snapshots, loading } = useDrift();
  const rows = deriveComparisonMatrix(snapshots).filter((row) => row.category === module?.category);
  const different = rows.filter((row) => row.status !== 'MATCH').length;

  return (
    <div className="space-y-6">
      <Link
        href="/compare"
        className="focus-ring inline-flex items-center gap-1.5 rounded font-mono text-xs text-[var(--brand-accent)]"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to comparison matrix
      </Link>

      {!module ? (
        <EmptyState
          title="Unknown module"
          description="Select one of the supported drift detection modules below."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              {MODULE_LINKS.map((m) => (
                <Link
                  key={m.slug}
                  href={`/module/${m.slug}`}
                  className="focus-ring rounded border border-hairline px-2.5 py-1 font-mono text-xs text-[var(--brand-accent)] hover:bg-hover"
                >
                  {m.slug}
                </Link>
              ))}
            </div>
          }
        />
      ) : (
        <>
          <PageHeader
            title={module.label}
            subtitle={module.description}
            badge={
              <span className="rounded border border-hairline bg-elevated px-2 py-0.5 font-mono text-[11px] text-secondary tabular-nums">
                {different} difference{different === 1 ? '' : 's'} / {rows.length} items
              </span>
            }
            actions={
              <Link
                href="/compare"
                className="focus-ring inline-flex h-8 items-center gap-1.5 rounded-md border border-hairline px-3 text-xs font-medium text-secondary hover:bg-hover hover:text-ink"
              >
                Full matrix <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            }
          />

          {loading ? (
            <TableSkeleton rows={6} />
          ) : rows.length === 0 ? (
            <EmptyState
              title="No data for this module"
              description="Ingest snapshots containing this configuration category to populate the comparison."
            />
          ) : (
            <DriftComparisonPanel rows={rows} pageSize={15} />
          )}
        </>
      )}
    </div>
  );
}
