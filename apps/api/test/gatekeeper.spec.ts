import { describe, expect, it } from 'vitest';
import { computeDriftSummary, DriftItem, DriftReportPayload } from '@driftguard/contracts';
import { GatekeeperService } from '../src/gatekeeper/gatekeeper.service';

const makeReport = (items: DriftItem[]): DriftReportPayload => ({
  baselineId: '00000000-0000-4000-8000-000000000001',
  targetId: '00000000-0000-4000-8000-000000000002',
  service: 'payments-api',
  baselineEnv: 'prod',
  targetEnv: 'staging',
  comparedAt: '2026-12-20T00:00:00.000Z',
  summary: computeDriftSummary(items),
  items,
});

describe('GatekeeperService', () => {
  const gatekeeper = new GatekeeperService(
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
  );

  it('returns PASS when there are no critical or warning items', () => {
    const res = gatekeeper.evaluateTolerances(makeReport([]), { maxCriticalAllowed: 0 });
    expect(res.decision).toBe('PASS');
    expect(res.passed).toBe(true);
  });

  it('returns WARN when only warning items exist within policy', () => {
    const report = makeReport([
      {
        category: 'runtime',
        path: 'runtime.nodeVersion',
        severity: 'WARNING',
        baselineValue: '20.11.0',
        targetValue: '20.12.0',
        remediationHint: 'Align node version',
      },
    ]);
    const res = gatekeeper.evaluateTolerances(report, {
      maxCriticalAllowed: 0,
      maxWarningAllowed: 3,
    });
    expect(res.decision).toBe('WARN');
    expect(res.passed).toBe(true);
  });

  it('returns BLOCK when critical count exceeds maxCriticalAllowed', () => {
    const report = makeReport([
      {
        category: 'dependency',
        path: 'dependencies.pip:pandas.version',
        severity: 'CRITICAL',
        baselineValue: '2.2.0',
        targetValue: '1.5.0',
        remediationHint: 'pip install pandas==2.2.0',
      },
    ]);
    const res = gatekeeper.evaluateTolerances(report, { maxCriticalAllowed: 0 });
    expect(res.decision).toBe('BLOCK');
    expect(res.passed).toBe(false);
  });

  it('returns BLOCK when a blocked category has drift even if severity is WARNING', () => {
    const report = makeReport([
      {
        category: 'integrity',
        path: 'integrity.config/extra.conf',
        severity: 'WARNING',
        baselineValue: null,
        targetValue: 'abcd...',
        remediationHint: 'Inspect file',
      },
    ]);
    const res = gatekeeper.evaluateTolerances(report, {
      maxCriticalAllowed: 5,
      blockedCategories: ['integrity'],
    });
    expect(res.decision).toBe('BLOCK');
    expect(res.passed).toBe(false);
    expect(res.reasons.some((r) => r.includes('integrity'))).toBe(true);
  });

  it('enforces requiredApprovals when drift is detected', () => {
    const report = makeReport([
      {
        category: 'config',
        path: 'envKeys.LOG_LEVEL.valueHash',
        severity: 'WARNING',
        baselineValue: 'aaaa...',
        targetValue: 'bbbb...',
        remediationHint: 'Verify key',
      },
    ]);
    const blocked = gatekeeper.evaluateTolerances(report, { requiredApprovals: 2 }, 1);
    expect(blocked.decision).toBe('BLOCK');
    expect(blocked.passed).toBe(false);

    const approved = gatekeeper.evaluateTolerances(report, { requiredApprovals: 2 }, 2);
    expect(approved.passed).toBe(true);
  });
});
