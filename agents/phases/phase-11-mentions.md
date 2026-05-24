# Phase 11 – Mentions

## Status: ✅ DONE — 2026-05-24 — 20 tests passing

## Context
Tests for `MentionsService` (unit) and the `/users/:userId/mentions` HTTP endpoints (e2e).
This phase covers section 11 of TESTS.md.

## Prerequisites
- Application running (npm run start:dev or test app module)
- Docker: postgres container up
- Seed helpers available (`test/SeedHelpers.ts`)
- At least one DEVELOPER user must exist so their username can be embedded in comment content as a `@mention`.
- A ticket and its comments must be created in `beforeAll`.

## Output Files
- `src/mentions/mentions.service.spec.ts`   ← unit tests
- `test/mentions.e2e-spec.ts`               ← e2e tests

## Tests to Implement

### Unit Tests (file: `src/mentions/mentions.service.spec.ts`)

| ID | Test Name | Done |
|----|-----------|------|
| U-MENT-01 | `@username` in comment content is parsed and persisted | [x] |
| U-MENT-02 | Multiple `@mention`s in one comment are all persisted | [x] |
| U-MENT-03 | Username matching is case-insensitive (`@JDoe` === `@jdoe`) | [x] |
| U-MENT-04 | Mentioning a non-existent username is silently skipped (not 400) | [x] |
| U-MENT-05 | On comment update, removed mentions are deleted | [x] |
| U-MENT-06 | On comment update, new mentions are added | [x] |
| U-MENT-07 | `getMentionsByUser()` returns comments newest-first | [x] |
| U-MENT-08 | `getMentionsByUser()` paginates with `page` and `pageSize` | [x] |

### E2E Tests (file: `test/mentions.e2e-spec.ts`)

| ID | Test Name | Done |
|----|-----------|------|
| E-MENT-01 | Comment with @username creates mention record | [x] |
| E-MENT-02 | Comment response includes `mentionedUsers` array | [x] |
| E-MENT-03 | Get mentions for a user, newest first | [x] |
| E-MENT-04 | Pagination returns correct page and total | [x] |
| E-MENT-05 | Updating comment to remove @username removes mention | [x] |
| E-MENT-06 | Get mentions for user with no mentions returns empty array | [x] |

## Agent Checklist (complete in order)
- [x] Read MASTER.md
- [x] Read this file
- [x] Read TESTS.md section 11 for full contract detail
- [x] Implement unit tests → run `npm run test mentions` → all green
- [x] Implement e2e tests → run `npm run test:e2e mentions` → all green
- [x] Update STATUS.md row for Phase 11
- [x] Commit: "test(phase-11): mentions — N tests passing"
- [x] Output session summary

## Known Gotchas for This Phase
- Mention extraction regex must handle `@username` at the start of a word boundary — do not match email addresses like `user@example.com`.
- U-MENT-03: use `@DEVUSER` (uppercase) in comment content and assert the mention resolves to the lowercase-stored username — the lookup must be case-insensitive.
- U-MENT-04: a comment containing `@ghost` where `ghost` is not in the users table must silently produce zero mention records, not throw an error.
- U-MENT-05/06: update tests require building a "diff" between old and new mention sets — ensure the service deletes the removed mention and inserts the new one, rather than deleting all and re-inserting.
- Pagination response shape must be `{ data: Comment[], total: number, page: number }` — assert all three fields in E-MENT-04.
- For U-MENT-08, create 5+ mention records in the unit test, then call `getMentionsByUser({ page: 2, pageSize: 2 })` and assert only 2 are returned with the correct offset.
- The `GET /users/:userId/mentions` endpoint requires a valid JWT — use the admin token from SeedHelpers.
- E-MENT-06: seed a brand-new developer user who has never been mentioned — assert `data: []` and `total: 0`.
