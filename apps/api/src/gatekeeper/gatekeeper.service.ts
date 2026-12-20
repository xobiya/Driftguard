import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  DriftCategory,
  DriftReportPayload,
  GateDecisionStatus,
  GateEvaluateRequest,
  GateEvaluationResult,
  GatePolicyInput,
} from '@driftguard/contracts';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { DriftEngineService } from '../drift-engine/drift-engine.service';
import { PrismaService } from '../prisma/prisma.service';
import { SnapshotsService } from '../snapshots/snapshots.service';
import { WebhooksService } from '../webhooks/webhooks.service';

export interface PolicyRules {
  id?: string;
  name?: string;
  maxCriticalAllowed: number;
  maxWarningAllowed: number;
  blockedCategories: DriftCategory[];
  requiredApprovals: number;
  envIgnorePatterns: string[];
  fileIgnorePatterns: string[];
}

export const DEFAULT_POLICY_RULES: PolicyRules = {
  name: 'default-strict',
  maxCriticalAllowed: 0,
  maxWarningAllowed: 3,
  blockedCategories: [],
  requiredApprovals: 0,
  envIgnorePatterns: [],
  fileIgnorePatterns: ['.git/**', '__pycache__/**', 'node_modules/**', '.ipynb_checkpoints/**'],
};

@Injectable()
export class GatekeeperService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(DriftEngineService) private readonly driftEngine: DriftEngineService,
    @Inject(SnapshotsService) private readonly snapshots: SnapshotsService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(WebhooksService) private readonly webhooks: WebhooksService,
  ) {}

  /**
   * Pure gate evaluation method matching and extending the notebook's
   * ProductionDriftGatekeeper.evaluate_tolerances().
   * Returns PASS / WARN / BLOCK with explicit reasons.
   */
  evaluateTolerances(
    report: DriftReportPayload,
    policy: Partial<PolicyRules> = {},
    approvalsCount = 0,
  ): GateEvaluationResult {
    const rules: PolicyRules = { ...DEFAULT_POLICY_RULES, ...policy };
    const blockReasons: string[] = [];
    const warnReasons: string[] = [];

    const totalCritical = report.summary.CRITICAL;
    const totalWarning = report.summary.WARNING;

    if (totalCritical > rules.maxCriticalAllowed) {
      blockReasons.push(
        `Found ${totalCritical} CRITICAL drift item(s), exceeding max allowed (${rules.maxCriticalAllowed}).`,
      );
    }

    for (const blockedCategory of rules.blockedCategories) {
      const catCount = report.summary.byCategory[blockedCategory] ?? 0;
      if (catCount > 0) {
        blockReasons.push(
          `Blocked category '${blockedCategory}' has ${catCount} drift item(s).`,
        );
      }
    }

    if (totalWarning > rules.maxWarningAllowed) {
      warnReasons.push(
        `Found ${totalWarning} WARNING drift item(s), exceeding warning threshold (${rules.maxWarningAllowed}).`,
      );
    }

    if (
      (totalCritical > 0 || totalWarning > 0) &&
      rules.requiredApprovals > 0 &&
      approvalsCount < rules.requiredApprovals
    ) {
      blockReasons.push(
        `Requires ${rules.requiredApprovals} approval(s) for drift promotion, found ${approvalsCount}.`,
      );
    }

    let decision: GateDecisionStatus = 'PASS';
    let passed = true;
    let message = 'GATE PASSED: Target matches baseline tolerance policy.';

    if (blockReasons.length > 0) {
      decision = 'BLOCK';
      passed = false;
      message = `GATE BLOCKED: ${blockReasons[0]}`;
    } else if (warnReasons.length > 0 || totalWarning > 0) {
      decision = 'WARN';
      passed = true;
      message =
        warnReasons[0] ??
        `GATE WARN: Found ${totalWarning} WARNING drift item(s) within tolerance.`;
    }

    return {
      decision,
      passed,
      message,
      reasons: [...blockReasons, ...warnReasons],
      reportId: report.id,
      policyId: rules.id,
      policyName: rules.name,
      evaluatedAt: new Date().toISOString(),
      summary: report.summary,
    };
  }

  async resolvePolicy(
    service: string,
    environment: string,
    policyId?: string,
  ): Promise<PolicyRules> {
    if (policyId) {
      const found = await this.prisma.gatePolicy.findUnique({ where: { id: policyId } });
      if (!found) {
        throw new NotFoundException(`Gate policy '${policyId}' not found`);
      }
      return {
        id: found.id,
        name: found.name,
        maxCriticalAllowed: found.maxCriticalAllowed,
        maxWarningAllowed: found.maxWarningAllowed,
        blockedCategories: (found.blockedCategories as DriftCategory[]) ?? [],
        requiredApprovals: found.requiredApprovals,
        envIgnorePatterns: (found.envIgnorePatterns as string[]) ?? [],
        fileIgnorePatterns: (found.fileIgnorePatterns as string[]) ?? [],
      };
    }

    const active = await this.prisma.gatePolicy.findFirst({
      where: { service, environment, isActive: true },
      orderBy: { updatedAt: 'desc' },
    });

    if (!active) return DEFAULT_POLICY_RULES;

    return {
      id: active.id,
      name: active.name,
      maxCriticalAllowed: active.maxCriticalAllowed,
      maxWarningAllowed: active.maxWarningAllowed,
      blockedCategories: (active.blockedCategories as DriftCategory[]) ?? [],
      requiredApprovals: active.requiredApprovals,
      envIgnorePatterns: (active.envIgnorePatterns as string[]) ?? [],
      fileIgnorePatterns: (active.fileIgnorePatterns as string[]) ?? [],
    };
  }

  async evaluateAndPersist(
    req: GateEvaluateRequest,
    actor = 'ci-agent',
    role = 'CI_AGENT',
  ) {
    const policy = await this.resolvePolicy(req.service, req.environment, req.policyId);

    if (req.reportId) {
      const existingReport = await this.prisma.driftReport.findUnique({
        where: { id: req.reportId },
      });
      if (!existingReport) {
        throw new NotFoundException(`Drift report '${req.reportId}' not found`);
      }
      const payload = existingReport.payload as unknown as DriftReportPayload;
      const result = this.evaluateTolerances(
        { ...payload, id: existingReport.id },
        policy,
        req.approvalsCount,
      );

      await this.prisma.driftReport.update({
        where: { id: existingReport.id },
        data: { gateDecision: result.decision, gateMessage: result.message },
      });

      if (req.dispatchWebhook) {
        await this.webhooks.dispatchGateEvent('gate.evaluated', result);
      }

      return { evaluation: result, report: { ...existingReport, payload } };
    }

    if (!req.targetId) {
      throw new BadRequestException('Provide either reportId or targetId to evaluate gate');
    }

    const targetSnapshot = await this.snapshots.getSnapshotOrThrow(req.targetId);

    let baselineSnapshot;
    if (req.baselineId) {
      baselineSnapshot = await this.snapshots.getSnapshotOrThrow(req.baselineId);
    } else {
      const activeBaseline = await this.snapshots.getActiveBaseline(
        req.service ?? targetSnapshot.service,
        req.environment,
      );
      if (!activeBaseline) {
        throw new NotFoundException(
          `No active baseline found for service='${req.service}' environment='${req.environment}'`,
        );
      }
      baselineSnapshot = this.snapshots.toDomainSnapshot(activeBaseline.snapshot);
    }

    const reportPayload = this.driftEngine.computeDrift(baselineSnapshot, targetSnapshot, {
      envIgnorePatterns: policy.envIgnorePatterns,
      fileIgnorePatterns: policy.fileIgnorePatterns,
    });

    const tempEvaluation = this.evaluateTolerances(reportPayload, policy, req.approvalsCount);

    const savedReport = await this.prisma.driftReport.create({
      data: {
        service: targetSnapshot.service,
        baselineId: baselineSnapshot.id,
        targetId: targetSnapshot.id,
        baselineEnv: baselineSnapshot.environment,
        targetEnv: targetSnapshot.environment,
        criticalCount: reportPayload.summary.CRITICAL,
        warningCount: reportPayload.summary.WARNING,
        infoCount: reportPayload.summary.INFO,
        totalCount: reportPayload.summary.total,
        gateDecision: tempEvaluation.decision,
        gateMessage: tempEvaluation.message,
        payload: reportPayload as unknown as Prisma.InputJsonValue,
      },
    });

    const finalEvaluation: GateEvaluationResult = {
      ...tempEvaluation,
      reportId: savedReport.id,
    };

    await this.audit.record({
      actor,
      role,
      action: 'gate.evaluated',
      entityType: 'report',
      entityId: savedReport.id,
      metadata: {
        decision: finalEvaluation.decision,
        baselineId: baselineSnapshot.id,
        targetId: targetSnapshot.id,
        critical: reportPayload.summary.CRITICAL,
        warning: reportPayload.summary.WARNING,
        policyName: policy.name ?? 'default-strict',
      },
    });

    const webhook = req.dispatchWebhook
      ? await this.webhooks.dispatchGateEvent('gate.evaluated', finalEvaluation)
      : { dispatched: false };

    return {
      evaluation: finalEvaluation,
      report: savedReport,
      webhook,
    };
  }

  async listPolicies(service?: string, environment?: string) {
    return this.prisma.gatePolicy.findMany({
      where: {
        ...(service ? { service } : {}),
        ...(environment ? { environment } : {}),
      },
      orderBy: [{ isActive: 'desc' }, { updatedAt: 'desc' }],
    });
  }

  async createPolicy(input: GatePolicyInput, actor = 'admin', role = 'ADMIN') {
    const created = await this.prisma.gatePolicy.create({
      data: {
        name: input.name,
        service: input.service,
        environment: input.environment,
        maxCriticalAllowed: input.maxCriticalAllowed,
        maxWarningAllowed: input.maxWarningAllowed,
        blockedCategories: input.blockedCategories as unknown as Prisma.InputJsonValue,
        requiredApprovals: input.requiredApprovals,
        envIgnorePatterns: input.envIgnorePatterns as unknown as Prisma.InputJsonValue,
        fileIgnorePatterns: input.fileIgnorePatterns as unknown as Prisma.InputJsonValue,
        isActive: input.isActive,
      },
    });

    await this.audit.record({
      actor,
      role,
      action: 'policy.created',
      entityType: 'policy',
      entityId: created.id,
      metadata: { name: created.name, service: created.service, environment: created.environment },
    });

    return created;
  }

  async updatePolicy(id: string, input: Partial<GatePolicyInput>, actor = 'admin', role = 'ADMIN') {
    const existing = await this.prisma.gatePolicy.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Gate policy '${id}' not found`);
    }

    const updated = await this.prisma.gatePolicy.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.maxCriticalAllowed !== undefined
          ? { maxCriticalAllowed: input.maxCriticalAllowed }
          : {}),
        ...(input.maxWarningAllowed !== undefined
          ? { maxWarningAllowed: input.maxWarningAllowed }
          : {}),
        ...(input.blockedCategories !== undefined
          ? { blockedCategories: input.blockedCategories as unknown as Prisma.InputJsonValue }
          : {}),
        ...(input.requiredApprovals !== undefined
          ? { requiredApprovals: input.requiredApprovals }
          : {}),
        ...(input.envIgnorePatterns !== undefined
          ? { envIgnorePatterns: input.envIgnorePatterns as unknown as Prisma.InputJsonValue }
          : {}),
        ...(input.fileIgnorePatterns !== undefined
          ? { fileIgnorePatterns: input.fileIgnorePatterns as unknown as Prisma.InputJsonValue }
          : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
    });

    await this.audit.record({
      actor,
      role,
      action: 'policy.updated',
      entityType: 'policy',
      entityId: updated.id,
      metadata: { name: updated.name, changes: input },
    });

    return updated;
  }
}
