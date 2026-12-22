'use client';

import type {
  EnvironmentName,
  GateDecisionStatus,
  Severity,
} from '@driftguard/contracts';
import type { ComparisonStatus, HealthStatus } from '@/lib/derived';
import { cn } from './cn';

type Tone = 'healthy' | 'warning' | 'critical' | 'info' | 'unknown';

const TONE_CLASSES: Record<Tone, { wrapper: string; dot: string }> = {
  healthy: {
    wrapper: 'border-[var(--status-healthy-border)] bg-[var(--status-healthy-bg)] text-[var(--status-healthy-text)]',
    dot: 'bg-[var(--status-healthy)]',
  },
  warning: {
    wrapper: 'border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning-text)]',
    dot: 'bg-[var(--status-warning)]',
  },
  critical: {
    wrapper: 'border-[var(--status-critical-border)] bg-[var(--status-critical-bg)] text-[var(--status-critical-text)]',
    dot: 'bg-[var(--status-critical)]',
  },
  info: {
    wrapper: 'border-[var(--status-info-border)] bg-[var(--status-info-bg)] text-[var(--status-info-text)]',
    dot: 'bg-[var(--status-info)]',
  },
  unknown: {
    wrapper: 'border-[var(--status-unknown-border)] bg-[var(--status-unknown-bg)] text-[var(--status-unknown-text)]',
    dot: 'bg-[var(--status-unknown)]',
  },
};

export function StatusBadge({
  tone = 'unknown',
  label,
  dot = true,
  compact = false,
  className,
}: {
  tone?: Tone;
  label: string;
  dot?: boolean;
  compact?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded border font-mono font-medium uppercase tracking-wide tabular-nums',
        compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-[11px]',
        TONE_CLASSES[tone].wrapper,
        className,
      )}
    >
      {dot && <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', TONE_CLASSES[tone].dot)} />}
      {label}
    </span>
  );
}

const GATE_TONE: Record<GateDecisionStatus, Tone> = {
  PASS: 'healthy',
  WARN: 'warning',
  BLOCK: 'critical',
};

export function GateBadge({
  status,
  compact = false,
}: {
  status: GateDecisionStatus | null | undefined;
  compact?: boolean;
}) {
  if (!status) return <StatusBadge tone="unknown" label="PENDING" compact={compact} />;
  return <StatusBadge tone={GATE_TONE[status]} label={status} compact={compact} />;
}

const SEVERITY_TONE: Record<Severity, Tone> = {
  CRITICAL: 'critical',
  WARNING: 'warning',
  INFO: 'info',
};

export function SeverityBadge({ severity }: { severity: Severity }) {
  return <StatusBadge tone={SEVERITY_TONE[severity]} label={severity} compact />;
}

export function EnvironmentStatus({ status }: { status: HealthStatus }) {
  const map: Record<HealthStatus, { tone: Tone; label: string }> = {
    HEALTHY: { tone: 'healthy', label: 'Healthy' },
    DRIFT: { tone: 'warning', label: 'Drift' },
    CRITICAL: { tone: 'critical', label: 'Critical drift' },
    UNKNOWN: { tone: 'unknown', label: 'Unknown' },
  };
  return <StatusBadge tone={map[status].tone} label={map[status].label} />;
}

export function CollectorStatus({ status }: { status: 'ONLINE' | 'OFFLINE' | 'UNKNOWN' }) {
  const tone: Tone = status === 'ONLINE' ? 'healthy' : status === 'OFFLINE' ? 'critical' : 'unknown';
  return <StatusBadge tone={tone} label={status} compact />;
}

export function ComparisonStatusBadge({ status }: { status: ComparisonStatus }) {
  const map: Record<ComparisonStatus, { tone: Tone; label: string }> = {
    MATCH: { tone: 'healthy', label: 'MATCH' },
    DIFFERENT: { tone: 'critical', label: 'DIFFERENT' },
    MISSING: { tone: 'warning', label: 'MISSING' },
    EXTRA: { tone: 'info', label: 'EXTRA' },
    UNKNOWN: { tone: 'unknown', label: 'UNKNOWN' },
  };
  return <StatusBadge tone={map[status].tone} label={map[status].label} compact />;
}

export type InvestigationStatus = 'OPEN' | 'INVESTIGATING' | 'RESOLVED' | 'ACCEPTED' | 'IGNORED';

export function InvestigationStatusBadge({ status }: { status: InvestigationStatus }) {
  const map: Record<InvestigationStatus, Tone> = {
    OPEN: 'critical',
    INVESTIGATING: 'warning',
    RESOLVED: 'healthy',
    ACCEPTED: 'info',
    IGNORED: 'unknown',
  };
  return <StatusBadge tone={map[status]} label={status} compact />;
}

export function EnvironmentTypeBadge({ environment }: { environment: EnvironmentName | string }) {
  return <StatusBadge tone="info" label={environment.toUpperCase()} compact dot={false} />;
}
