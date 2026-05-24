# Phase 04 – Ticket Management

## Context
Tests for `TicketsService` (unit) and the `/tickets` HTTP endpoints (e2e).
This phase covers section 4 of TESTS.md.

## Prerequisites
- Application running (npm run start:dev or test app module)
- Docker: postgres container up
- Seed helpers available (`test/SeedHelpers.ts`)
- Phase 02 and 03 passing (users and projects must be creatable)

## Output Files
- `src/tickets/tickets.service.spec.ts`   ← unit tests
- `test/tickets.e2e-spec.ts`              ← e2e tests

## Tests to Implement

### Unit Tests (file: `src/tickets/tickets.service.spec.ts`)

| ID | Test Name | Done |
|----|-----------|------|
| U-TICK-01 | `create()` persists all required fields | [ ] |
| U-TICK-02 | `create()` rejects invalid status enum | [ ] |
| U-TICK-03 | `create()` rejects invalid priority enum | [ ] |
| U-TICK-04 | `create()` rejects invalid type enum | [ ] |
| U-TICK-05 | Status transition TODO → IN_PROGRESS is allowed | [ ] |
| U-TICK-06 | Status transition IN_PROGRESS → IN_REVIEW is allowed | [ ] |
| U-TICK-07 | Status transition IN_REVIEW → DONE is allowed | [ ] |
| U-TICK-08 | Status transition IN_PROGRESS → TODO is rejected | [ ] |
| U-TICK-09 | Status transition DONE → IN_REVIEW is rejected | [ ] |
| U-TICK-10 | Updating a DONE ticket throws ForbiddenException | [ ] |
| U-TICK-11 | Ticket with unresolved blockers cannot transition to DONE | [ ] |
| U-TICK-12 | `softDelete()` sets `deletedAt`; ticket absent from `findByProject()` | [ ] |
| U-TICK-13 | `findByProject()` only returns tickets for that projectId | [ ] |

### E2E Tests (file: `test/tickets.e2e-spec.ts`)

| ID | Test Name | Done |
|----|-----------|------|
| E-TICK-01 | Create ticket with all required fields | [ ] |
| E-TICK-02 | Create ticket without assigneeId triggers auto-assignment | [ ] |
| E-TICK-03 | Create ticket with invalid status returns 400 | [ ] |
| E-TICK-04 | Create ticket with invalid priority returns 400 | [ ] |
| E-TICK-05 | Create ticket with invalid type returns 400 | [ ] |
| E-TICK-06 | Create ticket with non-existent projectId returns 404 | [ ] |
| E-TICK-07 | Get tickets by projectId returns only that project's tickets | [ ] |
| E-TICK-08 | Get tickets without projectId returns 400 | [ ] |
| E-TICK-09 | Get ticket by ID | [ ] |
| E-TICK-10 | Get deleted ticket by ID returns 404 | [ ] |
| E-TICK-11 | Update ticket status forward (TODO → IN_PROGRESS) | [ ] |
| E-TICK-12 | Update ticket status backward (IN_PROGRESS → TODO) returns 400 | [ ] |
| E-TICK-13 | Update a DONE ticket returns 403 | [ ] |
| E-TICK-14 | Soft-delete ticket removes it from GET /tickets | [ ] |
| E-TICK-15 | All /tickets routes require JWT | [ ] |
| E-TICK-16 | Ticket response includes `isOverdue` field | [ ] |
| E-TICK-17 | Ticket response includes `dueDate` when set | [ ] |

## Agent Checklist (complete in order)
- [ ] Read MASTER.md
- [ ] Read this file
- [ ] Read TESTS.md section 4 for full contract detail
- [ ] Implement unit tests → run `npm run test tickets` → all green
- [ ] Implement e2e tests → run `npm run test:e2e tickets` → all green
- [ ] Update STATUS.md row for Phase 04
- [ ] Commit: "test(phase-04): ticket management — N tests passing"
- [ ] Output session summary

## Known Gotchas for This Phase
- Status transitions are forward-only: TODO → IN_PROGRESS → IN_REVIEW → DONE. Any backward step must throw BadRequestException (400), not 403.
- Updating a ticket that is already DONE must return 403 ForbiddenException — this is a separate check from the backward-transition guard.
- U-TICK-11 requires mocking the `DependenciesRepository` to return an open blocker; do not couple this test to Phase 07.
- `findByProject()` must scope by both `projectId` and `deletedAt IS NULL` — confirm the service WHERE clause covers both conditions.
- For E-TICK-02, auto-assignment requires at least one DEVELOPER to exist in the system. Use `createDevUser()` from SeedHelpers in `beforeAll`.
- `isOverdue` and `dueDate` are persisted columns — do not compute them in the response DTO; read them from the saved entity.
- For E-TICK-06, a non-existent `projectId` may return 404 (service throws NotFoundException) — verify what the service actually does before asserting the status code.
- `status` in `CreateTicketDto` is optional and defaults to TODO — both E-TICK-01 (explicit status) and the default path should be tested.
