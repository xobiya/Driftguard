# DriftGuard v2.0 — Technical Project Report

**Project:** Container & Environment Drift Monitor (Section 3, Item #15)  
**Stack:** TypeScript Monorepo (`packages/contracts`, `apps/api` NestJS + Prisma/PostgreSQL, `apps/collector` Node CLI, `apps/web` Next.js App Router + Tailwind CSS) & Python ML Service (`apps/ml` FastAPI + `scikit-learn`)

---

## 1. Executive Summary & Problem Statement

Modern distributed services frequently fail during deployment or maintenance because **development**, **staging**, and **production** environments silently diverge over time. Common root causes include mismatched container image tags, unannounced dependency upgrades/downgrades, missing environment variables, OS/runtime differences, and unauthorized or accidental modifications to configuration files.

**DriftGuard** is an end-to-end **Environment, Configuration & File Integrity Drift Platform** that:
1. Captures secret-safe environment snapshots (environment variable *keys* and SHA-256 value hashes—never plaintext secrets) alongside container, dependency, runtime, and SHA-256 file integrity manifests.
2. Computes deterministic, severity-ranked `DriftReport` payloads against a promoted **Golden Baseline**.
3. Evaluates CI/CD release gates (`PASS`, `WARN`, `BLOCK`) using configurable, Zod-validated tolerance policies.
4. Scores deployment risk using a Python `scikit-learn` `IsolationForest` anomaly detection service.
5. Visualizes drift trends, side-by-side diffs, baseline promotions, policy edits, and audit trails in an observability-grade Next.js dashboard.

---

## 2. System Architecture

```text
driftguard/
├── packages/
│   └── contracts/          # Shared TypeScript types, Zod schemas, semver/tag & glob helpers
├── apps/
│   ├── api/                # NestJS backend (/api), Prisma ORM, RBAC API-key guard, webhooks
│   ├── collector/          # driftguard-agent CLI for local & CI snapshot collection
│   ├── ml/                 # Python FastAPI + scikit-learn IsolationForest risk scorer
│   └── web/                # Next.js 14 App Router observability dashboard (port 5173)
└── docker-compose.yml      # PostgreSQL 16 (5435->5432) + ML (8000) + API (4000) + Web (5173)
```

### Architectural Principles
- **Single Source of Truth (`@driftguard/contracts`):** All snapshot, report, policy, and gate schemas are defined once with Zod and shared across the NestJS API, the collector CLI, and the Next.js frontend.
- **Secret-Safe by Design:** `EnvKeySchema` uses `.strict()` mode and validates `valueHash` with a 64-character SHA-256 hex regex, rejecting any payload that attempts to include raw secret values.
- **Unified Integrity Drift:** File integrity (`integrity` category) is a first-class citizen in `DriftEngineService` and `DriftSummary` rather than a separate bolt-on check.
- **Safe Tag & Semver Parsing:** `parseTagVersion()` safely parses tags such as `18-alpine`, `v2.12.3-beta.1`, `1.2.3+build.45`, `sha256:...`, and `latest` without throwing or misclassifying non-numeric digests.

---

## 3. Core Modules & Implementation

### 3.1 Shared Contracts (`packages/contracts`)
- **`src/schemas.ts`:** Zod schemas for `EnvironmentSnapshotSchema`, `ContainerSchema`, `EnvKeySchema`, `DependencySchema`, `RuntimeSchema`, `IntegrityManifestSchema`, `DriftReportSchema`, `GatePolicySchema`, `GateEvaluateRequestSchema`, and `RoleSchema` (`ADMIN`, `CI_AGENT`, `VIEWER`).
- **`src/helpers.ts`:**
  - `parseTagVersion()` / `parseTagVersionTuple()` for safe container/package version comparison.
  - `getRemediationCommand()` generating ecosystem-specific commands (`npm install pkg@ver`, `pip install pkg==ver`, `composer require pkg:ver`).
  - `globToRegExp()` & `matchesAnyGlob()` for configurable env-key and file-path ignore rules (`DEBUG_*`, `OTEL_*`, `.git/**`, `node_modules/**`, `*.log`).
  - `computeDriftSummary()` aggregating counts by severity (`CRITICAL`, `WARNING`, `INFO`) and category (`runtime`, `container`, `dependency`, `config`, `integrity`).

### 3.2 NestJS Backend & PostgreSQL (`apps/api`)
- **Database Schema (`prisma/schema.prisma`):**
  - `Snapshot`: Stores normalized snapshot metadata, JSON manifests, and full payload indexed by `(service, environment, capturedAt)`.
  - `Baseline`: Tracks active golden baselines per `(service, environment)` with transactional promotion.
  - `DriftReport`: Persists computed drift diffs, severity counts, and gate verdicts.
  - `GatePolicy`: Stores per-service/environment tolerance rules (`maxCriticalAllowed`, `maxWarningAllowed`, `blockedCategories`, `requiredApprovals`, `envIgnorePatterns`, `fileIgnorePatterns`).
  - `AuditLog`: Records immutable audit entries for snapshot ingestion, baseline promotion, gate evaluation, and policy updates.
  - `ApiKey`: Stores SHA-256 hashed API keys and RBAC roles.
- **Domain Modules:**
  - **Snapshots & Baselines (`src/snapshots/`):** `POST /api/snapshots`, `GET /api/snapshots`, `GET /api/baselines`, `POST /api/baselines/:id/promote`.
  - **Drift Engine (`src/drift-engine/`):** Deterministic comparison across containers (missing/added, tag major vs. minor/patch, ports, CPU/memory), env keys (`valueHash` & presence), dependencies (`npm`/`pip`/`composer`), runtime (`os`, `kernel`, `nodeVersion`, `pythonVersion`, `phpVersion`, `dockerVersion`), and SHA-256 file integrity (`GET /api/reports`, `GET /api/reports/:id`).
  - **Gatekeeper (`src/gatekeeper/`):** Evaluates `PASS` / `WARN` / `BLOCK` decisions against active `GatePolicy` rules (`POST /api/gate/evaluate`, `GET /api/gate/policies`, `PATCH /api/gate/policies/:id`).
  - **Auth & RBAC (`src/auth/api-key.guard.ts`):** Timing-safe SHA-256 API key validation supporting `ADMIN`, `CI_AGENT`, and `VIEWER` roles.
  - **Webhooks & Audit (`src/webhooks/`, `src/audit/`):** Optional HMAC-SHA256 signed webhook dispatch (`x-driftguard-signature`) and `GET /api/audit`.
  - **Simulation Mode (`src/demo/`):** `POST /api/demo/simulate` runs deterministic `PASS`, `WARN`, and `BLOCK` scenarios in memory without mutating production baselines.

### 3.3 Collector CLI (`apps/collector`)
- `driftguard-agent` (`src/collector.ts`, `src/cli.ts`) collects OS/runtime metadata, `package.json` dependencies, SHA-256 hashed environment variable keys, and directory SHA-256 integrity manifests (skipping symlinks and ignored globs).
- Supports `--evaluate` to post directly to `/api/snapshots` + `/api/gate/evaluate` and exit with code `2` on `BLOCK` for CI/CD pipeline enforcement.

### 3.4 Python ML Anomaly Scoring Service (`apps/ml`)
- Built with **FastAPI**, **Pydantic**, **NumPy**, and **scikit-learn** (`IsolationForest`).
- `DriftAnomalyScorer` (`driftguard_ml/scorer.py`) extracts an 8-dimensional feature vector (`CRITICAL`, `WARNING`, `INFO`, and the 5 drift categories), fits an `IsolationForest` on healthy baseline drift profiles, and combines the outlier decision score with domain severity weights to output:
  - `riskScore` (`0.0` – `1.0`)
  - `riskLevel` (`LOW` | `MEDIUM` | `HIGH` | `CRITICAL`)
  - `isAnomaly` (boolean)
  - `factors` (human-readable risk drivers)
- Exposes `GET /health` and `POST /score` on port `8000`.

### 3.5 Next.js Observability Dashboard (`apps/web`)
- **Persistent Left Rail & Top Command Bar (`AppShell.tsx`):** Collapsible navigation, service switcher (`payments-api`, `worker-queue`), environment selector, non-mutating Demo Fixture Switcher (`LIVE`, `PASS`, `WARN`, `BLOCK`), `⌘K` Command Palette, Dark / High-Contrast Light theme toggle, and **Evaluate Gate** trigger.
- **Overview (`/`):** 4 KPI cards (Gate Verdict, Critical/High Drift, Integrity Status, Active Baseline Age), interactive SVG drift volume trend chart with hover tooltips, and recent snapshot runs table.
- **Drift Inspector (`/inspector`):** Split and Unified diff views, category & severity filters, expandable rows with remediation hints and raw JSON payloads, semver delta badges, copyable identifiers, zero-drift empty state, and env-key ignore callouts.
- **Baselines & Policies (`/baselines`):** Golden baseline promotion modal with impact summary and optimistic UI rollback, plus Zod-validated policy editor with unsaved-changes guard.
- **Audit Log (`/audit`), Demo Mode (`/demo`), & UI Preview (`/ui-preview`):** Full audit trail, interactive simulation runner, and deterministic state gallery (`PASS`, `WARN`, `BLOCK`, `LOADING`, `EMPTY`, `ERROR`).

---

## 4. Verification & Test Results

| Suite | Scope | Result |
| --- | --- | --- |
| `@driftguard/contracts` (`vitest`) | Semver/tag parsing, remediation commands, glob rules, strict secret rejection | **4 / 4 passed** |
| `@driftguard/api` unit (`vitest`) | `DriftEngineService` (5 tests) & `GatekeeperService` (5 tests) | **10 / 10 passed** |
| `@driftguard/api` E2E smoke (`vitest` + `supertest`) | `GET /api/health` → `POST /api/snapshots` → `POST /api/baselines/:id/promote` → `POST /api/gate/evaluate` → `GET /api/reports/:id` → `POST /api/demo/simulate` | **1 / 1 passed** |
| `@driftguard/web` build (`next build`) | Type-checking, linting, and static/app route compilation (`/`, `/inspector`, `/baselines`, `/audit`, `/demo`, `/ui-preview`) | **Passed** |
| Live Runtime Check | PostgreSQL (`5435`) seeded (`payments-api`: 5 reports, `worker-queue`: 3 reports); all API & Web routes | **All `HTTP 200`** |
| Python ML (`apps/ml`) | `py_compile` syntax check on `scorer.py`, `main.py`, `test_scorer.py` | **Passed** |

---

## 5. Running & Operations

- **Dashboard:** `http://localhost:5173`
- **API Health:** `http://localhost:4000/api/health`
- **Python ML Health:** `http://localhost:8000/health`
- **Full Stack via Docker:** `docker compose up --build` followed by `npm run seed`
