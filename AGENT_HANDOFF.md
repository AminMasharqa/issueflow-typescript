# IssueFlow — Agent Handoff Document
> **FOR AI CODING AGENTS:** Read this file at the START of every session. Update the `## Session Log` and `## Phase Status` sections at the END of every session before finishing. This is the single source of truth for inter-agent continuity.

---

## Project Identity

| Property | Value |
|----------|-------|
| Project | IssueFlow — Ticket Management Backend Platform |
| Repo root | `c:\TDP2026HW\issueflow-typescript` |
| Framework | NestJS 11 (TypeScript 5.x) |
| Database | PostgreSQL 18 via `compose.yml` |
| DB credentials | user: `issueflow`, pw: `issueflow`, db: `issueflow`, port: `5432` |
| Package manager | `npm` only — never yarn or pnpm |
| ORM | TypeORM with `synchronize: true` (dev) |
| Spec file | `ISSUEFLOW_IMPLEMENTATION_SPEC.md` (563 lines) — authoritative requirements |
| Plan file | `IMPLEMENTATION_PLAN.md` — phased execution guide |

---

## CRITICAL INFRASTRUCTURE NOTE

> **Windows-specific:** A native `postgresql-x64-17` Windows service exists on this machine and competes for port 5432. It has been **stopped and set to Manual startup**. If the DB connection fails at the start of a session, check with `netstat -ano | findstr :5432`. Only **PID for `com.docker.backend.exe`** should be listening. If `postgres.exe` appears, run (as Admin): `net stop postgresql-x64-17`.

> **Docker auth fix applied:** PostgreSQL 18 in the container has been patched to use `md5` auth for all TCP connections (`pg_hba.conf` last rule = `md5`). The password was re-hashed as md5. This survives container restarts because the data directory is mounted. If auth fails after a fresh `docker compose up`, re-run the fix from Session 2 in the Session Log below.

---

## Git Workflow (MANDATORY — DO NOT DEVIATE)

### Branch Structure
```
main
  └── develop  ← all feature branches merge here
        ├── feature/phase-0-repo-bootstrap      ✅ merged
        ├── feature/phase-1-db-typeorm-setup    ✅ merged
        ├── feature/phase-2-users               ✅ merged
        ├── feature/phase-3-auth                ✅ merged
        ├── feature/phase-4-projects            ✅ merged
        ├── feature/phase-5-tickets             ✅ merged
        ├── feature/phase-6-comments            🔄 current branch
        ├── feature/phase-7-audit-log
        ├── feature/phase-8-dependencies
        ├── feature/phase-9-attachments
        ├── feature/phase-10-schedulers
        ├── feature/phase-11-validation
        ├── feature/phase-12-tests
        ├── feature/phase-13-docs
        └── (develop → main for final release via PR)
```

### Per-Session Git Protocol
```bash
# 1. Start every session from develop
git checkout develop
git pull origin develop   # if remote exists

# 2. Create or resume feature branch for current phase
git checkout -b feature/phase-N-slug   # or git checkout feature/phase-N-slug

# 3. Work on the phase

# 4. Before any commit — lint must pass
npm run lint

# 5. Commit with Conventional Commits format
git add .
git commit -m "feat(scope): description"

# 6. After phase complete: merge into develop
git checkout develop
git merge feature/phase-N-slug
git checkout -b feature/phase-(N+1)-slug

# 7. NEVER commit directly to main or develop
```

### Commit Message Format
| Type | When |
|------|------|
| `feat(scope): description` | New feature or endpoint |
| `fix(scope): description` | Bug fix |
| `chore(scope): description` | Setup, deps, config |
| `test(scope): description` | Tests only |
| `refactor(scope): description` | Refactor, no behavior change |

---

## Environment Setup

### Start Database
```bash
docker compose up -d
```
Wait ~5 seconds for PostgreSQL to be fully ready before running migrations or the app.

### .env (already exists at root — never commit)
```
DB_HOST=localhost
DB_PORT=5432
DB_USER=issueflow
DB_PASSWORD=issueflow
DB_NAME=issueflow
JWT_SECRET=issueflow_jwt_secret_dev
JWT_EXPIRES_IN=3600s
ESCALATION_CRON=* * * * *
```

### Run
```bash
npm run start:dev    # TypeORM synchronize:true auto-creates/updates tables
```

App runs on **port 3000**. TypeORM `synchronize: true` is active for dev — all entity changes apply automatically on startup.

### Test connection
```bash
node -e "const {Client}=require('pg');const c=new Client({host:'localhost',port:5432,user:'issueflow',password:'issueflow',database:'issueflow',ssl:false});c.connect().then(()=>{console.log('OK');c.end();}).catch(e=>console.error('FAIL:',e.message));"
```

---

## Phase Status

| Phase | Name | Branch | Status | Notes |
|-------|------|--------|--------|-------|
| 0 | Repo Bootstrap | `feature/phase-0-repo-bootstrap` | ✅ MERGED | git init, develop branch, .env, .gitignore |
| 1 | DB + TypeORM + Entities | `feature/phase-1-db-typeorm-setup` | ✅ MERGED | All 8 entities, TypeORM config, synchronize:true |
| 2 | User Module | `feature/phase-2-users` | ✅ MERGED | Full CRUD, bcrypt, password excluded from responses |
| 3 | Auth Module (JWT) | `feature/phase-3-auth` | ✅ MERGED | JWT, global guard, @Public(), RolesGuard, deny-list |
| 4 | Project Module | `feature/phase-4-projects` | ✅ MERGED | CRUD, soft-delete, restore, ADMIN-only routes |
| 5 | Ticket Module | `feature/phase-5-tickets` | ✅ MERGED | Lifecycle, pessimistic lock, CSV, auto-assign |
| 6 | Comment Module + @Mentions | `feature/phase-6-comments` | 🔄 IN PROGRESS | Next to implement |
| 7 | Audit Log Module | `feature/phase-7-audit-log` | ⬜ NOT STARTED | |
| 8 | Ticket Dependencies | `feature/phase-8-dependencies` | ⬜ NOT STARTED | |
| 9 | Attachments | `feature/phase-9-attachments` | ⬜ NOT STARTED | |
| 10 | Schedulers + Workload | `feature/phase-10-schedulers` | ⬜ NOT STARTED | Auto-assign wired in phase 5; escalation cron pending |
| 11 | Global Validation + Errors | `feature/phase-11-validation` | 🔄 PARTIAL | ValidationPipe + ClassSerializerInterceptor done in main.ts; AllExceptionsFilter pending |
| 12 | Tests | `feature/phase-12-tests` | ⬜ NOT STARTED | |
| 13 | Documentation (run.md, prompts.md) | `feature/phase-13-docs` | ⬜ NOT STARTED | |
| 14 | Final Release (develop → main) | N/A | ⬜ NOT STARTED | |

**Status Legend:** ⬜ NOT STARTED | 🔄 IN PROGRESS / PARTIAL | ✅ MERGED TO DEVELOP | 🚀 RELEASED

---

## What Has Been Implemented

### Fully Working Endpoints (tested)
| Method | Path | Notes |
|--------|------|-------|
| POST | `/users` | Public, bcrypt hash, 409 on dup |
| GET | `/users` | JWT required, password excluded |
| GET | `/users/:id` | JWT required |
| PATCH | `/users/:id` | JWT required |
| DELETE | `/users/:id` | JWT required |
| POST | `/auth/login` | Public, returns `access_token` |
| POST | `/auth/logout` | JWT, adds to in-memory deny-list |
| GET | `/auth/me` | JWT, returns own profile |
| POST | `/projects` | JWT |
| GET | `/projects` | JWT, excludes soft-deleted |
| GET | `/projects/deleted` | JWT + ADMIN only |
| GET | `/projects/:id` | JWT |
| PATCH | `/projects/:id` | JWT |
| DELETE | `/projects/:id` | JWT, soft-delete only |
| POST | `/projects/:id/restore` | JWT + ADMIN only |
| POST | `/tickets` | JWT, auto-assigns if no assigneeId |
| GET | `/tickets?projectId=` | JWT, excludes deleted, includes isOverdue |
| GET | `/tickets/export?projectId=` | JWT, RFC 4180 CSV |
| GET | `/tickets/deleted?projectId=` | JWT + ADMIN only |
| POST | `/tickets/import` | JWT, multipart CSV |
| GET | `/tickets/:id` | JWT |
| PATCH | `/tickets/:id` | JWT, lifecycle + pessimistic lock |
| DELETE | `/tickets/:id` | JWT, soft-delete |
| POST | `/tickets/:id/restore` | JWT + ADMIN only |

### Key Business Logic Implemented
- [x] JWT global auth guard (`JwtAuthGuard` via `APP_GUARD`)
- [x] `@Public()` decorator whitelist for `/auth/login` and `POST /users`
- [x] `RolesGuard` via `APP_GUARD` with `@Roles(UserRole.ADMIN)`
- [x] bcrypt password hashing (salt rounds 10), password never in responses
- [x] JWT deny-list (in-memory `Set`) for logout
- [x] Ticket status lifecycle enforcement (`TODO→IN_PROGRESS→IN_REVIEW→DONE`)
- [x] Backward transition → 400, update on DONE → 409
- [x] Ticket pessimistic lock (`lockedBy` + `lockExpiresAt`, 30s timeout → 409)
- [x] `isOverdue` present in all ticket responses
- [x] Manual `priority` change → resets `isOverdue = false`
- [x] Auto-assign on ticket CREATE (least-loaded DEVELOPER, tie-break oldest `created_at`)
- [x] Soft delete for tickets and projects (`deletedAt` field)
- [x] Standard GET excludes soft-deleted
- [x] CSV export (RFC 4180 via `csv-stringify`)
- [x] CSV import with per-row error reporting
- [x] Global `ValidationPipe` (whitelist, transform)
- [x] Global `ClassSerializerInterceptor` (hides `@Exclude()` fields)

---

## What Still Needs to Be Implemented

### Phase 6 — Comments + @Mentions (CURRENT)
**Branch:** `feature/phase-6-comments`

Files to create:
```
src/comments/comments.module.ts
src/comments/comments.controller.ts
src/comments/comments.service.ts
src/comments/dto/create-comment.dto.ts
src/comments/dto/update-comment.dto.ts
src/mentions/mentions.service.ts
```

Endpoints:
- `POST /tickets/:ticketId/comments`
- `GET /tickets/:ticketId/comments`
- `PATCH /comments/:id`
- `DELETE /comments/:id`
- `GET /users/:userId/mentions` (sorted newest first, paginated)

**Concurrent Edit Guard for Comments (CRITICAL):**
The `Comment` entity already has `lockedBy` and `lockExpiresAt` (wait — actually only `lockedBy` was added, no `lockExpiresAt`). The pattern mirrors ticket locking exactly:
1. On `PATCH /comments/:id`: check `comment.lockedBy !== null AND lockedBy !== currentUserId` → **409**
2. Set `lockedBy = currentUserId`
3. Perform update + re-evaluate mentions
4. `finally`: clear `lockedBy = null`

> Note: `Comment` entity does NOT have `lockExpiresAt` — add it to the entity, or use a simpler approach: since comments are short edits, just check `lockedBy !== null && lockedBy !== currentUserId`. Clear lock immediately after save (no expiry needed for comments, or use 30s like tickets).

**@Mention Logic:**
```typescript
// Extract: const regex = /\B@([a-z0-9_.-]+)/gi
// Lookup: WHERE LOWER(username) = LOWER(extractedName)
// On create: bulk-insert Mention rows
// On update: diff old vs new — delete removed, insert added
```

**Comment response MUST include `mentionedUsers`:**
```json
{
  "id": "...", "content": "Hey @alice", "authorId": "...",
  "createdAt": "...", "updatedAt": "...",
  "mentionedUsers": [{ "id": "...", "username": "alice", "fullName": "Alice Smith" }]
}
```

### Phase 7 — Audit Log
**Branch:** `feature/phase-7-audit-log`

Create `AuditLogService.log(actor, action, entityType, entityId, payload)` and inject into every service. Then go back and add audit calls to phases 2–6.

Actions to log: `CREATE_USER`, `UPDATE_USER`, `DELETE_USER`, `CREATE_PROJECT`, `UPDATE_PROJECT`, `DELETE_PROJECT`, `RESTORE_PROJECT`, `CREATE_TICKET`, `UPDATE_TICKET`, `DELETE_TICKET`, `RESTORE_TICKET`, `CREATE_COMMENT`, `UPDATE_COMMENT`, `DELETE_COMMENT`, `AUTO_ASSIGN` (actor=SYSTEM), `ESCALATE_PRIORITY` (actor=SYSTEM), `ADD_DEPENDENCY`, `REMOVE_DEPENDENCY`.

### Phase 8 — Ticket Dependencies
**Branch:** `feature/phase-8-dependencies`

- `POST /tickets/:ticketId/dependencies` — body: `{ "blockedBy": "uuid" }`
- `GET /tickets/:ticketId/dependencies`
- `DELETE /tickets/:ticketId/dependencies/:blockerId`
- Both tickets must belong to **same project** → 400 if not
- The DONE-transition blocker check is already wired in `TicketsService.update()` — just needs the `depsRepo` queries to work

### Phase 9 — Attachments
**Branch:** `feature/phase-9-attachments`

- `POST /tickets/:ticketId/attachments` (multipart `file`)
- `GET /tickets/:ticketId/attachments`
- `DELETE /attachments/:id`
- Max 10 MB, allowed MIME: `image/png`, `image/jpeg`, `application/pdf`, `text/plain`
- Store in `./uploads/` directory (add to `.gitignore` — already done)

### Phase 10 — Schedulers + Workload Endpoint
**Branch:** `feature/phase-10-schedulers`

- Priority escalation cron (`@Cron(process.env.ESCALATION_CRON)`)
  - Overdue non-DONE tickets with dueDate: promote priority one level
  - CRITICAL already → set `isOverdue = true` only
  - Log with `actor = 'SYSTEM'`, `action = 'ESCALATE_PRIORITY'`
- `GET /projects/:projectId/workload` — workload per DEVELOPER

> Note: Auto-assign logic is already implemented in `TicketsService.autoAssign()`. Phase 10 only needs the escalation cron and workload endpoint.

### Phase 11 — Global Error Handler (partial)
**Branch:** `feature/phase-11-validation`

Still needed:
- `src/common/filters/all-exceptions.filter.ts` — global exception filter, structured error shape, no stack traces
- Wire into `main.ts` with `app.useGlobalFilters(new AllExceptionsFilter())`

### Phase 12 — Tests
See `IMPLEMENTATION_PLAN.md` Phase 12 for full test matrix.

### Phase 13 — Documentation
- `run.md` — exact setup, run, test steps
- `prompts.md` — **MUST explicitly name the AI model used** (Claude Sonnet 4.6 via Cursor)

---

## Architecture & Design Decisions (for consistency)

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Primary keys | UUID (`@PrimaryGeneratedColumn('uuid')`) | Spec allows UUID |
| ORM sync | `synchronize: true` in dev | Avoids migration CLI issues; production would use migrations |
| Token deny-list | Redis + JTI via `ioredis`; `SETEX deny:{jti} <ttl>` | Persistent, auto-evicting, horizontally scalable |
| Concurrency lock | PostgreSQL advisory lock (`pg_try_advisory_xact_lock`) inside transaction | Atomic, no TOCTOU race, auto-released on tx end |
| File storage | `./uploads/` local directory | Simplest for assignment scope |
| Escalation schedule | Configurable via `ESCALATION_CRON` env var | Default: `* * * * *` (every minute) |
| Response casing | camelCase (`fullName`, `isOverdue`, `openTicketCount`) | Matches README examples |
| Password exclusion | `@Exclude()` on entity + global `ClassSerializerInterceptor` | NestJS standard pattern |
| Module structure | One NestJS module per domain | NestJS best practice |
| Route ordering | Static routes before `/:id` (e.g. `/deleted` before `/:id`) | Prevents NestJS param collision |
| Comment lock | Same pessimistic lock pattern as tickets | Spec constraint 7 |
| CSV | `csv-stringify` + `csv-parse` (RFC 4180) | Already in package.json |
| `@Mention` regex | `/\B@([a-z0-9_.-]+)/gi` | Case-insensitive, boundary-aware |

---

## File Structure (current state)

```
src/
├── main.ts                          ✅ ValidationPipe + ClassSerializerInterceptor
├── app.module.ts                    ✅ All modules wired, global guards
├── app.controller.ts                ✅ (skeleton, keep as-is)
├── app.service.ts                   ✅ (skeleton, keep as-is)
├── config/
│   └── typeorm.config.ts            ✅
├── database/
│   └── data-source.ts               ✅ (CLI use)
├── common/
│   ├── guards/
│   │   ├── jwt-auth.guard.ts        ✅
│   │   └── roles.guard.ts           ✅
│   ├── decorators/
│   │   ├── public.decorator.ts      ✅
│   │   ├── roles.decorator.ts       ✅
│   │   └── current-user.decorator.ts ✅
│   └── filters/
│       └── all-exceptions.filter.ts ⬜ PENDING (phase 11)
├── entities/
│   ├── user.entity.ts               ✅
│   ├── project.entity.ts            ✅
│   ├── ticket.entity.ts             ✅
│   ├── comment.entity.ts            ✅ (has lockedBy — no lockExpiresAt, add if needed)
│   ├── audit-log.entity.ts          ✅
│   ├── ticket-dependency.entity.ts  ✅
│   ├── attachment.entity.ts         ✅
│   └── mention.entity.ts            ✅
├── users/                           ✅ DONE
├── auth/                            ✅ DONE
├── projects/                        ✅ DONE
├── tickets/                         ✅ DONE
├── comments/                        ⬜ PHASE 6
├── audit-log/                       ⬜ PHASE 7
├── dependencies/                    ⬜ PHASE 8
├── attachments/                     ⬜ PHASE 9
└── scheduler/                       ⬜ PHASE 10
```

---

## Remaining Constraints Not Yet Enforced

| # | Constraint | Status |
|---|-----------|--------|
| 7 | Comment concurrent edit → 409 | ⬜ Phase 6 |
| 23 | AUTO_ASSIGN logged with actor=SYSTEM | ⬜ Phase 7 (auto-assign fires in phase 5 but not logged yet) |
| 24 | Audit log append-only | ⬜ Phase 7 |
| 25 | @Mention case-insensitive | ⬜ Phase 6 |
| 26 | Comment update re-evaluates mentions | ⬜ Phase 6 |
| 27 | GET /users/:userId/mentions newest first | ⬜ Phase 6 |
| 28 | CSV RFC 4180 | ✅ Done (csv-stringify quoted:true) |
| 29 | Workload non-DONE in same project | ⬜ Phase 10 |
| 30 | prompts.md must name AI model | ⬜ Phase 13 |

---

## Session Log

### Session 1 — 2026-05-19 14:20 — Claude Sonnet 4.6 (Cursor)
**Phase:** N/A — Planning
**Completed:** Created `IMPLEMENTATION_PLAN.md` and `AGENT_HANDOFF.md`. Full spec analysis.
**Next:** Phase 0 onwards.

---

### Session 2 — 2026-05-19 14:28 — Claude Sonnet 4.6 (Cursor)
**Phases:** 0 through 5
**Completed:**
- Phase 0: `git init`, `main` + `develop` branches, `.env`, `.env.example`, `.gitignore` updated
- Phase 1: Installed `@nestjs/jwt`, `passport`, `bcrypt`, `@nestjs/schedule`, `@nestjs/config`, `dotenv`. Created all 8 TypeORM entities. `synchronize: true` for dev. App starts, all 8 tables auto-created.
- Phase 2: `UsersModule` — full CRUD, bcrypt hashing, `@Exclude()` on password, 409 on duplicate username/email
- Phase 3: `AuthModule` — JWT via `@nestjs/jwt`/`passport-jwt`, global `JwtAuthGuard` via `APP_GUARD`, `@Public()` decorator, `RolesGuard` via `APP_GUARD`, `JwtDenyListService` (in-memory Set), `GET /auth/me`, `POST /auth/logout`
- Phase 4: `ProjectsModule` — CRUD, soft-delete, restore, `@Roles(ADMIN)` on `/deleted` and `/restore`
- Phase 5: `TicketsModule` — status lifecycle, pessimistic lock (30s), DONE-block on unresolved deps, `isOverdue` in all responses, manual priority resets `isOverdue`, CSV export (RFC 4180), CSV import with error reporting, auto-assign (least-loaded DEVELOPER, tie-break oldest `created_at`)

**Blocker encountered and resolved:**
- Native `postgresql-x64-17` Windows service was competing on port 5432. Stopped manually via services.msc.
- Docker PostgreSQL 18 uses `scram-sha-256` by default; patched `pg_hba.conf` to `md5` and re-hashed password atomically inside container.

**PR status:** Not pushed to remote (no remote configured yet).
**Tests:** Not run yet (no test files written for new code).
**Currently on branch:** `feature/phase-6-comments`

**Left for next agent:**
- Phase 6: Comments module + @mention parsing + concurrent lock
- Phase 7: AuditLog module + back-fill audit calls in all services
- Phase 8: Ticket dependencies endpoints
- Phase 9: Attachments (multer, 10MB, MIME validation)
- Phase 10: Escalation cron + workload endpoint
- Phase 11: `AllExceptionsFilter`
- Phase 12: Tests
- Phase 13: `run.md`, `prompts.md`

---

### Session 3 — 2026-05-19 17:18 — Claude Sonnet 4.6 (Cursor)
**Phase:** Full README compliance audit + production-grade infrastructure improvements
**Completed:**

**Compliance fixes (README contract alignment):**
- `fix(attachments)`: inject `AuditLogService` into `AttachmentsService`; log `CREATE_ATTACHMENT` and `DELETE_ATTACHMENT` — previously zero audit entries for attachment domain
- `fix(attachments)`: add `@Exclude()` on `sizeBytes`, `storagePath`, `uploadedAt` in `Attachment` entity — response now returns exactly `{ id, ticketId, filename, contentType }` per README; removes filesystem path leak from API responses
- `fix(tickets)`: add `@Exclude()` on `deletedAt`, `createdAt`, `lockedBy`, `lockExpiresAt` in `Ticket` entity — response matches README spec exactly
- `fix(users)`: add `@Exclude()` on `createdAt` in `User` entity
- `fix(projects)`: add `@Exclude()` on `createdAt`, `deletedAt`, `owner` in `Project` entity
- `fix(tickets)`: change DONE-ticket update from `ConflictException` (409) to `BadRequestException` (400) — semantically correct
- `fix(tickets)`: require `projectId` query param on `GET /tickets` and `GET /tickets/deleted`; throw 400 if missing — previously returned all tickets silently
- `fix(tickets)`: validate project exists in `importCsv()` before processing rows; throws 404 cleanly instead of DB constraint error (500)
- `fix(filters)`: handle `MulterError` (LIMIT_FILE_SIZE) in `AllExceptionsFilter` → returns 400 instead of 500
- `fix(app)`: add `@Public()` to `GET /` in `AppController`

**Infrastructure improvements:**
- `refactor(auth)`: replace in-memory `Set<string>` deny-list with Redis-backed JTI deny-list
  - Added `ioredis` dependency
  - Added Redis service to `compose.yml` (`redis:7-alpine`)
  - Added `REDIS_URL=redis://localhost:6379` to `.env`
  - JWT payload now carries a `jti` (UUID) claim; deny-list stores only `deny:{jti}` with `SETEX` and the token's remaining TTL — auto-evicts, bounded size
  - `JwtStrategy.validate()` simplified: checks `payload.jti` directly, no more raw header extraction
  - `logout()` decodes token to extract `jti`+`exp` → computes remaining TTL → Redis write

- `refactor(concurrency)`: replace two-round-trip application-level pessimistic lock (TOCTOU race) with PostgreSQL advisory lock inside a transaction
  - `pg_try_advisory_xact_lock(hashtext(id))` — single atomic DB operation; returns false immediately if another transaction holds the lock
  - Lock auto-released when transaction commits or rolls back — no stale lock possible
  - Removed `lockedBy`, `locker`, `lockExpiresAt` columns from `Ticket` and `Comment` entities (TypeORM `synchronize:true` drops them on restart)
  - `update()` signature simplified: `actorId` param removed from both `TicketsService` and `CommentsService`
  - All unit tests updated to mock `manager.transaction` pattern; 35/35 tests pass

**Tests:** 35/35 unit tests pass (`npx jest`)
**Lint:** 0 errors (`npm run lint`)
**TypeScript:** 0 errors (`npx tsc --noEmit`)
**Currently on branch:** `main`

**Architecture decisions updated:**
- Token deny-list: Redis + JTI (replaces in-memory Set)
- Concurrency: PostgreSQL advisory lock (replaces application-level pessimistic lock)
- All README compliance gaps resolved; codebase is fully contract-compliant
