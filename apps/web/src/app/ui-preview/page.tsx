'use client';

import { useState } from 'react';
import { Layers3 } from 'lucide-react';
import { DriftDiffViewer } from '@/components/DriftDiffViewer';
import { PageHeader, SectionHeading } from '@/components/ui/PageHeader';
import { GateBadge, SeverityBadge, StatusBadge } from '@/components/ui/StatusPrimitives';
import { MetricCard } from '@/components/ui/MetricCard';
import { EmptyState, ErrorState, MetricSkeletonGrid, TableSkeleton } from '@/components/ui/StateViews';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { buildSeededSimulation } from '@/lib/fixtures';
import { cn } from '@/components/ui/cn';

type PreviewState = 'PASS' | 'WARN' | 'BLOCK' | 'LOADING' | 'EMPTY' | 'ERROR';
const PREVIEW_STATES: PreviewState[] = [
  'PASS',
  'WARN',
  'BLOCK',
  'LOADING',
  'EMPTY',
  'ERROR',
];

const PALETTE = [
  { name: 'Brand Primary', hex: '#2563EB', token: '--brand-primary' },
  { name: 'Brand Accent', hex: '#60A5FA', token: '--brand-accent' },
  { name: 'Brand Navy', hex: '#0F172A', token: '--brand-navy' },
  { name: 'Brand Slate', hex: '#1E293B', token: '--brand-slate' },
  { name: 'Dark Canvas', hex: '#090E1A', token: '--bg-canvas' },
  { name: 'Dark Surface', hex: '#151F32', token: '--bg-surface' },
  { name: 'Dark Elevated', hex: '#1B2940', token: '--bg-elevated' },
  { name: 'Dark Border', hex: '#263449', token: '--border-hairline' },
  { name: 'Light Canvas', hex: '#F5F7FB', token: '--bg-canvas' },
  { name: 'Light Border', hex: '#E2E8F0', token: '--border-hairline' },
];

const SEMANTIC = [
  { name: 'Healthy', hex: '#22C55E' },
  { name: 'Warning', hex: '#F59E0B' },
  { name: 'Critical', hex: '#EF4444' },
  { name: 'Info', hex: '#3B82F6' },
  { name: 'Unknown', hex: '#94A3B8' },
];

export default function UiPreviewPage() {
  const [state, setState] = useState<PreviewState>('BLOCK');
  const [dialogOpen, setDialogOpen] = useState(false);

  const sim =
    state === 'PASS' || state === 'WARN' || state === 'BLOCK'
      ? buildSeededSimulation(state)
      : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="UI Component Preview"
        subtitle="Design system token gallery plus deterministic PASS, WARN, BLOCK, loading, empty, and error states."
        actions={
          <div className="flex flex-wrap gap-1.5" aria-label="Preview state selector">
            {PREVIEW_STATES.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setState(s)}
                aria-pressed={state === s}
                className={cn(
                  'focus-ring rounded-md px-2.5 py-1 font-mono text-[11px] font-semibold transition-colors',
                  state === s
                    ? 'bg-brand-primary text-white'
                    : 'border border-hairline text-muted hover:bg-hover hover:text-ink',
                )}
              >
                {s}
              </button>
            ))}
          </div>
        }
      />

      <section className="dg-panel space-y-4 p-4">
        <SectionHeading title="Color Tokens" description="Exact brand, surface, and semantic scales" />
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {PALETTE.map((swatch) => (
            <div key={`${swatch.name}-${swatch.hex}-${swatch.token}`} className="dg-elevated overflow-hidden">
              <div className="h-10 w-full" style={{ backgroundColor: swatch.hex }} />
              <div className="p-2">
                <p className="text-xs font-medium text-ink">{swatch.name}</p>
                <p className="font-mono text-[11px] text-muted">{swatch.hex}</p>
              </div>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-2 pt-1">
          {SEMANTIC.map((item) => (
            <span
              key={item.name}
              className="inline-flex items-center gap-1.5 rounded border border-hairline bg-elevated px-2 py-1 font-mono text-[11px] text-secondary"
            >
              <span className="h-3 w-3 rounded-sm" style={{ backgroundColor: item.hex }} />
              {item.name} {item.hex}
            </span>
          ))}
        </div>
      </section>

      <section className="dg-panel space-y-4 p-4">
        <SectionHeading title="Typography & Primitives" description="Inter / Geist Sans with Geist Mono for technical values" />
        <div className="space-y-2">
          <p className="text-[26px] font-semibold tracking-tight text-ink">Page Title · 24–30px</p>
          <p className="text-base font-semibold text-ink">Section Heading · 16–20px</p>
          <p className="text-sm font-semibold text-ink">Card Heading · 13–15px</p>
          <p className="text-[13px] text-secondary">Body copy · 13–14px — runtime, container, dependency, config, and integrity drift.</p>
          <p className="font-mono text-[11px] text-muted">METADATA / sha256:9f86d081884c7d65 · 11–12px</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t border-hairline pt-3">
          <GateBadge status="PASS" />
          <GateBadge status="WARN" />
          <GateBadge status="BLOCK" />
          <StatusBadge tone="unknown" label="PENDING" />
          <SeverityBadge severity="CRITICAL" />
          <SeverityBadge severity="WARNING" />
          <SeverityBadge severity="INFO" />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <MetricCard label="Healthy Environments" value={12} context="No drift in latest report" icon={Layers3} tone="healthy" />
          <MetricCard label="Critical Findings" value={3} context="Latest report per environment" icon={Layers3} tone="critical" />
          <MetricCard label="Snapshots" value={48} context="Captured in selected range" icon={Layers3} tone="brand" />
        </div>
        <button
          type="button"
          onClick={() => setDialogOpen(true)}
          className="focus-ring h-8 rounded-md border border-hairline px-3 text-xs font-medium text-secondary hover:bg-hover hover:text-ink"
        >
          Preview confirmation dialog
        </button>
      </section>

      {state === 'LOADING' && (
        <div className="space-y-4" aria-live="polite">
          <MetricSkeletonGrid />
          <TableSkeleton rows={4} />
        </div>
      )}

      {state === 'ERROR' && (
        <ErrorState
          title="Simulated API failure — 503 Service Unavailable"
          message="Optimistic updates roll back safely. Retry when the backend recovers."
          onRetry={() => setState('PASS')}
        />
      )}

      {state === 'EMPTY' && (
        <div className="space-y-3">
          <EmptyState
            title="No drift findings"
            description="Zero-drift state with active env-ignore callout."
          />
          <DriftDiffViewer items={[]} envIgnorePatterns={['DEBUG_*', 'OTEL_*']} />
        </div>
      )}

      {sim && (
        <div className="space-y-4">
          <div className="dg-panel flex flex-wrap items-center justify-between gap-4 p-4">
            <div className="flex items-center gap-3">
              <GateBadge status={sim.evaluation.decision} />
              <span className="text-sm font-medium text-ink">{sim.evaluation.message}</span>
            </div>
            <span className="font-mono text-xs text-muted tabular-nums">
              {sim.report.summary.total} item(s) · seeded 2026-12-20T08:31:12Z
            </span>
          </div>
          <DriftDiffViewer items={sim.report.items} envIgnorePatterns={['DEBUG_*', 'OTEL_*']} />
        </div>
      )}

      <ConfirmationDialog
        open={dialogOpen}
        title="Confirmation dialog preview"
        description="Accessible modal with focus management, Escape handling, and reduced-motion support."
        confirmLabel="Confirm"
        onConfirm={() => setDialogOpen(false)}
        onClose={() => setDialogOpen(false)}
      />
    </div>
  );
}
