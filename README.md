# DriftGuard v2.0

Production-ready **Environment, Configuration & File Integrity Drift Platform** built as a TypeScript monorepo with **Next.js (App Router)**, **NestJS**, **Prisma / PostgreSQL**, and shared **Zod** contracts.

This version consolidates the core `driftguard/` specification (`models`, `collector`, `engine`, `gatekeeper`) and `tests/test_driftguard.py`, replacing legacy notebook prototypes (`DriftAnalyzer`, raw dict snapshots, `datetime.utcnow()`), and unifying SHA-256 **file integrity drift** as a first-class category in the diff engine and report schema.

## Monorepo Structure

```text
driftguard/
├── packages/
│   └── contracts/     # Shared TypeScript types, Zod schemas, semver/tag & glob helpers
├── apps/
│   ├── api/           # NestJS backend (/api) + Prisma ORM + RBAC API key guard + Webhook dispatch
│   ├── collector/     # driftguard-agent CLI (env keys + SHA-256 hashes + integrity manifest)
│   ├── ml/            # Python FastAPI + scikit-learn IsolationForest anomaly & risk scorer
│   └── web/           # Next.js 14 App Router dashboard (port 5173)
└── docker-compose.yml # PostgreSQL 16 + Python ML + NestJS API + Next.js Web
```

## Quick Start (Docker Compose)

```bash
docker compose up --build
```

Services:
- **Dashboard**: http://localhost:5173
- **API health**: http://localhost:4000/api/health
- **Python ML service**: http://localhost:8000/health
- **PostgreSQL**: `localhost:5435` (`driftguard` / `driftguard`)

Seed deterministic demo data (`payments-api` golden baseline, `prod-strict` policy, API keys, and trend reports):

```bash
npm run seed
```

## Local Development

```bash
# 1. Install dependencies across all workspaces
npm install

# 2. Configure API environment
cp apps/api/.env.example apps/api/.env

# 3. Build shared contracts, generate Prisma client, and push schema
npm run build:contracts
npm run prisma:generate -w @driftguard/api
npm run prisma:push -w @driftguard/api
npm run seed

# 4. Run API and Web in separate terminals
npm run dev:api
npm run dev:web
```

## Environment Variables (`apps/api/.env`)

| Variable | Default | Description |
| --- | --- | --- |
| `DATABASE_URL` | `postgresql://driftguard:driftguard@localhost:5435/driftguard?schema=public` | PostgreSQL connection string |
| `PORT` | `4000` | NestJS HTTP port |
| `CORS_ORIGIN` | `http://localhost:5173` | Comma-separated allowed origins |
| `DASHBOARD_URL` | `http://localhost:5173` | Frontend dashboard URL |
| `API_HEALTH_URL` | `http://localhost:4000/api/health` | API health check endpoint |
| `DRIFTGUARD_ML_URL` | `http://localhost:8000` | Python ML anomaly scoring service URL |
| `DRIFTGUARD_AUTH_REQUIRED` | `false` | Require `x-api-key` header (set `true` in production) |
| `DRIFTGUARD_API_KEYS` | `dg_admin_dev_key:ADMIN,...` | Comma-separated `key:ROLE` pairs (`ADMIN`, `CI_AGENT`, `VIEWER`) |
| `DRIFTGUARD_WEBHOOK_URL` | *(empty)* | Optional webhook relay (Slack, Discord, GitHub Actions dispatch) |
| `DRIFTGUARD_WEBHOOK_SECRET` | *(empty)* | Optional HMAC-SHA256 signing secret (`x-driftguard-signature`) |

## Collector CLI (`driftguard-agent`)

The collector hashes environment variable values with SHA-256 (never storing plaintext secrets) and computes SHA-256 file integrity manifests respecting glob ignore rules.

```bash
npm run build:collector

# Write manifest locally
node apps/collector/dist/cli.js \
  --service payments-api \
  --env staging \
  --label ci-build-42 \
  --dir . \
  --ignore-env "DEBUG_*,OTEL_*" \
  --out snapshot.json

# Ingest directly to NestJS and evaluate CI gate (exits 2 on BLOCK)
node apps/collector/dist/cli.js \
  --service payments-api \
  --env staging \
  --label ci-build-42 \
  --api-url http://localhost:4000 \
  --api-key dg_ci_dev_key \
  --evaluate
```

## Step-by-step: Scan a Local Repo and Use the UI

Use this when you want to test any GitHub/local project with DriftGuard.

> Note: The collector scans a **local folder** (filesystem). It does not crawl a live website URL.  
> If the repo is on GitHub, clone it first, then point `--dir` to the cloned folder.

### PowerShell (Windows)

```powershell
# 1) Open PowerShell and go to DriftGuard
cd C:\Users\dell\Documents\driftguard

# 2) Install/build collector (one-time)
npm install
npm run build:collector

# 3) Clone the target repo you want to scan
git clone https://github.com/xobiya/GebetaQR.git C:\Users\dell\Documents\GebetaQR

# 4) Scan the local repo folder and create a snapshot JSON
node C:\Users\dell\Documents\driftguard\apps\collector\dist\cli.js --service gebetaqr --env staging --label baseline-1 --dir "C:\Users\dell\Documents\GebetaQR" --out "C:\Users\dell\Documents\GebetaQR\driftguard-snapshot.json"

# 5) Start DriftGuard services (if not already running)
docker compose up --build
```

```powershell
# 6) (New terminal) Seed default keys/policies (optional but useful for local testing)
cd C:\Users\dell\Documents\driftguard
npm run seed
```

### Continue in the UI (no CLI for ingest/evaluate)

1. Open the dashboard: `http://localhost:5173`
2. Go to **Baselines & Gate Policies** (`/baselines`)
3. In **Ingest Snapshot (UI)**, paste the contents of `driftguard-snapshot.json` and click **Ingest Snapshot**
4. In the snapshots list, click **Promote** on that snapshot (makes it the golden baseline)
5. Make a change in the target repo (or scan again later) and generate a new snapshot:
   ```powershell
   node C:\Users\dell\Documents\driftguard\apps\collector\dist\cli.js --service gebetaqr --env staging --label after-change-1 --dir "C:\Users\dell\Documents\GebetaQR" --out "C:\Users\dell\Documents\GebetaQR\driftguard-snapshot-2.json"
   ```
6. Ingest the new snapshot JSON in the UI
7. In **Evaluate Gate (UI)**, select the new snapshot and click **Evaluate Gate**
8. Open **Drift Inspector** (`/inspector`) to see the drift report and gate result

### Optional: CLI one-shot ingest + evaluate

```powershell
node C:\Users\dell\Documents\driftguard\apps\collector\dist\cli.js --service gebetaqr --env staging --label after-change-2 --dir "C:\Users\dell\Documents\GebetaQR" --api-url http://localhost:4000 --api-key dg_ci_dev_key --evaluate
```

## Sample `curl` CI Gate Workflow

```bash
# 1. Ingest a snapshot (keys + SHA-256 hashes only)
curl -sS -X POST http://localhost:4000/api/snapshots \
  -H "Content-Type: application/json" \
  -H "x-api-key: dg_ci_dev_key" \
  -d '{
    "service": "payments-api",
    "environment": "staging",
    "sourceLabel": "ci-staging-101",
    "runtime": { "os": "Linux", "kernel": "6.8.0-generic", "nodeVersion": "20.11.0" },
    "containers": [],
    "envKeys": [{ "key": "PORT", "isSet": true, "valueHash": "e7f6c011776e8db7cd330b54174fd76f7d0216b612387a5ffcfb81e6f0919683" }],
    "dependencies": [{ "ecosystem": "npm", "name": "zod", "version": "3.23.8", "isDev": false }],
    "integrityManifest": {}
  }'

# 2. Promote a verified snapshot to golden baseline (ADMIN role)
curl -sS -X POST http://localhost:4000/api/baselines/<SNAPSHOT_ID>/promote \
  -H "Content-Type: application/json" \
  -H "x-api-key: dg_admin_dev_key" \
  -d '{ "notes": "Verified release v2.4.1" }'

# 3. Evaluate CI release gate (returns PASS / WARN / BLOCK)
curl -sS -X POST http://localhost:4000/api/gate/evaluate \
  -H "Content-Type: application/json" \
  -H "x-api-key: dg_ci_dev_key" \
  -d '{
    "targetId": "<TARGET_SNAPSHOT_ID>",
    "service": "payments-api",
    "environment": "prod",
    "approvalsCount": 0,
    "dispatchWebhook": false
  }'

# 4. Fetch persisted drift report
curl -sS http://localhost:4000/api/reports/<REPORT_ID> \
  -H "x-api-key: dg_viewer_dev_key"

# 5. Run deterministic simulation (PASS | WARN | BLOCK) without mutating baselines
curl -sS -X POST http://localhost:4000/api/demo/simulate \
  -H "Content-Type: application/json" \
  -d '{ "scenario": "BLOCK" }'

# 6. Score a drift summary using the Python ML service
curl -sS -X POST http://localhost:8000/score \
  -H "Content-Type: application/json" \
  -d '{ "CRITICAL": 2, "WARNING": 1, "INFO": 0, "total": 3, "byCategory": { "integrity": 1, "dependency": 1, "runtime": 1 } }'
```

## Verification & Tests

```bash
# Run unit tests (contracts + DriftEngine + Gatekeeper) and NestJS E2E smoke test
npm test

# Full monorepo build (contracts, API, collector, Next.js web)
npm run build
```
