# DriftGuard — Report Outline (PDF Draft)

## 1. Problem Statement
- **Context**: Modern apps run across multiple environments (dev/staging/prod) with containers, env vars, runtime versions, and lockfiles.
- **Defect class**: *Environment/configuration drift* causes "works in staging, fails in prod" incidents, security misconfiguration, and non-reproducible deployments.
- **Goal**: Detect, classify, and explain drift early with deterministic rules and actionable remediation.
- **Scope**: Docker container metadata, `.env` key presence/value-hash metadata (no plaintext secrets), dependency lock versions (npm/composer/pip), runtime versions.

## 2. System Architecture
- **Components**:
  - Collector CLI (`apps/collector`): gathers live Docker/fixture snapshots, redacts secrets (SHA-256), validates schema.
  - Drift Engine (`packages/drift-engine`): pure deterministic `computeDrift(baseline, target)` function.
  - API (`apps/api`): ingest snapshots, compare, persist history (PostgreSQL + Prisma).
  - Dashboard (`apps/web`): matrix, comparison table, trend chart, simulator/upload.
- **Data flow**: Source -> Collector (normalize/redact/validate) -> API (store) -> Drift Engine (compare) -> DB (history) -> Dashboard.
- **Diagram**: include Mermaid architecture diagram from README.

## 3. Data Model & Security Design
- `EnvironmentSnapshot` schema (containers, envKeys, dependencies, runtime).
- **Secret handling decision**:
  - Never persist/log raw env values.
  - Store `valueHash = SHA-256(value)` + `isSet`.
  - Zod strict schema rejects unknown `value` fields; API defense-in-depth strips/rejects plaintext.
- Rationale: enables drift detection (changed vs same) without secret exposure.

## 4. Severity Matrix & Rules
| Severity | Category | Condition | Example | Remediation |
|---|---|---|---|---|
| CRITICAL | env | Baseline key missing/unset in target | `SENDGRID_API_KEY` missing in dev | Provision key securely; align config |
| CRITICAL | container | Container missing in target | `redis` missing in dev | Deploy service or update baseline |
| CRITICAL | container/runtime/dependency | Major version mismatch | Node 20 -> 18, redis 7 -> 8 | Align major versions; test upgrade path |
| CRITICAL | container | Port binding changed on active service | `3000:3000` -> `3001:3000` | Reconcile ports/firewall/routing |
| WARNING | dependency/container | Minor/patch drift | lodash 4.17.21 -> 4.17.22 | Re-lock and rebuild |
| WARNING | env | Value hash changed (non-empty) | `APP_KEY` hash differs | Verify intended; rotate/align |
| WARNING | container | Restart policy/resource limit differs | memory 512Mi -> 1024Mi | Align limits/policies |
| INFO | env/container | Added optional key/label/metadata | extra `FEATURE_FLAG_X` | Document/confirm intent |
| INFO | container | Non-breaking status diff in local dev | status differs in dev | Note only; usually non-breaking |

Determinism: items sorted by severity rank, then category, then path.

## 5. Implementation Highlights
- Pure diff engine with unit tests (Vitest).
- Prisma schema for `Snapshot` and `DriftReport` history.
- REST endpoints for ingest/compare/history/seed.
- React dashboard with matrix cards, filterable table, trend chart, simulator.
- Docker Compose stack (db + api + web + seed) with health checks.

## 6. Test Cases & Results
- **TC1 Redaction**: `redactEnvMap` outputs SHA-256 hashes; no plaintext field present.
- **TC2 Schema enforcement**: snapshot containing `envKeys[].value` is rejected.
- **TC3 Missing env key**: baseline key absent in target => CRITICAL.
- **TC4 Env hash drift**: same key, different hash => WARNING.
- **TC5 Missing container**: container absent in target => CRITICAL.
- **TC6 Port drift**: changed ports on active service => CRITICAL.
- **TC7 Version classification**: major => CRITICAL, minor/patch => WARNING.
- **TC8 Dependency drift**: major mismatch CRITICAL; patch WARNING; added INFO.
- **TC9 Runtime drift**: Node major mismatch => CRITICAL.
- **TC10 Determinism**: same inputs produce same ordering (severity/category/path).
- **Integration smoke**: `docker compose up --build` starts db/api/web; seed populates demo; compare returns report.

## 7. Demo Scenario (Live)
1. Open dashboard (seeded). Show prod/staging/dev matrix.
2. Compare prod -> dev: highlight missing `SENDGRID_API_KEY` (CRITICAL), missing `redis` container (CRITICAL), Node major mismatch (CRITICAL).
3. Run simulator "Upgrade Redis image in staging" -> compare shows major image tag drift.
4. Upload/paste a JSON snapshot to show schema validation and redaction enforcement.

## 8. Limitations & Future Work
- Live collector captures Docker + selected process env keys; full secret-manager/manifest integration is future work.
- No auth/RBAC on API (demo scope); add auth and audit logging for production.
- Rule engine is static; future: configurable policies, required-key allowlists, environment-specific exemptions.
- Add SBOM/lockfile parsers for deeper dependency graphs and vulnerability correlation.
- Add scheduled collection agents and alerting (Slack/email/webhook).
