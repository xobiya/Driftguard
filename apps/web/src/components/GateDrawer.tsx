'use client';

import { useDashboard } from '@/lib/dashboard-store';
import { GateBadge } from './StatusBadge';
import { CopyButton } from './CopyButton';

export function GateDrawer() {
  const d = useDashboard();
  if (!d.gateOpen) return null;

  const e = d.evaluation;
  const snippet = e
    ? [
        `DRIFTGUARD_GATE=${e.decision}`,
        `DRIFTGUARD_PASSED=${e.passed}`,
        `DRIFTGUARD_POLICY=${e.policyName ?? 'default'}`,
        `DRIFTGUARD_CRITICAL=${e.summary.CRITICAL}`,
        `DRIFTGUARD_WARNING=${e.summary.WARNING}`,
        `DRIFTGUARD_INTEGRITY=${e.reasons.some((r) => r.startsWith('BLOCK') && r.includes('integrity')) ? 'BREACH' : 'OK'}`,
      ].join('\n')
    : '';

  return (
    <div className="fixed inset-0 z-[65] flex justify-end bg-slate-950/60" role="dialog" aria-modal="true" aria-label="Gate decision">
      <button type="button" className="flex-1 cursor-default" aria-label="Close gate drawer" onClick={() => d.setGateOpen(false)} />
      <div className="h-full w-full max-w-lg overflow-auto border-l border-hairline bg-panel shadow-panel">
        <div className="sticky top-0 flex items-center justify-between border-b border-hairline bg-panel/95 px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-ink">Gate Decision</h2>
            <p className="font-mono text-[11px] text-muted">policy: {e?.policyName ?? '—'}</p>
          </div>
          <button type="button" onClick={() => d.setGateOpen(false)} className="focus-ring rounded px-2 py-1 text-muted hover:text-ink" aria-label="Close">
            ✕
          </button>
        </div>

        <div className="space-y-5 p-5">
          {!e ? (
            <p className="text-sm text-muted">No evaluation yet.</p>
          ) : (
            <>
              <div className="rounded-xl border border-hairline bg-panel-raised p-4">
                <div className="flex items-center justify-between">
                  <GateBadge status={e.decision} />
                  <span className="font-mono text-[11px] text-muted num">{e.evaluatedAt}</span>
                </div>
                <p className="mt-3 text-sm text-ink">{e.message}</p>
              </div>

              <section>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">Rule checks</h3>
                <ul className="space-y-2">
                  {e.reasons.map((reason, i) => {
                    const tone = reason.startsWith('PASS')
                      ? 'border-emerald-400/25 bg-emerald-400/5 text-emerald-200'
                      : reason.startsWith('BLOCK')
                        ? 'border-rose-400/25 bg-rose-400/5 text-rose-200'
                        : 'border-amber-400/25 bg-amber-400/5 text-amber-200';
                    return (
                      <li key={i} className={`rounded-lg border px-3 py-2 font-mono text-[11px] ${tone}`}>
                        {reason}
                      </li>
                    );
                  })}
                </ul>
              </section>

              {!e.passed && (
                <section className="rounded-lg border border-rose-400/25 bg-rose-400/5 p-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-rose-200">Blocking reasons</h3>
                  <p className="mt-1 text-xs text-rose-100/80">
                    Promotion is disabled until critical drift and integrity breaches are resolved or an approved baseline update is recorded.
                  </p>
                </section>
              )}

              <section>
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">CI/CD summary</h3>
                  <CopyButton value={snippet} label="Copy snippet" />
                </div>
                <pre className="overflow-auto rounded-lg border border-hairline bg-surface p-3 font-mono text-[11px] leading-relaxed text-ink">
                  {snippet}
                </pre>
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
