# Phase 17 – Integration: Redis – JWT Deny-List

## Context
Unit tests for `TokenDenyListService` (mocked Redis) and integration tests against a real Redis container for JWT deny-list TTL behavior.
This phase covers section 17 of TESTS.md.

## Prerequisites
- Docker: Redis 7 container up (`docker compose up -d redis`)
- Application running for integration tests
- Seed helpers available (`test/SeedHelpers.ts`) for integration tests that need valid JWTs
- A separate Jest config is needed for integration tests: `jest.integration.config.ts` with `testTimeout: 30000`

## Output Files
- `src/auth/token-deny-list.service.spec.ts`                     ← unit tests (mocked Redis)
- `test/integration/redis-deny-list.integration-spec.ts`         ← integration tests (real Redis)

## Tests to Implement

### Unit Tests (file: `src/auth/token-deny-list.service.spec.ts`)

| ID | Test Name | Done |
|----|-----------|------|
| U-REDIS-01 | `revoke()` calls `SET` with correct key and TTL derived from token expiry | [x] |
| U-REDIS-02 | `isRevoked()` calls `GET` and returns `true` when key exists | [x] |
| U-REDIS-03 | `isRevoked()` returns `false` when key is absent | [x] |
| U-REDIS-04 | TTL is computed as `tokenExp - now` (not a hardcoded constant) | [x] |

### Integration Tests (file: `test/integration/redis-deny-list.integration-spec.ts`)

| ID | Test Name | Done |
|----|-----------|------|
| I-REDIS-01 | Token added to deny-list is immediately rejected on the next request | [x] |
| I-REDIS-02 | Deny-list entry expires after TTL; token is accepted again after expiry | [x] |
| I-REDIS-03 | Two different JTIs for the same user are tracked independently | [x] |
| I-REDIS-04 | Fresh Redis instance (after flush) has empty deny-list; valid token passes | [x] |
| I-REDIS-05 | Redis connection failure causes `POST /auth/logout` to return 503, not unhandled 500 | [x] |
| I-REDIS-06 | Logout audit log entry is still written even if Redis momentarily fails | BLOCKED — no audit log in logout |

## Agent Checklist (complete in order)
- [x] Read MASTER.md
- [x] Read this file
- [x] Read TESTS.md section 17 for full contract detail
- [x] Implement unit tests → run `npm run test token-deny` → all green
- [x] Implement integration tests → run `npm run test:integration` → all green
- [x] Update STATUS.md row for Phase 17
- [x] Commit: "test(phase-17): Redis JWT deny-list — N tests passing"
- [x] Output session summary

## Status: ✅ DONE — 2026-05-24 — 9 tests passing (I-REDIS-06 BLOCKED: no audit log in logout)

## Known Gotchas for This Phase
- Use Redis DB index 1 (`redis://localhost:6379/1`) for integration tests — never DB 0 (production). Call `redis.flushdb()` in `beforeEach` to guarantee a clean state.
- For U-REDIS-01/04, mock the Redis client with `jest.fn()` and assert that the `SET` command receives the exact key (`deny:<jti>`), the value, and the correct `EX` option equal to `tokenExp - Math.floor(Date.now() / 1000)`.
- I-REDIS-02 requires a very short TTL (set `expiresIn: 1` second during the test). After the token is revoked, wait 1.1 s (real time), then assert the token passes again. This is the ONE test that may use `await new Promise(r => setTimeout(r, 1100))`.
- I-REDIS-05: simulate a Redis connection failure by closing the Redis client before making the logout request, then assert the response status is 503.
- I-REDIS-06 may be marked BLOCKED if the application does not implement resilient Redis error handling — document the reason in STATUS.md.
- The JWT key used to sign tokens in tests must match the `JWT_SECRET` in `.env` (or the test environment) — read from `ConfigService`, do not hardcode a different secret.
- Integration tests must NOT run as part of `npm run test` or `npm run test:e2e` — ensure `jest.integration.config.ts` uses a distinct `testRegex` (e.g., `.integration-spec.ts$`).
