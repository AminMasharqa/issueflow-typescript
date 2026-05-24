# Phase 13 – Auto-Assignment

## Context
Tests for auto-assignment logic (unit) and the auto-assignment behavior on ticket creation (e2e).
This phase covers section 13 of TESTS.md.

## Prerequisites
- Application running (npm run start:dev or test app module)
- Docker: postgres container up
- Seed helpers available (`test/SeedHelpers.ts`)
- Multiple DEVELOPER users with different open ticket counts must be seeded to test workload comparison.

## Output Files
- `src/tickets/auto-assign.service.spec.ts`   ← unit tests
- `test/auto-assign.e2e-spec.ts`              ← e2e tests

## Tests to Implement

### Unit Tests (file: `src/tickets/auto-assign.service.spec.ts`)

| ID | Test Name | Done |
|----|-----------|------|
| U-AA-01 | Ticket without assigneeId triggers auto-assignment | [ ] |
| U-AA-02 | Only DEVELOPER role users are candidates | [ ] |
| U-AA-03 | User with fewest non-DONE tickets is selected | [ ] |
| U-AA-04 | Tie-broken by earliest `createdAt` (oldest registration) | [ ] |
| U-AA-05 | If no DEVELOPER exists in project, `assigneeId` remains null | [ ] |
| U-AA-06 | Ticket with explicit `assigneeId` is not auto-assigned | [ ] |
| U-AA-07 | Auto-assignment is not triggered on ticket `PATCH` | [ ] |
| U-AA-08 | Audit log entry created with `actor = SYSTEM, action = AUTO_ASSIGN` | [ ] |

### E2E Tests (file: `test/auto-assign.e2e-spec.ts`)

| ID | Test Name | Done |
|----|-----------|------|
| E-AA-01 | Create ticket without assigneeId; response has a valid assigneeId | [ ] |
| E-AA-02 | Create ticket without assigneeId when no DEVELOPER exists; `assigneeId` is null | [ ] |
| E-AA-03 | Audit log has AUTO_ASSIGN entry after auto-assignment | [ ] |
| E-AA-04 | Least-loaded DEVELOPER is picked when two exist with different workloads | [ ] |

## Agent Checklist (complete in order)
- [ ] Read MASTER.md
- [ ] Read this file
- [ ] Read TESTS.md section 13 for full contract detail
- [ ] Implement unit tests → run `npm run test auto-assign` → all green
- [ ] Implement e2e tests → run `npm run test:e2e auto-assign` → all green
- [ ] Update STATUS.md row for Phase 13
- [ ] Commit: "test(phase-13): auto-assignment — N tests passing"
- [ ] Output session summary

## Known Gotchas for This Phase
- "Non-DONE tickets" means tickets with `status IN (TODO, IN_PROGRESS, IN_REVIEW)` — DONE tickets must NOT count toward the workload for assignment purposes.
- For U-AA-04 (tie-break), create two DEVELOPER users with equal open ticket counts but different `createdAt` values — the one with the earlier `createdAt` wins.
- U-AA-05: when no DEVELOPER users exist at all, `assigneeId` should remain `null` — not throw an error.
- U-AA-06: supplying an explicit `assigneeId` in the create DTO must bypass the auto-assign logic entirely — mock the auto-assign query to confirm it is never called.
- U-AA-07: a PATCH on an existing ticket must NOT trigger auto-assignment even if `assigneeId` is null on the ticket — the trigger is creation-only.
- For E-AA-04, seed two developers via `createDevUser()`, then assign one developer more open tickets via `createTicket()` before testing the next ticket creation — the less-loaded developer must be assigned.
- For E-AA-02, create a project and add only ADMIN users to it, then create a ticket — assert `assigneeId === null`.
- The audit entry for auto-assignment must have `action = 'AUTO_ASSIGN'` and `actor = 'SYSTEM'` — check the exact strings used in the service.
