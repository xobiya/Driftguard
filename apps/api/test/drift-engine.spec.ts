import { describe, expect, it } from 'vitest';
import { EnvironmentSnapshot } from '@driftguard/contracts';
import { DriftEngineService } from '../src/drift-engine/drift-engine.service';
import { generateDirectoryManifest } from '../../collector/src/collector';
import * as path from 'path';
import * as os from 'os';

const makeSnapshot = (overrides: Partial<EnvironmentSnapshot> = {}): EnvironmentSnapshot => ({
  id: '00000000-0000-4000-8000-000000000010',
  service: 'core-api',
  environment: 'prod',
  capturedAt: '2026-12-20T00:00:00.000Z',
  sourceLabel: 'baseline',
  containers: [],
  envKeys: [],
  dependencies: [],
  runtime: { os: 'Linux', kernel: '5.15.0', nodeVersion: '18.2.0' },
  integrityManifest: {},
  ignorePatterns: [],
  ...overrides,
});

describe('DriftEngineService', () => {
  const engine = new DriftEngineService();

  it('flags OS mismatch as CRITICAL and Node version mismatch as WARNING (notebook test_runtime_drift)', () => {
    const base = makeSnapshot({ runtime: { os: 'Linux', kernel: '5.0', nodeVersion: '18.2.0' } });
    const target = makeSnapshot({
      environment: 'dev',
      sourceLabel: 'dev-station',
      runtime: { os: 'Windows', kernel: '10.0', nodeVersion: '19.0.0' },
    });

    const report = engine.computeDrift(base, target);
    const severities = report.items.map((item) => item.severity);
    expect(severities).toContain('CRITICAL');
    expect(severities).toContain('WARNING');
    expect(report.summary.byCategory.runtime).toBeGreaterThanOrEqual(2);
  });

  it('differentiates major vs minor/variant container tag drift', () => {
    const base = makeSnapshot({
      containers: [
        {
          name: 'api',
          image: 'node',
          tag: '18.2.0-alpine',
          status: 'running',
          ports: ['80:80'],
          restartPolicy: 'always',
          cpuLimit: '1.0',
          memoryLimit: '1Gi',
          labels: {},
        },
      ],
    });
    const targetMinor = makeSnapshot({
      containers: [{ ...base.containers[0], tag: '18.5.0-alpine' }],
    });
    const targetMajor = makeSnapshot({
      containers: [{ ...base.containers[0], tag: '20.1.0-alpine' }],
    });
    const targetDigest = makeSnapshot({
      containers: [{ ...base.containers[0], tag: 'sha256:deadbeef' }],
    });

    expect(engine.computeDrift(base, targetMinor).items[0].severity).toBe('WARNING');
    expect(engine.computeDrift(base, targetMajor).items[0].severity).toBe('CRITICAL');
    expect(engine.computeDrift(base, targetDigest).items[0].severity).toBe('WARNING');
  });

  it('treats file integrity findings as first-class drift items and respects glob ignore patterns', () => {
    const hashA = 'a'.repeat(64);
    const hashB = 'b'.repeat(64);
    const hashC = 'c'.repeat(64);

    const base = makeSnapshot({
      integrityManifest: {
        'config/app.conf': hashA,
        'bin/run.sh': hashB,
        'logs/runtime.log': hashA,
      },
    });
    const target = makeSnapshot({
      integrityManifest: {
        'config/app.conf': hashC, // mutated -> CRITICAL
        // bin/run.sh deleted -> CRITICAL
        'config/extra.conf': hashA, // added -> WARNING
        'logs/runtime.log': hashC, // ignored via *.log
      },
    });

    const report = engine.computeDrift(base, target, {
      fileIgnorePatterns: ['*.log'],
    });

    expect(report.summary.byCategory.integrity).toBe(3);
    expect(report.items.some((i) => i.path === 'integrity.logs/runtime.log')).toBe(false);
    expect(report.items.find((i) => i.path === 'integrity.config/app.conf')?.severity).toBe(
      'CRITICAL',
    );
    expect(report.items.find((i) => i.path === 'integrity.bin/run.sh')?.severity).toBe('CRITICAL');
    expect(report.items.find((i) => i.path === 'integrity.config/extra.conf')?.severity).toBe(
      'WARNING',
    );
  });

  it('ignores env keys matching glob rules while keeping hash mismatches flagged', () => {
    const hashA = 'a'.repeat(64);
    const hashB = 'b'.repeat(64);
    const base = makeSnapshot({
      envKeys: [
        { key: 'DATABASE_URL', isSet: true, valueHash: hashA },
        { key: 'DEBUG_FLAG', isSet: true, valueHash: hashA },
      ],
    });
    const target = makeSnapshot({
      envKeys: [
        { key: 'DATABASE_URL', isSet: true, valueHash: hashB },
        // DEBUG_FLAG missing, but ignored
      ],
    });

    const report = engine.computeDrift(base, target, {
      envIgnorePatterns: ['DEBUG_*'],
    });
    expect(report.items).toHaveLength(1);
    expect(report.items[0].category).toBe('config');
    expect(report.items[0].path).toBe('envKeys.DATABASE_URL.valueHash');
    expect(report.items[0].severity).toBe('WARNING');
  });

  it('returns empty manifest for non-existent folder (notebook test_integrity_monitor_error_handling)', () => {
    const nonExistent = path.join(os.tmpdir(), 'driftguard-does-not-exist-xyz-999');
    expect(generateDirectoryManifest(nonExistent)).toEqual({});
  });
});
