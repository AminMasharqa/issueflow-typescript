# IssueFlow — How to Run

## Prerequisites

- **Node.js** ≥ 18
- **npm** ≥ 9
- **Docker** with the Compose plugin (`docker compose version` must work)

---

## 1 — Install dependencies

```bash
npm install
```

---

## 2 — Configure environment

```bash
cp .env.example .env
```

The defaults in `.env.example` match exactly what `compose.yml` creates, so **no edits are needed** to run locally. The full set of variables is listed at the bottom of this file.

---

## 3 — Start infrastructure (PostgreSQL + Redis + MinIO)

```bash
docker compose up -d
```

This starts three services:

| Service | Port | Purpose |
|---------|------|---------|
| PostgreSQL | `5432` | Primary database |
| Redis | `6379` | JWT deny-list (token invalidation on logout) |
| MinIO | `9000` (API) / `9001` (Console) | S3-compatible object storage for attachments |

Wait a few seconds for all containers to be healthy before continuing.

---

## 4 — Start the development server

> **Schema / migrations note:** This project uses TypeORM's `synchronize: true` mode in development (any `NODE_ENV` other than `production`). TypeORM automatically inspects all entity definitions and creates or updates the database schema on startup. **No migration files are pre-generated and no `migration:run` step is needed.** The full schema is created for you the first time `npm run start:dev` boots against a fresh database.

```bash
npm run start:dev
```

The API is available at **http://localhost:3000**.

Verify it is up:

```bash
curl http://localhost:3000
# → IssueFlow is running!
```

---

## 5 — Log in as the seed admin

On first boot the application automatically creates a seed ADMIN account:

| Field | Value |
|-------|-------|
| username | `admin` |
| password | `admin123` |
| email | `admin@issueflow.local` |
| role | `ADMIN` |

Use it to obtain a JWT immediately — no manual user creation needed:

```bash
curl -s -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username": "admin", "password": "admin123"}'
```

Response:

```json
{
  "accessToken": "<jwt>",
  "tokenType": "Bearer",
  "expiresIn": 3600
}
```

Use the token as `Authorization: Bearer <jwt>` on all subsequent requests.

---

## 6 — Create additional users (ADMIN only)

`POST /users` requires a valid JWT with `role: ADMIN`. Use the seed admin token from step 5:

```bash
curl -s -X POST http://localhost:3000/users \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <jwt>" \
  -d '{
    "username": "dev1",
    "email": "dev1@example.com",
    "fullName": "Developer One",
    "password": "password123",
    "role": "DEVELOPER"
  }'
```

Valid roles are `ADMIN` and `DEVELOPER`.

---

## 7 — Run unit tests

```bash
npm run test
```

Unit tests do **not** require Docker or a running server — they run fully in-process with mocked dependencies.

---

## 8 — Run end-to-end tests

The e2e suite boots the full NestJS application and talks to a real PostgreSQL database and Redis instance.  
Make sure `docker compose up -d` has been run first.

```bash
npm run test:e2e
```

Each run generates unique usernames (timestamped) so it is safe to run repeatedly without wiping the database.

---

## 9 — View test coverage

```bash
npm run test:cov
```

---

## 10 — Build and run in production mode

```bash
npm run build
NODE_ENV=production npm run start:prod
```

In production mode `synchronize` is disabled. Since no migration files are pre-bundled in this repository, you must generate them from the current entity definitions before starting the app in production for the first time:

```bash
# 1. Generate the initial migration from entity definitions
npm run migration:generate -- src/database/migrations/InitialSchema

# 2. Apply migrations to the database
npm run migration:run

# 3. Then start the app
NODE_ENV=production npm run start:prod
```

> **Note:** Steps 1–2 above are only necessary for production deployments. The standard development workflow (steps 1–8 above) uses `synchronize: true` and requires none of this.

---

## API Reference

All routes except `GET /`, `POST /auth/login` require `Authorization: Bearer <jwt>`.  
Routes marked **ADMIN** additionally require the authenticated user to have `role: ADMIN`.

### Auth

| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| POST | `/auth/login` | Public | Login — returns `accessToken`, `tokenType`, `expiresIn` |
| POST | `/auth/logout` | JWT | Adds token to deny-list (Redis); immediate invalidation |
| GET | `/auth/me` | JWT | Returns the authenticated user's profile |

### Users

| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| POST | `/users` | JWT + **ADMIN** | Create a user (`role`: `ADMIN` or `DEVELOPER`) |
| GET | `/users` | JWT | List all users |
| GET | `/users/:userId` | JWT | Get a single user |
| PATCH | `/users/:userId` | JWT | Update user fields |
| DELETE | `/users/:userId` | JWT | Delete user |
| GET | `/users/:userId/mentions` | JWT | Paginated list of comments where user was @mentioned (`?page=1&pageSize=20`) |

### Projects

| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| POST | `/projects` | JWT | Create project (`name`, `ownerId` required) |
| GET | `/projects` | JWT | List active (non-deleted) projects |
| GET | `/projects/deleted` | ADMIN | List soft-deleted projects |
| GET | `/projects/:projectId` | JWT | Get a single project |
| PATCH | `/projects/:projectId` | JWT | Update project |
| DELETE | `/projects/:projectId` | JWT | Soft-delete project |
| POST | `/projects/:projectId/restore` | ADMIN | Restore a soft-deleted project |
| GET | `/projects/:projectId/workload` | JWT | Open-ticket count per developer in the project |

### Tickets

Requires `?projectId=<uuid>` on list/export/deleted routes.

| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| POST | `/tickets` | JWT | Create ticket — auto-assigns to least-loaded DEVELOPER if `assigneeId` omitted |
| GET | `/tickets?projectId=` | JWT | List tickets for a project |
| GET | `/tickets/export?projectId=` | JWT | Download tickets as CSV (`Content-Disposition: attachment`) |
| POST | `/tickets/import` | JWT | Import tickets from CSV (`multipart/form-data`, field `file` + body field `projectId`) |
| GET | `/tickets/deleted?projectId=` | ADMIN | List soft-deleted tickets |
| GET | `/tickets/:ticketId` | JWT | Get a single ticket |
| PATCH | `/tickets/:ticketId` | JWT | Update ticket — status transitions are forward-only (`TODO→IN_PROGRESS→IN_REVIEW→DONE`) |
| DELETE | `/tickets/:ticketId` | JWT | Soft-delete ticket |
| POST | `/tickets/:ticketId/restore` | ADMIN | Restore a soft-deleted ticket |

**Ticket enums**

| Field | Values |
|-------|--------|
| `status` | `TODO`, `IN_PROGRESS`, `IN_REVIEW`, `DONE` |
| `priority` | `LOW`, `MEDIUM`, `HIGH`, `CRITICAL` |
| `type` | `BUG`, `FEATURE`, `TECHNICAL` |

### Dependencies

| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| POST | `/tickets/:ticketId/dependencies` | JWT | Add a blocker (`{ "blockedBy": "<uuid>" }`) |
| GET | `/tickets/:ticketId/dependencies` | JWT | List blockers for a ticket |
| DELETE | `/tickets/:ticketId/dependencies/:blockerId` | JWT | Remove a blocker |

### Comments

| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| POST | `/tickets/:ticketId/comments` | JWT | Create comment (`content`, `authorId`). `@username` mentions are parsed automatically. |
| GET | `/tickets/:ticketId/comments` | JWT | List comments with resolved `mentionedUsers` |
| PATCH | `/tickets/:ticketId/comments/:commentId` | JWT | Update comment (mentions are re-evaluated) |
| DELETE | `/tickets/:ticketId/comments/:commentId` | JWT | Delete comment |

### Attachments

Uploads are `multipart/form-data`, field name `file`. Allowed types: `image/png`, `image/jpeg`, `application/pdf`, `text/plain`. Max size: **10 MB**. Files are stored in MinIO and returned as presigned URLs (15-minute expiry by default).

| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| POST | `/tickets/:ticketId/attachments` | JWT | Upload a file |
| GET | `/tickets/:ticketId/attachments` | JWT | List attachments (each includes a presigned `downloadUrl`) |
| DELETE | `/tickets/:ticketId/attachments/:attachmentId` | JWT | Delete attachment (removed from MinIO and DB) |

### Audit Logs

| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| GET | `/audit-logs` | JWT | List audit entries. Optional filters: `?actor=`, `?action=`, `?entityType=`, `?entityId=`, `?from=`, `?to=` |

---

## Environment Variables

These are read by the application at startup via `@nestjs/config`. All have safe defaults for local development.

| Variable | Default | Description |
|----------|---------|-------------|
| `DB_HOST` | `localhost` | PostgreSQL host |
| `DB_PORT` | `5432` | PostgreSQL port |
| `DB_USER` | `issueflow` | PostgreSQL username |
| `DB_PASSWORD` | `issueflow` | PostgreSQL password |
| `DB_NAME` | `issueflow` | Database name |
| `JWT_SECRET` | `secret` | JWT signing key — **change in production** |
| `JWT_EXPIRES_IN` | `3600s` | Token lifetime |
| `REDIS_URL` | `redis://localhost:6379` | Redis connection string (used for JWT deny-list) |
| `S3_ENDPOINT` | *(none)* | Object storage endpoint — set to `http://localhost:9000` for local MinIO |
| `S3_REGION` | `us-east-1` | S3 region (any value works for MinIO) |
| `S3_BUCKET` | `issueflow-attachments` | Bucket name (auto-created on startup if missing) |
| `S3_ACCESS_KEY` | *(none)* | MinIO root user / AWS access key |
| `S3_SECRET_KEY` | *(none)* | MinIO root password / AWS secret key |
| `PRESIGN_EXPIRES_SECONDS` | `900` | Presigned URL lifetime in seconds |
| `ESCALATION_CRON` | `* * * * *` | Cron schedule for overdue-ticket priority escalation |
| `NODE_ENV` | *(unset)* | Set to `production` to disable schema auto-sync |
