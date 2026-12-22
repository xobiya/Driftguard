'use client';

import { useEffect, useRef } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { CheckCircle2, X, XCircle } from 'lucide-react';
import { useDrift } from '@/context/DriftContext';
import { CopyButton, GateBadge } from './StatusBadge';
import { formatDateTime } from '@/lib/format';

export function GateDecisionDrawer() {
  const { gateDrawerOpen, setGateDrawerOpen, latestEvaluation, policies, service, environment } =
    useDrift();
  const closeRef = useRef<HTMLButtonElement>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (!gateDrawerOpen) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setGateDrawerOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [gateDrawerOpen, setGateDrawerOpen]);

  const activePolicy = policies[0];
  const maxCrit = activePolicy?.maxCriticalAllowed ?? 0;
  const maxWarn = activePolicy?.maxWarningAllowed ?? 3;
  const blockedCats = activePolicy?.blockedCategories ?? ['integrity'];

  const ruleChecks = latestEvaluation
    ? [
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
      ]
    : [];

  const ciSnippet = latestEvaluation
    ? [
        `# DriftGuard CI Gate Summary (${service}/${environment})`,
        `DRIFTGUARD_DECISION=${latestEvaluation.decision}`,
        `DRIFTGUARD_PASSED=${latestEvaluation.passed}`,
        `DRIFTGUARD_CRITICAL=${latestEvaluation.summary.CRITICAL}`,
        `DRIFTGUARD_WARNING=${latestEvaluation.summary.WARNING}`,
        `DRIFTGUARD_INTEGRITY=${latestEvaluation.summary.byCategory.integrity}`,
        `# Message: ${latestEvaluation.message}`,
      ].join('\n')
    : '';

  return (
    <AnimatePresence>
      {gateDrawerOpen && latestEvaluation && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reducedMotion ? 0 : 0.14 }}
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/70"
          role="dialog"
          aria-modal="true"
          aria-label="Gate Evaluation Decision"
          onClick={() => setGateDrawerOpen(false)}
        >
          <motion.div
            initial={reducedMotion ? false : { x: 340 }}
            animate={{ x: 0 }}
            exit={reducedMotion ? undefined : { x: 340 }}
            transition={{ duration: reducedMotion ? 0 : 0.2 }}
            className="dg-modal flex h-full w-full max-w-lg flex-col rounded-none border-l"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-hairline p-5">
              <div>
                <div className="flex items-center gap-2.5">
                  <h2 className="text-base font-semibold text-ink">Gate Decision</h2>
                  <GateBadge status={latestEvaluation.decision} />
                </div>
                <p className="mt-1 font-mono text-[11px] text-muted">
                  Policy: {latestEvaluation.policyName ?? 'prod-strict'} ·{' '}
                  <time dateTime={latestEvaluation.evaluatedAt}>
                    {formatDateTime(latestEvaluation.evaluatedAt)}
                  </time>
                </p>
              </div>
              <button
                ref={closeRef}
                type="button"
                onClick={() => setGateDrawerOpen(false)}
                aria-label="Close gate decision drawer"
                className="focus-ring rounded-md border border-hairline p-1.5 text-muted hover:bg-hover hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-6 overflow-y-auto p-5">
              <div className="dg-elevated p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                  Verdict
                </p>
                <p className="mt-1.5 text-[13px] text-ink">{latestEvaluation.message}</p>
              </div>

              <div>
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                  Rule Evaluations
                </h3>
                <div className="mt-2.5 space-y-2">
                  {ruleChecks.map((rule) => (
                    <div
                      key={rule.label}
                      className="flex items-center justify-between gap-3 rounded-md border border-hairline bg-elevated/50 px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="text-[13px] font-medium text-ink">{rule.label}</p>
                        <p className="mt-0.5 font-mono text-[11px] text-muted tabular-nums">
                          Observed: {rule.actual}
                        </p>
                      </div>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1 rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${
                          rule.passed
                            ? 'border-[var(--status-healthy-border)] bg-[var(--status-healthy-bg)] text-[var(--status-healthy-text)]'
                            : 'border-[var(--status-critical-border)] bg-[var(--status-critical-bg)] text-[var(--status-critical-text)]'
                        }`}
                      >
                        {rule.passed ? (
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        ) : (
                          <XCircle className="h-3 w-3" aria-hidden="true" />
                        )}
                        {rule.passed ? 'PASS' : 'FAIL'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {latestEvaluation.reasons.length > 0 && (
                <div>
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--status-critical-text)]">
                    Blocking / Warning Reasons
                  </h3>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-[var(--status-critical-text)]">
                    {latestEvaluation.reasons.map((reason, idx) => (
                      <li key={idx}>{reason}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                    CI/CD Summary Snippet
                  </h3>
                  <CopyButton value={ciSnippet} label="Copy snippet" />
                </div>
                <pre className="dg-code mt-2 overflow-x-auto rounded-md p-3 font-mono text-[11px] leading-relaxed">
                  {ciSnippet}
                </pre>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
