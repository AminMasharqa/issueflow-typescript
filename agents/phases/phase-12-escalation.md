# Phase 12 – Auto-Escalation Scheduler

## Context
Tests for `EscalationSchedulerService` (unit) and its end-to-end effects via the tickets API (e2e/integration).
This phase covers section 12 of TESTS.md.

## Prerequisites
- Application running (npm run start:dev or test app module)
- Docker: postgres container up
- Seed helpers available (`test/SeedHelpers.ts`)
- Tickets with past `dueDate` values must be created in tests — use `jest.useFakeTimers()` or insert a ticket with a `dueDate` in the past.

## Output Files
- `src/tickets/escalation.service.spec.ts`   ← unit tests
- `test/escalation.e2e-spec.ts`              ← e2e / integration tests

## Tests to Implement

### Unit Tests (file: `src/tickets/escalation.service.spec.ts`)

| ID | Test Name | Done |
|----|-----------|------|
| U-ESC-01 | Overdue ticket with priority LOW is escalated to MEDIUM | [ ] |
| U-ESC-02 | Overdue ticket with priority MEDIUM is escalated to HIGH | [ ] |
| U-ESC-03 | Overdue ticket with priority HIGH is escalated to CRITICAL | [ ] |
| U-ESC-04 | Overdue ticket with priority CRITICAL is NOT escalated further | [ ] |
| U-ESC-05 | Overdue CRITICAL ticket has `is_overdue` set to `true` | [ ] |
| U-ESC-06 | Escalation does NOT change ticket `status` | [ ] |
| U-ESC-07 | Ticket with no `dueDate` is never escalated | [ ] |
| U-ESC-08 | Non-overdue ticket is not escalated (dueDate in future) | [ ] |
| U-ESC-09 | Manual priority PATCH resets `is_overdue` flag | [ ] |
| U-ESC-10 | Running escalation twice on same CRITICAL ticket is idempotent | [ ] |

### E2E / Integration Tests (file: `test/escalation.e2e-spec.ts`)

| ID | Test Name | Done |
|----|-----------|------|
| E-ESC-01 | After scheduler runs, overdue LOW ticket priority is MEDIUM | [ ] |
| E-ESC-02 | `GET /tickets/:id` exposes `isOverdue: true` on escalated CRITICAL ticket | [ ] |
| E-ESC-03 | Manual PATCH priority clears `isOverdue` flag | [ ] |
| E-ESC-04 | Audit log records escalation event | [ ] |

## Agent Checklist (complete in order)
- [ ] Read MASTER.md
- [ ] Read this file
- [ ] Read TESTS.md section 12 for full contract detail
- [ ] Implement unit tests → run `npm run test escalation` → all green
- [ ] Implement e2e tests → run `npm run test:e2e escalation` → all green
- [ ] Update STATUS.md row for Phase 12
- [ ] Commit: "test(phase-12): auto-escalation scheduler — N tests passing"
- [ ] Output session summary

## Known Gotchas for This Phase
- Use `jest.useFakeTimers()` + `jest.setSystemTime()` to simulate a future "now" that makes a ticket overdue without waiting for real wall-clock time.
- The escalation scheduler is typically a `@Cron()`-decorated method — in unit tests, call the method directly rather than relying on the scheduler to fire.
- U-ESC-04/U-ESC-10: CRITICAL is the ceiling — a CRITICAL overdue ticket must have `isOverdue = true` but its priority must remain CRITICAL after a second run.
- U-ESC-09: a manual `PATCH /tickets/:id` that changes `priority` must reset `isOverdue` to `false` — confirm the `update()` method in TicketsService has this side-effect.
- U-ESC-06: assert that `ticket.status` is unchanged after escalation (escalation only touches `priority` and `isOverdue`).
- For E2E tests, triggering the scheduler requires calling the scheduled method directly via `app.get(EscalationService).runEscalation()` (or equivalent) rather than waiting for the cron interval.
- E-ESC-04: the audit log entry for escalation should have `action = 'ESCALATE_TICKET'` (or similar) and `actor = 'SYSTEM'` — check what action string the service uses.
- Do NOT use real timer waits in e2e tests — always invoke the escalation method directly.
