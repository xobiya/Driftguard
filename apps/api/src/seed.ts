import { PrismaClient, Prisma } from '@prisma/client';
import { createHash } from 'crypto';
import {
  buildDemoTargetSnapshot,
  buildWorkerTargetSnapshot,
  DEMO_PROD_BASELINE,
  WORKER_PROD_BASELINE,
} from './demo/demo-fixtures';
import { DriftEngineService } from './drift-engine/drift-engine.service';
import { DEFAULT_POLICY_RULES, GatekeeperService } from './gatekeeper/gatekeeper.service';

const prisma = new PrismaClient();
const driftEngine = new DriftEngineService();

function sha256(val: string): string {
  return createHash('sha256').update(val).digest('hex');
}

async function main() {
  // 1. Seed policies for payments-api and worker-queue
  const paymentsPolicy = await prisma.gatePolicy.upsert({
    where: {
      service_environment_name: {
        service: 'payments-api',
        environment: 'prod',
        name: 'prod-strict',
      },
    },
    update: {},
    create: {
      name: 'prod-strict',
      service: 'payments-api',
      environment: 'prod',
      maxCriticalAllowed: 0,
      maxWarningAllowed: 3,
      blockedCategories: ['integrity'] as Prisma.InputJsonValue,
      requiredApprovals: 0,
      envIgnorePatterns: ['DEBUG_*', 'OTEL_*'] as Prisma.InputJsonValue,
      fileIgnorePatterns: ['.git/**', '__pycache__/**', 'node_modules/**', '*.log'] as Prisma.InputJsonValue,
      isActive: true,
    },
  });

  const workerPolicy = await prisma.gatePolicy.upsert({
    where: {
      service_environment_name: {
        service: 'worker-queue',
        environment: 'prod',
        name: 'worker-strict',
      },
    },
    update: {},
    create: {
      name: 'worker-strict',
      service: 'worker-queue',
      environment: 'prod',
      maxCriticalAllowed: 0,
      maxWarningAllowed: 4,
      blockedCategories: ['integrity'] as Prisma.InputJsonValue,
      requiredApprovals: 0,
      envIgnorePatterns: ['DEBUG_*'] as Prisma.InputJsonValue,
      fileIgnorePatterns: ['.git/**', '__pycache__/**', '*.pyc'] as Prisma.InputJsonValue,
      isActive: true,
    },
  });

  // 2. Seed API keys (hashed)
  const devKeys = [
    { name: 'default-admin', key: 'dg_admin_dev_key', role: 'ADMIN' },
    { name: 'default-ci-agent', key: 'dg_ci_dev_key', role: 'CI_AGENT' },
    { name: 'default-viewer', key: 'dg_viewer_dev_key', role: 'VIEWER' },
  ];
  for (const k of devKeys) {
    await prisma.apiKey.upsert({
      where: { keyHash: sha256(k.key) },
      update: {},
      create: { name: k.name, keyHash: sha256(k.key), role: k.role, isActive: true },
    });
  }

  // 3. Seed realistic snapshots for both services
  const snapshots = [
    DEMO_PROD_BASELINE,
    buildDemoTargetSnapshot('PASS'),
    buildDemoTargetSnapshot('WARN'),
    buildDemoTargetSnapshot('BLOCK'),
    WORKER_PROD_BASELINE,
    buildWorkerTargetSnapshot('PASS'),
    buildWorkerTargetSnapshot('WARN'),
  ];

  for (const snap of snapshots) {
    await prisma.snapshot.upsert({
      where: { id: snap.id },
      update: {
        service: snap.service,
        environment: snap.environment,
        sourceLabel: snap.sourceLabel,
        envKeys: snap.envKeys as unknown as Prisma.InputJsonValue,
        containers: snap.containers as unknown as Prisma.InputJsonValue,
        dependencies: snap.dependencies as unknown as Prisma.InputJsonValue,
        runtime: snap.runtime as unknown as Prisma.InputJsonValue,
        integrityManifest: snap.integrityManifest as unknown as Prisma.InputJsonValue,
        ignorePatterns: snap.ignorePatterns as unknown as Prisma.InputJsonValue,
        payload: snap as unknown as Prisma.InputJsonValue,
      },
      create: {
        id: snap.id,
        service: snap.service,
        environment: snap.environment,
        capturedAt: new Date(snap.capturedAt),
        sourceLabel: snap.sourceLabel,
        envKeys: snap.envKeys as unknown as Prisma.InputJsonValue,
        containers: snap.containers as unknown as Prisma.InputJsonValue,
        dependencies: snap.dependencies as unknown as Prisma.InputJsonValue,
        runtime: snap.runtime as unknown as Prisma.InputJsonValue,
        integrityManifest: snap.integrityManifest as unknown as Prisma.InputJsonValue,
        ignorePatterns: snap.ignorePatterns as unknown as Prisma.InputJsonValue,
        payload: snap as unknown as Prisma.InputJsonValue,
      },
    });
  }

  // 4. Promote golden baselines for both services
  for (const baseSnap of [DEMO_PROD_BASELINE, WORKER_PROD_BASELINE]) {
    const existing = await prisma.baseline.findFirst({
      where: { service: baseSnap.service, environment: 'prod', isActive: true },
    });
    if (!existing) {
      await prisma.baseline.create({
        data: {
          service: baseSnap.service,
          environment: 'prod',
          snapshotId: baseSnap.id,
          isActive: true,
          promotedBy: 'release-bot',
          notes: `Golden production baseline (${baseSnap.sourceLabel})`,
        },
      });
    }
  }

  // 5. Refresh seeded drift reports so trends reflect realistic multi-deployment history
  await prisma.driftReport.deleteMany({});
  await prisma.auditLog.deleteMany({});

  const gatekeeper = new GatekeeperService(
    prisma as never,
    driftEngine,
    {} as never,
    {} as never,
    {} as never,
  );

  const paymentsRuns: Array<{ scenario: 'PASS' | 'WARN' | 'BLOCK'; offsetHours: number }> = [
    { scenario: 'PASS', offsetHours: 96 },
    { scenario: 'WARN', offsetHours: 72 },
    { scenario: 'PASS', offsetHours: 48 },
    { scenario: 'WARN', offsetHours: 24 },
    { scenario: 'BLOCK', offsetHours: 2 },
  ];

  for (const run of paymentsRuns) {
    const target = buildDemoTargetSnapshot(run.scenario);
    const reportPayload = driftEngine.computeDrift(DEMO_PROD_BASELINE, target, {
      envIgnorePatterns: ['DEBUG_*', 'OTEL_*'],
      fileIgnorePatterns: ['.git/**', '__pycache__/**', 'node_modules/**', '*.log'],
    });
    const evalResult = gatekeeper.evaluateTolerances(reportPayload, {
      ...DEFAULT_POLICY_RULES,
      id: paymentsPolicy.id,
      name: paymentsPolicy.name,
      blockedCategories: ['integrity'],
    });
    await prisma.driftReport.create({
      data: {
        service: 'payments-api',
        baselineId: DEMO_PROD_BASELINE.id,
        targetId: target.id,
        baselineEnv: 'prod',
        targetEnv: target.environment,
        comparedAt: new Date(Date.now() - run.offsetHours * 3600 * 1000),
        criticalCount: reportPayload.summary.CRITICAL,
        warningCount: reportPayload.summary.WARNING,
        infoCount: reportPayload.summary.INFO,
        totalCount: reportPayload.summary.total,
        gateDecision: evalResult.decision,
        gateMessage: evalResult.message,
        payload: reportPayload as unknown as Prisma.InputJsonValue,
      },
    });
  }

  const workerRuns: Array<{ scenario: 'PASS' | 'WARN'; offsetHours: number }> = [
    { scenario: 'PASS', offsetHours: 36 },
    { scenario: 'PASS', offsetHours: 14 },
    { scenario: 'WARN', offsetHours: 1 },
  ];

  for (const run of workerRuns) {
    const target = buildWorkerTargetSnapshot(run.scenario);
    const reportPayload = driftEngine.computeDrift(WORKER_PROD_BASELINE, target, {
      envIgnorePatterns: ['DEBUG_*'],
      fileIgnorePatterns: ['.git/**', '__pycache__/**', '*.pyc'],
    });
    const evalResult = gatekeeper.evaluateTolerances(reportPayload, {
      ...DEFAULT_POLICY_RULES,
      id: workerPolicy.id,
      name: workerPolicy.name,
      maxWarningAllowed: 4,
      blockedCategories: ['integrity'],
    });
    await prisma.driftReport.create({
      data: {
        service: 'worker-queue',
        baselineId: WORKER_PROD_BASELINE.id,
        targetId: target.id,
        baselineEnv: 'prod',
        targetEnv: target.environment,
        comparedAt: new Date(Date.now() - run.offsetHours * 3600 * 1000),
        criticalCount: reportPayload.summary.CRITICAL,
        warningCount: reportPayload.summary.WARNING,
        infoCount: reportPayload.summary.INFO,
        totalCount: reportPayload.summary.total,
        gateDecision: evalResult.decision,
        gateMessage: evalResult.message,
        payload: reportPayload as unknown as Prisma.InputJsonValue,
      },
    });
  }

  await prisma.auditLog.createMany({
    data: [
      {
        actor: 'release-bot',
        role: 'ADMIN',
        action: 'baseline.promoted',
        entityType: 'baseline',
        entityId: DEMO_PROD_BASELINE.id,
        metadata: { service: 'payments-api', version: 'v2.4.1' },
      },
      {
        actor: 'release-bot',
        role: 'ADMIN',
        action: 'baseline.promoted',
        entityType: 'baseline',
        entityId: WORKER_PROD_BASELINE.id,
        metadata: { service: 'worker-queue', version: 'v1.8.3' },
      },
      {
        actor: 'github-actions-ci',
        role: 'CI_AGENT',
        action: 'gate.evaluated',
        entityType: 'report',
        entityId: 'payments-api-latest',
        metadata: { decision: 'BLOCK', integrityBreaches: 3 },
      },
    ],
  });

  console.log('DriftGuard realistic multi-service seed complete.');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
