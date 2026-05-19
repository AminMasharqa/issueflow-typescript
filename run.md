# IssueFlow — How to Run

## Prerequisites

- **Node.js** ≥ 18  
- **npm** ≥ 9  
- **Docker** (with Docker Compose plugin)

---

## 1 — Clone and install dependencies

```bash
git clone <repo-url>
cd issueflow-typescript
npm install
```

---

## 2 — Configure environment

```bash
cp .env.example .env
```

Edit `.env` if needed (database credentials, JWT secret, port). Defaults work out of the box with the provided `compose.yml`.

---

## 3 — Start the PostgreSQL database

```bash
docker compose up -d
```

This starts Postgres on port **5432** (exposed as configured in `compose.yml`). The database is created automatically via the Docker image.

---

## 4 — Run migrations

```bash
npm run typeorm migration:run
```

> **Note:** If `synchronize: true` is still active in your `typeorm.config.ts` (development mode), this step is optional — TypeORM will auto-sync the schema on first boot.

---

## 5 — Start the development server

```bash
npm run start:dev
```

The API will be available at **http://localhost:3000**.

To confirm the server is running:

```bash
curl http://localhost:3000
# → IssueFlow is running!
```

---

## 6 — Run unit tests

```bash
npm run test
```

Expected output: **37 tests, 6 suites — all green.**

---

## 7 — Run end-to-end tests

```bash
npm run test:e2e
```

> The e2e tests connect to the **same PostgreSQL database** used by the dev server. Make sure the database is running (`docker compose up -d`) before executing this command.

Expected output: **44 tests, 1 suite — all green.**

---

## 8 — View test coverage

```bash
npm run test:cov
```

---

## 9 — Build and run in production mode

```bash
npm run build
npm run start:prod
```

---

## API Quick-Reference

| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| POST | `/auth/login` | Public | Returns JWT `access_token` |
| POST | `/auth/logout` | JWT | Invalidates current token |
| GET | `/auth/me` | JWT | Returns logged-in user profile |
| POST | `/users` | Public | Create user (ADMIN or DEVELOPER) |
| GET | `/users` | JWT | List all users |
| PATCH | `/users/:id` | JWT | Update user |
| DELETE | `/users/:id` | JWT | Delete user |
| GET | `/users/:userId/mentions` | JWT | Comments where user was @mentioned |
| POST | `/projects` | JWT | Create project |
| GET | `/projects` | JWT | List active projects |
| GET | `/projects/deleted` | ADMIN | List soft-deleted projects |
| PATCH | `/projects/:id` | JWT | Update project |
| DELETE | `/projects/:id` | JWT | Soft-delete project |
| POST | `/projects/:id/restore` | ADMIN | Restore soft-deleted project |
| GET | `/projects/:id/workload` | JWT | Developer workload (open ticket count) |
| POST | `/tickets` | JWT | Create ticket (auto-assigns to least-loaded DEVELOPER) |
| GET | `/tickets` | JWT | List tickets (filter by projectId, status, priority, type) |
| GET | `/tickets/export` | JWT | Export tickets as RFC 4180 CSV |
| POST | `/tickets/import` | JWT | Import tickets from CSV |
| GET | `/tickets/deleted` | ADMIN | List soft-deleted tickets |
| GET | `/tickets/:id` | JWT | Get ticket |
| PATCH | `/tickets/:id` | JWT | Update ticket (enforces forward-only status lifecycle) |
| DELETE | `/tickets/:id` | JWT | Soft-delete ticket |
| POST | `/tickets/:id/restore` | ADMIN | Restore soft-deleted ticket |
| POST | `/tickets/:id/dependencies` | JWT | Add blocker dependency |
| GET | `/tickets/:id/dependencies` | JWT | List blockers |
| DELETE | `/tickets/:id/dependencies/:blockerId` | JWT | Remove blocker |
| POST | `/tickets/:ticketId/comments` | JWT | Create comment (parses @mentions) |
| GET | `/tickets/:ticketId/comments` | JWT | List comments with mentionedUsers |
| PATCH | `/comments/:id` | JWT | Update comment (re-evaluates @mentions) |
| DELETE | `/comments/:id` | JWT | Delete comment |
| POST | `/tickets/:ticketId/attachments` | JWT | Upload attachment (max 10 MB, png/jpeg/pdf/txt) |
| GET | `/tickets/:ticketId/attachments` | JWT | List attachments |
| DELETE | `/attachments/:id` | JWT | Delete attachment (removes file from disk) |
| GET | `/audit-logs` | JWT | List audit log entries (filter by actor, action, entityType) |

---

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `DB_HOST` | `localhost` | PostgreSQL host |
| `DB_PORT` | `5432` | PostgreSQL port |
| `DB_USERNAME` | `postgres` | PostgreSQL user |
| `DB_PASSWORD` | `postgres` | PostgreSQL password |
| `DB_DATABASE` | `issueflow` | Database name |
| `JWT_SECRET` | `issueflow_jwt_secret_dev` | JWT signing key (change in production) |
| `JWT_EXPIRES_IN` | `1h` | Token expiry |
| `ESCALATION_CRON` | `* * * * *` | Cron expression for priority escalation |
| `PORT` | `3000` | HTTP port |
