import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  EnvironmentName,
  EnvironmentSnapshot,
  EnvironmentSnapshotInput,
  PromoteBaselineRequest,
} from '@driftguard/contracts';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { WebhooksService } from '../webhooks/webhooks.service';

@Injectable()
export class SnapshotsService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(WebhooksService) private readonly webhooks: WebhooksService,
  ) {}

  toDomainSnapshot(row: {
    id: string;
    service: string;
    environment: string;
    capturedAt: Date;
    sourceLabel: string;
    envKeys: unknown;
    containers: unknown;
    dependencies: unknown;
    runtime: unknown;
    integrityManifest: unknown;
    ignorePatterns: unknown;
  }): EnvironmentSnapshot {
    return {
      id: row.id,
      service: row.service,
      environment: row.environment as EnvironmentName,
      capturedAt: row.capturedAt.toISOString(),
      sourceLabel: row.sourceLabel,
      envKeys: (row.envKeys as EnvironmentSnapshot['envKeys']) ?? [],
      containers: (row.containers as EnvironmentSnapshot['containers']) ?? [],
      dependencies: (row.dependencies as EnvironmentSnapshot['dependencies']) ?? [],
      runtime: row.runtime as EnvironmentSnapshot['runtime'],
      integrityManifest: (row.integrityManifest as EnvironmentSnapshot['integrityManifest']) ?? {},
      ignorePatterns: (row.ignorePatterns as string[]) ?? [],
    };
  }

  async ingestSnapshot(
    input: EnvironmentSnapshotInput,
    actor = 'system',
    role = 'CI_AGENT',
  ) {
    const id = input.id ?? randomUUID();
    const capturedAt = input.capturedAt ? new Date(input.capturedAt) : new Date();

    const normalized: EnvironmentSnapshot = {
      id,
      service: input.service ?? 'default',
      environment: input.environment,
      capturedAt: capturedAt.toISOString(),
      sourceLabel: input.sourceLabel,
      containers: input.containers ?? [],
      envKeys: (input.envKeys ?? []).map((e) => ({
        key: e.key,
        isSet: e.isSet,
        valueHash: e.valueHash ?? '',
      })),
      dependencies: input.dependencies ?? [],
      runtime: input.runtime,
      integrityManifest: input.integrityManifest ?? {},
      ignorePatterns: input.ignorePatterns ?? [],
    };

    const created = await this.prisma.snapshot.create({
      data: {
        id: normalized.id,
        service: normalized.service,
        environment: normalized.environment,
        capturedAt,
        sourceLabel: normalized.sourceLabel,
        envKeys: normalized.envKeys as unknown as Prisma.InputJsonValue,
        containers: normalized.containers as unknown as Prisma.InputJsonValue,
        dependencies: normalized.dependencies as unknown as Prisma.InputJsonValue,
        runtime: normalized.runtime as unknown as Prisma.InputJsonValue,
        integrityManifest: normalized.integrityManifest as unknown as Prisma.InputJsonValue,
        ignorePatterns: normalized.ignorePatterns as unknown as Prisma.InputJsonValue,
        payload: normalized as unknown as Prisma.InputJsonValue,
      },
    });

    await this.audit.record({
      actor,
      role,
      action: 'snapshot.ingested',
      entityType: 'snapshot',
      entityId: created.id,
      metadata: {
        service: created.service,
        environment: created.environment,
        sourceLabel: created.sourceLabel,
        envKeyCount: normalized.envKeys.length,
        dependencyCount: normalized.dependencies.length,
        integrityFileCount: Object.keys(normalized.integrityManifest).length,
      },
    });

    return this.toDomainSnapshot(created);
  }

  async listSnapshots(filters: { service?: string; environment?: string; limit?: number } = {}) {
    const safeLimit = Math.min(Math.max(filters.limit ?? 50, 1), 200);
    const rows = await this.prisma.snapshot.findMany({
      where: {
        ...(filters.service ? { service: filters.service } : {}),
        ...(filters.environment ? { environment: filters.environment } : {}),
      },
      orderBy: { capturedAt: 'desc' },
      take: safeLimit,
    });
    return rows.map((row) => this.toDomainSnapshot(row));
  }

  async getSnapshotOrThrow(id: string): Promise<EnvironmentSnapshot> {
    const row = await this.prisma.snapshot.findUnique({ where: { id } });
    if (!row) {
      throw new NotFoundException(`Snapshot '${id}' not found`);
    }
    return this.toDomainSnapshot(row);
  }

  async listBaselines(filters: { service?: string; environment?: string; activeOnly?: boolean } = {}) {
    return this.prisma.baseline.findMany({
      where: {
        ...(filters.service ? { service: filters.service } : {}),
        ...(filters.environment ? { environment: filters.environment } : {}),
        ...(filters.activeOnly ? { isActive: true } : {}),
      },
      include: {
        snapshot: true,
      },
      orderBy: { promotedAt: 'desc' },
    });
  }

  async getActiveBaseline(service: string, environment: string) {
    return this.prisma.baseline.findFirst({
      where: { service, environment, isActive: true },
      include: { snapshot: true },
      orderBy: { promotedAt: 'desc' },
    });
  }

  async promoteBaseline(
    snapshotId: string,
    body: PromoteBaselineRequest,
    actor = 'admin',
    role = 'ADMIN',
  ) {
    const snapshot = await this.prisma.snapshot.findUnique({ where: { id: snapshotId } });
    if (!snapshot) {
      throw new NotFoundException(`Snapshot '${snapshotId}' not found`);
    }

    const service = body.service ?? snapshot.service;
    const environment = body.environment ?? snapshot.environment;
    const promotedBy = body.promotedBy ?? actor;

    const baseline = await this.prisma.$transaction(async (tx) => {
      await tx.baseline.updateMany({
        where: { service, environment, isActive: true },
        data: { isActive: false },
      });

      return tx.baseline.create({
        data: {
          service,
          environment,
          snapshotId: snapshot.id,
          isActive: true,
          promotedBy,
          notes: body.notes ?? null,
        },
        include: { snapshot: true },
      });
    });

    await this.audit.record({
      actor: promotedBy,
      role,
      action: 'baseline.promoted',
      entityType: 'baseline',
      entityId: baseline.id,
      metadata: {
        service,
        environment,
        snapshotId: snapshot.id,
        sourceLabel: snapshot.sourceLabel,
        notes: body.notes ?? null,
      },
    });

    await this.webhooks.dispatchGateEvent('baseline.promoted', {
      baselineId: baseline.id,
      service,
      environment,
      snapshotId: snapshot.id,
      promotedBy,
    });

    return baseline;
  }
}
