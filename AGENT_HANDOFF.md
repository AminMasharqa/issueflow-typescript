# IssueFlow — Agent Handoff Document
> **FOR AI CODING AGENTS:** Read this file at the START of every session. Update the `## Session Log` and `## Phase Status` sections at the END of every session before finishing. This is the single source of truth for inter-agent continuity.

---

## Project Identity

| Property | Value |
|----------|-------|
| Project | IssueFlow — Ticket Management Backend Platform |
| Repo root | `c:\TDP2026HW\issueflow-typescript` |
| Framework | NestJS 11 (TypeScript 5.x) |
| Database | PostgreSQL via `compose.yml` |
| DB credentials | user: `issueflow`, pw: `issueflow`, db: `issueflow`, port: `5432` |
| Package manager | `npm` only — never yarn or pnpm |
| ORM | TypeORM (already in `package.json`) |
| Spec file | `ISSUEFLOW_IMPLEMENTATION_SPEC.md` (563 lines) — authoritative requirements |
| Plan file | `IMPLEMENTATION_PLAN.md` — phased execution guide (read before coding) |

---

## Git Workflow (MANDATORY — DO NOT DEVIATE)

### Branch Structure
```
main
  └── develop
        ├── feature/phase-0-repo-bootstrap
        ├── feature/phase-1-db-typeorm-setup
        ├── feature/phase-2-users
        ├── feature/phase-3-auth
        ├── feature/phase-4-projects
        ├── feature/phase-5-tickets
        ├── feature/phase-6-comments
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
git pull origin develop

# 2. Create feature branch for current phase
git checkout -b feature/phase-N-slug

# 3. Work on the phase

# 4. Before any commit — lint must pass
npm run lint

# 5. Commit with Conventional Commits format
git add .
git commit -m "feat(scope): description"

# 6. Push branch
git push origin feature/phase-N-slug

# 7. Open PR: feature/phase-N-slug → develop
# 8. After PR merge: update Phase Status table below
# 9. Never commit directly to main or develop
```

### Commit Message Format
| Type | When to use |
|------|-------------|
| `feat(scope): description` | New feature or endpoint |
| `fix(scope): description` | Bug fix |
| `chore(scope): description` | Setup, deps, config |
| `test(scope): description` | Tests only |
| `refactor(scope): description` | Code refactoring, no behavior change |

### PR Rules
- Title follows commit message format.
- PR body must list: what was added, which spec sections are covered, which constraints (#1–#30) are satisfied.
- `npm run lint` and `npm run test` must pass before merging.
- Final release: PR from `develop → main` only after ALL phases complete and all tests green.
- Tag release: `git tag v1.0.0 && git push origin v1.0.0`

---

## Environment Setup

### Start Database (always first)
```bash
docker compose up -d
```
Uses `compose.yml` as-is. PostgreSQL at `localhost:5432`.

### .env file (create at root, never commit — add to .gitignore)
```
DB_HOST=localhost
DB_PORT=5432
DB_USER=issueflow
DB_PASSWORD=issueflow
DB_NAME=issueflow
JWT_SECRET=supersecretkey_change_in_prod
JWT_EXPIRES_IN=3600s
ESCALATION_CRON=* * * * *
```

### Install & Start
```bash
npm install
npm run typeorm migration:run   # after Phase 1 entities + migration are created
npm run start:dev
```

---

## Phase Status

> **UPDATE THIS TABLE at the end of every session.**

| Phase | Name | Branch | Status | PR | Notes |
|-------|------|--------|--------|----|-------|
| 0 | Repo Bootstrap | `feature/phase-0-repo-bootstrap` | ⬜ NOT STARTED | — | |
| 1 | DB + TypeORM + Entities | `feature/phase-1-db-typeorm-setup` | ⬜ NOT STARTED | — | |
| 2 | User Module | `feature/phase-2-users` | ⬜ NOT STARTED | — | |
| 3 | Auth Module (JWT) | `feature/phase-3-auth` | ⬜ NOT STARTED | — | |
| 4 | Project Module | `feature/phase-4-projects` | ⬜ NOT STARTED | — | |
| 5 | Ticket Module (CRUD + Lifecycle) | `feature/phase-5-tickets` | ⬜ NOT STARTED | — | |
| 6 | Comment Module + @Mentions | `feature/phase-6-comments` | ⬜ NOT STARTED | — | |
| 7 | Audit Log Module | `feature/phase-7-audit-log` | ⬜ NOT STARTED | — | |
| 8 | Ticket Dependencies | `feature/phase-8-dependencies` | ⬜ NOT STARTED | — | |
| 9 | Attachments | `feature/phase-9-attachments` | ⬜ NOT STARTED | — | |
| 10 | Schedulers + Workload | `feature/phase-10-schedulers` | ⬜ NOT STARTED | — | |
| 11 | Global Validation + Errors | `feature/phase-11-validation` | ⬜ NOT STARTED | — | |
| 12 | Tests | `feature/phase-12-tests` | ⬜ NOT STARTED | — | |
| 13 | Documentation (run.md, prompts.md) | `feature/phase-13-docs` | ⬜ NOT STARTED | — | |
| 14 | Final Release (develop → main) | N/A | ⬜ NOT STARTED | — | |

**Status Legend:** ⬜ NOT STARTED | 🔄 IN PROGRESS | ✅ MERGED TO DEVELOP | 🚀 RELEASED

---

## Current State of the Codebase

**As of initial handoff — NOTHING is implemented beyond the NestJS skeleton.**

### Files That Exist (DO NOT MODIFY STRUCTURE OR SCRIPTS)
```
src/
  main.ts              ← bootstrap, port 3000. Add global pipes/filters/interceptors in Phase 11.
  app.module.ts        ← root module. Add module imports here (TypeORM, Config, Schedule, etc.)
  app.controller.ts    ← GET / health check. Keep as-is.
  app.service.ts       ← returns "IssueFlow is running!". Keep as-is.
  app.controller.spec.ts ← existing test. Extend but do not remove.
test/
  app.e2e-spec.ts      ← e2e stub. Extend in Phase 12.
  jest-e2e.json        ← e2e jest config. DO NOT MODIFY.
compose.yml            ← DO NOT MODIFY. Postgres credentials are fixed.
package.json           ← DO NOT MODIFY scripts. Add deps via npm install only.
tsconfig.json          ← DO NOT MODIFY.
tsconfig.build.json    ← DO NOT MODIFY.
nest-cli.json          ← DO NOT MODIFY.
.eslintrc.js           ← DO NOT MODIFY.
.prettierrc            ← DO NOT MODIFY.
```

### Dependencies Already in package.json (do NOT re-install)
| Package | Purpose |
|---------|---------|
| `typeorm`, `@nestjs/typeorm`, `pg` | ORM + PostgreSQL driver |
| `class-validator`, `class-transformer` | DTO validation |
| `multer`, `@types/multer` | File upload |
| `csv-parse`, `csv-stringify` | CSV handling |
| `supertest`, `@nestjs/testing`, `jest`, `ts-jest` | Testing |

### Missing Dependencies (install in Phase 1)
```bash
npm install @nestjs/jwt @nestjs/passport passport passport-jwt bcrypt @nestjs/schedule @nestjs/config
npm install --save-dev @types/passport-jwt @types/bcrypt
```

---

## What Needs to Be Implemented (Master Checklist)

### Entities (Phase 1)
- [ ] `User` — id(uuid), username(unique), email(unique), full_name, password(hashed), role(ADMIN|DEVELOPER), created_at
- [ ] `Project` — id(uuid), name, description(nullable), owner_id(FK→User), deleted_at(nullable), created_at
- [ ] `Ticket` — id(uuid), title, description, status(enum), priority(enum), type(enum), project_id, assignee_id(nullable), due_date(nullable), is_overdue(default false), deleted_at(nullable), created_at, locked_by(nullable), lock_expires_at(nullable)
- [ ] `Comment` — id(uuid), ticket_id, author_id, content, created_at, updated_at, locked_by(nullable)
- [ ] `AuditLog` — id(uuid), actor, action, entity_type, entity_id, payload(json), created_at — **APPEND ONLY**
- [ ] `TicketDependency` — composite PK(ticket_id, blocked_by_id)
- [ ] `Attachment` — id(uuid), ticket_id, filename, mime_type, size_bytes, storage_path, uploaded_at
- [ ] `Mention` — id(uuid), comment_id, user_id

### API Endpoints
- [ ] POST /users · GET /users · GET /users/:id · PATCH /users/:id · DELETE /users/:id
- [ ] POST /auth/login · POST /auth/logout · GET /auth/me
- [ ] POST /projects · GET /projects · GET /projects/deleted(ADMIN) · GET /projects/:id
- [ ] PATCH /projects/:id · DELETE /projects/:id · POST /projects/:id/restore(ADMIN)
- [ ] GET /projects/:projectId/workload
- [ ] POST /tickets · GET /tickets?projectId= · GET /tickets/export · GET /tickets/deleted(ADMIN)
- [ ] GET /tickets/:id · PATCH /tickets/:id · DELETE /tickets/:id · POST /tickets/:id/restore(ADMIN)
- [ ] POST /tickets/import
- [ ] POST /tickets/:ticketId/comments · GET /tickets/:ticketId/comments
- [ ] PATCH /comments/:id · DELETE /comments/:id
- [ ] GET /audit-logs
- [ ] POST /tickets/:ticketId/dependencies · GET /tickets/:ticketId/dependencies
- [ ] DELETE /tickets/:ticketId/dependencies/:blockerId
- [ ] POST /tickets/:ticketId/attachments · GET /tickets/:ticketId/attachments
- [ ] DELETE /attachments/:id
- [ ] GET /users/:userId/mentions

### Business Logic
- [ ] JWT global auth guard with `/auth/login` and `POST /users` whitelisted
- [ ] JWT deny-list for logout invalidation
- [ ] bcrypt password hashing (salt rounds 10)
- [ ] Role-based access guard (ADMIN vs DEVELOPER)
- [ ] Ticket status lifecycle: forward-only, DONE lock
- [ ] Ticket pessimistic lock (locked_by + lock_expires_at, 30s timeout, 409 on conflict)
- [ ] Comment concurrent edit guard (same pattern)
- [ ] Soft delete for tickets and projects (set deleted_at, never hard delete)
- [ ] Auto-assign on ticket CREATE when assigneeId absent (least-loaded DEVELOPER, tie-break oldest created_at)
- [ ] Priority escalation cron (overdue tickets, idempotent, CRITICAL → is_overdue only)
- [ ] Manual priority change resets is_overdue = false
- [ ] @Mention parsing on comment create (case-insensitive)
- [ ] @Mention re-evaluation on comment update (diff: remove old, add new)
- [ ] Ticket dependency validation: same project only
- [ ] Ticket dependency: block DONE transition on unresolved blockers
- [ ] RFC 4180 CSV export and import
- [ ] File upload: 10MB max, allowed MIME types only
- [ ] Audit log for every state change (append-only, SYSTEM actor for scheduler)
- [ ] Global ValidationPipe (whitelist, transform)
- [ ] ClassSerializerInterceptor (hide password field)
- [ ] Structured error responses (no stack traces)

### Deliverable Files
- [ ] `run.md` — exact setup, run, test steps
- [ ] `prompts.md` — key prompts used + **must name the AI model used**

---

## Architecture Decisions (consistency across all agents)

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Primary keys | UUID (`@PrimaryGeneratedColumn('uuid')`) | Spec says "Long / UUID" — UUID preferred |
| ORM | TypeORM | Pre-installed; `synchronize: false` in all environments |
| Migrations | `src/database/migrations/` | Explicit, reproducible schema |
| Token deny-list | DB table `token_deny_list` | Survives app restarts |
| Lock timeout | 30 seconds | `lock_expires_at = NOW() + 30000ms` |
| File storage | Local `./uploads/` | Simplest; `storage_path` stored in DB |
| Escalation cron | Configurable via `ESCALATION_CRON` env var (default: `* * * * *`) | As spec suggests |
| Response casing | camelCase (`fullName`, `isOverdue`, `openTicketCount`) | Matches README response examples |
| Password hiding | `@Exclude()` on entity + `ClassSerializerInterceptor` globally | Standard NestJS pattern |
| Module structure | One NestJS module per domain | NestJS best practice |
| Route ordering | Static routes (e.g. `/deleted`, `/export`) registered BEFORE parameterized (`/:id`) | Prevents NestJS param collision |

---

## Target File Structure (when fully implemented)

```
src/
├── main.ts
├── app.module.ts
├── app.controller.ts
├── app.service.ts
├── config/
│   └── typeorm.config.ts
├── database/
│   └── migrations/
│       └── [timestamp]-InitialSchema.ts
├── common/
│   ├── guards/
│   │   ├── jwt-auth.guard.ts
│   │   └── roles.guard.ts
│   ├── decorators/
│   │   ├── public.decorator.ts
│   │   └── roles.decorator.ts
│   └── filters/
│       └── all-exceptions.filter.ts
├── entities/
│   ├── user.entity.ts
│   ├── project.entity.ts
│   ├── ticket.entity.ts
│   ├── comment.entity.ts
│   ├── audit-log.entity.ts
│   ├── ticket-dependency.entity.ts
│   ├── attachment.entity.ts
│   └── mention.entity.ts
├── users/
│   ├── users.module.ts
│   ├── users.controller.ts
│   ├── users.service.ts
│   └── dto/
│       ├── create-user.dto.ts
│       └── update-user.dto.ts
├── auth/
│   ├── auth.module.ts
│   ├── auth.controller.ts
│   ├── auth.service.ts
│   ├── jwt.strategy.ts
│   ├── jwt-auth.guard.ts
│   ├── jwt-deny-list.service.ts
│   └── dto/
│       └── login.dto.ts
├── projects/
│   ├── projects.module.ts
│   ├── projects.controller.ts
│   ├── projects.service.ts
│   └── dto/
│       ├── create-project.dto.ts
│       └── update-project.dto.ts
├── tickets/
│   ├── tickets.module.ts
│   ├── tickets.controller.ts
│   ├── tickets.service.ts
│   ├── auto-assign.service.ts
│   └── dto/
│       ├── create-ticket.dto.ts
│       └── update-ticket.dto.ts
├── comments/
│   ├── comments.module.ts
│   ├── comments.controller.ts
│   ├── comments.service.ts
│   └── dto/
│       ├── create-comment.dto.ts
│       └── update-comment.dto.ts
├── audit-log/
│   ├── audit-log.module.ts
│   ├── audit-log.controller.ts
│   └── audit-log.service.ts
├── dependencies/
│   ├── dependencies.module.ts
│   ├── dependencies.controller.ts
│   ├── dependencies.service.ts
│   └── dto/
│       └── add-dependency.dto.ts
├── attachments/
│   ├── attachments.module.ts
│   ├── attachments.controller.ts
│   └── attachments.service.ts
├── scheduler/
│   ├── scheduler.module.ts
│   └── escalation.service.ts
test/
├── app.e2e-spec.ts
└── jest-e2e.json
uploads/           ← runtime only — in .gitignore
.env               ← never commit — in .gitignore
.env.example       ← commit this (no real secrets)
run.md             ← required deliverable
prompts.md         ← required deliverable (must name AI model)
compose.yml        ← DO NOT MODIFY
IMPLEMENTATION_PLAN.md
AGENT_HANDOFF.md   ← this file
```

---

## Critical Constraints Quick-Reference

| Constraint | Enforced In |
|-----------|-------------|
| Allowed MIME types only (png, jpeg, pdf, txt) | `AttachmentsController` multer fileFilter |
| Attachment max 10 MB | multer `limits.fileSize` |
| Audit log: append-only, no update/delete | `AuditLogService` — no update/delete methods |
| Auto-assign: DEVELOPER role only | `AutoAssignService` query filters role |
| Auto-assign: fires on CREATE only | `TicketsService.create()` only |
| Auto-assign: tie-break oldest created_at | `ORDER BY created_at ASC LIMIT 1` |
| bcrypt: always hash passwords | `UsersService.create()` + `update()` |
| CSV: RFC 4180 compliant | csv-parse + csv-stringify config |
| Deleted records: soft delete only | `deleted_at = new Date()`, never `repository.delete()` |
| DONE ticket: no updates | Guard in `TicketsService.update()` → 409 |
| Escalation: CRITICAL → is_overdue only | Cron checks current priority first |
| Escalation: idempotent | Safe to run multiple times |
| Escalation: only tickets with dueDate | `WHERE due_date IS NOT NULL` |
| Escalation: only changes priority + is_overdue | Never touches `status` |
| JWT: all routes except /auth/login require JWT | Global `JwtAuthGuard` + `@Public()` on /auth/login |
| Locking: 409 when ticket locked | `TicketsService.update()` lock check |
| Locking: 409 when comment locked | `CommentsService.update()` lock check |
| Manual priority change: reset is_overdue | `TicketsService.update()` |
| Mentions: case-insensitive | SQL `LOWER(username) = LOWER(...)` |
| Mentions: re-evaluate on update | Diff old vs new in `CommentsService.update()` |
| Mentions: newest first | `ORDER BY created_at DESC` |
| Role: ADMIN or DEVELOPER only | DTO `@IsEnum(UserRole)` → 400 |
| Soft-deleted excluded from standard GET | `WHERE deleted_at IS NULL` |
| Status lifecycle: forward only | Numeric STATUS_ORDER map comparison |
| System events: actor='SYSTEM' | `AuditLogService.log('SYSTEM', ...)` in scheduler |
| Ticket dependency: same project | Validation in `DependenciesService` |
| Ticket dependency: blocks DONE | Check in `TicketsService.update()` before allowing DONE |
| Unique username + email | DB constraint + catch duplicate → 409 |
| Workload: non-DONE in same project only | `WHERE status != 'DONE' AND project_id = :id` |

---

## Session Log

> **Every agent session MUST add an entry here when ending.** Copy the template below.

### Session Template
```
### Session [YYYY-MM-DD HH:MM] — [Agent/Model Name]
**Phase worked on:** Phase N — [Name]
**Branch:** feature/phase-N-slug
**Completed tasks:**
- [bullet]
**Left for next agent:**
- [bullet]
**PR status:** [Opened #N / Merged / Not opened]
**Tests:** [passing / failing / not run]
**Blockers:**
- [any issues the next agent must know about]
```

---

### Session 1 — 2026-05-19 — Claude Sonnet 4.6 (Cursor)
**Phase worked on:** N/A — Planning and handoff setup
**Branch:** N/A (files created directly, not yet on a branch)
**Completed tasks:**
- Analyzed full codebase: only NestJS skeleton exists, nothing implemented
- Read `ISSUEFLOW_IMPLEMENTATION_SPEC.md` (all 563 lines, all 30 constraints)
- Read `README.md`, `compose.yml`, `package.json`, all `src/` files
- Created `IMPLEMENTATION_PLAN.md` with 15 phases (0–14)
- Created `AGENT_HANDOFF.md` (this file)
**Left for next agent:**
- Start with Phase 0 (repo bootstrap): initialize git, create develop branch, set up .env, verify docker compose
- Then Phase 1 (DB + TypeORM + Entities): install missing deps, create all 8 entities, run migration
- Follow `IMPLEMENTATION_PLAN.md` phases in order — do NOT skip phases
**PR status:** Not opened
**Tests:** Not run (skeleton only — 1 existing spec stub)
**Blockers:** None — clean starting point
