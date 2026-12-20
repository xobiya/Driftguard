import type {
  DriftItem,
  DriftReportPayload,
  EnvironmentSnapshot,
  GateEvaluationResult,
  GatePolicyInput,
} from '@driftguard/contracts';

export type FixtureScenario = 'PASS' | 'WARN' | 'BLOCK' | 'EMPTY' | 'ERROR' | 'LOADING';
export type Verdict = 'PASS' | 'WARN' | 'BLOCK';

export interface FixtureBundle {
  scenario: Verdict;
  baseline: EnvironmentSnapshot;
  target: EnvironmentSnapshot;
  report: DriftReportPayload;
  evaluation: GateEvaluationResult;
  policy: GatePolicyInput & { id: string; updatedAt: string };
  runs: Array<{
    id: string;
    commit: string;
    imageTag: string;
    verdict: Verdict;
    service: string;
    environment: string;
    capturedAt: string;
    critical: number;
    warning: number;
    info: number;
  }>;
}

const SHA = (seed: string) =>
  Array.from({ length: 8 }, (_, i) => {
    const code = seed.charCodeAt(i % seed.length) + i * 17;
    return (code % 16).toString(16);
  }).join('') + '0'.repeat(56);

const baseline: EnvironmentSnapshot = {
  id: '11111111-1111-4111-8111-111111111111',
  service: 'prod-api',
  environment: 'prod',
  capturedAt: '2026-12-18T09:12:00.000Z',
  sourceLabel: 'prod-golden-v2.4.1',
  containers: [
    {
      name: 'api',
      image: 'ghcr.io/acme/driftguard-api',
      imageDigest: `sha256:${SHA('digest-api-prod')}`,
      tag: '2.4.1-alpine',
      status: 'running',
      ports: ['3000:3000'],
      restartPolicy: 'always',
      cpuLimit: '0.50',
      memoryLimit: '512Mi',
      labels: { app: 'driftguard', tier: 'backend' },
    },
    {
      name: 'redis',
      image: 'redis',
      imageDigest: `sha256:${SHA('digest-redis-prod')}`,
      tag: '7.2.4-alpine',
      status: 'running',
      ports: ['6379:6379'],
      restartPolicy: 'always',
      cpuLimit: '0.25',
      memoryLimit: '256Mi',
      labels: { app: 'driftguard', tier: 'cache' },
    },
  ],
  envKeys: [
    { key: 'APP_KEY', isSet: true, valueHash: SHA('prod-app-key') },
    { key: 'DATABASE_URL', isSet: true, valueHash: SHA('prod-database-url') },
    { key: 'STRIPE_SECRET_KEY', isSet: true, valueHash: SHA('prod-stripe-secret') },
  ],
  dependencies: [
    { ecosystem: 'npm', name: '@nestjs/core', version: '10.4.7', isDev: false },
    { ecosystem: 'npm', name: 'zod', version: '3.23.8', isDev: false },
    { ecosystem: 'pip', name: 'pandas', version: '2.2.0', isDev: false },
  ],
  runtime: {
    os: 'Linux',
    kernel: '6.8.0-generic',
    architecture: 'x86_64',
    nodeVersion: '20.11.0',
    pythonVersion: '3.12.2',
    dockerVersion: '27.1.0',
  },
  integrityManifest: {
    'config/nginx.conf': SHA('nginx-prod-v1'),
    'config/security-policy.json': SHA('policy-prod-v1'),
    'bin/entrypoint.sh': SHA('entrypoint-prod-v1'),
  },
  ignorePatterns: ['.git/**', '__pycache__/**', 'node_modules/**'],
};

function cloneBaseline(id: string, environment: 'staging' | 'dev', label: string): EnvironmentSnapshot {
  return {
    ...structuredClone(baseline),
    id,
    environment,
    sourceLabel: label,
    capturedAt: '2026-12-20T08:30:00.000Z',
  };
}

const passTarget = cloneBaseline(
  '11111111-1111-4111-8111-111111111101',
  'staging',
  'staging-release-2.4.1-rc.3',
);

const warnTarget = cloneBaseline(
  '11111111-1111-4111-8111-111111111102',
  'staging',
  'staging-release-2.5.0-rc.1',
);
warnTarget.containers[0].tag = '2.5.0-alpine';
warnTarget.containers[0].memoryLimit = '768Mi';
warnTarget.dependencies[1].version = '3.24.1';
warnTarget.dependencies[1].isDev = false;
warnTarget.envKeys.push({ key: 'LOG_LEVEL', isSet: true, valueHash: SHA('debug-verbose') });
warnTarget.runtime.nodeVersion = '20.14.0';

const blockTarget = cloneBaseline(
  '11111111-1111-4111-8111-111111111103',
  'dev',
  'dev-experimental-hotfix',
);
blockTarget.containers = [
  {
    ...structuredClone(blockTarget.containers[0]),
    tag: '3.0.0-alpine',
    imageDigest: `sha256:${SHA('digest-api-hotfix')}`,
    ports: ['8080:3000'],
    memoryLimit: '2Gi',
  },
];
blockTarget.envKeys = [
  { key: 'APP_KEY', isSet: true, valueHash: SHA('dev-app-key') },
  { key: 'STRIPE_SECRET_KEY', isSet: true, valueHash: SHA('stripe-test-key') },
];
blockTarget.dependencies = [
  { ecosystem: 'npm', name: '@nestjs/core', version: '11.0.0', isDev: false },
  { ecosystem: 'npm', name: 'zod', version: '3.23.8', isDev: false },
  { ecosystem: 'pip', name: 'pandas', version: '1.5.3', isDev: false },
];
blockTarget.runtime.nodeVersion = '22.0.0';
blockTarget.runtime.pythonVersion = '3.9.18';
blockTarget.integrityManifest = {
  'config/nginx.conf': SHA('nginx-TAMPERED-config'),
  'config/security-policy.json': SHA('policy-prod-v1'),
  'config/extra-debug.conf': SHA('unexpected-debug-file'),
};

function buildItems(scenario: Verdict): DriftItem[] {
  if (scenario === 'PASS') return [];

  if (scenario === 'WARN') {
    return [
      {
        category: 'container',
        path: 'containers.api.tag',
        severity: 'WARNING',
        baselineValue: '2.4.1-alpine',
        targetValue: '2.5.0-alpine',
        remediationHint: 'Minor image tag drift. Confirm the release candidate and align production before promotion.',
      },
      {
        category: 'dependency',
        path: 'dependencies.npm.zod',
        severity: 'WARNING',
        baselineValue: '3.23.8',
        targetValue: '3.24.1',
        remediationHint: 'Run npm install zod@3.24.1 after validating schema compatibility.',
      },
      {
        category: 'runtime',
        path: 'runtime.nodeVersion',
        severity: 'WARNING',
        baselineValue: '20.11.0',
        targetValue: '20.14.0',
        remediationHint: 'Patch-level runtime drift. Update the golden runtime image when the patch is approved.',
      },
      {
        category: 'container',
        path: 'containers.api.memoryLimit',
        severity: 'WARNING',
        baselineValue: '512Mi',
        targetValue: '768Mi',
        remediationHint: 'Memory limit changed. Review resource policy before promotion.',
      },
      {
        category: 'config',
        path: 'env.LOG_LEVEL',
        severity: 'INFO',
        baselineValue: null,
        targetValue: { key: 'LOG_LEVEL', isSet: true, valueHash: SHA('debug-verbose') },
        remediationHint: 'Optional key added. Hidden from config drift if the allowlist matches DEBUG_* / LOG_* patterns.',
      },
    ];
  }

  return [
    {
      category: 'integrity',
      path: 'integrity.config/nginx.conf',
      severity: 'CRITICAL',
      baselineValue: SHA('nginx-prod-v1'),
      targetValue: SHA('nginx-TAMPERED-config'),
      remediationHint: 'SHA-256 integrity breach. Roll back the file and investigate the source of the modification.',
    },
    {
      category: 'config',
      path: 'env.DATABASE_URL',
      severity: 'CRITICAL',
      baselineValue: { key: 'DATABASE_URL', isSet: true, valueHash: SHA('prod-database-url') },
      targetValue: null,
      remediationHint: 'Required env key is missing. Provision DATABASE_URL through the secret manager.',
    },
    {
      category: 'container',
      path: 'containers.redis',
      severity: 'CRITICAL',
      baselineValue: 'redis:7.2.4-alpine',
      targetValue: null,
      remediationHint: 'Redis container is missing. Restore the service or update the golden baseline with approval.',
    },
    {
      category: 'container',
      path: 'containers.api.tag',
      severity: 'CRITICAL',
      baselineValue: '2.4.1-alpine',
      targetValue: '3.0.0-alpine',
      remediationHint: 'Major image tag drift. Do not promote without a reviewed migration plan.',
    },
    {
      category: 'container',
      path: 'containers.api.ports',
      severity: 'CRITICAL',
      baselineValue: ['3000:3000'],
      targetValue: ['8080:3000'],
      remediationHint: 'Exposed port binding changed on an active service. Reconcile ingress and firewall rules.',
    },
    {
      category: 'dependency',
      path: 'dependencies.pip.pandas',
      severity: 'CRITICAL',
      baselineValue: '2.2.0',
      targetValue: '1.5.3',
      remediationHint: 'pip install pandas==2.2.0 — major dependency downgrade detected.',
    },
    {
      category: 'runtime',
      path: 'runtime.nodeVersion',
      severity: 'CRITICAL',
      baselineValue: '20.11.0',
      targetValue: '22.0.0',
      remediationHint: 'Major runtime drift. Align the node runtime image before release.',
    },
    {
      category: 'integrity',
      path: 'integrity.bin/entrypoint.sh',
      severity: 'CRITICAL',
      baselineValue: SHA('entrypoint-prod-v1'),
      targetValue: null,
      remediationHint: 'Protected integrity file was deleted. Restore from the golden artifact.',
    },
    {
      category: 'integrity',
      path: 'integrity.config/extra-debug.conf',
      severity: 'WARNING',
      baselineValue: null,
      targetValue: SHA('unexpected-debug-file'),
      remediationHint: 'Unexpected integrity file added. Confirm it is allowed by policy.',
    },
    {
      category: 'config',
      path: 'env.STRIPE_SECRET_KEY',
      severity: 'WARNING',
      baselineValue: { key: 'STRIPE_SECRET_KEY', isSet: true, valueHash: SHA('prod-stripe-secret') },
      targetValue: { key: 'STRIPE_SECRET_KEY', isSet: true, valueHash: SHA('stripe-test-key') },
      remediationHint: 'Secret value hash changed. Verify the target is using the intended credential scope.',
    },
    {
      category: 'runtime',
      path: 'runtime.pythonVersion',
      severity: 'WARNING',
      baselineValue: '3.12.2',
      targetValue: '3.9.18',
      remediationHint: 'Minor runtime drift. Align the Python runtime to the golden baseline.',
    },
    {
      category: 'container',
      path: 'containers.api.memoryLimit',
      severity: 'WARNING',
      baselineValue: '512Mi',
      targetValue: '2Gi',
      remediationHint: 'Memory limit changed. Review resource policy before promotion.',
    },
  ];
}

function summaryFor(items: DriftItem[]): DriftReportPayload['summary'] {
  const byCategory = {
    runtime: 0,
    container: 0,
    dependency: 0,
    config: 0,
    integrity: 0,
  };
  let CRITICAL = 0;
  let WARNING = 0;
  let INFO = 0;
  for (const item of items) {
    byCategory[item.category] += 1;
    if (item.severity === 'CRITICAL') CRITICAL += 1;
    if (item.severity === 'WARNING') WARNING += 1;
    if (item.severity === 'INFO') INFO += 1;
  }
  return { CRITICAL, WARNING, INFO, total: items.length, byCategory };
}

function evaluationFor(scenario: Verdict, report: DriftReportPayload): GateEvaluationResult {
  const common = {
    evaluatedAt: '2026-12-20T08:31:12.000Z',
    reportId: report.id,
    policyId: '44444444-4444-4444-8444-444444444444',
    policyName: 'prod-strict-gate',
    summary: report.summary,
  };

  if (scenario === 'PASS') {
    return {
      ...common,
      decision: 'PASS',
      passed: true,
      message: 'All gate checks passed. Safe to promote.',
      reasons: [
        'PASS · critical count 0 ≤ 0',
        'PASS · warning count 0 ≤ 3',
        'PASS · no blocked categories drifted',
        'PASS · integrity manifest matches golden baseline',
      ],
    };
  }

  if (scenario === 'WARN') {
    return {
      ...common,
      decision: 'WARN',
      passed: true,
      message: 'Gate passed with warnings. Manual review recommended before promotion.',
      reasons: [
        'PASS · critical count 0 ≤ 0',
        'WARN · warning count 4 exceeds soft target of 3; within approval tolerance',
        'PASS · no blocked categories drifted',
        'PASS · integrity manifest matches golden baseline',
        'INFO · env allowlist hid 1 noisy variable (LOG_LEVEL)',
      ],
    };
  }

  return {
    ...common,
    decision: 'BLOCK',
    passed: false,
    message: 'Release blocked: integrity breach and critical drift exceed policy thresholds.',
    reasons: [
      'BLOCK · critical count 8 exceeds maximum allowed 0',
      'BLOCK · integrity category drifted and is in blockedCategories',
      'BLOCK · SHA-256 mismatch on config/nginx.conf',
      'BLOCK · required env key DATABASE_URL is missing',
      'WARN · warning count 4 exceeds soft target of 3',
      'INFO · secret values represented as SHA-256 hashes only',
    ],
  };
}

function makeReport(scenario: Verdict, target: EnvironmentSnapshot): DriftReportPayload {
  const items = buildItems(scenario);
  return {
    id: `22222222-2222-4222-8222-2222222222${scenario === 'PASS' ? '01' : scenario === 'WARN' ? '02' : '03'}`,
    baselineId: baseline.id!,
    targetId: target.id!,
    service: 'prod-api',
    baselineEnv: 'prod',
    targetEnv: target.environment,
    comparedAt: '2026-12-20T08:31:12.000Z',
    summary: summaryFor(items),
    items,
  };
}

function makeRuns(scenario: Verdict) {
  const base = [
    { commit: 'a91f0c2', imageTag: '2.4.1-alpine', verdict: 'PASS' as Verdict, critical: 0, warning: 0, info: 0 },
    { commit: 'b30d7e1', imageTag: '2.4.2-rc.1', verdict: 'PASS' as Verdict, critical: 0, warning: 1, info: 2 },
    { commit: 'c77a4f9', imageTag: '2.5.0-rc.1', verdict: 'WARN' as Verdict, critical: 0, warning: 4, info: 1 },
    { commit: 'd14b8aa', imageTag: '2.5.0-rc.2', verdict: 'WARN' as Verdict, critical: 0, warning: 5, info: 1 },
    { commit: 'e05c991', imageTag: '3.0.0-hotfix', verdict: 'BLOCK' as Verdict, critical: 8, warning: 4, info: 0 },
  ];
  return base.map((run, i) => ({
    ...run,
    id: `run-${i + 1}`,
    service: 'prod-api',
    environment: i < 4 ? 'staging' : 'dev',
    capturedAt: `2026-12-1${8 + (i % 3)}T0${8 + i}:30:00.000Z`,
  }));
}

export const FIXTURES: Record<Verdict, FixtureBundle> = {
  PASS: {
    scenario: 'PASS',
    baseline,
    target: passTarget,
    report: makeReport('PASS', passTarget),
    evaluation: evaluationFor('PASS', makeReport('PASS', passTarget)),
    policy: {
      id: '44444444-4444-4444-8444-444444444444',
      name: 'prod-strict-gate',
      service: 'prod-api',
      environment: 'prod',
      maxCriticalAllowed: 0,
      maxWarningAllowed: 3,
      blockedCategories: ['integrity'],
      requiredApprovals: 1,
      envIgnorePatterns: ['DEBUG_*', 'LOG_*', 'OTEL_*'],
      fileIgnorePatterns: ['.git/**', '__pycache__/**', 'node_modules/**'],
      isActive: true,
      updatedAt: '2026-12-19T11:00:00.000Z',
    },
    runs: makeRuns('PASS'),
  },
  WARN: {
    scenario: 'WARN',
    baseline,
    target: warnTarget,
    report: makeReport('WARN', warnTarget),
    evaluation: evaluationFor('WARN', makeReport('WARN', warnTarget)),
    policy: {
      id: '44444444-4444-4444-8444-444444444444',
      name: 'prod-strict-gate',
      service: 'prod-api',
      environment: 'prod',
      maxCriticalAllowed: 0,
      maxWarningAllowed: 3,
      blockedCategories: ['integrity'],
      requiredApprovals: 1,
      envIgnorePatterns: ['DEBUG_*', 'LOG_*', 'OTEL_*'],
      fileIgnorePatterns: ['.git/**', '__pycache__/**', 'node_modules/**'],
      isActive: true,
      updatedAt: '2026-12-19T11:00:00.000Z',
    },
    runs: makeRuns('WARN'),
  },
  BLOCK: {
    scenario: 'BLOCK',
    baseline,
    target: blockTarget,
    report: makeReport('BLOCK', blockTarget),
    evaluation: evaluationFor('BLOCK', makeReport('BLOCK', blockTarget)),
    policy: {
      id: '44444444-4444-4444-8444-444444444444',
      name: 'prod-strict-gate',
      service: 'prod-api',
      environment: 'prod',
      maxCriticalAllowed: 0,
      maxWarningAllowed: 3,
      blockedCategories: ['integrity'],
      requiredApprovals: 1,
      envIgnorePatterns: ['DEBUG_*', 'LOG_*', 'OTEL_*'],
      fileIgnorePatterns: ['.git/**', '__pycache__/**', 'node_modules/**'],
      isActive: true,
      updatedAt: '2026-12-19T11:00:00.000Z',
    },
    runs: makeRuns('BLOCK'),
  },
};

export function fixtureFor(scenario: FixtureScenario): FixtureBundle {
  if (scenario === 'PASS' || scenario === 'WARN' || scenario === 'BLOCK') return FIXTURES[scenario];
  return FIXTURES.PASS;
}
