import 'reflect-metadata';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { randomUUID } from 'crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { DEMO_PROD_BASELINE, buildDemoTargetSnapshot } from '../src/demo/demo-fixtures';

/**
 * In-memory Prisma mock so the E2E smoke test verifies the real NestJS HTTP pipeline:
 * POST /snapshots -> POST /baselines/:id/promote -> POST /gate/evaluate -> GET /reports/:id
 * without requiring a live Postgres daemon during CI unit verification.
 */
function createInMemoryPrisma() {
  const snapshots = new Map<string, Record<string, unknown>>();
  const baselines: Array<Record<string, unknown>> = [];
  const reports = new Map<string, Record<string, unknown>>();
  const policies: Array<Record<string, unknown>> = [];
  const auditLogs: Array<Record<string, unknown>> = [];

  return {
    $connect: async () => undefined,
    $disconnect: async () => undefined,
    $queryRaw: async () => [1],
    $transaction: async <T>(fn: (tx: unknown) => Promise<T>) => fn(mock),
    snapshot: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const record = { ...data, createdAt: new Date() };
        snapshots.set(String(data.id), record);
        return record;
      },
      findUnique: async ({ where }: { where: { id: string } }) =>
        snapshots.get(where.id) ?? null,
      findMany: async () => Array.from(snapshots.values()),
    },
    baseline: {
      updateMany: async ({
        where,
        data,
      }: {
        where: { service: string; environment: string; isActive: boolean };
        data: { isActive: boolean };
      }) => {
        for (const b of baselines) {
          if (
            b.service === where.service &&
            b.environment === where.environment &&
            b.isActive === where.isActive
          ) {
            b.isActive = data.isActive;
          }
        }
        return { count: 1 };
      },
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const rec = {
          id: randomUUID(),
          ...data,
          promotedAt: new Date(),
          snapshot: snapshots.get(String(data.snapshotId)) ?? null,
        };
        baselines.push(rec);
        return rec;
      },
      findFirst: async ({ where }: { where: { service: string; environment: string; isActive: boolean } }) =>
        baselines.find(
          (b) =>
            b.service === where.service &&
            b.environment === where.environment &&
            b.isActive === where.isActive,
        ) ?? null,
      findMany: async () => baselines,
    },
    driftReport: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const rec = { id: randomUUID(), ...data, comparedAt: new Date() };
        reports.set(rec.id, rec);
        return rec;
      },
      findUnique: async ({ where }: { where: { id: string } }) => {
        const rec = reports.get(where.id);
        if (!rec) return null;
        return {
          ...rec,
          baseline: snapshots.get(String(rec.baselineId)) ?? null,
          target: snapshots.get(String(rec.targetId)) ?? null,
        };
      },
      findMany: async () => Array.from(reports.values()),
      update: async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const rec = reports.get(where.id);
        if (rec) Object.assign(rec, data);
        return rec;
      },
    },
    gatePolicy: {
      findFirst: async () => policies[0] ?? null,
      findUnique: async ({ where }: { where: { id: string } }) =>
        policies.find((p) => p.id === where.id) ?? null,
      findMany: async () => policies,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const rec = { id: randomUUID(), ...data, createdAt: new Date(), updatedAt: new Date() };
        policies.push(rec);
        return rec;
      },
      update: async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const rec = policies.find((p) => p.id === where.id);
        if (rec) Object.assign(rec, data, { updatedAt: new Date() });
        return rec;
      },
    },
    auditLog: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const rec = { id: randomUUID(), ...data, createdAt: new Date() };
        auditLogs.push(rec);
        return rec;
      },
      findMany: async () => auditLogs,
    },
    apiKey: {
      findUnique: async () => null,
      update: async () => null,
    },
  };
}

const mock = createInMemoryPrisma();

describe('DriftGuard API E2E Smoke Test', () => {
  let app: INestApplication;

  beforeAll(async () => {
    process.env.SKIP_DB_CONNECT = 'true';
    process.env.DRIFTGUARD_AUTH_REQUIRED = 'false';

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mock)
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('completes health check -> snapshot ingestion -> baseline promote -> gate evaluation -> report fetch', async () => {
    // 0. Health check
    const healthRes = await request(app.getHttpServer()).get('/api/health').expect(200);
    expect(healthRes.body.status).toBe('ok');

    // 1. Ingest prod golden baseline
    const baseRes = await request(app.getHttpServer())
      .post('/api/snapshots')
      .send(DEMO_PROD_BASELINE)
      .expect(201);
    expect(baseRes.body.id).toBe(DEMO_PROD_BASELINE.id);

    // 2. Promote baseline
    const promoteRes = await request(app.getHttpServer())
      .post(`/api/baselines/${baseRes.body.id}/promote`)
      .send({ notes: 'Smoke test promotion' })
      .expect(201);
    expect(promoteRes.body.isActive).toBe(true);

    // 3. Ingest drifting BLOCK target snapshot
    const targetPayload = buildDemoTargetSnapshot('BLOCK');
    const targetRes = await request(app.getHttpServer())
      .post('/api/snapshots')
      .send(targetPayload)
      .expect(201);

    // 4. Evaluate gate
    const gateRes = await request(app.getHttpServer())
      .post('/api/gate/evaluate')
      .send({
        targetId: targetRes.body.id,
        service: 'payments-api',
        environment: 'prod',
      })
      .expect(201);
    expect(gateRes.body.evaluation.decision).toBe('BLOCK');
    expect(gateRes.body.evaluation.passed).toBe(false);
    expect(gateRes.body.report.id).toBeDefined();

    // 5. Fetch persisted report
    const reportRes = await request(app.getHttpServer())
      .get(`/api/reports/${gateRes.body.report.id}`)
      .expect(200);
    expect(reportRes.body.gateDecision).toBe('BLOCK');
    expect(reportRes.body.payload.summary.byCategory.integrity).toBeGreaterThan(0);

    // 6. Demo simulation endpoint returns PASS without mutating baseline
    const demoRes = await request(app.getHttpServer())
      .post('/api/demo/simulate')
      .send({ scenario: 'PASS' })
      .expect(201);
    expect(demoRes.body.evaluation.decision).toBe('PASS');
    expect(demoRes.body.mutatedProductionBaseline).toBe(false);
  });
});
