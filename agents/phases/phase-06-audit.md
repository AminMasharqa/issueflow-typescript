# Phase 06 – Audit Log

## Context
Tests for `AuditLogService` (unit) and the `/audit-logs` HTTP endpoints (e2e).
This phase covers section 6 of TESTS.md.

## Prerequisites
- Application running (npm run start:dev or test app module)
- Docker: postgres container up
- Seed helpers available (`test/SeedHelpers.ts`)
- Write operations (create ticket, update ticket, delete project) must be performed in `beforeAll` to seed audit entries before the read tests run.

## Output Files
- `src/audit-log/audit-log.service.spec.ts`   ← unit tests
- `test/audit.e2e-spec.ts`                    ← e2e tests

## Tests to Implement

### Unit Tests (file: `src/audit-log/audit-log.service.spec.ts`)

| ID | Test Name | Done |
|----|-----------|------|
| U-AUDIT-01 | `log()` persists entry with correct actor, action, entity, entityId | [ ] |
| U-AUDIT-02 | Auto-assignment creates entry with `actor = SYSTEM` | [ ] |
| U-AUDIT-03 | `findAll()` returns all logs in descending timestamp order | [ ] |
| U-AUDIT-04 | `findAll({ action })` filters correctly | [ ] |
| U-AUDIT-05 | `findAll({ entityType })` filters correctly | [ ] |
| U-AUDIT-06 | `findAll({ entityId })` filters correctly | [ ] |
| U-AUDIT-07 | Log is NOT created for read-only operations (GET) | [ ] |

### E2E Tests (file: `test/audit.e2e-spec.ts`)

| ID | Test Name | Done |
|----|-----------|------|
| E-AUDIT-01 | Creating a ticket writes an audit log entry | [ ] |
| E-AUDIT-02 | Updating a ticket writes an audit log entry | [ ] |
| E-AUDIT-03 | Deleting a project writes an audit log entry | [ ] |
| E-AUDIT-04 | Filter logs by action | [ ] |
| E-AUDIT-05 | Filter logs by entityType | [ ] |
| E-AUDIT-06 | Logs are immutable (no PUT/DELETE on audit-logs) | [ ] |
| E-AUDIT-07 | Unauthenticated request returns 401 | [ ] |

## Agent Checklist (complete in order)
- [ ] Read MASTER.md
- [ ] Read this file
- [ ] Read TESTS.md section 6 for full contract detail
- [ ] Implement unit tests → run `npm run test audit` → all green
- [ ] Implement e2e tests → run `npm run test:e2e audit` → all green
- [ ] Update STATUS.md row for Phase 06
- [ ] Commit: "test(phase-06): audit log — N tests passing"
- [ ] Output session summary

## Known Gotchas for This Phase
- `AuditLogService.log()` is called by other services (TicketsService, UsersService, etc.) — mock those callers in unit tests rather than importing them directly.
- `actor` is a nullable string: it is `null` for system-generated entries and a user UUID for user-initiated ones. In U-AUDIT-02, the auto-assignment entry must have `actor = 'SYSTEM'` (string), not `null`.
- `findAll()` ordering is descending by `createdAt` — insert two entries at different timestamps in unit tests and assert their order.
- For the filter tests (U-AUDIT-04/05/06), use `Repository.findBy()` or `Repository.find({ where: ... })` and verify only matching entries are returned.
- U-AUDIT-07: audit logging must be absent for service methods that only read data (e.g., `findOne`, `findAll`) — mock the repository `save` and assert it is NOT called.
- E-AUDIT-06: The audit-logs resource should have no DELETE or PUT routes. Assert the response is 404 or 405; either is acceptable.
- E-AUDIT-01/02/03 depend on side-effects from write operations in `beforeAll` — do not assume entries exist from prior test runs; always perform the triggering action in the same test suite's setup.
