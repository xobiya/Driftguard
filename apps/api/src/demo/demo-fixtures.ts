import { DemoScenario, EnvironmentSnapshot } from '@driftguard/contracts';
import { createHash } from 'crypto';

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export const DEMO_PROD_BASELINE: EnvironmentSnapshot = {
  id: '00000000-0000-4000-8000-000000000001',
  service: 'payments-api',
  environment: 'prod',
  capturedAt: '2026-12-18T09:15:00.000Z',
  sourceLabel: 'payments-api@v2.4.1 (prod-eu-west-1)',
  containers: [
    {
      name: 'payments-http',
      image: 'ghcr.io/acme/payments-api',
      imageDigest: 'sha256:8f434346648f6b96df89dda901c5176b10a6d83961dd3c1ac88b59b2dc327aa4',
      tag: '2.4.1-alpine',
      status: 'running',
      ports: ['8080:8080'],
      restartPolicy: 'always',
      cpuLimit: '1.0',
      memoryLimit: '2Gi',
      labels: { app: 'payments-api', tier: 'backend', team: 'checkout' },
    },
    {
      name: 'redis-session',
      image: 'redis',
      imageDigest: 'sha256:e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
      tag: '7.2.4-alpine',
      status: 'running',
      ports: ['6379:6379'],
      restartPolicy: 'always',
      cpuLimit: '0.5',
      memoryLimit: '1Gi',
      labels: { app: 'payments-api', tier: 'cache' },
    },
    {
      name: 'nginx-ingress',
      image: 'nginx',
      imageDigest: 'sha256:4b227777d4dd1fc61c6f884f48641d02b4d121d3fd328cb08b5531fcacdabf8a',
      tag: '1.25.4-alpine',
      status: 'running',
      ports: ['443:443'],
      restartPolicy: 'always',
      cpuLimit: '0.25',
      memoryLimit: '256Mi',
      labels: { app: 'payments-api', tier: 'edge' },
    },
  ],
  envKeys: [
    { key: 'PORT', isSet: true, valueHash: sha256('8080') },
    { key: 'DATABASE_URL', isSet: true, valueHash: sha256('postgres://prod-rds-primary:5432/payments') },
    { key: 'REDIS_URL', isSet: true, valueHash: sha256('rediss://prod-redis-cluster:6379') },
    { key: 'STRIPE_SECRET_KEY', isSet: true, valueHash: sha256('sk_live_redacted_prod') },
    { key: 'JWT_PUBLIC_KEY_ID', isSet: true, valueHash: sha256('kid-2026-12-prod') },
  ],
  dependencies: [
    { ecosystem: 'npm', name: '@nestjs/core', version: '10.4.7', isDev: false },
    { ecosystem: 'npm', name: '@prisma/client', version: '5.22.0', isDev: false },
    { ecosystem: 'npm', name: 'zod', version: '3.23.8', isDev: false },
    { ecosystem: 'npm', name: 'stripe', version: '17.3.1', isDev: false },
    { ecosystem: 'pip', name: 'fraud-scorer', version: '2.2.0', isDev: false },
  ],
  runtime: {
    os: 'Linux',
    kernel: '6.8.0-49-generic',
    nodeVersion: '20.18.1',
    pythonVersion: '3.12.7',
    dockerVersion: '27.3.1',
  },
  integrityManifest: {
    'config/nginx.conf': sha256('nginx-prod-tls13-v2.4.1'),
    'config/security-policy.json': sha256('csp-strict-prod-v2.4.1'),
    'prisma/schema.prisma': sha256('schema-payments-v14'),
    'bin/entrypoint.sh': sha256('entrypoint-hardened-v2'),
  },
  ignorePatterns: ['.git/**', '__pycache__/**', 'node_modules/**', '*.log'],
};

export const WORKER_PROD_BASELINE: EnvironmentSnapshot = {
  id: '00000000-0000-4000-8000-000000000002',
  service: 'worker-queue',
  environment: 'prod',
  capturedAt: '2026-12-18T11:30:00.000Z',
  sourceLabel: 'worker-queue@v1.8.3 (prod-eu-west-1)',
  containers: [
    {
      name: 'celery-worker',
      image: 'ghcr.io/acme/worker-queue',
      imageDigest: 'sha256:9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
      tag: '1.8.3-slim',
      status: 'running',
      ports: ['9100:9100'],
      restartPolicy: 'always',
      cpuLimit: '2.0',
      memoryLimit: '4Gi',
      labels: { app: 'worker-queue', tier: 'async' },
    },
  ],
  envKeys: [
    { key: 'CELERY_BROKER_URL', isSet: true, valueHash: sha256('amqps://prod-rabbit:5671') },
    { key: 'DATABASE_URL', isSet: true, valueHash: sha256('postgres://prod-rds-primary:5432/payments') },
    { key: 'WORKER_CONCURRENCY', isSet: true, valueHash: sha256('16') },
  ],
  dependencies: [
    { ecosystem: 'pip', name: 'celery', version: '5.4.0', isDev: false },
    { ecosystem: 'pip', name: 'scikit-learn', version: '1.5.2', isDev: false },
    { ecosystem: 'pip', name: 'pydantic', version: '2.9.2', isDev: false },
  ],
  runtime: {
    os: 'Linux',
    kernel: '6.8.0-49-generic',
    pythonVersion: '3.12.7',
    dockerVersion: '27.3.1',
  },
  integrityManifest: {
    'worker/celeryconfig.py': sha256('celery-prod-v1.8.3'),
    'worker/tasks.py': sha256('tasks-v1.8.3'),
  },
  ignorePatterns: ['.git/**', '__pycache__/**', '*.pyc'],
};

export function buildDemoTargetSnapshot(scenario: DemoScenario): EnvironmentSnapshot {
  const base = structuredClone(DEMO_PROD_BASELINE);

  if (scenario === 'PASS') {
    return {
      ...base,
      id: '00000000-0000-4000-8000-000000000101',
      environment: 'staging',
      capturedAt: new Date().toISOString(),
      sourceLabel: 'payments-api@v2.4.1 (staging-release-rc)',
    };
  }

  if (scenario === 'WARN') {
    base.id = '00000000-0000-4000-8000-000000000102';
    base.environment = 'staging';
    base.capturedAt = new Date().toISOString();
    base.sourceLabel = 'payments-api@v2.4.2-rc.1 (staging)';
    base.containers[0].tag = '2.4.2-alpine';
    base.containers[0].cpuLimit = '1.5';
    base.dependencies[2].version = '3.24.1';
    base.envKeys.push({ key: 'OTEL_SAMPLER_RATIO', isSet: true, valueHash: sha256('0.25') });
    base.runtime.nodeVersion = '20.18.2';
    return base;
  }

  base.id = '00000000-0000-4000-8000-000000000103';
  base.environment = 'dev';
  base.capturedAt = new Date().toISOString();
  base.sourceLabel = 'payments-api@feature-checkout-v3 (dev-local)';
  base.containers = [
    {
      ...base.containers[0],
      tag: '3.0.0-alpine',
      ports: ['3000:8080'],
      cpuLimit: '2.0',
      memoryLimit: '4Gi',
    },
    base.containers[2],
    // redis-session removed (CRITICAL)
  ];
  base.envKeys = [
    { key: 'PORT', isSet: true, valueHash: sha256('3000') },
    // DATABASE_URL missing (CRITICAL)
    { key: 'REDIS_URL', isSet: true, valueHash: sha256('redis://localhost:6379') },
    { key: 'STRIPE_SECRET_KEY', isSet: true, valueHash: sha256('sk_test_local_dev') },
    { key: 'JWT_PUBLIC_KEY_ID', isSet: true, valueHash: sha256('kid-2026-12-prod') },
    { key: 'DEBUG_SQL', isSet: true, valueHash: sha256('true') },
  ];
  base.dependencies = [
    { ecosystem: 'npm', name: '@nestjs/core', version: '10.4.7', isDev: false },
    { ecosystem: 'npm', name: '@prisma/client', version: '5.22.0', isDev: false },
    { ecosystem: 'npm', name: 'zod', version: '3.23.8', isDev: false },
    { ecosystem: 'npm', name: 'stripe', version: '17.3.1', isDev: false },
    { ecosystem: 'pip', name: 'fraud-scorer', version: '1.5.3', isDev: false },
  ];
  base.runtime.nodeVersion = '22.11.0';
  base.integrityManifest = {
    'config/nginx.conf': sha256('nginx-MODIFIED-no-tls'),
    'config/security-policy.json': sha256('csp-strict-prod-v2.4.1'),
    'prisma/schema.prisma': sha256('schema-payments-v14'),
    // bin/entrypoint.sh deleted (CRITICAL)
    'config/debug-cors-bypass.conf': sha256('allow-all-origins'),
  };
  return base;
}

export function buildWorkerTargetSnapshot(scenario: 'PASS' | 'WARN'): EnvironmentSnapshot {
  const base = structuredClone(WORKER_PROD_BASELINE);
  if (scenario === 'PASS') {
    return {
      ...base,
      id: '00000000-0000-4000-8000-000000000201',
      environment: 'staging',
      capturedAt: new Date(Date.now() - 6 * 3600 * 1000).toISOString(),
      sourceLabel: 'worker-queue@v1.8.3 (staging)',
    };
  }
  base.id = '00000000-0000-4000-8000-000000000202';
  base.environment = 'staging';
  base.capturedAt = new Date(Date.now() - 1 * 3600 * 1000).toISOString();
  base.sourceLabel = 'worker-queue@v1.9.0-rc.2 (staging)';
  base.containers[0].tag = '1.9.0-slim';
  base.dependencies[1].version = '1.6.0';
  base.envKeys[2].valueHash = sha256('32');
  return base;
}
