# Phase 12 – Auto-Escalation Scheduler

## Status: ✅ DONE — 2026-05-24 — 14 tests passing

## Context
Tests for `EscalationSchedulerService` (unit) and its end-to-end effects via the tickets API (e2e/integration).
This phase covers section 12 of TESTS.md.

## Prerequisites
- Application running (npm run start:dev or test app module)
- Docker: postgres container up
- Seed helpers available (`test/SeedHelpers.ts`)
- Tickets with past `dueDate` values must be created in tests — use `jest.useFakeTimers()` or insert a ticket with a `dueDate` in the past.

## Output Files
- `src/scheduler/escalation.service.spec.ts`   ← unit tests (10 tests)
- `test/escalation.e2e-spec.ts`                ← e2e / integration tests (4 tests)

## Tests to Implement

### Unit Tests (file: `src/scheduler/escalation.service.spec.ts`)

| ID | Test Name | Done |
|----|-----------|------|
| U-ESC-01 | Overdue ticket with priority LOW is escalated to MEDIUM | [x] |
| U-ESC-02 | Overdue ticket with priority MEDIUM is escalated to HIGH | [x] |
| U-ESC-03 | Overdue ticket with priority HIGH is escalated to CRITICAL | [x] |
| U-ESC-04 | Overdue ticket with priority CRITICAL is NOT escalated further | [x] |
| U-ESC-05 | Overdue CRITICAL ticket has `is_overdue` set to `true` | [x] |
| U-ESC-06 | Escalation does NOT change ticket `status` | [x] |
| U-ESC-07 | Ticket with no `dueDate` is never escalated | [x] |
| U-ESC-08 | Non-overdue ticket is not escalated (dueDate in future) | [x] |
| U-ESC-09 | Manual priority PATCH resets `is_overdue` flag | [x] |
| U-ESC-10 | Running escalation twice on same CRITICAL ticket is idempotent | [x] |

### E2E / Integration Tests (file: `test/escalation.e2e-spec.ts`)

| ID | Test Name | Done |
|----|-----------|------|
| E-ESC-01 | After scheduler runs, overdue LOW ticket priority is MEDIUM | [x] |
| E-ESC-02 | `GET /tickets/:id` exposes `isOverdue: true` on escalated CRITICAL ticket | [x] |
| E-ESC-03 | Manual PATCH priority clears `isOverdue` flag | [x] |
| E-ESC-04 | Audit log records escalation event | [x] |

## Agent Checklist (complete in order)
- [x] Read MASTER.md
- [x] Read this file
- [x] Read TESTS.md section 12 for full contract detail
- [x] Implement unit tests → run `npm run test escalation` → all green
- [x] Implement e2e tests → run `npm run test:e2e escalation` → all green
- [x] Update STATUS.md row for Phase 12
- [x] Commit: "test(phase-12): auto-escalation scheduler — 14 tests passing"
- [x] Output session summary

## Implementation Notes
- The existing `escalation.service.spec.ts` mocked `ticketsRepo.find`, but the service uses
  `createQueryBuilder(...).where(...).andWhere(...).getMany()`. The spec was rewritten to
  use a proper QB chain mock.
- `auditLogService.log` is called with `null` (not `'SYSTEM'`) as the actorId — the service
  resolves `null → AuditActor.SYSTEM` internally.
- E2E tests call `app.get(EscalationService).escalateOverdueTickets()` directly — no cron waiting.
- Tickets are seeded with `dueDate: '2020-01-01T00:00:00.000Z'` to ensure the QB filter picks them up.
