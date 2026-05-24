# Phase 01 – Authentication

## Context
Tests for the JWT login/logout/me flow and the Redis-backed deny-list.
This phase covers section 1 of TESTS.md.

## Status: ✅ DONE — 2026-05-24 — 16 tests passing

## Prerequisites
- Application running (npm run start:dev or test app module)
- Docker: postgres + redis containers up
- Seed helpers available (see MASTER.md)

## Output Files
- src/auth/auth.service.spec.ts        ← unit tests
- test/auth.e2e-spec.ts                ← e2e tests

## Tests to Implement

### Unit Tests (file: src/auth/auth.service.spec.ts)

| ID | Test Name | Done |
|----|-----------|------|
| U-AUTH-01 | login() returns signed JWT for valid credentials | [x] |
| U-AUTH-02 | login() throws UnauthorizedException for wrong password | [x] |
| U-AUTH-03 | login() throws UnauthorizedException for unknown username | [x] |
| U-AUTH-04 | logout() adds token jti to deny-list | [x] |
| U-AUTH-05 | isTokenRevoked() returns true for deny-listed jti | [x] |
| U-AUTH-06 | getMe() returns user profile from JWT sub | [x] |

### E2E Tests (file: test/auth.e2e-spec.ts)

| ID | Test Name | Done |
|----|-----------|------|
| E-AUTH-01 | Login with valid credentials returns JWT | [x] |
| E-AUTH-02 | Login with invalid password is rejected | [x] |
| E-AUTH-03 | Login with non-existent username is rejected | [x] |
| E-AUTH-04 | Login with missing fields returns 400 | [x] |
| E-AUTH-05 | GET /auth/me with valid token returns user profile | [x] |
| E-AUTH-06 | GET /auth/me without token returns 401 | [x] |
| E-AUTH-07 | Logout invalidates token; subsequent GET /auth/me returns 401 | [x] |
| E-AUTH-08 | Using expired JWT returns 401 | [x] |

## Agent Checklist (complete in order)
- [x] Read MASTER.md
- [x] Read this file
- [x] Read TESTS.md section 1 for full contract detail
- [x] Implement unit tests → run `npm run test auth` → all green
- [x] Implement e2e tests → run `npm run test:e2e auth` → all green
- [x] Update STATUS.md row for Phase 01
- [x] Commit: "test(phase-01): authentication — 16 tests passing"
- [x] Output session summary

## Known Gotchas for This Phase
- JWT secret must match the one in the app's ConfigService — read from env,
  don't hardcode a different secret in tests.
- For U-AUTH-04/05, mock the Redis client in unit tests;
  the real Redis round-trip is tested in Phase 17.
- For E-AUTH-07, the deny-list check must happen in the real request cycle —
  don't test it by calling the service method directly.
- For E-AUTH-08, generate an already-expired token by signing with
  `expiresIn: -1` using the same secret.
