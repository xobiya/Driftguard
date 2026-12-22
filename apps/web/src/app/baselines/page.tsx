'use client';

import { useEffect, useState } from 'react';
import {
  DriftCategory,
  EnvironmentSnapshot,
  GatePolicySchema,
} from '@driftguard/contracts';
import { TableSkeleton, ErrorState } from '@/components/ui/StateViews';
import { StatusBadge } from '@/components/ui/StatusPrimitives';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { PageHeader } from '@/components/ui/PageHeader';
import { useDrift } from '@/context/DriftContext';
import { api, GatePolicyRecord } from '@/lib/api';

const ALL_CATEGORIES: DriftCategory[] = [
  'runtime',
  'container',
  'dependency',
  'config',
  'integrity',
];

export default function BaselinesPage() {
  const {
    snapshots,
    baselines,
    policies,
    loading,
    fixtureMode,
    refreshAll,
    setBaselinesOptimistic,
    setPoliciesOptimistic,
  } = useDrift();

  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [confirmSnapshot, setConfirmSnapshot] = useState<EnvironmentSnapshot | null>(null);
  const [promoteNotes, setPromoteNotes] = useState('');
  const [promoting, setPromoting] = useState(false);

  const [snapshotJson, setSnapshotJson] = useState('');
  const [ingesting, setIngesting] = useState(false);
  const [evaluateTargetId, setEvaluateTargetId] = useState('');
  const [evaluateApprovals, setEvaluateApprovals] = useState(0);
  const [evaluating, setEvaluating] = useState(false);

  const [activePolicyId, setActivePolicyId] = useState('');
  const [maxCritical, setMaxCritical] = useState(0);
  const [maxWarning, setMaxWarning] = useState(3);
  const [requiredApprovals, setRequiredApprovals] = useState(0);
  const [blockedCategories, setBlockedCategories] = useState<DriftCategory[]>([]);
  const [envIgnoreText, setEnvIgnoreText] = useState('');
  const [fileIgnoreText, setFileIgnoreText] = useState('');
  const [dirty, setDirty] = useState(false);
  const [zodFieldErrors, setZodFieldErrors] = useState<Record<string, string>>({});

  const loadPolicyIntoForm = (policy: GatePolicyRecord) => {
    setActivePolicyId(policy.id);
    setMaxCritical(policy.maxCriticalAllowed);
    setMaxWarning(policy.maxWarningAllowed);
    setRequiredApprovals(policy.requiredApprovals);
    setBlockedCategories((policy.blockedCategories as DriftCategory[]) ?? []);
    setEnvIgnoreText((policy.envIgnorePatterns ?? []).join(', '));
    setFileIgnoreText((policy.fileIgnorePatterns ?? []).join(', '));
    setDirty(false);
    setZodFieldErrors({});
  };

  useEffect(() => {
    if (policies.length > 0 && !activePolicyId) {
      loadPolicyIntoForm(policies[0]);
    }
  }, [policies, activePolicyId]);

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  useEffect(() => {
    if (!dirty) return;
    const onDocumentClick = (e: MouseEvent) => {
      const anchor = (e.target as HTMLElement | null)?.closest(
        'a[href^="/"]',
      ) as HTMLAnchorElement | null;
      if (!anchor || anchor.href === window.location.href) return;
      const leave = window.confirm('You have unsaved policy changes. Leave without saving?');
      if (leave) {
        setDirty(false);
      } else {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    document.addEventListener('click', onDocumentClick, true);
    return () => document.removeEventListener('click', onDocumentClick, true);
  }, [dirty]);

  const handleConfirmPromote = async () => {
    if (!confirmSnapshot) return;
    if (fixtureMode !== 'LIVE') {
      setErrorMsg('Switch Demo Fixture back to LIVE to promote real baselines.');
      setConfirmSnapshot(null);
      return;
    }

    setPromoting(true);
    setStatusMsg(null);
    setErrorMsg(null);
    const previousBaselines = baselines;

    setBaselinesOptimistic((prev) =>
      prev.map((b) =>
        b.service === confirmSnapshot.service && b.environment === confirmSnapshot.environment
          ? { ...b, isActive: b.snapshotId === confirmSnapshot.id }
          : b,
      ),
    );

    try {
      await api.promoteBaseline(confirmSnapshot.id, promoteNotes || 'Promoted via dashboard');
      setStatusMsg(
        `Snapshot '${confirmSnapshot.sourceLabel}' promoted to active golden baseline.`,
      );
      setPromoteNotes('');
      setConfirmSnapshot(null);
      await refreshAll();
    } catch (err) {
      setBaselinesOptimistic(previousBaselines);
      setErrorMsg(err instanceof Error ? err.message : String(err));
      setConfirmSnapshot(null);
    } finally {
      setPromoting(false);
    }
  };

  const handleSavePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePolicyId) return;
    setStatusMsg(null);
    setErrorMsg(null);
    setZodFieldErrors({});

    const existing = policies.find((p) => p.id === activePolicyId);
    const candidate = {
      name: existing?.name ?? 'prod-strict',
      service: existing?.service ?? 'default',
      environment: existing?.environment ?? 'prod',
      maxCriticalAllowed: Number(maxCritical),
      maxWarningAllowed: Number(maxWarning),
      requiredApprovals: Number(requiredApprovals),
      blockedCategories,
      envIgnorePatterns: envIgnoreText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      fileIgnorePatterns: fileIgnoreText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      isActive: true,
    };

    const parsed = GatePolicySchema.safeParse(candidate);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        errs[issue.path.join('.')] = issue.message;
      }
      setZodFieldErrors(errs);
      setErrorMsg('Please fix the highlighted Zod validation errors before saving.');
      return;
    }

    if (fixtureMode !== 'LIVE') {
      setStatusMsg('Zod validation passed (read-only in Demo Fixture mode).');
      setDirty(false);
      return;
    }

    const previousPolicies = policies;
    setPoliciesOptimistic((prev) =>
      prev.map((p) =>
        p.id === activePolicyId
          ? { ...p, ...parsed.data, updatedAt: new Date().toISOString() }
          : p,
      ),
    );

    try {
      await api.updatePolicy(activePolicyId, parsed.data);
      setStatusMsg(`Policy '${parsed.data.name}' saved and persisted.`);
      setDirty(false);
      await refreshAll();
    } catch (err) {
      setPoliciesOptimistic(previousPolicies);
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  };

  const handleIngestSnapshot = async () => {
    setStatusMsg(null);
    setErrorMsg(null);
    if (!snapshotJson.trim()) {
      setErrorMsg('Paste a snapshot JSON first.');
      return;
    }
    setIngesting(true);
    try {
      const parsed = JSON.parse(snapshotJson);
      const created = await api.ingestSnapshot(parsed);
      setStatusMsg(`Snapshot ingested: ${created.sourceLabel} (${created.id}).`);
      setSnapshotJson('');
      await refreshAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setIngesting(false);
    }
  };

  const handleEvaluateGate = async () => {
    setStatusMsg(null);
    setErrorMsg(null);
    if (!evaluateTargetId) {
      setErrorMsg('Select a target snapshot to evaluate.');
      return;
    }
    const target = snapshots.find((s) => s.id === evaluateTargetId);
    setEvaluating(true);
    try {
      const res = await api.evaluateGate({
        targetId: evaluateTargetId,
        service: target?.service,
        environment: target?.environment,
        approvalsCount: Number(evaluateApprovals),
      });
      setStatusMsg(
        `Gate evaluated: ${res.evaluation.decision} — ${res.evaluation.message} (report ${res.report.id}).`,
      );
      await refreshAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setEvaluating(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Baselines & Gate Policies"
          subtitle="Managing golden environment baselines and gatekeeper tolerances…"
        />
        <div className="grid gap-6 lg:grid-cols-2">
          <TableSkeleton rows={6} />
          <TableSkeleton rows={6} />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Baselines & Gate Policies"
        subtitle="Manage golden environment baselines and Zod-validated CI gatekeeper tolerances."
        badge={
          dirty ? (
            <span className="inline-flex items-center gap-2 rounded-md border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-2.5 py-1 font-mono text-xs text-[var(--status-warning-text)]">
              Unsaved changes
              <button
                type="button"
                onClick={() => policies[0] && loadPolicyIntoForm(policies[0])}
                className="focus-ring underline underline-offset-2"
              >
                Discard
              </button>
            </span>
          ) : undefined
        }
      />

      {statusMsg && (
        <div
          role="status"
          className="rounded-md border border-[var(--status-healthy-border)] bg-[var(--status-healthy-bg)] px-4 py-3 text-xs text-[var(--status-healthy-text)]"
        >
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <ErrorState
          message={errorMsg}
          onRetry={() => {
            setErrorMsg(null);
            void refreshAll();
          }}
        />
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Gatekeeper Policy Editor */}
        <form onSubmit={handleSavePolicy} className="dg-panel space-y-4 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink">Gatekeeper Policy Editor</h2>
            <span className="font-mono text-[11px] text-muted">Zod Validated</span>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <label className="block text-xs text-muted">
              Max Critical
              <input
                type="number"
                value={maxCritical}
                onChange={(e) => {
                  setMaxCritical(Number(e.target.value));
                  setDirty(true);
                }}
                className="dg-input mt-1 w-full rounded-lg px-3 py-1.5 font-mono text-sm tabular-nums"
              />
              {zodFieldErrors.maxCriticalAllowed && (
                <span className="mt-1 block text-[11px] text-[var(--status-critical-text)]">
                  {zodFieldErrors.maxCriticalAllowed}
                </span>
              )}
            </label>

            <label className="block text-xs text-muted">
              Max Warning
              <input
                type="number"
                value={maxWarning}
                onChange={(e) => {
                  setMaxWarning(Number(e.target.value));
                  setDirty(true);
                }}
                className="dg-input mt-1 w-full rounded-lg px-3 py-1.5 font-mono text-sm tabular-nums"
              />
              {zodFieldErrors.maxWarningAllowed && (
                <span className="mt-1 block text-[11px] text-[var(--status-critical-text)]">
                  {zodFieldErrors.maxWarningAllowed}
                </span>
              )}
            </label>

            <label className="block text-xs text-muted">
              Approvals
              <input
                type="number"
                value={requiredApprovals}
                onChange={(e) => {
                  setRequiredApprovals(Number(e.target.value));
                  setDirty(true);
                }}
                className="dg-input mt-1 w-full rounded-lg px-3 py-1.5 font-mono text-sm tabular-nums"
              />
              {zodFieldErrors.requiredApprovals && (
                <span className="mt-1 block text-[11px] text-[var(--status-critical-text)]">
                  {zodFieldErrors.requiredApprovals}
                </span>
              )}
            </label>
          </div>

          <div>
            <span className="text-xs text-muted">Blocked Categories (auto-BLOCK)</span>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {ALL_CATEGORIES.map((cat) => {
                const active = blockedCategories.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setBlockedCategories((prev) =>
                        prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat],
                      );
                      setDirty(true);
                    }}
                    className={`rounded-md px-2.5 py-1 font-mono text-xs transition ${
                      active
                        ? 'bg-[var(--status-critical-bg)] text-[var(--status-critical-text)] border border-[var(--status-critical-border)]'
                        : 'border border-hairline text-muted hover:bg-hover hover:text-ink'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="block text-xs text-muted">
            Env Key Ignore Globs
            <input
              type="text"
              value={envIgnoreText}
              onChange={(e) => {
                setEnvIgnoreText(e.target.value);
                setDirty(true);
              }}
              className="dg-input mt-1 w-full rounded-lg px-3 py-1.5 font-mono text-xs"
            />
          </label>

          <label className="block text-xs text-muted">
            File Integrity Ignore Globs
            <input
              type="text"
              value={fileIgnoreText}
              onChange={(e) => {
                setFileIgnoreText(e.target.value);
                setDirty(true);
              }}
              className="dg-input mt-1 w-full rounded-lg px-3 py-1.5 font-mono text-xs"
            />
          </label>

          <button
            type="submit"
            disabled={!activePolicyId}
            className="w-full rounded-lg bg-brand-primary px-4 py-2 text-xs font-semibold text-white transition hover:bg-[var(--brand-primary-hover)] disabled:opacity-50"
          >
            Save Policy
          </button>
        </form>

        {/* Baseline Cards */}
        <div className="dg-panel space-y-4 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink">Snapshots & Golden Baselines</h2>
            <span className="font-mono text-[11px] text-muted tabular-nums">
              {snapshots.length} snapshot(s)
            </span>
          </div>

          <div className="max-h-96 space-y-2.5 overflow-y-auto pr-1">
            {snapshots.map((snap) => {
              const isGolden = baselines.some((b) => b.isActive && b.snapshotId === snap.id);
              return (
                <div
                  key={snap.id}
                  className="flex items-center justify-between rounded-lg border border-hairline p-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-mono text-xs font-semibold text-ink">
                        {snap.sourceLabel}
                      </span>
                      {isGolden && <StatusBadge tone="info" label="GOLDEN" compact />}
                    </div>
                    <p className="mt-1 font-mono text-[11px] text-muted tabular-nums">
                      {snap.service}/{snap.environment} · {snap.dependencies.length} deps ·{' '}
                      {Object.keys(snap.integrityManifest ?? {}).length} files
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isGolden}
                    onClick={() => setConfirmSnapshot(snap)}
                    className="ml-3 shrink-0 rounded-lg border border-hairline px-3 py-1.5 text-xs font-medium text-ink transition hover:border-[var(--status-info-border)] hover:text-[var(--brand-accent)] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {isGolden ? 'Golden' : 'Promote'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="dg-panel space-y-4 p-5">
          <div>
            <h2 className="text-sm font-semibold text-ink">Ingest Snapshot (UI)</h2>
            <p className="mt-1 text-xs text-muted">
              Paste a snapshot JSON (from collector output) to add it without CLI.
            </p>
          </div>
          <textarea
            value={snapshotJson}
            onChange={(e) => setSnapshotJson(e.target.value)}
            placeholder='Paste snapshot JSON here...'
            className="dg-input min-h-48 w-full rounded-lg px-3 py-2 font-mono text-xs"
          />
          <button
            type="button"
            disabled={ingesting}
            onClick={() => void handleIngestSnapshot()}
            className="w-full rounded-lg bg-brand-primary px-4 py-2 text-xs font-semibold text-white transition hover:bg-[var(--brand-primary-hover)] disabled:opacity-50"
          >
            {ingesting ? 'Ingesting...' : 'Ingest Snapshot'}
          </button>
        </div>

        <div className="dg-panel space-y-4 p-5">
          <div>
            <h2 className="text-sm font-semibold text-ink">Evaluate Gate (UI)</h2>
            <p className="mt-1 text-xs text-muted">
              Pick a target snapshot and evaluate it against the active baseline.
            </p>
          </div>

          <label className="block text-xs text-muted">
            Target Snapshot
            <select
              value={evaluateTargetId}
              onChange={(e) => setEvaluateTargetId(e.target.value)}
              className="dg-input mt-1 w-full rounded-lg px-3 py-2 font-mono text-xs"
            >
              <option value="">Select snapshot...</option>
              {snapshots.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.service}/{s.environment} — {s.sourceLabel}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-xs text-muted">
            Approvals Count
            <input
              type="number"
              min={0}
              value={evaluateApprovals}
              onChange={(e) => setEvaluateApprovals(Number(e.target.value))}
              className="dg-input mt-1 w-full rounded-lg px-3 py-2 font-mono text-xs"
            />
          </label>

          <button
            type="button"
            disabled={evaluating}
            onClick={() => void handleEvaluateGate()}
            className="w-full rounded-lg border border-[var(--status-info-border)] bg-[var(--brand-soft)] px-4 py-2 text-xs font-semibold text-[var(--brand-accent)] transition hover:bg-[var(--brand-soft)] hover:brightness-110 disabled:opacity-50"
          >
            {evaluating ? 'Evaluating...' : 'Evaluate Gate'}
          </button>

          <p className="text-[11px] text-muted">
            Tip: ingest a snapshot, promote it as baseline, ingest a changed snapshot, then evaluate.
          </p>
        </div>
      </div>

      <ConfirmationDialog
        open={!!confirmSnapshot}
        title="Promote to Golden Baseline?"
        description={
          confirmSnapshot
            ? `All future CI gate evaluations for ${confirmSnapshot.service}/${confirmSnapshot.environment} will compare against this snapshot.`
            : undefined
        }
        confirmLabel="Confirm Promotion"
        loading={promoting}
        onConfirm={() => void handleConfirmPromote()}
        onClose={() => setConfirmSnapshot(null)}
      >
        {confirmSnapshot && (
          <>
            <div className="dg-elevated space-y-1.5 p-3 font-mono text-xs">
              <div className="flex justify-between gap-3">
                <span className="text-muted">Source Label:</span>
                <span className="truncate text-ink">{confirmSnapshot.sourceLabel}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Containers:</span>
                <span className="text-ink">{confirmSnapshot.containers.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Env Keys (hashed):</span>
                <span className="text-ink">{confirmSnapshot.envKeys.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Integrity Files:</span>
                <span className="text-ink">
                  {Object.keys(confirmSnapshot.integrityManifest ?? {}).length}
                </span>
              </div>
            </div>

            <label className="mt-4 block text-xs text-muted">
              Promotion Notes
              <input
                type="text"
                value={promoteNotes}
                onChange={(e) => setPromoteNotes(e.target.value)}
                placeholder="e.g., Verified release v2.5.0"
                className="dg-input mt-1 w-full rounded-md px-3 py-1.5 text-xs"
              />
            </label>
          </>
        )}
      </ConfirmationDialog>
    </div>
  );
}
