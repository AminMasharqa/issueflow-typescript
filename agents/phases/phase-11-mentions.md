# Phase 11 – Mentions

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
| U-MENT-01 | `@username` in comment content is parsed and persisted | [ ] |
| U-MENT-02 | Multiple `@mention`s in one comment are all persisted | [ ] |
| U-MENT-03 | Username matching is case-insensitive (`@JDoe` === `@jdoe`) | [ ] |
| U-MENT-04 | Mentioning a non-existent username is silently skipped (not 400) | [ ] |
| U-MENT-05 | On comment update, removed mentions are deleted | [ ] |
| U-MENT-06 | On comment update, new mentions are added | [ ] |
| U-MENT-07 | `getMentionsByUser()` returns comments newest-first | [ ] |
| U-MENT-08 | `getMentionsByUser()` paginates with `page` and `pageSize` | [ ] |

### E2E Tests (file: `test/mentions.e2e-spec.ts`)

| ID | Test Name | Done |
|----|-----------|------|
| E-MENT-01 | Comment with @username creates mention record | [ ] |
| E-MENT-02 | Comment response includes `mentionedUsers` array | [ ] |
| E-MENT-03 | Get mentions for a user, newest first | [ ] |
| E-MENT-04 | Pagination returns correct page and total | [ ] |
| E-MENT-05 | Updating comment to remove @username removes mention | [ ] |
| E-MENT-06 | Get mentions for user with no mentions returns empty array | [ ] |

## Agent Checklist (complete in order)
- [ ] Read MASTER.md
- [ ] Read this file
- [ ] Read TESTS.md section 11 for full contract detail
- [ ] Implement unit tests → run `npm run test mentions` → all green
- [ ] Implement e2e tests → run `npm run test:e2e mentions` → all green
- [ ] Update STATUS.md row for Phase 11
- [ ] Commit: "test(phase-11): mentions — N tests passing"
- [ ] Output session summary

## Known Gotchas for This Phase
- Mention extraction regex must handle `@username` at the start of a word boundary — do not match email addresses like `user@example.com`.
- U-MENT-03: use `@DEVUSER` (uppercase) in comment content and assert the mention resolves to the lowercase-stored username — the lookup must be case-insensitive.
- U-MENT-04: a comment containing `@ghost` where `ghost` is not in the users table must silently produce zero mention records, not throw an error.
- U-MENT-05/06: update tests require building a "diff" between old and new mention sets — ensure the service deletes the removed mention and inserts the new one, rather than deleting all and re-inserting.
- Pagination response shape must be `{ data: Comment[], total: number, page: number }` — assert all three fields in E-MENT-04.
- For U-MENT-08, create 5+ mention records in the unit test, then call `getMentionsByUser({ page: 2, pageSize: 2 })` and assert only 2 are returned with the correct offset.
- The `GET /users/:userId/mentions` endpoint requires a valid JWT — use the admin token from SeedHelpers.
- E-MENT-06: seed a brand-new developer user who has never been mentioned — assert `data: []` and `total: 0`.
