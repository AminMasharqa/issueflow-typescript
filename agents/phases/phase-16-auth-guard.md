# Phase 16 – Cross-Cutting: Auth Guard on All Routes

## Context
A sweep test that verifies every route in the system returns 401 when no JWT is provided.
This phase covers section 16 of TESTS.md.

## Prerequisites
- Application running (npm run start:dev or test app module)
- Docker: postgres container up
- No specific seeding required — all requests are unauthenticated.
- A valid `projectId`, `ticketId`, and `userId` placeholder must exist for parameterised routes — seed one of each in `beforeAll` using SeedHelpers so the guard is exercised (not a 404 short-circuit).

## Output Files
- `test/auth-guard.e2e-spec.ts`   ← e2e tests

## Tests to Implement

### E2E Tests (file: `test/auth-guard.e2e-spec.ts`)

| ID | Route | Method | Done |
|----|-------|--------|------|
| E-AUTH-GUARD-01 | `/users` | GET | [x] |
| E-AUTH-GUARD-02 | `/users` | POST | [x] |
| E-AUTH-GUARD-03 | `/users/:id` | GET | [x] |
| E-AUTH-GUARD-04 | `/users/update/:id` | POST | [x] |
| E-AUTH-GUARD-05 | `/users/:id` | DELETE | [x] |
| E-AUTH-GUARD-06 | `/projects` | GET | [x] |
| E-AUTH-GUARD-07 | `/projects` | POST | [x] |
| E-AUTH-GUARD-08 | `/projects/:id` | GET | [x] |
| E-AUTH-GUARD-09 | `/projects/:id` | PATCH | [x] |
| E-AUTH-GUARD-10 | `/projects/:id` | DELETE | [x] |
| E-AUTH-GUARD-11 | `/tickets` | GET | [x] |
| E-AUTH-GUARD-12 | `/tickets` | POST | [x] |
| E-AUTH-GUARD-13 | `/tickets/:id` | GET | [x] |
| E-AUTH-GUARD-14 | `/tickets/:id` | PATCH | [x] |
| E-AUTH-GUARD-15 | `/tickets/:id` | DELETE | [x] |
| E-AUTH-GUARD-16 | `/tickets/:id/comments` | GET | [x] |
| E-AUTH-GUARD-17 | `/tickets/:id/comments` | POST | [x] |
| E-AUTH-GUARD-18 | `/audit-logs` | GET | [x] |
| E-AUTH-GUARD-19 | `/tickets/:id/dependencies` | GET | [x] |
| E-AUTH-GUARD-20 | `/tickets/:id/dependencies` | POST | [x] |
| E-AUTH-GUARD-21 | `/tickets/:id/attachments` | POST | [x] |
| E-AUTH-GUARD-22 | `/tickets/export` | GET | [x] |
| E-AUTH-GUARD-23 | `/tickets/import` | POST | [x] |
| E-AUTH-GUARD-24 | `/tickets/deleted` | GET | [x] |
| E-AUTH-GUARD-25 | `/projects/deleted` | GET | [x] |
| E-AUTH-GUARD-26 | `/users/:id/mentions` | GET | [x] |
| E-AUTH-GUARD-27 | `/projects/:id/workload` | GET | [x] |
| E-AUTH-GUARD-28 | `/auth/me` | GET | [x] |

## Agent Checklist (complete in order)
- [x] Read MASTER.md
- [x] Read this file
- [x] Read TESTS.md section 16 for full contract detail
- [x] Implement e2e tests → run `npm run test:e2e auth-guard` → all green
- [x] Update STATUS.md row for Phase 16
- [x] Commit: "test(phase-16): auth guard sweep — N tests passing"
- [x] Output session summary

## Status: ✅ DONE — 2026-05-24 — 28 tests passing

## Known Gotchas for This Phase
- Parameterised routes (e.g., `/users/:id`) must use real IDs seeded in `beforeAll` so the auth guard fires before a 404 — if you use a random UUID for an unprotected route, the 404 short-circuit may mask a missing guard.
- For routes with a URL segment that conflicts with a static route (e.g., `/tickets/export` vs `/tickets/:id`), confirm the static route is registered first in the controller.
- `POST /tickets/import` requires a multipart/form-data body — send an empty `.attach('file', Buffer.from(''), 'test.csv')` payload to ensure the guard is evaluated before the body parser short-circuits.
- This phase has NO unit tests — it is e2e-only and does not test any service logic.
- The `Authorization` header must be completely absent (not an invalid value) — some guards distinguish between missing and malformed tokens; the test contract expects 401 for both.
- Use a loop or helper function to avoid duplicating 28 near-identical `it()` blocks — build a route table and `it.each()` over it, or write a shared `expectUnauthorized(method, path)` helper inside the test file.
