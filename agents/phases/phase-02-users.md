# Phase 02 – User Management

## Context
Tests for `UsersService` (unit) and the `/users` HTTP endpoints (e2e).
This phase covers section 2 of TESTS.md.

## Status: ✅ DONE — 2026-05-24 — 22 tests passing

## Prerequisites
- Application running (npm run start:dev or test app module)
- Docker: postgres container up
- Seed helpers available (`test/SeedHelpers.ts`)

## Output Files
- `src/users/users.service.spec.ts`   ← unit tests
- `test/users.e2e-spec.ts`            ← e2e tests

## Tests to Implement

### Unit Tests (file: `src/users/users.service.spec.ts`)

| ID | Test Name | Done |
|----|-----------|------|
| U-USER-01 | `create()` persists user with hashed password | [x] |
| U-USER-02 | `create()` throws ConflictException for duplicate username | [x] |
| U-USER-03 | `create()` throws ConflictException for duplicate email | [x] |
| U-USER-04 | `create()` rejects invalid role | [x] |
| U-USER-05 | `findOne()` throws NotFoundException for missing id | [x] |
| U-USER-06 | `update()` patches only provided fields | [x] |
| U-USER-07 | `remove()` deletes the user record | [x] |

### E2E Tests (file: `test/users.e2e-spec.ts`)

| ID | Test Name | Done |
|----|-----------|------|
| E-USER-01 | Create user with all valid fields | [x] |
| E-USER-02 | Create user with missing `username` returns 400 | [x] |
| E-USER-03 | Create user with missing `email` returns 400 | [x] |
| E-USER-04 | Create user with invalid email format returns 400 | [x] |
| E-USER-05 | Create user with role `SUPERUSER` (invalid) returns 400 | [x] |
| E-USER-06 | Create duplicate username returns 409 | [x] |
| E-USER-07 | Get all users returns array | [x] |
| E-USER-08 | Get user by valid ID | [x] |
| E-USER-09 | Get user by non-existent ID returns 404 | [x] |
| E-USER-10 | Update user fullName and role | [x] |
| E-USER-11 | Update user with invalid role returns 400 | [x] |
| E-USER-12 | Update non-existent user returns 404 | [x] |
| E-USER-13 | Delete existing user returns 200 | [x] |
| E-USER-14 | Delete non-existent user returns 404 | [x] |
| E-USER-15 | All /users routes require JWT (unauthenticated → 401) | [x] |

## Agent Checklist (complete in order)
- [x] Read MASTER.md
- [x] Read this file
- [x] Read TESTS.md section 2 for full contract detail
- [x] Implement unit tests → run `npm run test users` → all green
- [x] Implement e2e tests → run `npm run test:e2e users` → all green
- [x] Update STATUS.md row for Phase 02
- [x] Commit: "test(phase-02): user management — 22 tests passing"
- [x] Output session summary

## Known Gotchas for This Phase
- `POST /users` requires a valid JWT — use `createAdminUser()` from SeedHelpers in `beforeAll` to obtain an admin token before any e2e calls.
- The `password` field must be excluded from all responses (`@Exclude()` via ClassSerializerInterceptor) — assert `res.body.password === undefined` in every read test.
- For unit tests, mock the `UsersRepository` and `AuditLogService` — do not spin up a real DB connection.
- `update()` only allows `fullName` and `role` changes; other fields should be silently ignored. Check the partial-update contract carefully in U-USER-06.
- `remove()` is a hard delete (not soft delete). Verify with a follow-up `findOne()` that throws NotFoundException.
- The update endpoint is `POST /users/update/:id`, not `PATCH /users/:id` — check the actual controller routing before writing e2e tests.
- For E-USER-15, hit every verb (GET, POST, DELETE) without a token and assert 401 for each.
