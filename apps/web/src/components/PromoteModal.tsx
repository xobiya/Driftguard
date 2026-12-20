'use client';

import { useDashboard } from '@/lib/dashboard-store';
import { fixtureFor } from '@/lib/mock-fixtures';

export function PromoteModal() {
  const d = useDashboard();
  if (!d.promoteTarget) return null;

  const fixture = fixtureFor(d.scenario);
  const target = d.promoteTarget === fixture.target.id ? fixture.target : fixture.baseline;
  const impact = d.promoteTarget === fixture.target.id ? fixture.report.summary : null;

  return (
    <div className="fixed inset-0 z-[66] flex items-center justify-center bg-slate-950/65 p-4" role="dialog" aria-modal="true" aria-label="Promote to golden baseline">
      <div className="w-full max-w-md rounded-xl border border-hairline bg-panel-raised p-5 shadow-panel">
        <h2 className="text-base font-semibold text-ink">Promote to Golden Baseline?</h2>
        <p className="mt-1 text-sm text-muted">Review the impact before changing the reference snapshot.</p>

        <div className="mt-4 space-y-2 rounded-lg border border-hairline bg-panel p-3 text-xs">
          <div className="flex justify-between gap-3">
            <span className="text-muted">Snapshot</span>
            <span className="truncate font-mono text-ink">{target.sourceLabel}</span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-muted">Environment</span>
            <span className="font-mono text-ink">{target.environment}</span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-muted">Containers</span>
            <span className="num text-ink">{target.containers.length}</span>
          </div>
          {impact && (
            <div className="flex justify-between gap-3">
              <span className="text-muted">Drift impact</span>
              <span className="num text-ink">
                {impact.CRITICAL}C · {impact.WARNING}W · {impact.INFO}I
              </span>
            </div>
          )}
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={() => d.setPromoteTarget(null)} className="focus-ring rounded-lg border border-hairline px-3 py-2 text-xs text-muted hover:text-ink">
            Cancel
          </button>
          <button type="button" onClick={d.promote} disabled={d.promoting} className="focus-ring rounded-lg bg-emerald-500 px-3 py-2 text-xs font-semibold text-emerald-950 hover:bg-emerald-400 disabled:opacity-60">
            {d.promoting ? 'Promoting…' : 'Confirm promotion'}
          </button>
        </div>
      </div>
    </div>
  );
}
