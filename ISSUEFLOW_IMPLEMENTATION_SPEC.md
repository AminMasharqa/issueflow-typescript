# IssueFlow – Comprehensive Implementation Specification
> **AI Agent Instruction File** — Read every section fully before writing any code.  
> Every `⚠️ CONSTRAINT` block is a hard requirement. Violations will fail review.

---

## 0. Meta / Setup

### Tech Stack (fixed — do not change)
| Layer | Choice |
|-------|--------|
| Language | TypeScript 5.x |
| Framework | NestJS 11 |
| Package manager | npm |
| Database | PostgreSQL (via provided `compose.yml`) |
| ORM | TypeORM or Prisma (your choice) |

- Use the **NestJS skeleton project** provided in the repo.
- Use the **`compose.yml`** provided to spin up PostgreSQL via Docker — do not change the DB engine.
- Build tool: **npm** only. Do not use yarn or pnpm.

### Deliverables Checklist
- [ ] Full working API (see Section 2–3 for all endpoints)
- [ ] `run.md` — exact steps: install deps, start DB, build, run app, run tests
- [ ] `prompts.md` — key prompts used with AI agent + **explicitly state which model was used**
- [ ] Instruction/skill files added to repo
- [ ] Relevant tests (see Section 4.3)
- [ ] Public GitHub repo submitted via HackerRank invite

---

## 1. Domain Model

### 1.1 Entities & Fields

#### `User`
| Field | Type | Notes |
|-------|------|-------|
| id | Long / UUID | PK, auto-generated |
| username | String | unique, required |
| email | String | unique, required |
| full_name | String | required |
| password | String | hashed, required |
| role | Enum | `ADMIN` or `DEVELOPER` only |
| created_at | Timestamp | for tie-breaking in auto-assign |

#### `Project`
| Field | Type | Notes |
|-------|------|-------|
| id | Long / UUID | PK |
| name | String | required |
| description | String | optional |
| owner_id | FK → User | required |
| deleted_at | Timestamp | null = active; soft delete |
| created_at | Timestamp | |

#### `Ticket`
| Field | Type | Notes |
|-------|------|-------|
| id | Long / UUID | PK |
| title | String | required |
| description | String | optional |
| status | Enum | `TODO`, `IN_PROGRESS`, `IN_REVIEW`, `DONE` |
| priority | Enum | `LOW`, `MEDIUM`, `HIGH`, `CRITICAL` |
| type | Enum | `BUG`, `FEATURE`, `TECHNICAL` |
| project_id | FK → Project | required |
| assignee_id | FK → User | optional |
| due_date | DateTime (ISO-8601) | optional |
| is_overdue | Boolean | default false; set by escalation scheduler |
| deleted_at | Timestamp | null = active; soft delete |
| created_at | Timestamp | |
| locked_by | FK → User | null when not being edited; optimistic/pessimistic lock |
| lock_expires_at | Timestamp | optional, for lock timeout |

#### `Comment`
| Field | Type | Notes |
|-------|------|-------|
| id | Long / UUID | PK |
| ticket_id | FK → Ticket | required |
| author_id | FK → User | required |
| content | String | required |
| created_at | Timestamp | |
| updated_at | Timestamp | |
| locked_by | FK → User | concurrent edit guard |

#### `AuditLog`
| Field | Type | Notes |
|-------|------|-------|
| id | Long / UUID | PK |
| actor | String | username or `SYSTEM` |
| action | String | e.g. `CREATE_TICKET`, `AUTO_ASSIGN`, `ESCALATE_PRIORITY` |
| entity_type | String | e.g. `TICKET`, `PROJECT`, `COMMENT` |
| entity_id | String | id of affected entity |
| payload | JSON / Text | before/after state or relevant metadata |
| created_at | Timestamp | append-only, never update/delete |

#### `TicketDependency`
| Field | Type | Notes |
|-------|------|-------|
| ticket_id | FK → Ticket | the blocked ticket |
| blocked_by_id | FK → Ticket | the blocker ticket |
| PK | composite (ticket_id, blocked_by_id) | |

#### `Attachment`
| Field | Type | Notes |
|-------|------|-------|
| id | Long / UUID | PK |
| ticket_id | FK → Ticket | required |
| filename | String | |
| mime_type | String | |
| size_bytes | Long | |
| storage_path | String | where file is stored on disk/object store |
| uploaded_at | Timestamp | |

#### `Mention`
| Field | Type | Notes |
|-------|------|-------|
| id | Long / UUID | PK |
| comment_id | FK → Comment | |
| user_id | FK → User | mentioned user |

---

## 2. Authentication

### Endpoints
| Method | Path | Auth required | Description |
|--------|------|--------------|-------------|
| POST | `/auth/login` | No | Login, returns JWT |
| POST | `/auth/logout` | Yes | Invalidate token |
| GET | `/auth/me` | Yes | Return own profile |

### `POST /auth/login`
**Request body:**
```json
{ "username": "string", "password": "string" }
```
**Response 200:**
```json
{ "access_token": "<jwt>" }
```

### `POST /auth/logout`
- Invalidate the JWT server-side (maintain a deny-list in DB or Redis, or use stateless short-expiry).
- Response: `200 OK`

### `GET /auth/me`
- Returns the authenticated user's full profile (same shape as `GET /users/{id}`).

> ⚠️ **CONSTRAINT — All endpoints except `/auth/login` must require a valid JWT.**  
> ⚠️ **CONSTRAINT — Passwords must be stored hashed (bcrypt or equivalent). Never plain text.**

---

## 3. User Management

### Endpoints
| Method | Path | Description |
|--------|------|-------------|
| POST | `/users` | Register new user |
| GET | `/users` | List all users |
| GET | `/users/{id}` | Fetch user by id |
| PATCH | `/users/{id}` | Update full_name and/or role |
| DELETE | `/users/{id}` | Delete user |

### `POST /users` — Request Body
```json
{
  "username": "string",
  "email": "string",
  "full_name": "string",
  "password": "string",
  "role": "ADMIN | DEVELOPER"
}
```

> ⚠️ **CONSTRAINT — `role` must be exactly `ADMIN` or `DEVELOPER`. Reject anything else with 400.**  
> ⚠️ **CONSTRAINT — `username` and `email` must be unique. Return 409 on conflict.**

---

## 4. Project Management

### Endpoints
| Method | Path | Description |
|--------|------|-------------|
| POST | `/projects` | Create project |
| GET | `/projects` | List all active projects |
| GET | `/projects/{id}` | Fetch project by id |
| PATCH | `/projects/{id}` | Update name or description |
| DELETE | `/projects/{id}` | Soft-delete project |
| GET | `/projects/deleted` | List soft-deleted projects **(ADMIN only)** |
| POST | `/projects/{id}/restore` | Restore soft-deleted project **(ADMIN only)** |
| GET | `/projects/{projectId}/workload` | Workload per developer |

### `POST /projects` — Request Body
```json
{
  "name": "string",
  "description": "string",
  "owner": "<userId>"
}
```

> ⚠️ **CONSTRAINT — `DELETE /projects/{id}` is a SOFT DELETE. Set `deleted_at`, do NOT remove the row.**  
> ⚠️ **CONSTRAINT — Standard `GET /projects` must NOT return soft-deleted projects.**  
> ⚠️ **CONSTRAINT — `GET /projects/deleted` and `POST /projects/{id}/restore` are ADMIN-only.**

---

## 5. Ticket Management

### Endpoints
| Method | Path | Description |
|--------|------|-------------|
| POST | `/tickets` | Create ticket |
| GET | `/tickets?projectId={id}` | List all tickets in a project |
| GET | `/tickets/{id}` | Fetch ticket by id |
| PATCH | `/tickets/{id}` | Update ticket fields |
| DELETE | `/tickets/{id}` | Soft-delete ticket |
| GET | `/tickets/deleted?projectId={id}` | List soft-deleted tickets **(ADMIN only)** |
| POST | `/tickets/{id}/restore` | Restore soft-deleted ticket **(ADMIN only)** |
| GET | `/tickets/export?projectId={id}` | Export tickets as CSV |
| POST | `/tickets/import` | Import tickets from CSV (multipart) |

### `POST /tickets` — Request Body
```json
{
  "title": "string",
  "description": "string",
  "status": "TODO | IN_PROGRESS | IN_REVIEW | DONE",
  "priority": "LOW | MEDIUM | HIGH | CRITICAL",
  "type": "BUG | FEATURE | TECHNICAL",
  "projectId": "<projectId>",
  "assigneeId": "<userId>",   // optional
  "dueDate": "ISO-8601 datetime"  // optional
}
```

### `PATCH /tickets/{id}` — Updatable Fields
`title`, `description`, `status`, `priority`, `assigneeId`, `dueDate`

> ⚠️ **CONSTRAINT — Status is an ordered lifecycle: `TODO → IN_PROGRESS → IN_REVIEW → DONE`. Backward transitions must be rejected with 400.**  
> ⚠️ **CONSTRAINT — A ticket with status `DONE` cannot be updated at all. Return 409 or 400.**  
> ⚠️ **CONSTRAINT — Concurrent update protection: two users cannot update the same ticket simultaneously. Implement pessimistic locking or an optimistic lock (e.g., version field or `locked_by`). Return 409 if the ticket is locked.**  
> ⚠️ **CONSTRAINT — `DELETE /tickets/{id}` is a SOFT DELETE. Set `deleted_at`.**  
> ⚠️ **CONSTRAINT — Standard `GET /tickets` must NOT return soft-deleted tickets.**  
> ⚠️ **CONSTRAINT — `priority` must be one of: `LOW`, `MEDIUM`, `HIGH`, `CRITICAL`.**  
> ⚠️ **CONSTRAINT — `type` must be one of: `BUG`, `FEATURE`, `TECHNICAL`.**  
> ⚠️ **CONSTRAINT — A manual `priority` change via `PATCH /tickets/{id}` resets auto-escalation: clear `is_overdue` and let the scheduler re-evaluate from the new priority on the next cycle.**

### Ticket CSV Export — `GET /tickets/export?projectId={id}`
- Returns `Content-Type: text/csv`
- CSV columns (in order): `id, title, description, status, priority, type, assigneeId`
- Must handle commas and quotes inside field values (RFC 4180 compliant quoting).

### Ticket CSV Import — `POST /tickets/import`
- `multipart/form-data` with:
  - `file`: the CSV file
  - `projectId`: the target project id (form field)
- Creates tickets in bulk.
- **Response:**
```json
{ "created": 42, "failed": 3, "errors": ["row 5: invalid status", ...] }
```
> ⚠️ **CONSTRAINT — CSV parser must handle quoted fields containing commas and newlines (RFC 4180). Do not use a naive `split(",")` approach.**

---

## 6. Comment Management

### Endpoints
| Method | Path | Description |
|--------|------|-------------|
| POST | `/tickets/{ticketId}/comments` | Add comment |
| GET | `/tickets/{ticketId}/comments` | List all comments for ticket |
| PATCH | `/comments/{id}` | Update comment content |
| DELETE | `/comments/{id}` | Delete comment |

### `POST /tickets/{ticketId}/comments` — Request Body
```json
{
  "content": "string",
  "authorId": "<userId>"
}
```

> ⚠️ **CONSTRAINT — Two users cannot edit the same comment simultaneously. Implement concurrent edit guard (same pattern as ticket locking). Return 409 if comment is locked.**  
> ⚠️ **CONSTRAINT — When a comment is updated (`PATCH /comments/{id}`), re-evaluate `@mention` list: add new mentions, remove deleted ones (see Section 9 — @Mention).**

---

## 7. Audit Log

### Endpoint
| Method | Path | Description |
|--------|------|-------------|
| GET | `/audit-logs` | Retrieve all logs, with optional filter |

### Filter Query Params (all optional)
`?actor=&action=&entityType=&entityId=&from=&to=`

### When to Write an Audit Log Entry
Write a log entry for **every** state-changing operation:

| Trigger | `actor` | `action` (suggested names) |
|---------|---------|---------------------------|
| User created | authenticated user | `CREATE_USER` |
| User updated | authenticated user | `UPDATE_USER` |
| User deleted | authenticated user | `DELETE_USER` |
| Project created | authenticated user | `CREATE_PROJECT` |
| Project updated | authenticated user | `UPDATE_PROJECT` |
| Project deleted | authenticated user | `DELETE_PROJECT` |
| Project restored | authenticated user | `RESTORE_PROJECT` |
| Ticket created | authenticated user | `CREATE_TICKET` |
| Ticket updated | authenticated user | `UPDATE_TICKET` |
| Ticket deleted | authenticated user | `DELETE_TICKET` |
| Ticket restored | authenticated user | `RESTORE_TICKET` |
| Comment created | authenticated user | `CREATE_COMMENT` |
| Comment updated | authenticated user | `UPDATE_COMMENT` |
| Comment deleted | authenticated user | `DELETE_COMMENT` |
| Auto-assign triggered | `SYSTEM` | `AUTO_ASSIGN` |
| Priority escalated | `SYSTEM` | `ESCALATE_PRIORITY` |
| Dependency added | authenticated user | `ADD_DEPENDENCY` |
| Dependency removed | authenticated user | `REMOVE_DEPENDENCY` |

> ⚠️ **CONSTRAINT — Audit log records are append-only. Never update or delete an audit log row.**  
> ⚠️ **CONSTRAINT — Both user-triggered and system-triggered (scheduler) actions must be logged.**  
> ⚠️ **CONSTRAINT — The `actor` field must be `SYSTEM` for auto-assign and escalation events.**

---

## 8. Ticket Dependencies

### Endpoints
| Method | Path | Description |
|--------|------|-------------|
| POST | `/tickets/{ticketId}/dependencies` | Add a blocker |
| GET | `/tickets/{ticketId}/dependencies` | List all blockers for a ticket |
| DELETE | `/tickets/{ticketId}/dependencies/{blockerId}` | Remove a blocker |

### `POST /tickets/{ticketId}/dependencies` — Request Body
```json
{ "blockedBy": 42 }
```
Meaning: ticket `{ticketId}` is blocked by ticket `42`.

> ⚠️ **CONSTRAINT — Both tickets must exist and belong to the SAME project. Return 400 if they belong to different projects.**  
> ⚠️ **CONSTRAINT — A ticket cannot transition to `DONE` if it has any unresolved blockers (i.e., blockers that are not `DONE`). Return 400 with a clear error message listing the blocking ticket ids.**

---

## 9. Attachment Management

### Endpoints
| Method | Path | Description |
|--------|------|-------------|
| POST | `/tickets/{ticketId}/attachments` | Upload file attachment |
| GET | `/tickets/{ticketId}/attachments` | List attachments for ticket |
| DELETE | `/attachments/{id}` | Delete attachment |

### Upload — `POST /tickets/{ticketId}/attachments`
- `multipart/form-data` with field `file`.

> ⚠️ **CONSTRAINT — Maximum file size: 10 MB. Reject with 400 if exceeded.**  
> ⚠️ **CONSTRAINT — Allowed MIME types ONLY: `image/png`, `image/jpeg`, `application/pdf`, `text/plain`. Reject all other types with 400.**

---

## 10. @Mention Mechanism in Comments

### How It Works
- When a comment body contains `@username`, parse and persist the mention.
- Matching is **case-insensitive**.
- On comment **update**, diff the old mention list vs new: insert newly added mentions, delete removed ones.

### Endpoint
| Method | Path | Description |
|--------|------|-------------|
| GET | `/users/{userId}/mentions` | All comments mentioning this user, newest first |

### Comment Response Shape (add `mentionedUsers` field to every comment response)
```json
{
  "id": 1,
  "content": "Hey @alice please review",
  "authorId": 5,
  "createdAt": "...",
  "updatedAt": "...",
  "mentionedUsers": [
    { "id": 2, "username": "alice", "fullName": "Alice Smith" }
  ]
}
```

> ⚠️ **CONSTRAINT — Mention matching is case-insensitive (`@Alice` matches user `alice`).**  
> ⚠️ **CONSTRAINT — On comment update, re-evaluate the full mention list. Newly added → insert. Removed → delete. Do not simply append.**  
> ⚠️ **CONSTRAINT — `GET /users/{userId}/mentions` must return results sorted newest first.**

---

## 11. Auto-Scheduling Escalation (Priority Escalation)

### Behavior
- A **scheduled background job** runs periodically (e.g., every minute or every hour — your choice, make it configurable).
- For each ticket where:
  - `dueDate` is set AND
  - `dueDate` is in the past (overdue) AND
  - `status` is NOT `DONE` AND
  - `deleted_at` IS NULL
- Promote priority one level: `LOW → MEDIUM → HIGH → CRITICAL`
- If priority is already `CRITICAL` and ticket is overdue → set `is_overdue = true` (do NOT change priority further).
- Log each escalation to Audit Log with `actor = SYSTEM`, `action = ESCALATE_PRIORITY`.

> ⚠️ **CONSTRAINT — Escalation is idempotent: `CRITICAL` tickets are never escalated further in priority, regardless of how overdue they are.**  
> ⚠️ **CONSTRAINT — Escalation only applies to tickets WHERE `dueDate` IS NOT NULL.**  
> ⚠️ **CONSTRAINT — Escalation does NOT change ticket `status`, only `priority` and `is_overdue`.**  
> ⚠️ **CONSTRAINT — A manual `PATCH /tickets/{id}` updating `priority` resets the auto-escalation state: clear `is_overdue = false`. The scheduler will re-evaluate from the new priority on the next run.**  
> ⚠️ **CONSTRAINT — `is_overdue` must appear in ALL `GET /tickets` and `GET /tickets/{id}` responses.**

---

## 12. Auto-Assignment by Workload

### Behavior (triggered on `POST /tickets` when `assigneeId` is absent)
1. Query all users with `role = DEVELOPER`.
2. For each developer, count non-`DONE` tickets assigned to them **within the same project**.
3. Assign to the developer with the **lowest count**.
4. **Tie-breaking:** oldest `created_at` (earliest registered user) wins.
5. If no DEVELOPERs exist in the project → set `assigneeId = null`, no error.
6. Log to Audit Log: `actor = SYSTEM`, `action = AUTO_ASSIGN`, `entity_type = TICKET`, `entity_id = <ticketId>`, payload includes chosen `assigneeId`.

### Workload Endpoint
| Method | Path | Description |
|--------|------|-------------|
| GET | `/projects/{projectId}/workload` | List workload per developer |

**Response:**
```json
[
  { "userId": 1, "username": "alice", "openTicketCount": 3 },
  { "userId": 2, "username": "bob",   "openTicketCount": 5 }
]
```
Sorted by `openTicketCount` ascending.

> ⚠️ **CONSTRAINT — Only `DEVELOPER` role users are candidates for auto-assignment. `ADMIN` users are excluded.**  
> ⚠️ **CONSTRAINT — Auto-assignment fires ONLY on `POST /tickets` (creation) and ONLY when `assigneeId` is absent. It does NOT fire on `PATCH /tickets/{id}`.**  
> ⚠️ **CONSTRAINT — Auto-assignment can be overridden at any time by providing `assigneeId` in `PATCH /tickets/{id}`.**  
> ⚠️ **CONSTRAINT — Workload count = non-DONE tickets assigned to that user in that project (not globally).**

---

## 13. Input Validation & Error Handling

All endpoints must validate inputs and return structured, informative errors.

### Standard Error Response Shape
```json
{
  "status": 400,
  "error": "Bad Request",
  "message": "Human-readable description of what went wrong",
  "field": "optional — which field failed"
}
```

### HTTP Status Code Guide
| Situation | Status |
|-----------|--------|
| Invalid enum value / missing required field | `400` |
| Unauthenticated | `401` |
| Forbidden (e.g., non-admin on admin route) | `403` |
| Resource not found | `404` |
| Conflict (duplicate, locked, done ticket) | `409` |
| File too large / wrong type | `400` |
| Backward status transition | `400` |
| Blocking dependency prevents DONE | `400` |

> ⚠️ **CONSTRAINT — Never return raw stack traces or generic 500 errors to clients for expected validation failures.**

---

## 14. Testing Requirements

Provide tests covering at minimum:
- [ ] Auth: login success, login failure, protected route without token
- [ ] User CRUD and role validation
- [ ] Ticket status lifecycle (valid transitions, backward rejection, DONE lock)
- [ ] Concurrent ticket update protection
- [ ] Ticket dependency blocking transition to DONE
- [ ] Auto-assignment logic (no assignee, tie-breaking, no developers)
- [ ] Priority escalation logic (scheduler behavior)
- [ ] Soft delete and restore for tickets and projects
- [ ] Comment @mention parsing, update re-evaluation
- [ ] Attachment upload validation (size, MIME type)
- [ ] CSV export format correctness
- [ ] CSV import success + partial failure + error reporting
- [ ] Audit log entries created for key actions

Use NestJS native test tools: **Jest + `@nestjs/testing`**. Use `supertest` for e2e/integration tests against the HTTP layer.

---

## 15. Implementation Order (Recommended for AI Agent)

Implement in this order to minimize dependency issues:

1. **DB schema + migrations** — all tables from Section 1
2. **User CRUD** — no auth yet, just the resource layer
3. **Auth (JWT)** — login, logout deny-list, `me` endpoint, guard all routes
4. **Project CRUD** — including soft delete
5. **Ticket CRUD** — including status lifecycle, soft delete, concurrent lock
6. **Comment CRUD** — including concurrent lock
7. **Audit Log** — hook into all state-changing service methods
8. **Ticket Dependencies** — blocker check on DONE transition
9. **Attachments** — file upload with size + MIME validation
10. **CSV Export / Import** — RFC 4180 compliant
11. **Soft Delete Restore Endpoints** — tickets and projects, ADMIN only
12. **@Mention parsing** — on create and update, `/users/{id}/mentions`
13. **Auto-Assignment scheduler step** — workload query, tie-breaking, audit log
14. **Priority Escalation scheduler** — background job, idempotent, audit log
15. **Workload endpoint** — `/projects/{id}/workload`
16. **Tests** — cover all sections above
17. **`run.md`** and **`prompts.md`** documentation

---

## 16. Quick Constraints Summary (Do-Not-Miss Checklist)

| # | Constraint |
|---|-----------|
| 1 | All routes except `/auth/login` require valid JWT |
| 2 | Passwords stored hashed, never plain text |
| 3 | `role` must be `ADMIN` or `DEVELOPER` only |
| 4 | Status lifecycle: `TODO → IN_PROGRESS → IN_REVIEW → DONE` — no backward transitions |
| 5 | A `DONE` ticket cannot be updated at all |
| 6 | Ticket concurrent update protection — return 409 if locked |
| 7 | Comment concurrent edit protection — return 409 if locked |
| 8 | `DELETE /tickets` and `DELETE /projects` are SOFT DELETES — never hard delete |
| 9 | Standard GET endpoints never return soft-deleted records |
| 10 | `GET /projects/deleted`, `GET /tickets/deleted`, `POST /*/restore` → ADMIN only |
| 11 | Attachment max size: 10 MB |
| 12 | Attachment allowed types: `image/png`, `image/jpeg`, `application/pdf`, `text/plain` only |
| 13 | Ticket dependency — both tickets must be in the SAME project |
| 14 | Ticket cannot transition to `DONE` if it has unresolved blockers |
| 15 | Escalation is idempotent — `CRITICAL` tickets never escalated further |
| 16 | Escalation only runs on tickets with `dueDate` set |
| 17 | Escalation only changes `priority` and `is_overdue` — never changes `status` |
| 18 | Manual priority change resets `is_overdue = false` |
| 19 | `is_overdue` visible in all ticket GET responses |
| 20 | Auto-assign only on ticket CREATE, not on update |
| 21 | Auto-assign only considers `DEVELOPER` role users, not `ADMIN` |
| 22 | Auto-assign tie-breaking: oldest `created_at` user wins |
| 23 | Auto-assign + escalation must be recorded in Audit Log with `actor = SYSTEM` |
| 24 | Audit log is append-only — no updates or deletes |
| 25 | @Mention matching is case-insensitive |
| 26 | Comment update must re-evaluate full mention list (add new, remove old) |
| 27 | `/users/{userId}/mentions` sorted newest first |
| 28 | CSV must be RFC 4180 compliant (handle commas/quotes in field values) |
| 29 | Workload count = non-DONE tickets in same project only |
| 30 | `prompts.md` must explicitly state which AI model was used |
