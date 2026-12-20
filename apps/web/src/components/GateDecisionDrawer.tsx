'use client';

import { useEffect, useRef } from 'react';
import { useDrift } from '@/context/DriftContext';
import { CopyButton, GateBadge } from './StatusBadge';

export function GateDecisionDrawer() {
  const { gateDrawerOpen, setGateDrawerOpen, latestEvaluation, policies, service, environment } =
    useDrift();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!gateDrawerOpen) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setGateDrawerOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [gateDrawerOpen, setGateDrawerOpen]);

  if (!gateDrawerOpen || !latestEvaluation) return null;

  const activePolicy = policies[0];
  const maxCrit = activePolicy?.maxCriticalAllowed ?? 0;
  const maxWarn = activePolicy?.maxWarningAllowed ?? 3;
  const blockedCats = activePolicy?.blockedCategories ?? ['integrity'];

  const ruleChecks = [
    {
      label: `Critical drift count <= ${maxCrit}`,
      actual: `${latestEvaluation.summary.CRITICAL} critical`,
      passed: latestEvaluation.summary.CRITICAL <= maxCrit,
    },
    {
      label: `Warning drift count <= ${maxWarn}`,
      actual: `${latestEvaluation.summary.WARNING} warning`,
      passed: latestEvaluation.summary.WARNING <= maxWarn,
    },
    ...blockedCats.map((cat) => {
      const count = latestEvaluation.summary.byCategory[cat] ?? 0;
      return {
        label: `Blocked category '${cat}' == 0`,
        actual: `${count} item(s)`,
        passed: count === 0,
      };
    }),
  ];

  const ciSnippet = [
    `# DriftGuard CI Gate Summary (${service}/${environment})`,
    `DRIFTGUARD_DECISION=${latestEvaluation.decision}`,
    `DRIFTGUARD_PASSED=${latestEvaluation.passed}`,
    `DRIFTGUARD_CRITICAL=${latestEvaluation.summary.CRITICAL}`,
    `DRIFTGUARD_WARNING=${latestEvaluation.summary.WARNING}`,
    `DRIFTGUARD_INTEGRITY=${latestEvaluation.summary.byCategory.integrity}`,
    `# Message: ${latestEvaluation.message}`,
  ].join('\n');

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/65"
      role="dialog"
      aria-modal="true"
      aria-label="Gate Evaluation Decision"
      onClick={() => setGateDrawerOpen(false)}
    >
      <div
        className="dg-modal flex h-full w-full max-w-lg flex-col border-l p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b dg-hairline pb-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-base font-semibold dg-text">Gate Decision</h2>
              <GateBadge status={latestEvaluation.decision} />
            </div>
            <p className="mt-1 font-mono text-xs dg-text-muted">
              Policy: {latestEvaluation.policyName ?? 'prod-strict'} ·{' '}
              <span className="tabular-nums">
                {new Date(latestEvaluation.evaluatedAt).toLocaleString()}
              </span>
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={() => setGateDrawerOpen(false)}
            className="focus-ring rounded-lg border dg-hairline px-2.5 py-1 text-xs dg-text-muted dg-row-hover hover:dg-text"
          >
            Esc
          </button>
        </div>

        <div className="mt-5 flex-1 space-y-6 overflow-y-auto pr-1">
          <div className="dg-elevated p-4">
            <p className="text-xs font-medium uppercase tracking-wider dg-text-muted">Verdict</p>
            <p className="mt-1.5 text-sm dg-text">{latestEvaluation.message}</p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider dg-text-muted">
              Rule Evaluations
            </h3>
            <div className="mt-2.5 space-y-2">
              {ruleChecks.map((rule) => (
                <div
                  key={rule.label}
                  className="flex items-center justify-between rounded-lg border dg-hairline px-3.5 py-2.5"
                >
                  <div>
                    <p className="text-xs font-medium dg-text">{rule.label}</p>
                    <p className="font-mono text-[11px] dg-text-muted tabular-nums">
                      Observed: {rule.actual}
                    </p>
                  </div>
                  <span
                    className={`rounded px-2 py-0.5 font-mono text-[11px] font-semibold ${
                      rule.passed
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                        : 'bg-rose-500/15 text-rose-700 dark:text-rose-400'
                    }`}
                  >
                    {rule.passed ? 'PASS' : 'FAIL'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {latestEvaluation.reasons.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                Blocking / Warning Reasons
              </h3>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-rose-700 dark:text-rose-200">
                {latestEvaluation.reasons.map((reason, idx) => (
                  <li key={idx}>{reason}</li>
                ))}
              </ul>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider dg-text-muted">
                CI/CD Summary Snippet
              </h3>
              <CopyButton value={ciSnippet} label="Copy snippet" />
            </div>
            <pre className="dg-code mt-2 overflow-x-auto rounded-lg p-3 font-mono text-[11px] leading-relaxed">
              {ciSnippet}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
