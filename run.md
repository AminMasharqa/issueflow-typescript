# IssueFlow – Run Guide

Everything you need to install, configure, start, build, and test the project from scratch.

---

## Prerequisites

| Tool | Minimum version | Notes |
|------|----------------|-------|
| Node.js | 20.x | `node --version` |
| npm | 10.x | comes with Node 20 |
| Docker Desktop | any recent | must be running before step 2 |

---

## 1. Install dependencies

```bash
npm install
```

---

## 2. Start infrastructure (PostgreSQL · Redis · MinIO)

```bash
docker compose up -d
```

This starts three containers:

| Service | Port | Purpose |
|---------|------|---------|
| PostgreSQL 16 | 5432 | primary database |
| Redis 7 | 6379 | JWT deny-list |
| MinIO (S3-compatible) | 9000 (API) / 9001 (console) | file attachments |

Verify all three are running:

```bash
docker compose ps
```

All containers should show `running`.

> **MinIO web console** — open http://localhost:9001 in a browser.
> Login: `issueflow` / `issueflow123`

---

## 3. Configure environment variables

Copy the example file and keep the defaults for local development:

```bash
cp .env.example .env
```

The defaults in `.env.example` match the Docker Compose services exactly.
No edits are required for a local run.

Key variables:

```
DB_HOST=localhost          # PostgreSQL
DB_PORT=5432
DB_USER=issueflow
DB_PASSWORD=issueflow
DB_NAME=issueflow

JWT_SECRET=change_me_in_production
JWT_EXPIRES_IN=3600s

REDIS_URL=redis://localhost:6379

S3_ENDPOINT=http://localhost:9000
S3_BUCKET=issueflow-attachments
S3_ACCESS_KEY=issueflow
S3_SECRET_KEY=issueflow123
S3_SSE_ENABLED=false       # must stay false for local MinIO
```

---

## 4. Build the project

Compile TypeScript to `dist/`:

```bash
npm run build
```

---

## 5. Run the application

### Development mode (watch — auto-reloads on file change)

```bash
npm run start:dev
```

### Production mode (requires a build first)

```bash
npm run start:prod
```

### Standard start (no watch)

```bash
npm run start
```

The API listens on **http://localhost:3000**.




### ===============================================================

### Swagger / API docs

Available at http://localhost:3000/api/docs while the app is running (disabled in production unless `ENABLE_DOCS_IN_PROD=true`).

### ===============================================================



---

## 6. Run the tests

### Unit tests  (`src/**/*.spec.ts`)

```bash
npm run test
```

Run a single module:

```bash
npx jest attachments --no-coverage
npx jest tickets --no-coverage
```

### E2E tests  (`test/**/*.e2e-spec.ts`)

Requires the app **not** to be running (Supertest spins up its own instance):

```bash
npm run test:e2e
```

### Integration tests  (`test/integration/**/*.integration-spec.ts`)

Requires all three Docker containers to be up (PostgreSQL, Redis, MinIO):

```bash
npm run test:integration
```

Runs with `--runInBand` (sequential) and `--forceExit`. Each suite boots its own NestJS application instance.

### Coverage report

```bash
npm run test:cov
```

HTML report is written to `coverage/lcov-report/index.html`.

---


## 7. Stop / tear down infrastructure

Stop containers but keep data:

```bash
docker compose stop
```

Stop containers and remove volumes (wipes all data):

```bash
docker compose down -v
```

---

## Quick-start cheatsheet

```bash
# 1. Install
npm install

# 2. Infrastructure
docker compose up -d

# 3. Environment
cp .env.example .env

# 4. Run (dev)
npm run start:dev

# 5. All tests
npm run test
npm run test:e2e
npm run test:integration
```
