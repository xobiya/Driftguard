import type {
  DemoScenario,
  DriftReportPayload,
  EnvironmentSnapshot,
  GateEvaluationResult,
  GatePolicyInput,
} from '@driftguard/contracts';

// Browser requests stay same-origin. The Next.js route handler under /api
// injects the server-only dashboard credential before calling NestJS.
const API_BASE = '/api';

export interface BaselineRecord {
  id: string;
  service: string;
  environment: string;
  snapshotId: string;
  isActive: boolean;
  promotedBy: string;
  notes: string | null;
  promotedAt: string;
  snapshot: EnvironmentSnapshot;
}

export interface ReportRecord {
  id: string;
  service: string;
  baselineId: string;
  targetId: string;
  baselineEnv: string;
  targetEnv: string;
  comparedAt: string;
  criticalCount: number;
  warningCount: number;
  infoCount: number;
  totalCount: number;
  gateDecision: 'PASS' | 'WARN' | 'BLOCK' | null;
  gateMessage: string | null;
  payload: DriftReportPayload;
  commit?: string;
  imageTag?: string;
}

export interface GatePolicyRecord extends GatePolicyInput {
  id: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogRecord {
  id: string;
  actor: string;
  role: string;
  action: string;
  entityType: string;
  entityId: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface DemoSimulationResponse {
  scenario: DemoScenario;
  mutatedProductionBaseline: boolean;
  baseline: EnvironmentSnapshot;
  target: EnvironmentSnapshot;
  report: DriftReportPayload;
  evaluation: GateEvaluationResult;
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      'content-type': 'application/json',
      ...(init?.headers ?? {}),
    },
    cache: 'no-store',
  });
  if (!res.ok) {
    const text = await res.text();
    let message = 'Unable to connect to DriftGuard service.';
    try {
      const parsed = JSON.parse(text) as { message?: string; error?: string };
      if (typeof parsed?.message === 'string' && parsed.message.trim()) {
        message = parsed.message;
      }
    } catch {
      if (text && text.length < 120) message = text;
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getSnapshots: (service?: string) =>
    apiFetch<EnvironmentSnapshot[]>(
      service ? `/snapshots?service=${encodeURIComponent(service)}` : '/snapshots',
    ),
  getBaselines: (service?: string) =>
    apiFetch<BaselineRecord[]>(
      service ? `/baselines?service=${encodeURIComponent(service)}` : '/baselines',
    ),
  getReports: (service?: string) =>
    apiFetch<ReportRecord[]>(
      service ? `/reports?service=${encodeURIComponent(service)}` : '/reports',
    ),
  getReport: (id: string) => apiFetch<ReportRecord>(`/reports/${id}`),
  getPolicies: (service?: string) =>
    apiFetch<GatePolicyRecord[]>(
      service ? `/gate/policies?service=${encodeURIComponent(service)}` : '/gate/policies',
    ),
  getAuditLogs: () => apiFetch<AuditLogRecord[]>('/audit?limit=40'),
  promoteBaseline: (snapshotId: string, notes?: string) =>
    apiFetch<BaselineRecord>(`/baselines/${snapshotId}/promote`, {
      method: 'POST',
      body: JSON.stringify({ notes, promotedBy: 'dashboard-admin' }),
    }),
  updatePolicy: (id: string, data: Partial<GatePolicyInput>) =>
    apiFetch<GatePolicyRecord>(`/gate/policies/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  ingestSnapshot: (snapshot: unknown) =>
    apiFetch<EnvironmentSnapshot>('/snapshots', {
      method: 'POST',
      body: JSON.stringify(snapshot),
    }),
  evaluateGate: (body: {
    targetId?: string;
    reportId?: string;
    service?: string;
    environment?: string;
    approvalsCount?: number;
  }) =>
    apiFetch<{ evaluation: GateEvaluationResult; report: ReportRecord }>('/gate/evaluate', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  runDemo: (scenario: DemoScenario) =>
    apiFetch<DemoSimulationResponse>('/demo/simulate', {
      method: 'POST',
      body: JSON.stringify({ scenario }),
    }),
};
