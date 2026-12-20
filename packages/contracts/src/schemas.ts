import { z } from 'zod';

export const EnvironmentNameSchema = z.enum(['dev', 'staging', 'prod']);
export type EnvironmentName = z.infer<typeof EnvironmentNameSchema>;

export const SeveritySchema = z.enum(['CRITICAL', 'WARNING', 'INFO']);
export type Severity = z.infer<typeof SeveritySchema>;

export const DriftCategorySchema = z.enum([
  'runtime',
  'container',
  'dependency',
  'config',
  'integrity',
]);
export type DriftCategory = z.infer<typeof DriftCategorySchema>;

export const InspectorGroupSchema = z.enum([
  'runtime',
  'dependencies',
  'config',
  'integrity',
]);
export type InspectorGroup = z.infer<typeof InspectorGroupSchema>;

export const EcosystemSchema = z.enum(['npm', 'composer', 'pip']);
export type Ecosystem = z.infer<typeof EcosystemSchema>;

export const GateDecisionStatusSchema = z.enum(['PASS', 'WARN', 'BLOCK']);
export type GateDecisionStatus = z.infer<typeof GateDecisionStatusSchema>;

export const RoleSchema = z.enum(['ADMIN', 'CI_AGENT', 'VIEWER']);
export type Role = z.infer<typeof RoleSchema>;

export const ContainerSchema = z.object({
  name: z.string().min(1),
  image: z.string().min(1),
  imageDigest: z.string().optional(),
  tag: z.string().min(1),
  status: z.string().min(1).default('running'),
  ports: z.array(z.string()).default([]),
  restartPolicy: z.string().default('always'),
  cpuLimit: z.string().default(''),
  memoryLimit: z.string().default(''),
  labels: z.record(z.string(), z.string()).default({}),
});
export type ContainerSnapshot = z.infer<typeof ContainerSchema>;

/**
 * Env keys NEVER store raw secret values.
 * Only key name, whether it is set, and an optional SHA-256 hex digest of its value.
 */
export const EnvKeySchema = z
  .object({
    key: z.string().min(1),
    isSet: z.boolean(),
    valueHash: z
      .string()
      .regex(/^(?:[a-f0-9]{64})?$/i, 'valueHash must be a SHA-256 hex digest or empty string')
      .default(''),
  })
  .strict();
export type EnvKeySnapshot = z.infer<typeof EnvKeySchema>;

export const DependencySchema = z.object({
  ecosystem: EcosystemSchema,
  name: z.string().min(1),
  version: z.string().min(1),
  isDev: z.boolean().default(false),
});
export type DependencySnapshot = z.infer<typeof DependencySchema>;

export const RuntimeSchema = z.object({
  os: z.string().min(1),
  kernel: z.string().default(''),
  architecture: z.string().optional(),
  nodeVersion: z.string().optional(),
  pythonVersion: z.string().optional(),
  phpVersion: z.string().optional(),
  dockerVersion: z.string().optional(),
});
export type RuntimeSnapshot = z.infer<typeof RuntimeSchema>;

/**
 * File integrity manifest mapping relative POSIX path -> SHA-256 hex digest.
 */
export const IntegrityManifestSchema = z.record(
  z.string().min(1),
  z.string().regex(/^[a-f0-9]{64}$/i, 'Integrity hash must be a valid SHA-256 hex digest'),
);
export type IntegrityManifest = z.infer<typeof IntegrityManifestSchema>;

export const EnvironmentSnapshotSchema = z.object({
  id: z.string().uuid().optional(),
  service: z.string().min(1).default('default'),
  environment: EnvironmentNameSchema,
  capturedAt: z.string().datetime({ offset: true }).optional(),
  sourceLabel: z.string().min(1),
  containers: z.array(ContainerSchema).default([]),
  envKeys: z.array(EnvKeySchema).default([]),
  dependencies: z.array(DependencySchema).default([]),
  runtime: RuntimeSchema,
  integrityManifest: IntegrityManifestSchema.default({}),
  ignorePatterns: z.array(z.string()).default([]),
});
export type EnvironmentSnapshotInput = z.infer<typeof EnvironmentSnapshotSchema>;

export interface EnvironmentSnapshot extends Omit<EnvironmentSnapshotInput, 'id' | 'capturedAt'> {
  id: string;
  capturedAt: string;
}

export const DriftItemSchema = z.object({
  category: DriftCategorySchema,
  path: z.string().min(1),
  severity: SeveritySchema,
  baselineValue: z.unknown(),
  targetValue: z.unknown(),
  remediationHint: z.string().min(1),
});
export type DriftItem = z.infer<typeof DriftItemSchema>;

export const DriftSummarySchema = z.object({
  CRITICAL: z.number().int().nonnegative(),
  WARNING: z.number().int().nonnegative(),
  INFO: z.number().int().nonnegative(),
  total: z.number().int().nonnegative(),
  byCategory: z.object({
    runtime: z.number().int().nonnegative(),
    container: z.number().int().nonnegative(),
    dependency: z.number().int().nonnegative(),
    config: z.number().int().nonnegative(),
    integrity: z.number().int().nonnegative(),
  }),
});
export type DriftSummary = z.infer<typeof DriftSummarySchema>;

export const DriftReportSchema = z.object({
  id: z.string().uuid().optional(),
  baselineId: z.string().min(1),
  targetId: z.string().min(1),
  service: z.string().min(1),
  baselineEnv: EnvironmentNameSchema,
  targetEnv: EnvironmentNameSchema,
  comparedAt: z.string().datetime({ offset: true }),
  summary: DriftSummarySchema,
  items: z.array(DriftItemSchema),
});
export type DriftReportPayload = z.infer<typeof DriftReportSchema>;

export const GatePolicySchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(1),
  service: z.string().min(1).default('default'),
  environment: EnvironmentNameSchema.default('prod'),
  maxCriticalAllowed: z.number().int().nonnegative().default(0),
  maxWarningAllowed: z.number().int().nonnegative().default(3),
  blockedCategories: z.array(DriftCategorySchema).default([]),
  requiredApprovals: z.number().int().nonnegative().default(0),
  envIgnorePatterns: z.array(z.string()).default([]),
  fileIgnorePatterns: z.array(z.string()).default(['.git/**', '__pycache__/**', 'node_modules/**', '.ipynb_checkpoints/**']),
  isActive: z.boolean().default(true),
});
export type GatePolicyInput = z.infer<typeof GatePolicySchema>;

export const GateEvaluateRequestSchema = z.object({
  baselineId: z.string().min(1).optional(),
  targetId: z.string().min(1).optional(),
  reportId: z.string().uuid().optional(),
  service: z.string().min(1).default('default'),
  environment: EnvironmentNameSchema.default('prod'),
  policyId: z.string().uuid().optional(),
  approvalsCount: z.number().int().nonnegative().default(0),
  dispatchWebhook: z.boolean().default(false),
});
export type GateEvaluateRequest = z.infer<typeof GateEvaluateRequestSchema>;

export const GateEvaluationResultSchema = z.object({
  decision: GateDecisionStatusSchema,
  passed: z.boolean(),
  message: z.string(),
  reasons: z.array(z.string()),
  reportId: z.string().optional(),
  policyId: z.string().optional(),
  policyName: z.string().optional(),
  evaluatedAt: z.string().datetime({ offset: true }),
  summary: DriftSummarySchema,
});
export type GateEvaluationResult = z.infer<typeof GateEvaluationResultSchema>;

export const PromoteBaselineRequestSchema = z.object({
  service: z.string().min(1).optional(),
  environment: EnvironmentNameSchema.optional(),
  notes: z.string().max(500).optional(),
  promotedBy: z.string().min(1).optional(),
});
export type PromoteBaselineRequest = z.infer<typeof PromoteBaselineRequestSchema>;

export const DemoScenarioSchema = z.enum(['PASS', 'WARN', 'BLOCK']);
export type DemoScenario = z.infer<typeof DemoScenarioSchema>;

export const RunDemoRequestSchema = z.object({
  scenario: DemoScenarioSchema,
});
export type RunDemoRequest = z.infer<typeof RunDemoRequestSchema>;
