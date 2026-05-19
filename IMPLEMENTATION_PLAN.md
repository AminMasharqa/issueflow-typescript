# IssueFlow — AI-Agent Implementation Plan
> **READ THIS ENTIRE FILE BEFORE WRITING ANY CODE.**
> This is the authoritative implementation guide. Every constraint listed here maps directly to a hard requirement in `ISSUEFLOW_IMPLEMENTATION_SPEC.md`. Violations will fail review.

---

## ABSOLUTE RULES — NEVER VIOLATE

### Code Skeleton Rules
- **DO NOT** modify `tsconfig.json`, `nest-cli.json`, `.eslintrc.js`, `.prettierrc`, or `package.json` scripts.
- **DO NOT** rename or restructure `src/main.ts`, `src/app.module.ts`, `src/app.controller.ts`, `src/app.service.ts` — only add imports/providers to `app.module.ts`.
- **DO NOT** change the build tool from `npm`. No `yarn`, no `pnpm`.
- **DO NOT** change the database engine. PostgreSQL only, via `compose.yml`.
- **DO NOT** hard-delete any `Ticket` or `Project` record — all deletes are soft deletes via `deleted_at`.
- **DO NOT** ever update or delete an `AuditLog` row.
- **DO NOT** store passwords in plain text — always bcrypt hash.
- **DO NOT** return raw stack traces or 500 errors for expected validation failures.

### Infrastructure Rules
- **USE** `compose.yml` as-is to start PostgreSQL. Credentials: user=`issueflow`, password=`issueflow`, db=`issueflow`, port=`5432`.
- **DO NOT** modify `compose.yml`.
- The app runs on port `3000` (set in `main.ts`). Do not change this.

### Git & GitHub Workflow Rules
1. **Never commit directly to `main` or `develop`.**
2. **Branch naming:** `feature/<phase-slug>` (e.g. `feature/phase-1-db-setup`).
3. **Workflow per feature branch:**
   ```
   git checkout develop
   git pull origin develop
   git checkout -b feature/<name>
   # ... implement ...
   git add .
   git commit -m "feat(<scope>): <description>"
   git push origin feature/<name>
   # Open PR: feature/<name> → develop
   # After PR merge: delete feature branch
   ```
4. **Commit message format (Conventional Commits):**
   - `feat(scope): description` — new feature
   - `fix(scope): description` — bug fix
   - `chore(scope): description` — setup, deps, config
   - `test(scope): description` — tests only
   - `refactor(scope): description` — refactoring
5. **PR rules:**
   - Title matches commit message style.
   - PR body must list: what was added, which spec sections are covered, constraints satisfied.
   - Must pass `npm run lint` and `npm run test` before merging.
6. **Final merge to `main`:** Only after all phases are complete, all tests pass, `run.md` and `prompts.md` are present, open a PR from `develop → main`.
7. **Tag the final release** on `main`: `git tag v1.0.0 && git push origin v1.0.0`.

---

## TECHNOLOGY STACK (FIXED)

| Layer | Choice |
|-------|--------|
| Language | TypeScript 5.x |
| Framework | NestJS 11 (skeleton already present) |
| Package manager | npm |
| Database | PostgreSQL via `compose.yml` |
| ORM | TypeORM (already in `package.json`) |
| Auth | JWT via `@nestjs/jwt` + `passport-jwt` |
| Hashing | bcrypt |
| Scheduling | `@nestjs/schedule` |
| File upload | multer (already in `package.json`) |
| CSV | csv-parse + csv-stringify (already in `package.json`) |
| Testing | Jest + `@nestjs/testing` + supertest |

---

## DELIVERABLES CHECKLIST

- [ ] Full working API (all endpoints from spec sections 2–12)
- [ ] `run.md` — exact steps: install, start DB, build, run, test
- [ ] `prompts.md` — key prompts used with AI agent + **which model was used**
- [ ] This plan file (`IMPLEMENTATION_PLAN.md`) committed to repo
- [ ] `AGENT_HANDOFF.md` committed to repo
- [ ] All tests from spec section 14 passing
- [ ] Public GitHub repo ready for submission

---

## PHASE 0 — Repository Bootstrap
**Branch:** `feature/phase-0-repo-bootstrap`
**Spec coverage:** Section 0 (Meta/Setup)

### Tasks
1. Initialize git repository (if not already done):
   ```bash
   git init
   git remote add origin <github-url>
   git checkout -b main
   git add .
   git commit -m "chore(repo): initial NestJS skeleton commit"
   git push -u origin main
   git checkout -b develop
   git push -u origin develop
   ```
2. Create `.env` file (add to `.gitignore` if not already there):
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
3. Create `.env.example` (safe to commit — no secrets):
   ```
   DB_HOST=localhost
   DB_PORT=5432
   DB_USER=issueflow
   DB_PASSWORD=issueflow
   DB_NAME=issueflow
   JWT_SECRET=change_me
   JWT_EXPIRES_IN=3600s
   ESCALATION_CRON=* * * * *
   ```
4. Ensure `.env` is in `.gitignore` and `uploads/` directory is in `.gitignore`.
5. Verify `compose.yml` works: `docker compose up -d`
6. Verify app starts: `npm run start:dev`

### Acceptance Criteria
- [ ] `develop` branch exists on remote
- [ ] `.env` is in `.gitignore`
- [ ] `docker compose up -d` brings up PostgreSQL successfully
- [ ] `npm run start:dev` starts with "IssueFlow is running!" on port 3000

---

## PHASE 1 — Install Missing Dependencies + TypeORM Config + Entities
**Branch:** `feature/phase-1-db-typeorm-setup`
**Spec coverage:** Section 0, Section 1

### Tasks

#### 1.1 Install missing packages
```bash
npm install @nestjs/jwt @nestjs/passport passport passport-jwt bcrypt @nestjs/schedule @nestjs/config
npm install --save-dev @types/passport-jwt @types/bcrypt
```

#### 1.2 Create TypeORM config
Create `src/config/typeorm.config.ts` — TypeORM datasource config reading from `.env` via `@nestjs/config`:
```typescript
// Uses ConfigService to read DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME
// entities: [join(__dirname, '../entities/*.entity{.ts,.js}')]
// migrations: [join(__dirname, '../database/migrations/*{.ts,.js}')]
// synchronize: false  ← NEVER true in production
```

#### 1.3 Update AppModule
Update `src/app.module.ts` to import:
- `ConfigModule.forRoot({ isGlobal: true })`
- `TypeOrmModule.forRootAsync(...)` using the config above
- `ScheduleModule.forRoot()`

#### 1.4 Create all Entity files
Create the following files with correct TypeORM decorators. Use UUID primary keys.

**`src/entities/user.entity.ts`**
```
Columns: id (uuid PK), username (unique), email (unique), full_name,
         password (hashed — never return in responses),
         role (enum: ADMIN | DEVELOPER), created_at (timestamp, default now)
```

**`src/entities/project.entity.ts`**
```
Columns: id (uuid PK), name, description (nullable), owner_id (FK→User),
         deleted_at (nullable timestamp), created_at
Relations: ManyToOne User (owner), OneToMany Ticket
```

**`src/entities/ticket.entity.ts`**
```
Columns: id (uuid PK), title, description (nullable),
         status (enum: TODO|IN_PROGRESS|IN_REVIEW|DONE, default TODO),
         priority (enum: LOW|MEDIUM|HIGH|CRITICAL),
         type (enum: BUG|FEATURE|TECHNICAL),
         project_id (FK→Project), assignee_id (FK→User, nullable),
         due_date (datetime, nullable), is_overdue (boolean, default false),
         deleted_at (nullable), created_at,
         locked_by (FK→User, nullable), lock_expires_at (datetime, nullable)
```

**`src/entities/comment.entity.ts`**
```
Columns: id (uuid PK), ticket_id (FK→Ticket), author_id (FK→User),
         content, created_at, updated_at, locked_by (FK→User, nullable)
```

**`src/entities/audit-log.entity.ts`**
```
Columns: id (uuid PK), actor (string), action (string), entity_type (string),
         entity_id (string), payload (json), created_at
IMPORTANT: NO @BeforeUpdate or @BeforeDelete hooks — append-only forever
```

**`src/entities/ticket-dependency.entity.ts`**
```
Composite PK: (ticket_id, blocked_by_id), both FK→Ticket
```

**`src/entities/attachment.entity.ts`**
```
Columns: id (uuid PK), ticket_id (FK→Ticket), filename, mime_type,
         size_bytes (bigint), storage_path, uploaded_at (timestamp, default now)
```

**`src/entities/mention.entity.ts`**
```
Columns: id (uuid PK), comment_id (FK→Comment), user_id (FK→User)
```

#### 1.5 Create and run initial migration
```bash
npm run typeorm migration:generate -- src/database/migrations/InitialSchema
npm run typeorm migration:run
```

### Acceptance Criteria
- [ ] `npm run start:dev` starts without errors
- [ ] All 8 tables created in PostgreSQL
- [ ] TypeORM entities compile without TypeScript errors
- [ ] Migration runs cleanly

---

## PHASE 2 — User Module (CRUD)
**Branch:** `feature/phase-2-users`
**Spec coverage:** Section 3

### Files to Create
```
src/users/
  users.module.ts
  users.controller.ts
  users.service.ts
  dto/create-user.dto.ts
  dto/update-user.dto.ts
```

### Endpoints
| Method | Path | Description |
|--------|------|-------------|
| POST | `/users` | Create user |
| GET | `/users` | List all users |
| GET | `/users/:id` | Get user by id |
| PATCH | `/users/:id` | Update `full_name` and/or `role` |
| DELETE | `/users/:id` | Delete user |

### Key Implementation Notes
- `role` validated with `@IsEnum(UserRole)` — return 400 on invalid value.
- `username` and `email` must be unique — catch DB unique violation, return 409.
- Hash password with `bcrypt.hash(password, 10)` before saving.
- **Never** return the `password` field — use `@Exclude()` on the entity field and apply `ClassSerializerInterceptor` globally in `main.ts`.
- Response shape for user:
  ```json
  { "id": "uuid", "username": "jdoe", "email": "jdoe@example.com", "fullName": "John Doe", "role": "DEVELOPER" }
  ```

### Acceptance Criteria
- [ ] POST /users creates user with hashed password
- [ ] POST /users returns 400 on invalid role
- [ ] POST /users returns 409 on duplicate username or email
- [ ] GET /users returns array (no password field)
- [ ] GET /users/:id returns 404 if not found
- [ ] PATCH /users/:id updates correctly
- [ ] DELETE /users/:id removes user

---

## PHASE 3 — Authentication Module (JWT)
**Branch:** `feature/phase-3-auth`
**Spec coverage:** Section 2

### Files to Create
```
src/auth/
  auth.module.ts
  auth.controller.ts
  auth.service.ts
  jwt.strategy.ts
  jwt-auth.guard.ts
  jwt-deny-list.service.ts
  dto/login.dto.ts
src/common/
  guards/roles.guard.ts
  decorators/roles.decorator.ts
```

### Endpoints
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/auth/login` | No | Returns JWT |
| POST | `/auth/logout` | Yes | Adds token to deny-list |
| GET | `/auth/me` | Yes | Returns own profile |

### Key Implementation Notes
- Apply `JwtAuthGuard` globally in `AppModule` using `APP_GUARD` provider.
- Whitelist `/auth/login` using a custom `@Public()` decorator.
- Whitelist `POST /users` (registration) similarly.
- Logout: store `{ jti/token, expiry }` in a DB table or in-memory Map. On every request, check deny-list. Return 401 if found.
- `GET /auth/me` returns same shape as `GET /users/:id`.
- Login response shape:
  ```json
  { "access_token": "<jwt>" }
  ```
- JWT payload must include: `{ sub: userId, username: string, role: string }`.
- Create `RolesGuard` and `@Roles(UserRole.ADMIN)` decorator for ADMIN-only routes.

### Acceptance Criteria
- [ ] POST /auth/login with valid credentials returns JWT
- [ ] POST /auth/login with wrong password returns 401
- [ ] GET /auth/me without token returns 401
- [ ] GET /auth/me with valid token returns user profile
- [ ] POST /auth/logout invalidates the token (subsequent requests with same token → 401)
- [ ] ADMIN-only route with DEVELOPER token returns 403

---

## PHASE 4 — Project Module
**Branch:** `feature/phase-4-projects`
**Spec coverage:** Section 4

### Files to Create
```
src/projects/
  projects.module.ts
  projects.controller.ts
  projects.service.ts
  dto/create-project.dto.ts
  dto/update-project.dto.ts
```

### Endpoints
| Method | Path | Role | Description |
|--------|------|------|-------------|
| POST | `/projects` | Any | Create project |
| GET | `/projects` | Any | List active projects |
| GET | `/projects/deleted` | ADMIN | List soft-deleted projects |
| GET | `/projects/:id` | Any | Get project by id |
| PATCH | `/projects/:id` | Any | Update name/description |
| DELETE | `/projects/:id` | Any | Soft-delete |
| POST | `/projects/:id/restore` | ADMIN | Restore soft-deleted |
| GET | `/projects/:projectId/workload` | Any | Workload (wired in Phase 10) |

> **ROUTE ORDER IS CRITICAL:** Register `/projects/deleted` BEFORE `/projects/:id` in the controller to prevent NestJS treating "deleted" as an id parameter.

### Key Implementation Notes
- `DELETE /projects/:id` sets `deleted_at = new Date()`. **Never call `repository.delete()`.**
- `GET /projects` filters: `WHERE deleted_at IS NULL`.
- `GET /projects/deleted` requires `@Roles(UserRole.ADMIN)` + `RolesGuard`.
- `POST /projects/:id/restore` requires `@Roles(UserRole.ADMIN)` + `RolesGuard`.
- Inject `AuditLogService` and log all state changes (Phase 7).

### Acceptance Criteria
- [ ] POST /projects creates project
- [ ] GET /projects excludes soft-deleted records
- [ ] DELETE /projects/:id sets deleted_at, does not remove row
- [ ] GET /projects/deleted returns 403 for DEVELOPER role
- [ ] POST /projects/:id/restore returns 403 for DEVELOPER role

---

## PHASE 5 — Ticket Module (Core CRUD + Lifecycle)
**Branch:** `feature/phase-5-tickets`
**Spec coverage:** Section 5

### Files to Create
```
src/tickets/
  tickets.module.ts
  tickets.controller.ts
  tickets.service.ts
  dto/create-ticket.dto.ts
  dto/update-ticket.dto.ts
```

### Endpoints
| Method | Path | Role | Description |
|--------|------|------|-------------|
| POST | `/tickets` | Any | Create ticket |
| GET | `/tickets?projectId=` | Any | List active tickets |
| GET | `/tickets/export?projectId=` | Any | CSV export |
| GET | `/tickets/deleted?projectId=` | ADMIN | Soft-deleted tickets |
| GET | `/tickets/:id` | Any | Get by id |
| PATCH | `/tickets/:id` | Any | Update ticket |
| DELETE | `/tickets/:id` | Any | Soft-delete |
| POST | `/tickets/:id/restore` | ADMIN | Restore |
| POST | `/tickets/import` | Any | CSV import |

> **ROUTE ORDER IS CRITICAL:** Register `/tickets/export`, `/tickets/deleted`, `/tickets/import` BEFORE `/tickets/:id`.

### Status Lifecycle Enforcement
```typescript
const STATUS_ORDER = { TODO: 0, IN_PROGRESS: 1, IN_REVIEW: 2, DONE: 3 };
// If STATUS_ORDER[newStatus] < STATUS_ORDER[currentStatus] → throw BadRequestException
// If currentStatus === 'DONE' → throw ConflictException (no updates at all)
```

### Concurrent Update Protection
On `PATCH /tickets/:id`:
1. Load ticket with `locked_by` and `lock_expires_at`.
2. If `locked_by !== null` AND `lock_expires_at > new Date()` AND `locked_by !== currentUserId` → throw 409.
3. Set `locked_by = currentUserId`, `lock_expires_at = new Date(Date.now() + 30000)`.
4. Perform the update.
5. Clear `locked_by = null`, `lock_expires_at = null`.
> Use a DB transaction to ensure atomicity of steps 2–5.

### Dependency Block on DONE Transition
When updating `status` to `DONE`:
1. Query all `TicketDependency` rows where `ticket_id = ticketId`.
2. For each blocker, check if blocker's `status !== 'DONE'`.
3. If any unresolved blockers exist → throw 400 with message listing their ids.

### Manual Priority Change
When `priority` field is present in PATCH body: set `is_overdue = false`.

### CSV Export — `GET /tickets/export?projectId=`
- `Content-Type: text/csv`
- `Content-Disposition: attachment; filename="tickets.csv"`
- Columns (exact order): `id, title, description, status, priority, type, assigneeId`
- Use `csv-stringify` with `quoted: true` for RFC 4180 compliance.

### CSV Import — `POST /tickets/import` (multipart/form-data)
- Fields: `file` (CSV), `projectId` (form field).
- Use `csv-parse` with `{ columns: true, skip_empty_lines: true, relax_quotes: true }`.
- Validate each row; create ticket (auto-assign applies if no assigneeId).
- Response: `{ "created": N, "failed": N, "errors": ["row 5: invalid status", ...] }`.

### Acceptance Criteria
- [ ] POST /tickets creates ticket, response includes `isOverdue: false`
- [ ] GET /tickets excludes soft-deleted, all responses include `isOverdue`
- [ ] PATCH /tickets/:id enforces forward-only status transitions → 400 on backward
- [ ] PATCH /tickets/:id on DONE ticket → 409
- [ ] PATCH /tickets/:id when locked by another user → 409
- [ ] PATCH /tickets/:id with priority field resets `isOverdue = false`
- [ ] DELETE /tickets/:id is soft-delete
- [ ] GET /tickets/export returns valid RFC 4180 CSV
- [ ] POST /tickets/import returns `{ created, failed, errors }`

---

## PHASE 6 — Comment Module + @Mention Parsing
**Branch:** `feature/phase-6-comments`
**Spec coverage:** Section 6, Section 10

### Files to Create
```
src/comments/
  comments.module.ts
  comments.controller.ts
  comments.service.ts
  dto/create-comment.dto.ts
  dto/update-comment.dto.ts
src/mentions/
  mentions.service.ts
```

### Endpoints
| Method | Path | Description |
|--------|------|-------------|
| POST | `/tickets/:ticketId/comments` | Add comment |
| GET | `/tickets/:ticketId/comments` | List comments |
| PATCH | `/comments/:id` | Update comment |
| DELETE | `/comments/:id` | Delete comment |
| GET | `/users/:userId/mentions` | Mentions for user (newest first) |

### @Mention Parsing (MentionsService)
```typescript
// Extract mentions from content:
const regex = /\B@([a-z0-9_.-]+)/gi;
// Lookup each username case-insensitively:
// WHERE LOWER(username) = LOWER(extractedName)
// Persist matched Mention rows
```

### On Comment Create
1. Save comment.
2. Parse mentions from `content`.
3. Bulk-insert `Mention` rows for valid users found.

### On Comment Update (`PATCH /comments/:id`)
1. Check lock (return 409 if locked by another user).
2. Parse new mention list from updated content.
3. Delete `Mention` rows no longer in new list.
4. Insert new `Mention` rows added.

### Comment Response Shape (always include `mentionedUsers`)
```json
{
  "id": "uuid",
  "content": "Hey @alice please review",
  "authorId": "uuid",
  "createdAt": "...",
  "updatedAt": "...",
  "mentionedUsers": [
    { "id": "uuid", "username": "alice", "fullName": "Alice Smith" }
  ]
}
```

### `GET /users/:userId/mentions`
- Returns comments where user is mentioned.
- Sorted by `comment.created_at DESC` (newest first).
- Supports optional `page` and `pageSize` query params.

### Acceptance Criteria
- [ ] POST comment creates mention rows for @username references
- [ ] Mention matching is case-insensitive (@Alice matches user alice)
- [ ] GET comments returns `mentionedUsers` array
- [ ] PATCH comment re-evaluates mentions (removes old, adds new — no duplicates)
- [ ] PATCH comment when locked by another user → 409
- [ ] GET /users/:userId/mentions sorted newest first

---

## PHASE 7 — Audit Log Module
**Branch:** `feature/phase-7-audit-log`
**Spec coverage:** Section 7

### Files to Create
```
src/audit-log/
  audit-log.module.ts
  audit-log.controller.ts
  audit-log.service.ts
```

### Endpoint
| Method | Path | Description |
|--------|------|-------------|
| GET | `/audit-logs` | Retrieve logs with optional filters |

### Query Params (all optional)
`?actor=&action=&entityType=&entityId=&from=&to=`

### AuditLogService Public API
```typescript
async log(
  actor: string,         // username or 'SYSTEM'
  action: string,        // e.g. 'CREATE_TICKET'
  entityType: string,    // e.g. 'TICKET'
  entityId: string,
  payload: object
): Promise<void>
```
**Inject `AuditLogService` into every other service that performs state changes.**

### Audit Events (go back and add these to previous phases after wiring)
| Trigger | actor | action |
|---------|-------|--------|
| User created | username | `CREATE_USER` |
| User updated | username | `UPDATE_USER` |
| User deleted | username | `DELETE_USER` |
| Project created | username | `CREATE_PROJECT` |
| Project updated | username | `UPDATE_PROJECT` |
| Project soft-deleted | username | `DELETE_PROJECT` |
| Project restored | username | `RESTORE_PROJECT` |
| Ticket created | username | `CREATE_TICKET` |
| Ticket updated | username | `UPDATE_TICKET` |
| Ticket soft-deleted | username | `DELETE_TICKET` |
| Ticket restored | username | `RESTORE_TICKET` |
| Comment created | username | `CREATE_COMMENT` |
| Comment updated | username | `UPDATE_COMMENT` |
| Comment deleted | username | `DELETE_COMMENT` |
| Auto-assign | `SYSTEM` | `AUTO_ASSIGN` |
| Priority escalation | `SYSTEM` | `ESCALATE_PRIORITY` |
| Dependency added | username | `ADD_DEPENDENCY` |
| Dependency removed | username | `REMOVE_DEPENDENCY` |

### Key Constraints
- Audit log is **append-only**. The service must have NO `update()` or `delete()` methods.
- `actor = 'SYSTEM'` for scheduler-triggered events (auto-assign, escalation).

### Acceptance Criteria
- [ ] GET /audit-logs returns all logs
- [ ] All filter query params work correctly
- [ ] Creating a user creates a `CREATE_USER` audit entry
- [ ] Soft-deleting a ticket creates a `DELETE_TICKET` audit entry

---

## PHASE 8 — Ticket Dependencies Module
**Branch:** `feature/phase-8-dependencies`
**Spec coverage:** Section 8

### Files to Create
```
src/dependencies/
  dependencies.module.ts
  dependencies.controller.ts
  dependencies.service.ts
  dto/add-dependency.dto.ts
```

### Endpoints
| Method | Path | Description |
|--------|------|-------------|
| POST | `/tickets/:ticketId/dependencies` | Add blocker |
| GET | `/tickets/:ticketId/dependencies` | List blockers |
| DELETE | `/tickets/:ticketId/dependencies/:blockerId` | Remove blocker |

### Key Constraints
- Both tickets must exist AND belong to the **same project**. Return 400 if projects differ.
- A ticket cannot be its own blocker — return 400.
- Duplicate dependency → return 409.
- The DONE-transition check in `TicketsService.update()` (Phase 5) must query this table.

### Acceptance Criteria
- [ ] POST dependency where tickets belong to different projects → 400
- [ ] GET dependencies returns list of blocker tickets with their status
- [ ] DELETE removes the blocker relationship
- [ ] PATCH ticket to DONE with unresolved blockers → 400 listing blocker ids
- [ ] ADD_DEPENDENCY and REMOVE_DEPENDENCY appear in audit log

---

## PHASE 9 — Attachments Module
**Branch:** `feature/phase-9-attachments`
**Spec coverage:** Section 9

### Files to Create
```
src/attachments/
  attachments.module.ts
  attachments.controller.ts
  attachments.service.ts
uploads/            ← runtime directory, must be in .gitignore
```

### Endpoints
| Method | Path | Description |
|--------|------|-------------|
| POST | `/tickets/:ticketId/attachments` | Upload file (multipart) |
| GET | `/tickets/:ticketId/attachments` | List attachments |
| DELETE | `/attachments/:id` | Delete attachment |

### Multer Configuration
```typescript
// diskStorage: dest = './uploads/'
// filename: <uuid>-<originalname>
// limits: { fileSize: 10 * 1024 * 1024 }   // 10 MB hard limit
// fileFilter: allow only image/png, image/jpeg, application/pdf, text/plain
//             reject all others with 400
```

### Key Constraints
- Max file size: **10 MB** — return 400 if exceeded.
- Allowed MIME types **only**: `image/png`, `image/jpeg`, `application/pdf`, `text/plain` — return 400 for anything else.
- Save `storage_path`, `filename`, `mime_type`, `size_bytes`, `ticket_id` to `Attachment` entity.
- On `DELETE /attachments/:id`: delete both the DB record and the file from disk (`fs.unlinkSync`).

### Acceptance Criteria
- [ ] Upload PNG/JPEG/PDF/txt succeeds, returns attachment record
- [ ] Upload file > 10 MB returns 400
- [ ] Upload unsupported MIME type returns 400
- [ ] GET /tickets/:id/attachments lists all attachments for ticket
- [ ] DELETE /attachments/:id removes record and file from disk

---

## PHASE 10 — Schedulers (Auto-Assignment + Priority Escalation + Workload)
**Branch:** `feature/phase-10-schedulers`
**Spec coverage:** Section 11 (Escalation), Section 12 (Auto-Assignment)

### Files to Create / Update
```
src/scheduler/
  scheduler.module.ts
  escalation.service.ts
src/tickets/
  auto-assign.service.ts   ← called from TicketsService.create()
```

### Auto-Assignment Logic (triggered in TicketsService.create() when assigneeId is absent)
```
1. Query all Users with role = 'DEVELOPER'
2. For each developer, COUNT non-DONE tickets WHERE project_id = :projectId AND assignee_id = :devId
3. Pick developer with MIN count
4. Tie-break: ORDER BY created_at ASC (oldest user wins)
5. If no developers found → assigneeId = null, no error
6. AuditLog: actor='SYSTEM', action='AUTO_ASSIGN', payload={ assigneeId }
```

### Priority Escalation Cron Job (EscalationService)
```typescript
@Cron(process.env.ESCALATION_CRON ?? '* * * * *')
async escalateOverdueTickets() {
  // Find: due_date < NOW(), status != 'DONE', deleted_at IS NULL, due_date IS NOT NULL
  // For each ticket:
  //   if priority === 'CRITICAL' → set is_overdue = true (no priority change)
  //   else → promote priority one level (LOW→MEDIUM→HIGH→CRITICAL)
  // AuditLog: actor='SYSTEM', action='ESCALATE_PRIORITY'
}
```

**Priority escalation map:**
```typescript
const PRIORITY_ESCALATION = { LOW: 'MEDIUM', MEDIUM: 'HIGH', HIGH: 'CRITICAL' };
```

### Workload Endpoint (add to ProjectsController)
`GET /projects/:projectId/workload`
```sql
SELECT u.id as userId, u.username, COUNT(t.id) as openTicketCount
FROM users u
LEFT JOIN tickets t ON t.assignee_id = u.id
  AND t.project_id = :projectId
  AND t.status != 'DONE'
  AND t.deleted_at IS NULL
WHERE u.role = 'DEVELOPER'
GROUP BY u.id, u.username
ORDER BY openTicketCount ASC
```
Response: `[{ "userId": "uuid", "username": "alice", "openTicketCount": 3 }]`

### Acceptance Criteria
- [ ] POST /tickets without assigneeId → auto-assigns to least-loaded developer in project
- [ ] Auto-assign tie-breaks by oldest `created_at`
- [ ] Auto-assign with no developers → `assigneeId = null`, no error
- [ ] Escalation cron promotes priority one level for overdue non-DONE tickets
- [ ] Escalation cron sets `is_overdue = true` for already-CRITICAL overdue tickets (no priority change)
- [ ] Escalation is idempotent (running multiple times on same CRITICAL ticket is safe)
- [ ] PATCH /tickets/:id with `priority` field → resets `is_overdue = false`
- [ ] All scheduler actions logged with `actor = 'SYSTEM'`
- [ ] GET /projects/:id/workload returns correct sorted workload

---

## PHASE 11 — Global Validation, Error Handling, Final Wiring
**Branch:** `feature/phase-11-validation`
**Spec coverage:** Section 13

### Tasks

#### 11.1 Update main.ts
```typescript
// Add globally:
app.useGlobalPipes(new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
}));
app.useGlobalInterceptors(new ClassSerializerInterceptor(app.get(Reflector)));
```

#### 11.2 Create AllExceptionsFilter
`src/common/filters/all-exceptions.filter.ts`
- Catches all exceptions.
- Returns structured error shape for all failures:
  ```json
  { "status": 400, "error": "Bad Request", "message": "...", "field": "..." }
  ```
- Never exposes stack traces.

#### 11.3 Verify HTTP Status Codes
| Situation | Status |
|-----------|--------|
| Invalid enum / missing required field | 400 |
| Backward status transition | 400 |
| File too large / wrong MIME type | 400 |
| Blocking dependency prevents DONE | 400 |
| Cross-project dependency | 400 |
| Unauthenticated | 401 |
| Forbidden (wrong role) | 403 |
| Resource not found | 404 |
| Duplicate username/email | 409 |
| Ticket locked | 409 |
| Comment locked | 409 |
| Update on DONE ticket | 409 |

### Acceptance Criteria
- [ ] Invalid request body returns 400 with structured error (no stack trace)
- [ ] Unauthenticated request returns 401
- [ ] ADMIN-only route with DEVELOPER token returns 403
- [ ] Non-existent resource returns 404
- [ ] Duplicate username/email returns 409

---

## PHASE 12 — Tests
**Branch:** `feature/phase-12-tests`
**Spec coverage:** Section 14

### Testing Tools
- Unit tests: `Jest` + `@nestjs/testing` → `src/**/*.spec.ts`
- E2E tests: `supertest` + `@nestjs/testing` → `test/*.e2e-spec.ts`

### Required Test Coverage

| Area | Test Cases |
|------|------------|
| Auth | Login success; login wrong password → 401; protected route without token → 401; logout → token invalid |
| Users | CRUD full flow; invalid role → 400; duplicate username → 409; duplicate email → 409 |
| Ticket lifecycle | TODO→IN_PROGRESS→IN_REVIEW→DONE valid; backward → 400; update DONE → 409 |
| Concurrent lock | Lock on update; 409 if locked by different user; own lock can proceed |
| Dependencies | Block DONE with unresolved blocker → 400; cross-project → 400; remove blocker → DONE allowed |
| Auto-assign | No assigneeId → assigns; tie-break oldest created_at; no developers → null |
| Escalation | Overdue ticket priority promoted; CRITICAL → is_overdue only; manual priority → resets is_overdue |
| Soft delete | DELETE project/ticket = soft delete; GET excludes; restore works; ADMIN only for deleted/restore |
| Comments + Mentions | Parse @mentions; case-insensitive; update re-evaluates; GET /users/:id/mentions newest first |
| Attachments | Valid upload; >10MB → 400; wrong MIME → 400 |
| CSV export | Correct columns; commas in fields handled (RFC 4180) |
| CSV import | Success case; partial failure; error reporting |
| Audit log | CREATE_USER entry; DELETE_TICKET entry; AUTO_ASSIGN actor=SYSTEM; ESCALATE_PRIORITY actor=SYSTEM |

### Acceptance Criteria
- [ ] `npm run test` passes (all unit tests green)
- [ ] `npm run test:e2e` passes
- [ ] `npm run test:cov` shows meaningful coverage

---

## PHASE 13 — Documentation
**Branch:** `feature/phase-13-docs`
**Spec coverage:** Section 0 Deliverables

### Files to Create

#### `run.md` (required deliverable)
Must include exact steps:
1. Prerequisites (Node ≥ 18, Docker, npm)
2. `cp .env.example .env`
3. `npm install`
4. `docker compose up -d`
5. `npm run typeorm migration:run`
6. `npm run start:dev`
7. `npm run test`
8. `npm run test:e2e`
9. `npm run build && npm run start:prod`

#### `prompts.md` (required deliverable — CRITICAL)
**MUST explicitly state which AI model was used** (e.g. "Claude Sonnet 4.6 via Cursor").
Document:
- Key prompts that drove implementation decisions
- Any agent handoff prompts used
- Model name and version

### Acceptance Criteria
- [ ] `run.md` exists with complete setup instructions
- [ ] `prompts.md` exists and **explicitly names the AI model used**
- [ ] Both files committed to repo

---

## PHASE 14 — Final Release
**Branch:** `develop → main` (via PR only)

### Tasks
1. Ensure all feature branches merged to `develop`.
2. From `develop`, run full test suite:
   ```bash
   npm run lint
   npm run test
   npm run test:e2e
   ```
3. All tests green → open PR: `develop → main`.
4. Merge PR.
5. Tag release:
   ```bash
   git tag v1.0.0
   git push origin v1.0.0
   ```
6. Submit GitHub repo URL via HackerRank invite.

---

## CONSTRAINTS QUICK-REFERENCE (All 30 from Spec Section 16)

| # | Constraint |
|---|-----------|
| 1 | All routes except `/auth/login` require valid JWT |
| 2 | Passwords stored hashed with bcrypt, never plain text |
| 3 | `role` must be `ADMIN` or `DEVELOPER` only |
| 4 | Status lifecycle: `TODO→IN_PROGRESS→IN_REVIEW→DONE` — no backward transitions |
| 5 | A `DONE` ticket cannot be updated at all |
| 6 | Ticket concurrent update protection — return 409 if locked |
| 7 | Comment concurrent edit protection — return 409 if locked |
| 8 | `DELETE /tickets` and `DELETE /projects` are SOFT DELETES |
| 9 | Standard GET endpoints never return soft-deleted records |
| 10 | `/projects/deleted`, `/tickets/deleted`, `*/restore` → ADMIN only |
| 11 | Attachment max size: 10 MB |
| 12 | Attachment allowed types: image/png, image/jpeg, application/pdf, text/plain |
| 13 | Ticket dependency — both tickets must be in the SAME project |
| 14 | Ticket cannot transition to DONE if it has unresolved blockers |
| 15 | Escalation is idempotent — CRITICAL tickets never escalated further in priority |
| 16 | Escalation only runs on tickets with `dueDate` set |
| 17 | Escalation only changes `priority` and `is_overdue` — never changes `status` |
| 18 | Manual priority change resets `is_overdue = false` |
| 19 | `is_overdue` visible in all ticket GET responses |
| 20 | Auto-assign only on ticket CREATE, not on update |
| 21 | Auto-assign only considers `DEVELOPER` role users |
| 22 | Auto-assign tie-breaking: oldest `created_at` user wins |
| 23 | Auto-assign + escalation logged with `actor = 'SYSTEM'` |
| 24 | Audit log is append-only — no updates or deletes ever |
| 25 | @Mention matching is case-insensitive |
| 26 | Comment update must re-evaluate full mention list (add new, remove old) |
| 27 | `/users/:userId/mentions` sorted newest first |
| 28 | CSV must be RFC 4180 compliant (handle commas/quotes in field values) |
| 29 | Workload count = non-DONE tickets in same project only |
| 30 | `prompts.md` must explicitly state which AI model was used |
