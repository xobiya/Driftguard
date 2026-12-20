'use client';

import { useEffect, useState } from 'react';
import {
  DriftCategory,
  EnvironmentSnapshot,
  GatePolicySchema,
} from '@driftguard/contracts';
import { TableSkeleton } from '@/components/Skeletons';
import { GateBadge } from '@/components/StatusBadge';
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

  if (loading) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-semibold tracking-tight dg-text">
            Baselines & Gate Policies
          </h1>
          <p className="mt-1 text-xs dg-text-muted">
            Managing golden environment baselines and gatekeeper tolerances…
          </p>
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <TableSkeleton rows={6} />
          <TableSkeleton rows={6} />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight dg-text">Baselines & Gate Policies</h1>
          <p className="mt-1 text-xs dg-text-muted">
            Manage golden environment baselines and Zod-validated CI gatekeeper tolerances.
          </p>
        </div>
        {dirty && (
          <div className="flex items-center gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 font-mono text-xs text-amber-700 dark:text-amber-300">
            <span>Unsaved policy changes</span>
            <button
              type="button"
              onClick={() => policies[0] && loadPolicyIntoForm(policies[0])}
              className="focus-ring underline underline-offset-2"
            >
              Discard
            </button>
          </div>
        )}
      </div>

      {statusMsg && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-800 dark:text-emerald-300">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="flex items-center justify-between gap-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-800 dark:text-rose-300">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => {
              setErrorMsg(null);
              void refreshAll();
            }}
            className="focus-ring shrink-0 rounded-lg border border-rose-500/40 px-2.5 py-1 font-medium"
          >
            Retry
          </button>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Gatekeeper Policy Editor */}
        <form onSubmit={handleSavePolicy} className="dg-panel space-y-4 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold dg-text">Gatekeeper Policy Editor</h2>
            <span className="font-mono text-[11px] dg-text-muted">Zod Validated</span>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <label className="block text-xs dg-text-muted">
              Max Critical
              <input
                type="number"
                value={maxCritical}
                onChange={(e) => {
                  setMaxCritical(Number(e.target.value));
                  setDirty(true);
                }}
                className="dg-input mt-1 w-full rounded-lg px-3 py-1.5 font-mono text-sm tabular-nums focus:border-emerald-500 focus:outline-none"
              />
              {zodFieldErrors.maxCriticalAllowed && (
                <span className="mt-1 block text-[11px] text-rose-600 dark:text-rose-400">
                  {zodFieldErrors.maxCriticalAllowed}
                </span>
              )}
            </label>

            <label className="block text-xs dg-text-muted">
              Max Warning
              <input
                type="number"
                value={maxWarning}
                onChange={(e) => {
                  setMaxWarning(Number(e.target.value));
                  setDirty(true);
                }}
                className="dg-input mt-1 w-full rounded-lg px-3 py-1.5 font-mono text-sm tabular-nums focus:border-emerald-500 focus:outline-none"
              />
              {zodFieldErrors.maxWarningAllowed && (
                <span className="mt-1 block text-[11px] text-rose-600 dark:text-rose-400">
                  {zodFieldErrors.maxWarningAllowed}
                </span>
              )}
            </label>

            <label className="block text-xs dg-text-muted">
              Approvals
              <input
                type="number"
                value={requiredApprovals}
                onChange={(e) => {
                  setRequiredApprovals(Number(e.target.value));
                  setDirty(true);
                }}
                className="dg-input mt-1 w-full rounded-lg px-3 py-1.5 font-mono text-sm tabular-nums focus:border-emerald-500 focus:outline-none"
              />
              {zodFieldErrors.requiredApprovals && (
                <span className="mt-1 block text-[11px] text-rose-600 dark:text-rose-400">
                  {zodFieldErrors.requiredApprovals}
                </span>
              )}
            </label>
          </div>

          <div>
            <span className="text-xs dg-text-muted">Blocked Categories (auto-BLOCK)</span>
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
                        ? 'bg-rose-500/15 text-rose-700 ring-1 ring-rose-500/40 dark:text-rose-400'
                        : 'border dg-hairline dg-text-muted dg-row-hover hover:dg-text'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="block text-xs dg-text-muted">
            Env Key Ignore Globs
            <input
              type="text"
              value={envIgnoreText}
              onChange={(e) => {
                setEnvIgnoreText(e.target.value);
                setDirty(true);
              }}
              className="dg-input mt-1 w-full rounded-lg px-3 py-1.5 font-mono text-xs focus:border-emerald-500 focus:outline-none"
            />
          </label>

          <label className="block text-xs dg-text-muted">
            File Integrity Ignore Globs
            <input
              type="text"
              value={fileIgnoreText}
              onChange={(e) => {
                setFileIgnoreText(e.target.value);
                setDirty(true);
              }}
              className="dg-input mt-1 w-full rounded-lg px-3 py-1.5 font-mono text-xs focus:border-emerald-500 focus:outline-none"
            />
          </label>

          <button
            type="submit"
            disabled={!activePolicyId}
            className="w-full rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
          >
            Save Policy
          </button>
        </form>

        {/* Baseline Cards */}
        <div className="dg-panel space-y-4 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold dg-text">Snapshots & Golden Baselines</h2>
            <span className="font-mono text-[11px] dg-text-muted tabular-nums">
              {snapshots.length} snapshot(s)
            </span>
          </div>

          <div className="max-h-96 space-y-2.5 overflow-y-auto pr-1">
            {snapshots.map((snap) => {
              const isGolden = baselines.some((b) => b.isActive && b.snapshotId === snap.id);
              return (
                <div
                  key={snap.id}
                  className="flex items-center justify-between rounded-lg border dg-hairline p-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-mono text-xs font-semibold dg-text">
                        {snap.sourceLabel}
                      </span>
                      {isGolden && <GateBadge status="PASS" />}
                    </div>
                    <p className="mt-1 font-mono text-[11px] dg-text-muted tabular-nums">
                      {snap.service}/{snap.environment} · {snap.dependencies.length} deps ·{' '}
                      {Object.keys(snap.integrityManifest ?? {}).length} files
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isGolden}
                    onClick={() => setConfirmSnapshot(snap)}
                    className="ml-3 shrink-0 rounded-lg border dg-hairline px-3 py-1.5 text-xs font-medium dg-text transition hover:border-emerald-500/50 hover:text-emerald-600 dark:hover:text-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {isGolden ? 'Golden' : 'Promote'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Promote Confirmation Modal */}
      {confirmSnapshot && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm Golden Baseline Promotion"
        >
          <div className="dg-modal w-full max-w-md rounded-xl p-6 shadow-2xl">
            <h3 className="text-base font-semibold dg-text">Promote to Golden Baseline?</h3>
            <p className="mt-2 text-xs dg-text-muted">
              All future CI gate evaluations for{' '}
              <span className="font-mono dg-text">
                {confirmSnapshot.service}/{confirmSnapshot.environment}
              </span>{' '}
              will compare against this snapshot.
            </p>

            <div className="dg-elevated mt-4 space-y-1.5 p-3 font-mono text-xs">
              <div className="flex justify-between">
                <span className="dg-text-muted">Source Label:</span>
                <span className="dg-text">{confirmSnapshot.sourceLabel}</span>
              </div>
              <div className="flex justify-between">
                <span className="dg-text-muted">Containers:</span>
                <span>{confirmSnapshot.containers.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="dg-text-muted">Env Keys (hashed):</span>
                <span>{confirmSnapshot.envKeys.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="dg-text-muted">Integrity Files:</span>
                <span>{Object.keys(confirmSnapshot.integrityManifest ?? {}).length}</span>
              </div>
            </div>

            <label className="mt-4 block text-xs dg-text-muted">
              Promotion Notes
              <input
                type="text"
                value={promoteNotes}
                onChange={(e) => setPromoteNotes(e.target.value)}
                placeholder="e.g., Verified release v2.5.0"
                className="dg-input mt-1 w-full rounded-lg px-3 py-1.5 text-xs focus:border-emerald-500 focus:outline-none"
              />
            </label>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmSnapshot(null)}
                className="rounded-lg border dg-hairline px-3.5 py-1.5 text-xs dg-text-secondary dg-row-hover"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={promoting}
                onClick={() => void handleConfirmPromote()}
                className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                {promoting ? 'Promoting...' : 'Confirm Promotion'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
