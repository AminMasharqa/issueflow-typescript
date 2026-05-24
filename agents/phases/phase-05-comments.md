# Phase 05 – Comment Management

## Context
Tests for `CommentsService` (unit) and the `/tickets/:ticketId/comments` HTTP endpoints (e2e).
This phase covers section 5 of TESTS.md.

## Prerequisites
- Application running (npm run start:dev or test app module)
- Docker: postgres container up
- Seed helpers available (`test/SeedHelpers.ts`)
- A ticket must exist before comments can be added — use `createAdminUser()`, `createProject()`, and `createTicket()` in `beforeAll`.

## Output Files
- `src/comments/comments.service.spec.ts`   ← unit tests
- `test/comments.e2e-spec.ts`               ← e2e tests

## Tests to Implement

### Unit Tests (file: `src/comments/comments.service.spec.ts`)

| ID | Test Name | Done |
|----|-----------|------|
| U-COMM-01 | `create()` links comment to ticket and authorId | [ ] |
| U-COMM-02 | `create()` throws NotFoundException if ticketId is invalid | [ ] |
| U-COMM-03 | `update()` replaces comment content | [ ] |
| U-COMM-04 | `update()` re-evaluates `@mention` list on content change | [ ] |
| U-COMM-05 | `delete()` removes comment | [ ] |
| U-COMM-06 | `findByTicket()` returns newest-first order | [ ] |

### E2E Tests (file: `test/comments.e2e-spec.ts`)

| ID | Test Name | Done |
|----|-----------|------|
| E-COMM-01 | Add comment to valid ticket | [ ] |
| E-COMM-02 | Add comment to non-existent ticket returns 404 | [ ] |
| E-COMM-03 | Add comment with empty content returns 400 | [ ] |
| E-COMM-04 | Get all comments for a ticket | [ ] |
| E-COMM-05 | Update comment content | [ ] |
| E-COMM-06 | Delete comment | [ ] |
| E-COMM-07 | Comment response includes `mentionedUsers` array | [ ] |

## Agent Checklist (complete in order)
- [ ] Read MASTER.md
- [ ] Read this file
- [ ] Read TESTS.md section 5 for full contract detail
- [ ] Implement unit tests → run `npm run test comments` → all green
- [ ] Implement e2e tests → run `npm run test:e2e comments` → all green
- [ ] Update STATUS.md row for Phase 05
- [ ] Commit: "test(phase-05): comment management — N tests passing"
- [ ] Output session summary

## Known Gotchas for This Phase
- The `mentionedUsers` array must always be present in comment responses (even as `[]`), not only when mentions exist — assert this on every read test.
- `findByTicket()` ordering is newest-first (ORDER BY `createdAt DESC`) — create two comments in unit tests with different timestamps to verify.
- For U-COMM-04, the `@mention` re-evaluation is part of the update path — mock the MentionsService or the repository depending on how the service is wired.
- The comment update endpoint may be `PATCH /tickets/:ticketId/comments/:commentId` — confirm the actual route before writing e2e tests.
- For E-COMM-03, an empty string `""` for `content` should fail validation (400); confirm the DTO uses `@IsNotEmpty()`.
- `delete()` is a hard delete, not soft — confirm no `deletedAt` column exists on the `Comment` entity.
- In e2e `beforeAll`, store the `commentId` from E-COMM-01 so that E-COMM-05 and E-COMM-06 can reuse the same record without race conditions.
