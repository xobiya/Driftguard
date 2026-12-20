'use client';

import { useMemo, useState } from 'react';
import { TableSkeleton } from '@/components/Skeletons';
import { CopyButton } from '@/components/StatusBadge';
import { useDrift } from '@/context/DriftContext';

export default function AuditPage() {
  const { auditLogs, loading } = useDrift();
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return auditLogs;
    return auditLogs.filter(
      (log) =>
        log.action.toLowerCase().includes(q) ||
        log.actor.toLowerCase().includes(q) ||
        log.role.toLowerCase().includes(q) ||
        log.entityType.toLowerCase().includes(q),
    );
  }, [auditLogs, query]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight dg-text">Audit Log</h1>
          <p className="mt-1 text-xs dg-text-muted">
            Immutable trail of snapshot ingestions, baseline promotions, gate evaluations, and
            policy edits.
          </p>
        </div>

        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter by action, actor, or role..."
          className="dg-input w-full max-w-xs rounded-xl px-3 py-1.5 text-xs focus:border-[#E8431C] focus:outline-none"
        />
      </div>

      {loading ? (
        <TableSkeleton rows={5} />
      ) : (
        <div className="dg-panel overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="dg-table-head border-b dg-hairline text-[11px] font-semibold uppercase tracking-wider">
                <tr>
                  <th className="px-5 py-2.5">Timestamp</th>
                  <th className="px-4 py-2.5">Action</th>
                  <th className="px-4 py-2.5">Actor</th>
                  <th className="px-4 py-2.5">Role</th>
                  <th className="px-4 py-2.5">Entity</th>
                  <th className="px-5 py-2.5 text-right">Metadata</th>
                </tr>
              </thead>
              <tbody className="divide-y dg-hairline">
                {filtered.map((log) => (
                  <tr key={log.id} className="dg-row-hover">
                    <td className="px-5 py-3 font-mono text-xs dg-text-muted tabular-nums">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-medium text-emerald-600 dark:text-[#10B981]">
                      {log.action}
                    </td>
                    <td className="px-4 py-3 text-xs dg-text">{log.actor}</td>
                    <td className="px-4 py-3 font-mono text-xs dg-text-muted">{log.role}</td>
                    <td className="px-4 py-3 font-mono text-xs dg-text-secondary">
                      {log.entityType}:{log.entityId.slice(0, 8)}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <CopyButton value={JSON.stringify(log.metadata)} label="JSON" />
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-5 py-8 text-center text-xs dg-text-muted">
                      No matching audit entries.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
