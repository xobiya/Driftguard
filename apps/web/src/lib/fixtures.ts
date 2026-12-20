import type {
  DemoScenario,
  DriftReportPayload,
  EnvironmentSnapshot,
  GateEvaluationResult,
} from '@driftguard/contracts';
import type {
  AuditLogRecord,
  BaselineRecord,
  DemoSimulationResponse,
  GatePolicyRecord,
  ReportRecord,
} from './api';

export const SEEDED_BASELINE: EnvironmentSnapshot = {
  id: '00000000-0000-4000-8000-000000000001',
  service: 'payments-api',
  environment: 'prod',
  capturedAt: '2026-12-19T08:00:00.000Z',
  sourceLabel: 'prod-golden-v2.4.1',
  containers: [
    {
      name: 'web-api',
      image: 'ghcr.io/acme/payments-api',
      imageDigest: 'sha256:' + 'a'.repeat(64),
      tag: '20.11.0-alpine',
      status: 'running',
      ports: ['8080:8080'],
      restartPolicy: 'always',
      cpuLimit: '1.0',
      memoryLimit: '2Gi',
      labels: { app: 'payments-api', tier: 'backend' },
    },
    {
      name: 'redis',
      image: 'redis',
      imageDigest: 'sha256:' + 'b'.repeat(64),
      tag: '7.2.4-alpine',
      status: 'running',
      ports: ['6379:6379'],
      restartPolicy: 'always',
      cpuLimit: '0.5',
      memoryLimit: '1Gi',
      labels: { app: 'payments-api', tier: 'cache' },
    },
  ],
  envKeys: [
    { key: 'PORT', isSet: true, valueHash: 'e7f6c011776e8db7cd330b54174fd76f7d0216b612387a5ffcfb81e6f0919683' },
    { key: 'DATABASE_URL', isSet: true, valueHash: 'bac219b2ab67e697e72aa980752fb1847ab52d452121b7242e4e7daf99de00df' },
    { key: 'REDIS_URL', isSet: true, valueHash: '2fd024c82344449419702b99f618a9f52769e9fef4ac01d14c91bd1d80424058' },
    { key: 'STRIPE_SECRET_KEY', isSet: true, valueHash: '194010c936dd4b269d5d00dcfd01c2ca9e518fa41e868a55987bf85c5aa2d3b6' },
  ],
  dependencies: [
    { ecosystem: 'npm', name: '@nestjs/core', version: '10.4.7', isDev: false },
    { ecosystem: 'npm', name: 'zod', version: '3.23.8', isDev: false },
    { ecosystem: 'pip', name: 'pandas', version: '2.2.0', isDev: false },
  ],
  runtime: {
    os: 'Linux',
    kernel: '6.8.0-generic',
    nodeVersion: '20.11.0',
    pythonVersion: '3.12.2',
    dockerVersion: '27.1.0',
  },
  integrityManifest: {
    'config/nginx.conf': '1111aaaa2222bbbb3333cccc4444dddd5555eeee6666ffff7777aaaa8888bbbb',
    'config/security-policy.json': '9999aaaa8888bbbb7777cccc6666dddd5555eeee4444ffff3333aaaa2222bbbb',
    'bin/entrypoint.sh': 'abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890',
  },
  ignorePatterns: ['.git/**', '__pycache__/**', 'node_modules/**'],
};

const SEEDED_TIMESTAMP = '2026-12-20T08:31:12.000Z';

export function buildSeededSimulation(scenario: DemoScenario): DemoSimulationResponse {
  const now = SEEDED_TIMESTAMP;
  if (scenario === 'PASS') {
    const report: DriftReportPayload = {
      baselineId: SEEDED_BASELINE.id,
      targetId: '00000000-0000-4000-8000-000000000101',
      service: 'payments-api',
      baselineEnv: 'prod',
      targetEnv: 'staging',
      comparedAt: now,
      summary: {
        CRITICAL: 0,
        WARNING: 0,
        INFO: 0,
        total: 0,
        byCategory: { runtime: 0, container: 0, dependency: 0, config: 0, integrity: 0 },
      },
      items: [],
    };
    return {
      scenario,
      mutatedProductionBaseline: false,
      baseline: SEEDED_BASELINE,
      target: { ...SEEDED_BASELINE, id: report.targetId, environment: 'staging', sourceLabel: 'demo-fixture-pass' },
      report,
      evaluation: {
        decision: 'PASS',
        passed: true,
        message: 'GATE PASSED: Target matches baseline tolerance policy.',
        reasons: [],
        policyName: 'prod-strict-simulation',
        evaluatedAt: now,
        summary: report.summary,
      },
    };
  }

  if (scenario === 'WARN') {
    const items: DriftReportPayload['items'] = [
      {
        category: 'container',
        path: 'containers.web-api.tag',
        severity: 'WARNING',
        baselineValue: '20.11.0-alpine',
        targetValue: '20.14.0-alpine',
        remediationHint: "Align container image tag for 'web-api'. Expected: 20.11.0-alpine, Found: 20.14.0-alpine.",
      },
      {
        category: 'dependency',
        path: 'dependencies.npm:zod.version',
        severity: 'WARNING',
        baselineValue: '3.23.8',
        targetValue: '3.24.1',
        remediationHint: 'npm install zod@3.23.8',
      },
      {
        category: 'runtime',
        path: 'runtime.nodeVersion',
        severity: 'WARNING',
        baselineValue: '20.11.0',
        targetValue: '20.14.0',
        remediationHint: "Synchronize Node.js runtime version to '20.11.0' to prevent runtime drift.",
      },
      {
        category: 'config',
        path: 'envKeys.LOG_LEVEL',
        severity: 'INFO',
        baselineValue: null,
        targetValue: 'isSet=true',
        remediationHint: "Document newly introduced environment key 'LOG_LEVEL' in the baseline manifest.",
      },
    ];
    const summary = {
      CRITICAL: 0,
      WARNING: 3,
      INFO: 1,
      total: 4,
      byCategory: { runtime: 1, container: 1, dependency: 1, config: 1, integrity: 0 },
    };
    const report: DriftReportPayload = {
      baselineId: SEEDED_BASELINE.id,
      targetId: '00000000-0000-4000-8000-000000000102',
      service: 'payments-api',
      baselineEnv: 'prod',
      targetEnv: 'staging',
      comparedAt: now,
      summary,
      items,
    };
    return {
      scenario,
      mutatedProductionBaseline: false,
      baseline: SEEDED_BASELINE,
      target: { ...SEEDED_BASELINE, id: report.targetId, environment: 'staging', sourceLabel: 'demo-fixture-warn' },
      report,
      evaluation: {
        decision: 'WARN',
        passed: true,
        message: 'GATE WARN: Found 3 WARNING drift item(s) within tolerance.',
        reasons: [],
        policyName: 'prod-strict-simulation',
        evaluatedAt: now,
        summary,
      },
    };
  }

  const blockItems: DriftReportPayload['items'] = [
    {
      category: 'integrity',
      path: 'integrity.config/nginx.conf',
      severity: 'CRITICAL',
      baselineValue: '1111aaaa2222...',
      targetValue: 'deadbeef9999...',
      remediationHint: "SHA-256 mismatch on 'config/nginx.conf'. Rebuild from signed source and investigate tampering.",
    },
    {
      category: 'integrity',
      path: 'integrity.bin/entrypoint.sh',
      severity: 'CRITICAL',
      baselineValue: 'abcdef123456...',
      targetValue: null,
      remediationHint: "Restore missing integrity-tracked file 'bin/entrypoint.sh' from the verified release artifact.",
    },
    {
      category: 'container',
      path: 'containers.redis',
      severity: 'CRITICAL',
      baselineValue: 'redis:7.2.4-alpine',
      targetValue: null,
      remediationHint: "Deploy missing container 'redis' using image 'redis:7.2.4-alpine'.",
    },
    {
      category: 'config',
      path: 'envKeys.DATABASE_URL',
      severity: 'CRITICAL',
      baselineValue: 'isSet=true',
      targetValue: null,
      remediationHint: "Supply missing configuration key 'DATABASE_URL' via secret manager or deployment manifest.",
    },
    {
      category: 'dependency',
      path: 'dependencies.pip:pandas.version',
      severity: 'CRITICAL',
      baselineValue: '2.2.0',
      targetValue: '1.5.3',
      remediationHint: 'pip install pandas==2.2.0',
    },
    {
      category: 'runtime',
      path: 'runtime.nodeVersion',
      severity: 'WARNING',
      baselineValue: '20.11.0',
      targetValue: '22.0.0',
      remediationHint: "Synchronize Node.js runtime version to '20.11.0' to prevent runtime drift.",
    },
    {
      category: 'integrity',
      path: 'integrity.config/extra-debug.conf',
      severity: 'WARNING',
      baselineValue: null,
      targetValue: 'f00dbabe1234...',
      remediationHint: "Inspect unexpected file 'config/extra-debug.conf' added to the integrity-monitored directory.",
    },
  ];
  const blockSummary = {
    CRITICAL: 5,
    WARNING: 2,
    INFO: 0,
    total: 7,
    byCategory: { runtime: 1, container: 1, dependency: 1, config: 1, integrity: 3 },
  };
  const blockReport: DriftReportPayload = {
    baselineId: SEEDED_BASELINE.id,
    targetId: '00000000-0000-4000-8000-000000000103',
    service: 'payments-api',
    baselineEnv: 'prod',
    targetEnv: 'dev',
    comparedAt: now,
    summary: blockSummary,
    items: blockItems,
  };
  return {
    scenario: 'BLOCK',
    mutatedProductionBaseline: false,
    baseline: SEEDED_BASELINE,
    target: { ...SEEDED_BASELINE, id: blockReport.targetId, environment: 'dev', sourceLabel: 'demo-fixture-block' },
    report: blockReport,
    evaluation: {
      decision: 'BLOCK',
      passed: false,
      message: 'GATE BLOCKED: Found 5 CRITICAL drift item(s), exceeding max allowed (0).',
      reasons: [
        'Found 5 CRITICAL drift item(s), exceeding max allowed (0).',
        "Blocked category 'integrity' has 3 drift item(s).",
      ],
      policyName: 'prod-strict-simulation',
      evaluatedAt: now,
      summary: blockSummary,
    },
  };
}

export const SEEDED_BASELINE_RECORD: BaselineRecord = {
  id: 'base-prod-01',
  service: 'payments-api',
  environment: 'prod',
  snapshotId: SEEDED_BASELINE.id,
  isActive: true,
  promotedBy: 'release-bot',
  notes: 'Golden production baseline v2.4.1',
  promotedAt: '2026-12-19T08:05:00.000Z',
  snapshot: SEEDED_BASELINE,
};

export const SEEDED_POLICY_RECORD: GatePolicyRecord = {
  id: 'policy-prod-strict',
  name: 'prod-strict',
  service: 'payments-api',
  environment: 'prod',
  maxCriticalAllowed: 0,
  maxWarningAllowed: 3,
  blockedCategories: ['integrity'],
  requiredApprovals: 0,
  envIgnorePatterns: ['DEBUG_*', 'OTEL_*'],
  fileIgnorePatterns: ['.git/**', '__pycache__/**', 'node_modules/**', '*.log'],
  isActive: true,
  createdAt: '2026-12-18T10:00:00.000Z',
  updatedAt: '2026-12-19T08:00:00.000Z',
};

export const SEEDED_AUDIT_LOGS: AuditLogRecord[] = [
  {
    id: 'audit-1',
    actor: 'release-bot',
    role: 'ADMIN',
    action: 'baseline.promoted',
    entityType: 'baseline',
    entityId: SEEDED_BASELINE.id,
    metadata: { service: 'payments-api', environment: 'prod' },
    createdAt: '2026-12-19T08:05:00.000Z',
  },
  {
    id: 'audit-2',
    actor: 'github-actions-ci',
    role: 'CI_AGENT',
    action: 'gate.evaluated',
    entityType: 'report',
    entityId: 'rep-warn-02',
    metadata: { decision: 'WARN', warning: 3, critical: 0 },
    createdAt: '2026-12-20T06:15:00.000Z',
  },
];

export function buildSeededReports(): ReportRecord[] {
  const pass = buildSeededSimulation('PASS');
  const warn = buildSeededSimulation('WARN');
  const block = buildSeededSimulation('BLOCK');
  return [
    {
      id: 'rep-block-03',
      service: 'payments-api',
      baselineId: SEEDED_BASELINE.id,
      targetId: block.target.id,
      baselineEnv: 'prod',
      targetEnv: 'dev',
      comparedAt: '2026-12-20T08:31:12.000Z',
      commit: 'e05c991',
      imageTag: '3.0.0-hotfix',
      criticalCount: block.report.summary.CRITICAL,
      warningCount: block.report.summary.WARNING,
      infoCount: block.report.summary.INFO,
      totalCount: block.report.summary.total,
      gateDecision: 'BLOCK',
      gateMessage: block.evaluation.message,
      payload: block.report,
    },
    {
      id: 'rep-warn-02',
      service: 'payments-api',
      baselineId: SEEDED_BASELINE.id,
      targetId: warn.target.id,
      baselineEnv: 'prod',
      targetEnv: 'staging',
      comparedAt: '2026-12-19T14:31:12.000Z',
      commit: 'c77a4f9',
      imageTag: '2.5.0-rc.1',
      criticalCount: warn.report.summary.CRITICAL,
      warningCount: warn.report.summary.WARNING,
      infoCount: warn.report.summary.INFO,
      totalCount: warn.report.summary.total,
      gateDecision: 'WARN',
      gateMessage: warn.evaluation.message,
      payload: warn.report,
    },
    {
      id: 'rep-pass-01',
      service: 'payments-api',
      baselineId: SEEDED_BASELINE.id,
      targetId: pass.target.id,
      baselineEnv: 'prod',
      targetEnv: 'staging',
      comparedAt: '2026-12-18T14:31:12.000Z',
      commit: 'a91f0c2',
      imageTag: '2.4.1-alpine',
      criticalCount: pass.report.summary.CRITICAL,
      warningCount: pass.report.summary.WARNING,
      infoCount: pass.report.summary.INFO,
      totalCount: pass.report.summary.total,
      gateDecision: 'PASS',
      gateMessage: pass.evaluation.message,
      payload: pass.report,
    },
  ];
}
