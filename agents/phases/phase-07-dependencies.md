# Phase 07 – Ticket Dependencies

## Context
Tests for `DependenciesService` (unit) and the `/tickets/:ticketId/dependencies` HTTP endpoints (e2e).
This phase covers section 7 of TESTS.md.

## Status: ✅ DONE — 2026-05-24 — 15 tests passing

## Prerequisites
- Application running (npm run start:dev or test app module)
- Docker: postgres container up
- Seed helpers available (`test/SeedHelpers.ts`)
- Two tickets in the same project must be created in `beforeAll` to act as blocker and blocked.

## Output Files
- `src/dependencies/dependencies.service.spec.ts`   ← unit tests
- `test/dependencies.e2e-spec.ts`                   ← e2e tests

## Tests to Implement

### Unit Tests (file: `src/dependencies/dependencies.service.spec.ts`)

| ID | Test Name | Done |
|----|-----------|------|
| U-DEP-01 | `addDependency()` creates blocker relation between two valid tickets | [x] |
| U-DEP-02 | `addDependency()` throws if either ticketId does not exist | [x] |
| U-DEP-03 | `addDependency()` throws if tickets belong to different projects | [x] |
| U-DEP-04 | `addDependency()` throws if ticket tries to block itself | [x] |
| U-DEP-05 | Ticket with open blockers cannot transition to DONE | [x] |
| U-DEP-06 | Ticket with all blockers DONE can transition to DONE | [x] |
| U-DEP-07 | `removeDependency()` deletes the blocker relation | [x] |
| U-DEP-08 | `listDependencies()` returns all blockers for a ticket | [x] |

### E2E Tests (file: `test/dependencies.e2e-spec.ts`)

| ID | Test Name | Done |
|----|-----------|------|
| E-DEP-01 | Add valid dependency | [x] |
| E-DEP-02 | Add dependency with non-existent blockerTicketId returns 404 | [x] |
| E-DEP-03 | Add dependency across different projects returns 400 | [x] |
| E-DEP-04 | List dependencies for a ticket | [x] |
| E-DEP-05 | Remove a dependency | [x] |
| E-DEP-06 | Try to move ticket to DONE with open blocker returns 400 | [x] |
| E-DEP-07 | Move ticket to DONE after all blockers are DONE succeeds | [x] |

## Agent Checklist (complete in order)
- [x] Read MASTER.md
- [x] Read this file
- [x] Read TESTS.md section 7 for full contract detail
- [x] Implement unit tests → run `npm run test dependencies` → all green
- [x] Implement e2e tests → run `npm run test:e2e dependencies` → all green
- [x] Update STATUS.md row for Phase 07
- [x] Commit: "test(phase-07): ticket dependencies — 15 tests passing"
- [x] Output session summary

## Known Gotchas for This Phase
- U-DEP-05/06: the DONE-transition check lives in `TicketsService.update()`, not in `DependenciesService` itself — call the tickets service method (or mock it) rather than testing the dependency service in isolation for this behavior.
- U-DEP-04: self-reference means `blockedTicketId === blockerTicketId`. Assert a BadRequestException (not a DB constraint error) is thrown.
- U-DEP-03: cross-project detection requires loading the `projectId` of both tickets before inserting — mock the ticket repository to return tickets with different `projectId` values.
- For E-DEP-06, the ticket must first be advanced to IN_REVIEW (not just IN_PROGRESS) before testing the DONE transition, because the status machine requires sequential transitions.
- For E-DEP-07, mark the blocker ticket as DONE first (advance it through IN_PROGRESS → IN_REVIEW → DONE), then attempt the blocked ticket's DONE transition.
- The dependency relation is directional: `blockedTicketId` is blocked BY `blockerTicketId`. Confirm the DTO field name (`blockedBy`, `blockerId`, etc.) matches the actual controller.
- For E-DEP-02, use a random UUID that does not correspond to any ticket — assert 404 Not Found.
