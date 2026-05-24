# Phase 15 – Concurrency Guards

## Context
Tests for optimistic/pessimistic locking semantics on ticket and comment simultaneous updates (unit and e2e/integration).
This phase covers section 15 of TESTS.md.

## Prerequisites
- Application running (npm run start:dev or test app module)
- Docker: postgres container up
- Seed helpers available (`test/SeedHelpers.ts`)
- A ticket and a comment must exist before concurrency tests can run.

## Output Files
- `src/tickets/concurrency.service.spec.ts`   ← unit tests
- `test/concurrency.e2e-spec.ts`              ← e2e / integration tests

## Tests to Implement

### Unit Tests (file: `src/tickets/concurrency.service.spec.ts`)

| ID | Test Name | Done |
|----|-----------|------|
| U-CONC-01 | Ticket update acquires a lock before mutation | [ ] |
| U-CONC-02 | Second concurrent ticket update request receives 409 Conflict while lock is held | [ ] |
| U-CONC-03 | Comment update acquires a lock before mutation | [ ] |
| U-CONC-04 | Second concurrent comment update request receives 409 Conflict while lock is held | [ ] |
| U-CONC-05 | Lock is released after update completes (subsequent update succeeds) | [ ] |

### E2E / Integration Tests (file: `test/concurrency.e2e-spec.ts`)

| ID | Test Name | Done |
|----|-----------|------|
| E-CONC-01 | Two simultaneous PATCH /tickets/:id requests: first succeeds (200), second gets 409 | [ ] |
| E-CONC-02 | Two simultaneous PATCH /comments/:id requests: first succeeds (200), second gets 409 | [ ] |

## Agent Checklist (complete in order)
- [ ] Read MASTER.md
- [ ] Read this file
- [ ] Read TESTS.md section 15 for full contract detail
- [ ] Implement unit tests → run `npm run test concurrency` → all green
- [ ] Implement e2e tests → run `npm run test:e2e concurrency` → all green
- [ ] Update STATUS.md row for Phase 15
- [ ] Commit: "test(phase-15): concurrency guards — N tests passing"
- [ ] Output session summary

## Known Gotchas for This Phase
- Use `Promise.all()` with two simultaneous `supertest` requests for E-CONC-01/02, as recommended in TESTS.md — do not use `setTimeout` staggering.
- The 409 response is only guaranteed when both requests race; due to timing, both might succeed if the lock implementation is absent. If this phase is BLOCKED because locking is not yet implemented, mark it BLOCKED with that reason.
- For unit tests (U-CONC-02/04), simulate the race condition by mocking the lock mechanism to hold the lock on the first call while the second call is attempted — do not rely on real wall-clock concurrency in unit tests.
- U-CONC-05: after the first update completes and releases the lock, immediately call `update()` again and assert it returns 200 — the lock must not remain held.
- The locking mechanism may be implemented with Redis (SETNX), a DB advisory lock, or a TypeORM optimistic lock column — check the service before writing unit test mocks.
- If the concurrency mechanism uses a Redis-backed lock, both the unit tests (mocked) and the e2e tests (real Redis) must be considered — do not skip the e2e test even if the unit test mocks seem sufficient.
- For E-CONC-01, use `Promise.all([request1, request2])` and then assert one resolved to 200 and the other to 409. The order is non-deterministic — check both combinations.
