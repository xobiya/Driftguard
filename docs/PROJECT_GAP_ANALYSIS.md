# Project Gap Analysis — Container & Environment Drift Monitor

**Project:** DriftGuard (`2.0.0`)  
**Repository:** `C:\Users\dell\Documents\driftguard`  
**Analysis date:** 2026-12-20  
**Phase:** Phase 1 — Existing Project Audit  
**Method:** Static source inspection, route/service/schema review, dependency/config review, and local test execution. No application source files were modified during this audit.

---

## 1. Executive Summary

The repository is not a blank project. It contains a working, tested **DriftGuard 2.0** monorepo with:

- A NestJS REST API with snapshot ingestion, deterministic drift comparison, gate policies, gate evaluation, reports, audit logs, API-key authentication, and HMAC-signed webhooks.
- A Next.js 14 App Router dashboard with overview, drift inspector, baselines/policies, audit log, demo, and UI-preview screens.
- A shared TypeScript contracts package with Zod schemas and comparison helpers.
- A Node/TypeScript collector CLI that produces real OS, Node.js, npm dependency, environment-key-hash, and file-integrity snapshots.
- A PostgreSQL/Prisma persistence layer with six models.
- A standalone Python FastAPI/IsolationForest scoring service.
- Docker Compose definitions for PostgreSQL, API, web, and ML services.

The verified local test suites pass:

- `@driftguard/contracts`: 4/4 tests passed.
- `@driftguard/api`: 11/11 tests passed, including one Supertest smoke E2E test with an in-memory Prisma mock.

However, the existing implementation is **narrower than the requested target system**. It is primarily a CI drift/gate system for `service` + `environment` string pairs. The requested platform requires first-class projects, environments, collectors, users, roles, permissions, baseline versioning, environment comparison matrices, drift lifecycle, monitoring schedules, notifications, reports, and full frontend/backend integration.

The most important gaps are:

1. No user/role/permission model, login, session management, or frontend authentication integration.
2. No first-class Project, Environment, or Collector entities and no CRUD APIs for them.
3. The required **Python configuration collector does not exist**; the working collector is TypeScript/Node, and the Python service is an unintegrated ML scorer.
4. No monitoring scheduler, scan history, or background collection.
5. No drift-record lifecycle (open/investigating/resolved/accepted/ignored, assignment, notes, resolution time).
6. No real environment-to-environment comparison matrix.
7. The web app can silently display seeded fallback data when the API is unavailable, and it sends no authentication headers.
8. Authentication is disabled by default and unauthenticated requests become `ADMIN`.
9. There are no Prisma migrations; deployment relies on `prisma db push`.
10. The required documentation set is largely missing, and existing docs are stale/partially aspirational.

**Recommendation:** Preserve the working DriftGuard 2.0 core, formally baseline the existing schema, then extend it incrementally toward the target architecture. Do not rebuild the application or replace the proven drift engine, API-key guard, Zod contracts, or existing UI.

---

## 2. Verification Evidence

### 2.1 Commands executed

| Command | Result |
|---|---|
| `npm test` | Passed: 4 contracts tests + 11 API tests |
| `git status --short` | Working tree has uncommitted frontend refactor files under `apps/web` |
| Static inspection | Performed across `apps/api`, `apps/web`, `apps/collector`, `apps/ml`, `packages/contracts`, `docs`, root config, and Docker files |

### 2.2 Runtime limits

- Docker CLI is installed, but the Docker daemon was unavailable during the audit (`docker compose ps` could not connect). Container runtime behavior was therefore **not verified live**.
- The API tests use `SKIP_DB_CONNECT=true` and an in-memory Prisma mock; real PostgreSQL integration was **not verified**.
- `npm run build` completed successfully: contracts, API, collector, and web compiled; Next.js generated all 9 static routes.

### 2.3 Working tree note

The working tree contains active uncommitted changes, all under `apps/web`:

- Modified: `baselines/page.tsx`, `globals.css`, `page.tsx`, `ui-preview/page.tsx`, `AppShell.tsx`, `DriftDiffViewer.tsx`, `Skeletons.tsx`, `StatusBadge.tsx`, `DriftContext.tsx`, `api.ts`, `fixtures.ts`, `tailwind.config.js`.
- Deleted: `CopyButton.tsx`, `ErrorBanner.tsx`, `GateDrawer.tsx`, `PromoteModal.tsx`, `Skeleton.tsx`, `TrendChart.tsx`, `dashboard-store.tsx`, `mock-fixtures.ts`, `use-fixture.ts`.

These changes are treated as existing work and must be preserved. No source files were overwritten during this audit.

---

## 3. Current Implemented Architecture

### 3.1 Frontend

| Area | Current implementation |
|---|---|
| Framework | Next.js `14.2.15`, React `18.3.1`, App Router |
| Language | Strict TypeScript with `@/*` alias |
| Styling | Tailwind CSS `3.4.14`, custom light/dark semantic tokens |
| Fonts | Inter and JetBrains Mono via `next/font/google` |
| Routes | `/`, `/inspector`, `/baselines`, `/audit`, `/demo`, `/ui-preview` |
| Shell | `AppShell` with collapsible desktop sidebar, mobile drawer, service/environment selectors, theme toggle, command palette, gate drawer |
| State | React Context (`DriftProvider`) plus local component state |
| API client | `apps/web/src/lib/api.ts` using `fetch` with `cache: 'no-store'` |
| Validation | Zod `GatePolicySchema.safeParse()` in the baselines policy form |
| Data | Live API reads/mutations, demo simulation API, and seeded fallback fixtures |
| Charts | Hand-built SVG chart/gauge/bars; no Recharts |
| Icons | Text abbreviations; no Lucide |
| Components | Custom components; no shadcn/ui/Radix |

### 3.2 Backend

| Area | Current implementation |
|---|---|
| Framework | NestJS `10.4.22`, global `/api` prefix, Express platform |
| Bootstrap | `apps/api/src/main.ts`; CORS from `CORS_ORIGIN`, default open CORS with credentials |
| Modules | `PrismaModule`, `AuthModule`, `AuditModule`, `WebhooksModule`, `DriftEngineModule`, `SnapshotsModule`, `GatekeeperModule`, `DemoModule` |
| Auth | Global `ApiKeyGuard`, SHA-256 key hashing, timing-safe comparison, env and DB key sources, `ADMIN`/`CI_AGENT`/`VIEWER` roles |
| Validation | Per-route `ZodValidationPipe` and shared Zod schemas |
| Drift engine | Deterministic comparison of containers, env keys, dependencies, runtime, and file integrity |
| Gatekeeper | `PASS`/`WARN`/`BLOCK`, tolerances, blocked categories, approval counts, persisted reports |
| Webhooks | HMAC-SHA256 signed JSON dispatch for gate evaluation and baseline promotion |
| Audit | `AuditLog` creation and recent-list API |
| Swagger | Not implemented |

Current routes:

- `GET /api/health`
- `GET /api/audit`
- `POST /api/demo/simulate`
- `POST /api/gate/evaluate`
- `GET /api/gate/policies`
- `POST /api/gate/policies`
- `PATCH /api/gate/policies/:id`
- `GET /api/reports`
- `GET /api/reports/:id`
- `POST /api/snapshots`
- `GET /api/snapshots`
- `GET /api/snapshots/:id`
- `GET /api/baselines`
- `POST /api/baselines/:id/promote`

### 3.3 Database

`apps/api/prisma/schema.prisma` defines six models:

- `Snapshot`
- `Baseline`
- `DriftReport`
- `GatePolicy`
- `AuditLog`
- `ApiKey`

Relations:

- `Baseline.snapshot` → `Snapshot`
- `DriftReport.baseline` → `Snapshot` via named relation `BaselineSnapshot`
- `DriftReport.target` → `Snapshot` via named relation `TargetSnapshot`

Indexes exist on snapshot/service/environment/time, baseline service/environment/active, report time and service/env/time, audit time and entity, and a unique constraint on `GatePolicy(service, environment, name)`.

There are **no Prisma migrations** checked in. Docker Compose starts the API with `prisma db push`.

### 3.4 Collector and contracts

The working collector is TypeScript/Node:

- CLI: `apps/collector/src/cli.ts`
- Logic: `apps/collector/src/collector.ts`
- Binary: `driftguard-agent`
- Collects: OS platform/release/architecture, Node version, root `package.json` npm dependencies, env variable key names with SHA-256 hashes, and a recursive file-integrity manifest.
- Supports `--out`, `--api-url`, `--api-key`, `--evaluate`, `--webhook`, `--ignore-env`, `--allow-env`, and `--ignore-files`.
- Always emits `containers: []`; no Docker/container discovery.
- No database discovery, Python/PHP runtime detection, pnpm/yarn/pip/Composer collection, schema version, or collector tests.

The Python application under `apps/ml` is a standalone FastAPI scorer:

- `GET /health`, `POST /score`
- IsolationForest fitted on synthetic profiles at startup
- Returns `riskScore`, `riskLevel`, `isAnomaly`, `anomalyScore`, and `factors`
- Has three pytest tests, but they are not wired into the root test command
- `DRIFTGUARD_ML_URL` is configured in Compose but never read by the API; scores are not persisted or displayed

### 3.5 Infrastructure

- `docker-compose.yml` defines `db`, `ml`, `api`, and `web`.
- PostgreSQL `16-alpine`, exposed on host port `5435`.
- API on `4000`, web on `5173`, ML on `8000`.
- Named volume `pgdata` for PostgreSQL only.
- Healthchecks exist for db, ML, and API; no web healthcheck.
- API image runs `prisma db push` on startup.
- No restart policies, resource limits, TLS, reverse proxy, non-root container users, or seed service.
- API `CORS_ORIGIN` defaults to `http://localhost:5173`; the guard permits open CORS when unset.
- `NEXT_PUBLIC_API_URL` is inlined at Next build time and defaults to `http://localhost:4000/api`.

---

## 4. Feature Classification

Legend:

- **COMPLETED** — implemented and verified in source/tests.
- **PARTIALLY IMPLEMENTED** — a meaningful subset exists, but required behavior is missing.
- **NOT IMPLEMENTED** — no working implementation found.
- **NEEDS IMPROVEMENT** — exists but has correctness, security, reliability, or integration defects.
- **BLOCKED** — cannot be completed until a prerequisite decision or dependency is resolved.

| Target feature | Status | Evidence and gap |
|---|---|---|
| NestJS API foundation | **COMPLETED** | NestJS 10 app, modules, `/api` prefix, CORS, Prisma lifecycle, health endpoint. |
| Shared Zod contracts | **COMPLETED** | Snapshot, dependency, container, env-key, runtime, drift, gate, role, and demo schemas; 4 passing tests. |
| Snapshot ingestion/list/get | **COMPLETED** | `POST/GET /api/snapshots`, validated payloads, JSONB persistence, audit entry. |
| Deterministic drift comparison | **COMPLETED** | `DriftEngineService.computeDrift()` covers containers, config/env, dependencies, runtime, integrity; 5 passing tests. |
| Gate policy CRUD subset | **PARTIALLY IMPLEMENTED** | List/create/update exist; no delete/archive, no version history; update ignores `service`/`environment`. |
| Gate evaluation and report persistence | **COMPLETED** | `POST /api/gate/evaluate`, PASS/WARN/BLOCK, persisted `DriftReport` payload; smoke E2E passes. |
| Report retrieval | **PARTIALLY IMPLEMENTED** | JSON list/detail endpoints exist; no PDF/CSV/JSON export endpoint or report UI. |
| Audit log recording and listing | **PARTIALLY IMPLEMENTED** | `GET /api/audit` and several audit events exist; no filtering, export, retention, or complete event coverage. |
| API-key machine auth | **PARTIALLY IMPLEMENTED** | Hashing, timing-safe comparison, env/DB keys, roles; no issuance UI, rotation, expiry, revocation, scoping, or secure default. |
| User login/logout/profile | **NOT IMPLEMENTED** | No user model, login route, session, JWT, cookies, or frontend auth screens. |
| Role and permission management | **NOT IMPLEMENTED** | Three hard-coded roles in guard/contracts; no permission entities, admin UI, or granular checks. |
| Project management | **NOT IMPLEMENTED** | No Project model, endpoints, assignment, archive, or project statistics. |
| Environment registration/management | **PARTIALLY IMPLEMENTED** | `service` string and `environment` enum exist in payloads/API/UI; no Environment entity, CRUD, status, schedule, collector association, host/OS metadata, or ownership. |
| Python configuration collector | **NOT IMPLEMENTED** | `apps/ml` is a Python scorer, not a configuration collector. The collector is Node/TypeScript. |
| Collector management | **NOT IMPLEMENTED** | No collector entity, registration, credential generation, status, last communication, failure history, or rotation UI. |
| Collector credential isolation | **NEEDS IMPROVEMENT** | API keys are shared machine credentials; collectors are not scoped to environments; dev keys are published in examples/seed/README. |
| Configuration snapshot history | **PARTIALLY IMPLEMENTED** | Snapshots are stored and listed; no retention, schema version, snapshot-to-snapshot diff endpoint, or fine filtering. |
| Snapshot schema versioning | **NOT IMPLEMENTED** | No `schemaVersion`, compatibility transform, or version negotiation; duplicated JSON columns can diverge. |
| Baseline management | **PARTIALLY IMPLEMENTED** | Active baseline listing and transactional promotion exist; no create/edit/version/import/export/allowed-difference rules. |
| Environment comparison matrix | **NOT IMPLEMENTED** | Gate evaluation compares baseline vs target; no two-or-more environment comparison table with MATCH/DIFFERENT/MISSING/EXTRA/UNKNOWN statuses. |
| Automated drift detection core | **PARTIALLY IMPLEMENTED** | Engine detects runtime/container/dependency/config/integrity changes and severity; no first-class `DriftRecord` history or duplicate suppression. |
| Drift severity classification | **PARTIALLY IMPLEMENTED** | CRITICAL/WARNING/INFO rules exist; they are hard-coded in the engine rather than configurable policy rules. |
| Drift lifecycle and investigation | **NOT IMPLEMENTED** | No status, assignment, notes, resolution timestamp, investigation history, or workflow endpoints. |
| Monitoring/scheduling | **NOT IMPLEMENTED** | No `ScheduleModule`, cron jobs, scan records, overlap prevention, or background collection. |
| BullMQ/Redis queue | **NOT IMPLEMENTED** | No queue dependency or worker; not required yet by current workload. |
| Dashboard | **PARTIALLY IMPLEMENTED** | Professional custom UI with real report metrics, but limited summary cards, hand-built charts, static preview time, local stability heuristic, hardcoded service/env lists, and fallback fixtures. |
| Drift investigation UI | **PARTIALLY IMPLEMENTED** | `/inspector` displays diff details; no assignment, notes, status changes, or resolution history. |
| Notifications | **PARTIALLY IMPLEMENTED** | Outbound HMAC webhook exists; no in-app notifications, email, preferences, delivery history, or deduplication. |
| Reports | **PARTIALLY IMPLEMENTED** | JSON report API exists; no generated report documents, PDF/CSV/JSON export, or report-management page. |
| Swagger/OpenAPI | **NOT IMPLEMENTED** | No `@nestjs/swagger`, decorators, or docs route. |
| Web authentication integration | **NOT IMPLEMENTED** | Web API client sends no auth headers; no login/session/role-aware rendering. |
| Recharts/Lucide/Motion/shadcn-ui | **NOT IMPLEMENTED** | Custom Tailwind/CSS/SVG components are used instead. |
| React Hook Form/TanStack Query | **NOT IMPLEMENTED** | Native form + Context + fetch are used. |
| Frontend tests/Playwright | **NOT IMPLEMENTED** | No web test script, unit tests, component tests, or E2E tests. |
| Python collector tests/Pytest | **PARTIALLY IMPLEMENTED** | ML has 3 pytest tests; collector has no test suite and root `npm test` does not run Python tests. |
| Real PostgreSQL integration tests | **NOT IMPLEMENTED** | Existing tests mock Prisma or skip DB connection. |
| Prisma migrations | **NOT IMPLEMENTED** | Only `schema.prisma`; deployment uses `prisma db push`. |
| Docker Compose stack definition | **COMPLETED** | Four services with build contexts, ports, env vars, healthchecks, and dependency ordering. |
| Production-ready deployment hardening | **NOT IMPLEMENTED** | Insecure defaults, no TLS, no secrets manager, no non-root users, no resource limits, no restart policies. |
| Required documentation set | **PARTIALLY IMPLEMENTED** | `README.md`, `REPORT.md`, `report-outline.md` exist; most required docs are missing and existing docs are stale. |

---

## 5. Existing Architectural Problems

### 5.1 Domain model mismatch

The current domain is:

```text
service (string) + environment (enum dev|staging|prod)
```

The target domain requires:

```text
User → Project → Environment → Collector → Snapshot → Baseline/Drift/Schedule/Notification/Report
```

There are no first-class projects, environments, or collectors. This prevents:

- Ownership and tenant/project scoping.
- Per-environment collector assignment.
- Environment-specific monitoring frequency.
- Environment status and availability history.
- Project-level drift statistics.
- Proper authorization on resources.

**Impact:** Major. Most remaining modules depend on this model.

### 5.2 Authentication is not production-safe by default

`DRIFTGUARD_AUTH_REQUIRED=false` means unauthenticated requests are assigned `local-dev` with `ADMIN`. Docker Compose and `.env.example` ship this default. The frontend sends no API key, so enabling auth breaks the live dashboard until a secure browser-to-API auth flow is added.

**Impact:** Critical security and integration blocker.

### 5.3 Collector architecture divergence

The requested collector is Python. The existing collector is Node/TypeScript, while the Python service is an ML scorer. Replacing the working collector outright would violate preservation requirements. A compatible path is to keep the Node CLI for existing users and add the required Python collector behind the same validated snapshot contract, or formally document and seek approval for retaining TypeScript as the collector implementation.

**Impact:** Requirement mismatch; needs a decision before implementation.

### 5.4 ML sidecar is disconnected

`DRIFTGUARD_ML_URL` is configured but unused. ML scores are not stored, shown, or used in gate decisions. This creates an apparently integrated service that is operationally isolated.

**Impact:** Misleading architecture; low-to-medium functional priority.

### 5.5 Frontend data reliability

`DriftContext.refreshAll()` loads seeded fallback data when live API calls fail. The UI shows an API warning in LIVE mode, but the displayed metrics can still look like monitoring results. Fixture mode and fallback mode must be clearly separated from real data.

**Impact:** High correctness/trust issue.

### 5.6 Duplicate data representation

`Snapshot` stores normalized JSON columns (`envKeys`, `containers`, `dependencies`, `runtime`, `integrityManifest`, `ignorePatterns`) and a full `payload` JSON. These can diverge as schemas evolve. No `schemaVersion` exists.

**Impact:** Medium maintainability and migration risk.

### 5.7 Incomplete API contract discipline

- Query parameters are parsed manually rather than validated with Zod.
- Path IDs are not validated.
- No Swagger/OpenAPI documentation.
- No consistent pagination contract.
- `PATCH /api/gate/policies/:id` accepts `service`/`environment` in its schema but ignores them in persistence.
- `POST /api/gate/evaluate` with `reportId` re-evaluates stored payload without audit or recomputation.

**Impact:** Medium.

### 5.8 Frontend duplication

The uncommitted refactor removes several legacy components, but the committed tree contained two context systems (`DriftProvider` and an unmounted `DashboardProvider`) and multiple duplicate fixtures/components. The active refactor should be completed and verified rather than reverted.

**Impact:** Medium maintainability.

---

## 6. Security Concerns

| Priority | Concern | Evidence | Required action |
|---|---|---|---|
| Critical | Unauthenticated requests become `ADMIN` by default | `api-key.guard.ts`, `.env.example`, Compose | Secure-by-default config; explicitly opt into local dev; block unauthenticated admin in non-development. |
| Critical | No user authentication/session model | No user model or login route | Add user auth, password hashing, profile, logout, session management. |
| High | Dev API keys published in examples, seed, README, Compose | `dg_admin_dev_key`, `dg_ci_dev_key`, `dg_viewer_dev_key` | Remove from defaults/docs; generate per-installation keys; add rotation/revocation. |
| High | Frontend cannot authenticate to secured API | `apps/web/src/lib/api.ts` sends no auth header | Implement a browser-safe auth flow (server-side session/BFF or HttpOnly cookie strategy) and role-aware UI. |
| High | Collector credentials are not scoped per environment | Global API keys only | Add Collector entity, hashed per-collector credentials, environment binding, expiry, last-used tracking, rotation. |
| High | CORS can be fully open with credentials | `main.ts` default `origin: true`, `credentials: true` | Require explicit origin allowlist in production. |
| High | Webhook URL is env-supplied without allowlist or timeout | `webhooks.service.ts` | Validate destination, enforce timeout, retries with bounded backoff, and delivery audit; prevent SSRF to internal networks. |
| High | Seed destroys reports and audit logs | `src/seed.ts` `deleteMany` | Make seed non-destructive or require explicit confirmation flag. |
| Medium | Public unauthenticated demo endpoint performs computation | `@Public()` on `POST /api/demo/simulate` | Remove from production or rate-limit/disable via config. |
| Medium | PostgreSQL exposed with default credentials | Compose port `5435`, hardcoded healthcheck credentials | Use env-derived credentials consistently; bind to localhost or internal network; add production secrets. |
| Medium | No rate limiting or request-size limits | No middleware found | Add rate limiting, body-size limits, secure headers. |
| Medium | Env variable key names are retained | Collector captures all names by default | Apply allow/deny policy, configurable sensitive-key patterns, and document residual hash risk. |
| Medium | SHA-256 env value hashes are unsalted | Collector hashing | Use keyed/HMAC-style digests if hashes are used for comparison; never report raw values. |
| Medium | No input validation for query/path params | Controllers parse manually | Add Zod pipes for query and param DTOs. |
| Medium | No HTTPS/reverse proxy or secure container users | Compose/Dockerfiles | Add production deployment profile with TLS, non-root users, and restricted networks. |

Positive security behaviors already present:

- Password-like raw env values are never collected.
- `EnvKeySchema` is strict and rejects raw value fields.
- API keys are hashed and compared with `timingSafeEqual`.
- Webhooks are HMAC-signed when a secret is configured.
- Docker sockets are not mounted into containers.
- The collector is read-only; it does not modify monitored infrastructure.

---

## 7. Performance and Reliability Concerns

| Area | Concern | Recommendation |
|---|---|---|
| Collector | `generateDirectoryManifest()` recursively reads files synchronously | Use async streaming, file-size caps, and configurable include/exclude rules. |
| Database | Full JSON payload duplicated across columns | Store one canonical versioned JSONB payload plus indexed extracted fields. |
| Database | No retention policy for snapshots/reports/audit logs | Add retention configuration and archival/pruning jobs. |
| API | Report endpoints load unbounded/limited lists without pagination contracts | Add `page`, `pageSize`, filters, and total counts. |
| API | Gate evaluation recomputes drift per request and stores full payload | Acceptable initially; add caching only after profiling and ensure status freshness. |
| Frontend | Five parallel fetches on every service/fixture change | Add a query layer with deduplication, targeted invalidation, and abort support. |
| Frontend | LIVE failures fall back to seeded data | Distinguish unavailable state from real data; never label fallback as live monitoring. |
| Scheduling | No background jobs; monitoring stops when dashboard closes | Add NestJS Scheduler and per-environment scans. |
| Overlap | No scan locking or overlap prevention | Add `RUNNING` scan state and unique active-scan constraint. |
| Failure tracking | No persisted scan failures | Add `MonitoringScan` with status, error, duration, and retry count. |
| Health | API health can return `status: ok` while DB is disconnected | Separate liveness and readiness; return non-2xx on DB failure for readiness. |
| Builds | Dockerfiles use `npm install` without lockfile and floating base tags | Use `npm ci`, pinned digests/tags, and reproducible requirement versions. |
| Containers | No restart policy, resource limits, or web healthcheck | Add production Compose profile with restart and health policies. |

---

## 8. Database Improvement Plan

The existing six-model schema is a valid base but must be extended without destructive resets.

### 8.1 Preserve and baseline

1. Create an initial Prisma migration representing the current schema (`prisma migrate diff --from-empty --to-schema-datamodel` and mark as applied on existing DBs).
2. Remove startup `prisma db push` from the production API command; run migrations explicitly during deployment.
3. Keep current table names to avoid breaking working code.

### 8.2 Add first-class entities incrementally

Recommended new models:

- `User`, `Role`, `Permission`, `UserRole`, `RolePermission`
- `Project`, `ProjectMember`
- `Environment`
- `Collector`
- `ConfigurationSnapshot` or evolve `Snapshot` with `projectId`, `environmentId`, `collectorId`, `schemaVersion`, `status`, `checksum`
- `ConfigurationBaselineVersion` or evolve `Baseline` with version/history and `allowedDifferences`
- `Dependency`, `Container`, `ServiceConfiguration` as extracted searchable records where useful
- `DriftRecord` with status, severity, expected/actual, assigned user, notes, detection/resolution timestamps
- `DriftInvestigationNote`
- `MonitoringSchedule`, `MonitoringScan`
- `Notification`, `NotificationPreference`, `NotificationDelivery`
- `Report`
- `SystemSetting` / `PolicyRule`

### 8.3 Constraints and indexes

- Unique constraints for project slug, environment name per project, collector credential hash, active baseline per project/environment, active scan per environment, and notification deduplication key.
- Indexes for project/environment/status/time filters, drift status/severity/assigned user, scan status/time, and notification recipient/read state.
- Explicit deletion policies: prefer `Restrict` for audit-critical records; use `Cascade` only where ownership is unambiguous.
- Use database enums or checked string constraints for statuses where appropriate.

### 8.4 Data integrity

- Add `schemaVersion` to snapshots and reject unsupported versions gracefully.
- Add a canonical `payload` JSONB and avoid duplicated unversioned columns, or add a checksum/version reconciliation strategy if columns remain.
- Store secret hashes with a configurable keyed digest.
- Define snapshot retention by environment type and compliance requirement.

---

## 9. UI/UX Improvement Plan

The current custom design is coherent and should be retained. Missing target-stack libraries should be added only where they improve maintainability and do not replace the working visual language.

### 9.1 Preserve

- Dark/light theme system and semantic Tailwind tokens.
- Collapsible sidebar and mobile drawer.
- Command palette and gate drawer.
- Drift diff viewer and status badges.
- Skeleton, empty, and error patterns already implemented.
- Optimistic policy/baseline updates with rollback.

### 9.2 Add/restructure

- Full navigation hierarchy: Overview; Monitoring; Configuration; Management; Administration.
- Login, logout, profile, users, roles/permissions, projects, environments, collectors, snapshots, comparison, drift investigation, monitoring schedules, dependencies, containers, policies, reports, notifications, and system settings.
- Responsive data tables with search, filters, sorting, pagination, bulk actions, and confirmation dialogs.
- Accessible error/empty states with clear recovery actions.
- Toast notifications for mutation results.
- Route-level `loading.tsx`, `error.tsx`, and `not-found.tsx`.
- Clearly labeled demo/fallback mode that cannot be mistaken for live monitoring.
- Role-aware navigation and actions driven by backend permissions.

### 9.3 Stack alignment

- Add Lucide React icons for consistent navigation/actions.
- Add shadcn/ui primitives where forms, dialogs, tables, selects, toasts, and tooltips are reused.
- Add Recharts for required dashboard charts while keeping the existing visual theme.
- Add Motion for restrained, accessible transitions.
- Add React Hook Form + Zod for complex forms.
- Add TanStack Query for server-state caching, invalidation, retries, and request deduplication.
- Add Playwright for end-to-end verification.

---

## 10. Documentation Status

| Required document | Status | Notes |
|---|---|---|
| `docs/PROJECT_GAP_ANALYSIS.md` | **Created by this audit** | This file. |
| `docs/REQUIREMENTS_SPECIFICATION.md` | **NOT IMPLEMENTED** | Required. |
| `docs/SYSTEM_ARCHITECTURE.md` | **NOT IMPLEMENTED** | Required. |
| `docs/DATABASE_DESIGN.md` | **NOT IMPLEMENTED** | Required. |
| `docs/API_DOCUMENTATION.md` | **NOT IMPLEMENTED** | Swagger and written API docs both missing. |
| `docs/CONFIGURATION_COLLECTOR.md` | **NOT IMPLEMENTED** | Required; must address Python collector decision. |
| `docs/DRIFT_DETECTION_LOGIC.md` | **NOT IMPLEMENTED** | Engine exists; rules need formal documentation. |
| `docs/SECURITY_DOCUMENTATION.md` | **NOT IMPLEMENTED** | Required. |
| `docs/TESTING_REPORT.md` | **NOT IMPLEMENTED** | Only informal results in `docs/REPORT.md`. |
| `docs/INSTALLATION_GUIDE.md` | **NOT IMPLEMENTED** | Partial instructions in `README.md`. |
| `docs/USER_GUIDE.md` | **NOT IMPLEMENTED** | Required. |
| `docs/DEVELOPMENT_PROGRESS.md` | **NOT IMPLEMENTED** | Required. |
| `docs/REPORT.md` | **NEEDS IMPROVEMENT** | Ends abruptly and describes components deleted in current worktree. |
| `docs/report-outline.md` | **NEEDS IMPROVEMENT** | Outdated; predates current auth, audit, and policy code. |

---

## 11. Recommended Implementation Priorities

### Priority 0 — Stabilize and secure the current baseline

1. Confirm the pending full build result and resolve any errors in the active uncommitted frontend refactor.
2. Commit or checkpoint the frontend refactor before layering new changes.
3. Preserve all working API, collector, contracts, drift engine, and ML code.
4. Make authentication secure by default while providing an explicit local-development bypass.
5. Prevent silent fallback data from being presented as live monitoring.
6. Remove hardcoded dev credentials from default deployment paths and docs.
7. Add Swagger/OpenAPI and Zod validation for query/path parameters.

### Priority 1 — Architecture and database foundation

1. Create the initial Prisma migration and stop using `db push` at runtime.
2. Introduce Project, Environment, Collector, User, Role, and Permission models incrementally.
3. Add schema versioning and canonical snapshot payload handling.
4. Define ownership/permissions and resource scoping.
5. Document the final architecture before broad API work.

### Priority 2 — Backend core APIs

1. Projects CRUD and assignment.
2. Environments CRUD with status, schedule, and collector association.
3. Collectors registration, credential issuance/rotation/revocation, status, and failures.
4. Snapshot history/filtering and version-aware ingestion.
5. Baseline create/edit/version/import/export and acceptable-difference rules.
6. Environment comparison endpoint/table.
7. Drift record lifecycle endpoints.

### Priority 3 — Python collector

1. Decide whether to retain the TypeScript CLI as legacy and add the required Python collector, or seek approval for the existing collector language.
2. Implement OS, runtime, database, dependency, Docker, service, and config collection with secret redaction.
3. Validate snapshots against shared versioned contracts.
4. Add authenticated, scoped, machine-to-machine submission.
5. Add Pytest coverage and fixtures.

### Priority 4 — Automation, drift, notifications

1. NestJS Scheduler with per-environment frequency.
2. Overlap prevention and persisted scan history/failures.
3. Configurable severity rules.
4. Duplicate drift suppression and notification deduplication.
5. In-app notifications plus optional email/webhook delivery.

### Priority 5 — Frontend integration

1. Authentication UI and role-aware navigation.
2. All required management/configuration/monitoring pages.
3. Real backend data only for monitoring status; demo mode clearly isolated.
4. TanStack Query, React Hook Form, shadcn/ui, Lucide, Recharts, and Motion additions.
5. Accessibility, responsive tables, toasts, skeletons, and error boundaries.

### Priority 6 — Reporting, tests, hardening, docs

1. PDF/CSV/JSON report export.
2. Complete audit history UI.
3. Unit, integration, and Playwright E2E tests covering the required 13-step workflow.
4. Real PostgreSQL integration tests.
5. Security review, rate limiting, headers, CORS allowlist, non-root images, TLS deployment profile.
6. Complete the required documentation set and update it with each change.

---

## 12. Proposed Roadmap Mapping

| User phase | Current position | Next action |
|---|---|---|
| Phase 1 — Existing Project Audit | **Complete with this document** | Review/approve gap analysis and priorities. |
| Phase 2 — Architecture and Database | Not started | Baseline migration; finalize target model; resolve Python collector decision. |
| Phase 3 — Backend Development | Partial core exists | Add CRUD/resource-scoped APIs around preserved drift engine. |
| Phase 4 — Python Collector | Not started | Implement Python collector against versioned contracts. |
| Phase 5 — Frontend Integration | Partial UI exists | Extend existing shell and data layer; do not replace design. |
| Phase 6 — Automation | Not started | Scheduler, scans, notifications, deduplication. |
| Phase 7 — Testing and Security | Partial tests exist | Expand tests; security hardening; real DB and E2E coverage. |
| Phase 8 — Documentation and Deployment | Partial docs exist | Produce required docs and production deployment profile. |

---

## 13. Definition of Done — Current Assessment

| Criterion | Status |
|---|---|
| Existing application runs successfully | **PARTIAL** — tests and full build pass; Docker daemon unavailable for live stack verification. |
| Next.js communicates correctly with NestJS | **PARTIAL** — real fetch client exists, but no auth and fallback can disguise failures. |
| PostgreSQL integration works | **PARTIAL** — Prisma code exists; integration tests skip real DB. |
| Prisma migrations execute successfully | **NOT IMPLEMENTED** — no migrations. |
| Authentication and authorization work | **PARTIALLY IMPLEMENTED** — API keys/roles exist, but insecure default and no user auth/frontend integration. |
| Projects can be registered | **NOT IMPLEMENTED** |
| Environments can be registered | **NOT IMPLEMENTED** |
| Collectors can authenticate | **PARTIALLY IMPLEMENTED** — generic API keys work; no collector-scoped auth. |
| Configuration collection works | **PARTIALLY IMPLEMENTED** — Node collector collects real subset; Python collector absent. |
| Snapshots are stored | **COMPLETED** |
| Baselines can be created | **PARTIALLY IMPLEMENTED** — snapshot promotion exists; no independent baseline creation/versioning. |
| Environment comparison works | **PARTIALLY IMPLEMENTED** — baseline vs target only. |
| Drift detection works | **COMPLETED** for current categories; **PARTIAL** against full target scope. |
| Severity classification works | **COMPLETED** with static rules; **PARTIAL** against configurable-rule requirement. |
| Drift history is maintained | **NOT IMPLEMENTED** — reports are stored; first-class drift records/lifecycle are absent. |
| Monitoring schedules execute | **NOT IMPLEMENTED** |
| Notifications work | **PARTIALLY IMPLEMENTED** — webhook only. |
| Reports can be generated | **PARTIALLY IMPLEMENTED** — JSON reports only. |
| Dashboard data comes from actual backend operations | **PARTIALLY IMPLEMENTED** — live path exists; fallback/demo data can be shown. |
| Core automated tests pass | **COMPLETED** for current 15 contracts/API tests; broader coverage missing. |
| No known critical security vulnerabilities | **NOT MET** — auth-off-by-default/admin fallback is critical. |
| Documentation is available | **PARTIALLY IMPLEMENTED** — most required documents missing. |

---

## 14. Conclusion

The existing project provides a strong technical foundation for the central drift engine and CI gate workflow. The correct strategy is **incremental extension**, not replacement:

1. Keep the NestJS API, Zod contracts, drift engine, gatekeeper, Prisma schema, and current custom UI.
2. Resolve the insecure default auth posture and frontend data reliability first.
3. Introduce the missing domain entities and migrations.
4. Add the Python collector and real background monitoring.
5. Build the remaining UI and workflow around real backend data.
6. Verify each phase with tests and updated documentation.

The next implementation step should be a narrow, reversible hardening pass: secure defaults, no silent mock-as-live data, API documentation, and a checkpoint of the active frontend refactor. This creates a safe base for the larger architecture and database work.
