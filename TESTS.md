# IssueFlow – Comprehensive Test Plan

> **Framework:** NestJS + Jest (unit) · Supertest (e2e) · Jest + real Docker services (integration)
> **Strategy:** Unit tests for service-layer business logic, integration tests for Redis (JWT deny-list TTL) and MinIO (S3-compatible object store) as genuine external seams, and E2E tests for HTTP contracts and cross-cutting behavior.
> Tests are organized by domain module, then by test category: **Happy Path → Validation/Edge Cases → Security/Auth → Concurrency → Integration**.

---

## Table of Contents

1. [Authentication](#1-authentication)
2. [User Management](#2-user-management)
3. [Project Management](#3-project-management)
4. [Ticket Management](#4-ticket-management)
5. [Comment Management](#5-comment-management)
6. [Audit Log](#6-audit-log)
7. [Ticket Dependencies](#7-ticket-dependencies)
8. [Attachments](#8-attachments)
9. [Export & Import](#9-export--import)
10. [Soft Delete & Restore](#10-soft-delete--restore)
11. [Mentions](#11-mentions)
12. [Auto-Escalation Scheduler](#12-auto-escalation-scheduler)
13. [Auto-Assignment](#13-auto-assignment)
14. [Workload API](#14-workload-api)
15. [Concurrency Guards](#15-concurrency-guards)
16. [Cross-Cutting: Auth Guard on All Routes](#16-cross-cutting-auth-guard-on-all-routes)
17. [Integration: Redis – JWT Deny-List](#17-integration-redis--jwt-deny-list)
18. [Integration: MinIO – Attachment Object Store](#18-integration-minio--attachment-object-store)

---

## 1. Authentication

### Unit Tests – `AuthService`

| # | Test Name | What It Verifies |
|---|-----------|-----------------|
| U-AUTH-01 | `login() returns a signed JWT for valid credentials` | Token is returned, payload contains `sub` (userId) and `role` |
| U-AUTH-02 | `login() throws UnauthorizedException for wrong password` | Bcrypt mismatch → 401 |
| U-AUTH-03 | `login() throws UnauthorizedException for unknown username` | User not found → 401 |
| U-AUTH-04 | `logout() adds token jti to deny-list` | Token is recorded as invalid in deny-list store |
| U-AUTH-05 | `isTokenRevoked() returns true for deny-listed jti` | Guard integration: revoked token is rejected |
| U-AUTH-06 | `getMe() returns user profile from JWT sub` | Maps JWT payload to User entity correctly |

### E2E Tests – `/auth`

| # | Test Name | Endpoint | Expected Status |
|---|-----------|----------|----------------|
| E-AUTH-01 | Login with valid credentials returns JWT | `POST /auth/login` | 200 + `{ accessToken, tokenType, expiresIn }` |
| E-AUTH-02 | Login with invalid password is rejected | `POST /auth/login` | 401 |
| E-AUTH-03 | Login with non-existent username is rejected | `POST /auth/login` | 401 |
| E-AUTH-04 | Login with missing fields returns 400 | `POST /auth/login` | 400 |
| E-AUTH-05 | GET /auth/me with valid token returns user profile | `GET /auth/me` | 200 + user object |
| E-AUTH-06 | GET /auth/me without token returns 401 | `GET /auth/me` | 401 |
| E-AUTH-07 | POST /auth/logout invalidates token; subsequent GET /auth/me returns 401 | `POST /auth/logout` → `GET /auth/me` | 200 → 401 |
| E-AUTH-08 | Using expired JWT returns 401 | `GET /auth/me` (expired token) | 401 |

---

## 2. User Management

### Unit Tests – `UsersService`

| # | Test Name | What It Verifies |
|---|-----------|-----------------|
| U-USER-01 | `create() persists user with hashed password` | Password is bcrypt-hashed, not stored in plaintext |
| U-USER-02 | `create() throws ConflictException for duplicate username` | Unique constraint enforced at service level |
| U-USER-03 | `create() throws ConflictException for duplicate email` | Unique constraint on email |
| U-USER-04 | `create() rejects invalid role` | Role must be `ADMIN` or `DEVELOPER` |
| U-USER-05 | `findOne() throws NotFoundException for missing id` | 404 response contract |
| U-USER-06 | `update() patches only provided fields` | Partial update: only `fullName`/`role` allowed |
| U-USER-07 | `remove() deletes the user record` | Hard delete confirmed via follow-up `findOne` |

### E2E Tests – `/users`

| # | Test Name | Endpoint | Expected Status |
|---|-----------|----------|----------------|
| E-USER-01 | Create user with all valid fields | `POST /users` | 200 + user object |
| E-USER-02 | Create user with missing `username` returns 400 | `POST /users` | 400 |
| E-USER-03 | Create user with missing `email` returns 400 | `POST /users` | 400 |
| E-USER-04 | Create user with invalid email format returns 400 | `POST /users` | 400 |
| E-USER-05 | Create user with role `SUPERUSER` (invalid) returns 400 | `POST /users` | 400 |
| E-USER-06 | Create duplicate username returns 409 | `POST /users` | 409 |
| E-USER-07 | Get all users returns array | `GET /users` | 200 + array |
| E-USER-08 | Get user by valid ID | `GET /users/:id` | 200 + user object |
| E-USER-09 | Get user by non-existent ID returns 404 | `GET /users/:id` | 404 |
| E-USER-10 | Update user fullName and role | `POST /users/update/:id` | 200 |
| E-USER-11 | Update user with invalid role returns 400 | `POST /users/update/:id` | 400 |
| E-USER-12 | Update non-existent user returns 404 | `POST /users/update/:id` | 404 |
| E-USER-13 | Delete existing user returns 200 | `DELETE /users/:id` | 200 |
| E-USER-14 | Delete non-existent user returns 404 | `DELETE /users/:id` | 404 |
| E-USER-15 | All /users routes require JWT (unauthenticated → 401) | all verbs | 401 |

---

## 3. Project Management

### Unit Tests – `ProjectsService`

| # | Test Name | What It Verifies |
|---|-----------|-----------------|
| U-PROJ-01 | `create()` stores name, description, ownerId | Fields persisted correctly |
| U-PROJ-02 | `create()` throws NotFoundException if ownerId does not exist | Foreign key integrity |
| U-PROJ-03 | `findOne()` throws NotFoundException for missing project | 404 contract |
| U-PROJ-04 | `update()` only patches provided fields | Partial update safety |
| U-PROJ-05 | `softDelete()` sets `deletedAt` and hides project from `findAll()` | Soft delete behavior |

### E2E Tests – `/projects`

| # | Test Name | Endpoint | Expected Status |
|---|-----------|----------|----------------|
| E-PROJ-01 | Create project with valid payload | `POST /projects` | 200 + project |
| E-PROJ-02 | Create project with missing `name` returns 400 | `POST /projects` | 400 |
| E-PROJ-03 | Create project with non-existent ownerId returns 404/400 | `POST /projects` | 404 |
| E-PROJ-04 | Get all projects excludes soft-deleted ones | `GET /projects` | 200 (filtered) |
| E-PROJ-05 | Get project by ID | `GET /projects/:id` | 200 + project |
| E-PROJ-06 | Get soft-deleted project by ID returns 404 | `GET /projects/:id` | 404 |
| E-PROJ-07 | Update project name and description | `PATCH /projects/:id` | 200 |
| E-PROJ-08 | Update non-existent project returns 404 | `PATCH /projects/:id` | 404 |
| E-PROJ-09 | Soft-delete project removes it from GET /projects | `DELETE /projects/:id` | 200 |
| E-PROJ-10 | All /projects routes require JWT | all verbs | 401 |

---

## 4. Ticket Management

### Unit Tests – `TicketsService`

| # | Test Name | What It Verifies |
|---|-----------|-----------------|
| U-TICK-01 | `create()` persists all required fields | Full field mapping |
| U-TICK-02 | `create()` rejects invalid status enum | Validation guard |
| U-TICK-03 | `create()` rejects invalid priority enum | Validation guard |
| U-TICK-04 | `create()` rejects invalid type enum | Validation guard |
| U-TICK-05 | Status transition TODO → IN_PROGRESS is allowed | Forward transition passes |
| U-TICK-06 | Status transition IN_PROGRESS → IN_REVIEW is allowed | Forward transition passes |
| U-TICK-07 | Status transition IN_REVIEW → DONE is allowed | Forward transition passes |
| U-TICK-08 | Status transition IN_PROGRESS → TODO is rejected | Backward transition throws |
| U-TICK-09 | Status transition DONE → IN_REVIEW is rejected | Cannot leave DONE |
| U-TICK-10 | Updating a DONE ticket throws ForbiddenException | Business rule enforced |
| U-TICK-11 | Ticket with unresolved blockers cannot transition to DONE | Dependency constraint |
| U-TICK-12 | `softDelete()` sets `deletedAt`; ticket absent from `findByProject()` | Soft delete behavior |
| U-TICK-13 | `findByProject()` only returns tickets for that projectId | Query scoping |

### E2E Tests – `/tickets`

| # | Test Name | Endpoint | Expected Status |
|---|-----------|----------|----------------|
| E-TICK-01 | Create ticket with all required fields | `POST /tickets` | 200 + ticket |
| E-TICK-02 | Create ticket without assigneeId triggers auto-assignment | `POST /tickets` | 200; `assigneeId` set |
| E-TICK-03 | Create ticket with invalid status returns 400 | `POST /tickets` | 400 |
| E-TICK-04 | Create ticket with invalid priority returns 400 | `POST /tickets` | 400 |
| E-TICK-05 | Create ticket with invalid type returns 400 | `POST /tickets` | 400 |
| E-TICK-06 | Create ticket with non-existent projectId returns 404 | `POST /tickets` | 404 |
| E-TICK-07 | Get tickets by projectId returns only that project's tickets | `GET /tickets?projectId=1` | 200 + array |
| E-TICK-08 | Get tickets without projectId returns 400 | `GET /tickets` | 400 |
| E-TICK-09 | Get ticket by ID | `GET /tickets/:id` | 200 + ticket |
| E-TICK-10 | Get deleted ticket by ID returns 404 | `GET /tickets/:id` | 404 |
| E-TICK-11 | Update ticket status forward (TODO → IN_PROGRESS) | `PATCH /tickets/:id` | 200 |
| E-TICK-12 | Update ticket status backward (IN_PROGRESS → TODO) returns 400 | `PATCH /tickets/:id` | 400 |
| E-TICK-13 | Update a DONE ticket returns 403 | `PATCH /tickets/:id` | 403 |
| E-TICK-14 | Soft-delete ticket removes it from GET /tickets | `DELETE /tickets/:id` | 200 |
| E-TICK-15 | All /tickets routes require JWT | all verbs | 401 |
| E-TICK-16 | Ticket response includes `isOverdue` field | `GET /tickets/:id` | 200 + `isOverdue` |
| E-TICK-17 | Ticket response includes `dueDate` when set | `GET /tickets/:id` | 200 + `dueDate` |

---

## 5. Comment Management

### Unit Tests – `CommentsService`

| # | Test Name | What It Verifies |
|---|-----------|-----------------|
| U-COMM-01 | `create()` links comment to ticket and authorId | FK integrity |
| U-COMM-02 | `create()` throws NotFoundException if ticketId is invalid | 404 contract |
| U-COMM-03 | `update()` replaces comment content | Content mutation |
| U-COMM-04 | `update()` re-evaluates `@mention` list on content change | Mention diff logic |
| U-COMM-05 | `delete()` removes comment | Hard delete |
| U-COMM-06 | `findByTicket()` returns newest-first order | Default sort contract |

### E2E Tests – `/tickets/:ticketId/comments`

| # | Test Name | Endpoint | Expected Status |
|---|-----------|----------|----------------|
| E-COMM-01 | Add comment to valid ticket | `POST /tickets/:id/comments` | 200 + comment |
| E-COMM-02 | Add comment to non-existent ticket returns 404 | `POST /tickets/:id/comments` | 404 |
| E-COMM-03 | Add comment with empty content returns 400 | `POST /tickets/:id/comments` | 400 |
| E-COMM-04 | Get all comments for a ticket | `GET /tickets/:id/comments` | 200 + array |
| E-COMM-05 | Update comment content | `PATCH /comments/:id` | 200 |
| E-COMM-06 | Delete comment | `DELETE /comments/:id` | 200 |
| E-COMM-07 | Comment response includes `mentionedUsers` array | `GET /tickets/:id/comments` | 200 + `mentionedUsers` |

---

## 6. Audit Log

### Unit Tests – `AuditService`

| # | Test Name | What It Verifies |
|---|-----------|-----------------|
| U-AUDIT-01 | `log()` persists entry with correct actor, action, entity, entityId | Schema correctness |
| U-AUDIT-02 | Auto-assignment creates entry with `actor = SYSTEM` | SYSTEM actor recorded |
| U-AUDIT-03 | `findAll()` returns all logs in descending timestamp order | Default ordering |
| U-AUDIT-04 | `findAll({ action })` filters correctly | Filter contract |
| U-AUDIT-05 | `findAll({ entityType })` filters correctly | Filter contract |
| U-AUDIT-06 | `findAll({ entityId })` filters correctly | Filter contract |
| U-AUDIT-07 | Log is NOT created for read-only operations (GET) | Append-only for writes |

### E2E Tests – `/audit-logs`

| # | Test Name | Endpoint | Expected Status |
|---|-----------|----------|----------------|
| E-AUDIT-01 | Creating a ticket writes an audit log entry | `GET /audit-logs` after `POST /tickets` | Entry present |
| E-AUDIT-02 | Updating a ticket writes an audit log entry | `GET /audit-logs` after `PATCH /tickets/:id` | Entry present |
| E-AUDIT-03 | Deleting a project writes an audit log entry | `GET /audit-logs` after `DELETE /projects/:id` | Entry present |
| E-AUDIT-04 | Filter logs by action | `GET /audit-logs?action=CREATE` | 200, only matching entries |
| E-AUDIT-05 | Filter logs by entityType | `GET /audit-logs?entityType=TICKET` | 200, only matching entries |
| E-AUDIT-06 | Logs are immutable (no PUT/DELETE on audit-logs) | `DELETE /audit-logs/:id` | 404 or 405 |
| E-AUDIT-07 | Unauthenticated request returns 401 | `GET /audit-logs` | 401 |

---

## 7. Ticket Dependencies

### Unit Tests – `DependenciesService`

| # | Test Name | What It Verifies |
|---|-----------|-----------------|
| U-DEP-01 | `addDependency()` creates blocker relation between two valid tickets | Relation persisted |
| U-DEP-02 | `addDependency()` throws if either ticketId does not exist | 404 on either side |
| U-DEP-03 | `addDependency()` throws if tickets belong to different projects | Cross-project constraint |
| U-DEP-04 | `addDependency()` throws if ticket tries to block itself | Circular self-reference |
| U-DEP-05 | Ticket with open blockers cannot transition to DONE | Enforced in TicketsService |
| U-DEP-06 | Ticket with all blockers DONE can transition to DONE | Unblocked path |
| U-DEP-07 | `removeDependency()` deletes the blocker relation | Clean removal |
| U-DEP-08 | `listDependencies()` returns all blockers for a ticket | List contract |

### E2E Tests – `/tickets/:ticketId/dependencies`

| # | Test Name | Endpoint | Expected Status |
|---|-----------|----------|----------------|
| E-DEP-01 | Add valid dependency | `POST /tickets/:id/dependencies` | 200 |
| E-DEP-02 | Add dependency with non-existent blockerTicketId returns 404 | `POST /tickets/:id/dependencies` | 404 |
| E-DEP-03 | Add dependency across different projects returns 400 | `POST /tickets/:id/dependencies` | 400 |
| E-DEP-04 | List dependencies for a ticket | `GET /tickets/:id/dependencies` | 200 + array |
| E-DEP-05 | Remove a dependency | `DELETE /tickets/:id/dependencies/:blockerId` | 200 |
| E-DEP-06 | Try to move ticket to DONE with open blocker returns 400 | `PATCH /tickets/:id` | 400 |
| E-DEP-07 | Move ticket to DONE after all blockers are DONE succeeds | `PATCH /tickets/:id` | 200 |

---

## 8. Attachments

### Unit Tests – `AttachmentsService`

| # | Test Name | What It Verifies |
|---|-----------|-----------------|
| U-ATT-01 | `upload()` accepts `image/png` | Allowed type passes |
| U-ATT-02 | `upload()` accepts `image/jpeg` | Allowed type passes |
| U-ATT-03 | `upload()` accepts `application/pdf` | Allowed type passes |
| U-ATT-04 | `upload()` accepts `text/plain` | Allowed type passes |
| U-ATT-05 | `upload()` rejects `application/zip` with 400 | Disallowed MIME type |
| U-ATT-06 | `upload()` rejects file > 10 MB with 400 | Size limit enforced |
| U-ATT-07 | `upload()` rejects file of exactly 10 MB + 1 byte | Boundary condition |
| U-ATT-08 | File of exactly 10 MB is accepted | Upper boundary allowed |
| U-ATT-09 | `delete()` removes the attachment record | Deletion contract |

### E2E Tests – `/tickets/:ticketId/attachments`

| # | Test Name | Endpoint | Expected Status |
|---|-----------|----------|----------------|
| E-ATT-01 | Upload valid PNG file | `POST /tickets/:id/attachments` | 200 + attachment |
| E-ATT-02 | Upload file exceeding 10 MB returns 400 | `POST /tickets/:id/attachments` | 400 |
| E-ATT-03 | Upload disallowed file type (e.g. `.exe`) returns 400 | `POST /tickets/:id/attachments` | 400 |
| E-ATT-04 | Upload to non-existent ticket returns 404 | `POST /tickets/:id/attachments` | 404 |
| E-ATT-05 | Delete attachment | `DELETE /tickets/:id/attachments/:attId` | 200 |
| E-ATT-06 | Delete non-existent attachment returns 404 | `DELETE /tickets/:id/attachments/:attId` | 404 |

---

## 9. Export & Import

### Unit Tests – `ExportImportService`

| # | Test Name | What It Verifies |
|---|-----------|-----------------|
| U-EXP-01 | `exportCsv()` returns all tickets for a project as valid CSV | CSV field mapping |
| U-EXP-02 | CSV fields: id, title, description, status, priority, type, assigneeId | Required column set |
| U-EXP-03 | CSV correctly escapes commas inside field values | RFC 4180 compliance |
| U-EXP-04 | CSV correctly escapes double-quotes inside field values | Quote handling |
| U-IMP-01 | `importCsv()` creates all valid rows and returns `{ created, failed, errors }` | Happy path |
| U-IMP-02 | Row missing required `title` is counted in `failed` | Per-row validation |
| U-IMP-03 | Row with invalid status enum is counted in `failed` | Per-row validation |
| U-IMP-04 | Row with invalid priority enum is counted in `failed` | Per-row validation |
| U-IMP-05 | Valid rows in a partially invalid file are still created | Partial success |
| U-IMP-06 | `errors` array contains row number and reason for each failure | Error detail contract |

### E2E Tests – `/tickets/export` & `/tickets/import`

| # | Test Name | Endpoint | Expected Status |
|---|-----------|----------|----------------|
| E-EXP-01 | Export tickets for a project returns CSV file | `GET /tickets/export?projectId=1` | 200 + `text/csv` |
| E-EXP-02 | Export with no tickets returns empty CSV (header row only) | `GET /tickets/export?projectId=1` | 200 |
| E-EXP-03 | Export without projectId returns 400 | `GET /tickets/export` | 400 |
| E-IMP-01 | Import valid CSV creates tickets and returns summary | `POST /tickets/import` | 200 + `{ created, failed, errors }` |
| E-IMP-02 | Import CSV with some invalid rows returns partial success | `POST /tickets/import` | 200 + `failed > 0` |
| E-IMP-03 | Import non-CSV file returns 400 | `POST /tickets/import` | 400 |
| E-IMP-04 | Import without projectId form field returns 400 | `POST /tickets/import` | 400 |
| E-IMP-05 | Exported CSV can be re-imported successfully (round-trip) | export → import | Data consistent |

---

## 10. Soft Delete & Restore

### Unit Tests – `SoftDeleteService`

| # | Test Name | What It Verifies |
|---|-----------|-----------------|
| U-SD-01 | Soft-deleted ticket is absent from `findByProject()` | Hidden in standard queries |
| U-SD-02 | Soft-deleted project is absent from `findAll()` | Hidden in standard queries |
| U-SD-03 | `findDeleted()` returns only soft-deleted records | Deleted-only query |
| U-SD-04 | `restore()` clears `deletedAt` and record reappears in standard queries | Restore contract |
| U-SD-05 | Restoring already-active record throws BadRequestException | Guard against no-op restore |

### E2E Tests – Soft Delete endpoints

| # | Test Name | Endpoint | Expected Status |
|---|-----------|----------|----------------|
| E-SD-01 | ADMIN can list soft-deleted tickets | `GET /tickets/deleted?projectId=1` | 200 |
| E-SD-02 | DEVELOPER cannot list soft-deleted tickets (403) | `GET /tickets/deleted?projectId=1` | 403 |
| E-SD-03 | ADMIN can restore soft-deleted ticket | `POST /tickets/:id/restore` | 200 |
| E-SD-04 | Restored ticket appears in GET /tickets | `GET /tickets?projectId=1` | 200 + restored ticket |
| E-SD-05 | ADMIN can list soft-deleted projects | `GET /projects/deleted` | 200 |
| E-SD-06 | DEVELOPER cannot list soft-deleted projects (403) | `GET /projects/deleted` | 403 |
| E-SD-07 | ADMIN can restore soft-deleted project | `POST /projects/:id/restore` | 200 |
| E-SD-08 | Restore non-existent record returns 404 | `POST /tickets/9999/restore` | 404 |

---

## 11. Mentions

### Unit Tests – `MentionsService`

| # | Test Name | What It Verifies |
|---|-----------|-----------------|
| U-MENT-01 | `@username` in comment content is parsed and persisted | Mention extraction |
| U-MENT-02 | Multiple `@mention`s in one comment are all persisted | Multi-mention |
| U-MENT-03 | Username matching is case-insensitive (`@JDoe` === `@jdoe`) | Case normalization |
| U-MENT-04 | Mentioning a non-existent username is silently skipped (not 400) | Graceful unknown user |
| U-MENT-05 | On comment update, removed mentions are deleted | Mention diff: deletion |
| U-MENT-06 | On comment update, new mentions are added | Mention diff: addition |
| U-MENT-07 | `getMentionsByUser()` returns comments newest-first | Default sort |
| U-MENT-08 | `getMentionsByUser()` paginates with `page` and `pageSize` | Pagination contract |

### E2E Tests – `/users/:userId/mentions`

| # | Test Name | Endpoint | Expected Status |
|---|-----------|----------|----------------|
| E-MENT-01 | Comment with @username creates mention record | `POST /tickets/:id/comments` → `GET /users/:id/mentions` | Mention present |
| E-MENT-02 | Comment response includes `mentionedUsers` array | `GET /tickets/:id/comments` | 200 + metadata |
| E-MENT-03 | Get mentions for a user, newest first | `GET /users/:id/mentions` | 200 + ordered |
| E-MENT-04 | Pagination returns correct page and total | `GET /users/:id/mentions?page=1&pageSize=2` | 200 + `total`, `page` |
| E-MENT-05 | Updating comment to remove @username removes mention | `PATCH /comments/:id` → `GET /users/:id/mentions` | Mention absent |
| E-MENT-06 | Get mentions for user with no mentions returns empty array | `GET /users/:id/mentions` | 200 + `[]` |

---

## 12. Auto-Escalation Scheduler

### Unit Tests – `EscalationSchedulerService`

| # | Test Name | What It Verifies |
|---|-----------|-----------------|
| U-ESC-01 | Overdue ticket with priority LOW is escalated to MEDIUM | One-level promotion |
| U-ESC-02 | Overdue ticket with priority MEDIUM is escalated to HIGH | One-level promotion |
| U-ESC-03 | Overdue ticket with priority HIGH is escalated to CRITICAL | One-level promotion |
| U-ESC-04 | Overdue ticket with priority CRITICAL is NOT escalated further | Idempotency ceiling |
| U-ESC-05 | Overdue CRITICAL ticket has `is_overdue` set to `true` | Flag semantics |
| U-ESC-06 | Escalation does NOT change ticket `status` | Status isolation |
| U-ESC-07 | Ticket with no `dueDate` is never escalated | Date guard |
| U-ESC-08 | Non-overdue ticket is not escalated (dueDate in future) | Time guard |
| U-ESC-09 | Manual priority PATCH resets `is_overdue` flag | Override semantics |
| U-ESC-10 | Running escalation twice on same CRITICAL ticket is idempotent | No double-escalation |

### E2E / Integration Tests

| # | Test Name | What It Verifies |
|---|-----------|-----------------|
| E-ESC-01 | After scheduler runs, overdue LOW ticket priority is MEDIUM | End-to-end escalation |
| E-ESC-02 | `GET /tickets/:id` exposes `isOverdue: true` on escalated CRITICAL ticket | API contract |
| E-ESC-03 | Manual PATCH priority clears `isOverdue` flag | Override end-to-end |
| E-ESC-04 | Audit log records escalation event | Side-effect logged |

---

## 13. Auto-Assignment

### Unit Tests – `AutoAssignService`

| # | Test Name | What It Verifies |
|---|-----------|-----------------|
| U-AA-01 | Ticket without assigneeId triggers auto-assignment | Default path |
| U-AA-02 | Only DEVELOPER role users are candidates | ADMIN excluded |
| U-AA-03 | User with fewest non-DONE tickets is selected | Workload comparator |
| U-AA-04 | Tie-broken by earliest `createdAt` (oldest registration) | Tie-break rule |
| U-AA-05 | If no DEVELOPER exists in project, `assigneeId` remains null | No-op graceful |
| U-AA-06 | Ticket with explicit `assigneeId` is not auto-assigned | Override respected |
| U-AA-07 | Auto-assignment is not triggered on ticket `PATCH` | Update exclusion |
| U-AA-08 | Audit log entry created with `actor = SYSTEM, action = AUTO_ASSIGN` | Log side-effect |

### E2E Tests

| # | Test Name | Endpoint | Expected Status |
|---|-----------|----------|----------------|
| E-AA-01 | Create ticket without assigneeId; response has a valid assigneeId | `POST /tickets` | 200, `assigneeId != null` |
| E-AA-02 | Create ticket without assigneeId when no DEVELOPER exists; `assigneeId` is null | `POST /tickets` | 200, `assigneeId == null` |
| E-AA-03 | Audit log has AUTO_ASSIGN entry after auto-assignment | `GET /audit-logs` | Entry with `actor=SYSTEM` |
| E-AA-04 | Least-loaded DEVELOPER is picked when two exist with different workloads | `POST /tickets` (multiple) | Lower workload user assigned |

---

## 14. Workload API

| # | Test Name | Endpoint | Expected Status |
|---|-----------|----------|----------------|
| E-WL-01 | Get workload returns all DEVELOPERs in project sorted by `openTicketCount` ascending | `GET /projects/:id/workload` | 200 + sorted array |
| E-WL-02 | Completed (DONE) tickets are NOT counted in workload | `GET /projects/:id/workload` | DONE tickets excluded |
| E-WL-03 | ADMIN users are excluded from workload list | `GET /projects/:id/workload` | Only DEVELOPERs |
| E-WL-04 | Project with no users returns empty workload array | `GET /projects/:id/workload` | 200 + `[]` |
| E-WL-05 | Non-existent projectId returns 404 | `GET /projects/:id/workload` | 404 |

---

## 15. Concurrency Guards

> These tests validate the optimistic/pessimistic locking semantics required for ticket and comment simultaneous updates.

### Unit Tests

| # | Test Name | What It Verifies |
|---|-----------|-----------------|
| U-CONC-01 | Ticket update acquires a lock before mutation | Lock acquired on write |
| U-CONC-02 | Second concurrent ticket update request receives 409 Conflict while lock is held | Conflict returned |
| U-CONC-03 | Comment update acquires a lock before mutation | Lock acquired on write |
| U-CONC-04 | Second concurrent comment update request receives 409 Conflict while lock is held | Conflict returned |
| U-CONC-05 | Lock is released after update completes (subsequent update succeeds) | Lock release |

### E2E / Integration Tests

| # | Test Name | Expected Status |
|---|-----------|----------------|
| E-CONC-01 | Two simultaneous PATCH /tickets/:id requests: first succeeds (200), second gets 409 | 200 + 409 |
| E-CONC-02 | Two simultaneous PATCH /comments/:id requests: first succeeds (200), second gets 409 | 200 + 409 |

---

## 16. Cross-Cutting: Auth Guard on All Routes

> Every route in the system must require a valid JWT. This suite sweeps all endpoints unauthenticated.

| # | Route | Method | Expected Status Without Token |
|---|-------|--------|-------------------------------|
| E-AUTH-GUARD-01 | `/users` | GET | 401 |
| E-AUTH-GUARD-02 | `/users` | POST | 401 |
| E-AUTH-GUARD-03 | `/users/:id` | GET | 401 |
| E-AUTH-GUARD-04 | `/users/update/:id` | POST | 401 |
| E-AUTH-GUARD-05 | `/users/:id` | DELETE | 401 |
| E-AUTH-GUARD-06 | `/projects` | GET | 401 |
| E-AUTH-GUARD-07 | `/projects` | POST | 401 |
| E-AUTH-GUARD-08 | `/projects/:id` | GET | 401 |
| E-AUTH-GUARD-09 | `/projects/:id` | PATCH | 401 |
| E-AUTH-GUARD-10 | `/projects/:id` | DELETE | 401 |
| E-AUTH-GUARD-11 | `/tickets` | GET | 401 |
| E-AUTH-GUARD-12 | `/tickets` | POST | 401 |
| E-AUTH-GUARD-13 | `/tickets/:id` | GET | 401 |
| E-AUTH-GUARD-14 | `/tickets/:id` | PATCH | 401 |
| E-AUTH-GUARD-15 | `/tickets/:id` | DELETE | 401 |
| E-AUTH-GUARD-16 | `/tickets/:id/comments` | GET | 401 |
| E-AUTH-GUARD-17 | `/tickets/:id/comments` | POST | 401 |
| E-AUTH-GUARD-18 | `/audit-logs` | GET | 401 |
| E-AUTH-GUARD-19 | `/tickets/:id/dependencies` | GET | 401 |
| E-AUTH-GUARD-20 | `/tickets/:id/dependencies` | POST | 401 |
| E-AUTH-GUARD-21 | `/tickets/:id/attachments` | POST | 401 |
| E-AUTH-GUARD-22 | `/tickets/export` | GET | 401 |
| E-AUTH-GUARD-23 | `/tickets/import` | POST | 401 |
| E-AUTH-GUARD-24 | `/tickets/deleted` | GET | 401 |
| E-AUTH-GUARD-25 | `/projects/deleted` | GET | 401 |
| E-AUTH-GUARD-26 | `/users/:id/mentions` | GET | 401 |
| E-AUTH-GUARD-27 | `/projects/:id/workload` | GET | 401 |
| E-AUTH-GUARD-28 | `/auth/me` | GET | 401 |

---

## 17. Integration: Redis – JWT Deny-List

> These tests run against the **real Redis container** from `compose.yml`. They cannot be replaced by unit tests because TTL expiry is Redis-native behavior — an in-memory `Map` has no TTL and would never catch expiry bugs.
>
> **Config:** use a dedicated Redis DB index (e.g. `DB 1`) for tests, flushed in `beforeEach`. Run with `npm run test:integration` after `docker compose up -d redis`.

### Unit Tests – `TokenDenyListService` (mocked Redis)

| # | Test Name | What It Verifies |
|---|-----------|-----------------|
| U-REDIS-01 | `revoke()` calls `SET` with correct key and TTL derived from token expiry | Key format and TTL passed correctly to client |
| U-REDIS-02 | `isRevoked()` calls `GET` and returns `true` when key exists | Read path correct |
| U-REDIS-03 | `isRevoked()` returns `false` when key is absent | Miss path correct |
| U-REDIS-04 | TTL is computed as `tokenExp - now` (not a hardcoded constant) | Dynamic TTL logic |

### Integration Tests – real Redis

| # | Test Name | What It Verifies |
|---|-----------|-----------------|
| I-REDIS-01 | Token added to deny-list is immediately rejected on the next request | `SET` write + `GET` read round-trip against real Redis |
| I-REDIS-02 | Deny-list entry expires after TTL; token is accepted again after expiry | Actual Redis TTL expiry — set 1 s TTL, `setTimeout`, re-request |
| I-REDIS-03 | Two different JTIs for the same user are tracked independently | Key isolation — revoke one, the other still works |
| I-REDIS-04 | Fresh Redis instance (after flush) has empty deny-list; valid token passes | Cold-start / flush behavior |
| I-REDIS-05 | Redis connection failure causes `POST /auth/logout` to return 503, not unhandled 500 | Resilience: graceful degradation on connection error |
| I-REDIS-06 | Logout audit log entry is still written even if Redis momentarily fails (if resilience mode is implemented) | Side-effect isolation |

---

## 18. Integration: MinIO – Attachment Object Store

> These tests run against the **real MinIO container** from `compose.yml` (S3-compatible, port 9000). They cannot be replaced by unit tests because MinIO enforces real bucket policies, real MIME-type-agnostic storage, and real network error codes (`NoSuchBucket`, connection refused) that a mock `StorageService` stub will never surface.
>
> **Config:** use a dedicated test bucket (e.g. `issueflow-test`), created in `beforeAll` and deleted in `afterAll`. Run with `npm run test:integration` after `docker compose up -d minio`.

### Unit Tests – `AttachmentsService` (mocked MinIO client)

| # | Test Name | What It Verifies |
|---|-----------|-----------------|
| U-MINIO-01 | `upload()` calls `putObject` with correct bucket, key, content-type, and size | Client called with right arguments |
| U-MINIO-02 | `upload()` rejects file > 10 MB before calling `putObject` | Guard fires; client never touched |
| U-MINIO-03 | `upload()` rejects disallowed MIME type before calling `putObject` | Guard fires; client never touched |
| U-MINIO-04 | `delete()` calls `removeObject` with correct bucket and key | Deletion path correct |
| U-MINIO-05 | `upload()` propagates MinIO client error as 503 | Error mapping correct |

### Integration Tests – real MinIO

| # | Test Name | What It Verifies |
|---|-----------|-----------------|
| I-MINIO-01 | App startup creates the target bucket if it does not exist | Bootstrap / `onModuleInit` bucket check |
| I-MINIO-02 | Uploading a valid PNG lands as an object in the MinIO bucket | `putObject` round-trip confirmed via `statObject` |
| I-MINIO-03 | Uploading a valid PDF lands as an object in the MinIO bucket | Allowed MIME type round-trip |
| I-MINIO-04 | Uploaded object is retrievable by its stored key | `getObject` returns the same bytes |
| I-MINIO-05 | Deleting an attachment removes the object from MinIO | `removeObject` confirmed via `statObject` returning 404 |
| I-MINIO-06 | Uploading a file > 10 MB is rejected at the API layer; no object is created in MinIO | Guard verified by checking bucket stays empty |
| I-MINIO-07 | Uploading a disallowed MIME type (e.g. `application/zip`) is rejected; no object created | Guard verified by checking bucket stays empty |
| I-MINIO-08 | Uploading to a non-existent ticket returns 404; no object is created in MinIO | Ticket-existence guard fires before storage |
| I-MINIO-09 | MinIO connection failure causes `POST /tickets/:id/attachments` to return 503, not an unhandled crash | Resilience: graceful error on storage unavailability |
| I-MINIO-10 | Object key follows expected naming convention (e.g. `tickets/{ticketId}/{uuid}.{ext}`) | Key schema enforced |

---

## Summary Count

| Domain | Unit Tests | Integration Tests | E2E Tests | Total |
|--------|-----------|------------------|-----------|-------|
| Authentication | 6 | — | 8 | **14** |
| User Management | 7 | — | 15 | **22** |
| Project Management | 5 | — | 10 | **15** |
| Ticket Management | 13 | — | 17 | **30** |
| Comment Management | 6 | — | 7 | **13** |
| Audit Log | 7 | — | 7 | **14** |
| Ticket Dependencies | 8 | — | 7 | **15** |
| Attachments | 9 | — | 6 | **15** |
| Export & Import | 11 | — | 5 | **16** |
| Soft Delete & Restore | 5 | — | 8 | **13** |
| Mentions | 8 | — | 6 | **14** |
| Auto-Escalation | 10 | — | 4 | **14** |
| Auto-Assignment | 8 | — | 4 | **12** |
| Workload API | 0 | — | 5 | **5** |
| Concurrency Guards | 5 | — | 2 | **7** |
| Auth Guard Sweep | 0 | — | 28 | **28** |
| Redis – JWT Deny-List | 4 | 6 | — | **10** |
| MinIO – Attachments | 5 | 10 | — | **15** |
| **TOTAL** | **116** | **16** | **139** | **271** |

---

## Implementation Notes

**Test file structure (NestJS convention):**
```
src/
  auth/         auth.service.spec.ts
  users/        users.service.spec.ts
  projects/     projects.service.spec.ts
  tickets/      tickets.service.spec.ts
  comments/     comments.service.spec.ts
  audit/        audit.service.spec.ts
  dependencies/ dependencies.service.spec.ts
  attachments/  attachments.service.spec.ts
  export/       export-import.service.spec.ts
  mentions/     mentions.service.spec.ts
  scheduler/    escalation.service.spec.ts
  auto-assign/  auto-assign.service.spec.ts
  deny-list/    token-deny-list.service.spec.ts   ← unit (mocked Redis)
test/
  integration/
    redis-deny-list.integration-spec.ts           ← real Redis container
    minio-attachments.integration-spec.ts         ← real MinIO container
  auth.e2e-spec.ts
  users.e2e-spec.ts
  projects.e2e-spec.ts
  tickets.e2e-spec.ts
  comments.e2e-spec.ts
  audit.e2e-spec.ts
  dependencies.e2e-spec.ts
  attachments.e2e-spec.ts
  export-import.e2e-spec.ts
  soft-delete.e2e-spec.ts
  mentions.e2e-spec.ts
  escalation.e2e-spec.ts
  auto-assign.e2e-spec.ts
  workload.e2e-spec.ts
  concurrency.e2e-spec.ts
  auth-guard.e2e-spec.ts
```

**Key tooling choices:**
- Use `@nestjs/testing` with TypeORM `synchronize: true` against a test Postgres container for E2E tests — keeps them isolated and fast.
- Use `jest.useFakeTimers()` in escalation scheduler tests to simulate time travel without waiting for real clock ticks.
- Use `Promise.all()` with two simultaneous `supertest` requests for concurrency tests.
- Seed a known user (ADMIN + DEVELOPER) in `beforeAll` blocks for auth-dependent suites.
- **Integration tests** use a separate Jest config (`jest.integration.config.ts`) with `testTimeout: 30000` and no mocking of Redis or MinIO clients. Run them after `docker compose up -d redis minio` and add `npm run test:integration` as a separate CI step so they don't slow down the unit test feedback loop.
- For Redis integration tests, use DB index 1 (`redis://localhost:6379/1`) and call `redis.flushdb()` in `beforeEach` for isolation.
- For MinIO integration tests, create a dedicated `issueflow-test` bucket in `beforeAll` and delete all objects + the bucket in `afterAll` to leave no residue.
