# Phase 14 – Workload API

## Context
Tests for the `GET /projects/:id/workload` endpoint (e2e only — no dedicated service unit tests).
This phase covers section 14 of TESTS.md.

## Prerequisites
- Application running (npm run start:dev or test app module)
- Docker: postgres container up
- Seed helpers available (`test/SeedHelpers.ts`)
- Multiple DEVELOPER users must be seeded with varying numbers of open tickets to validate sorting.

## Output Files
- `test/workload.e2e-spec.ts`   ← e2e tests

## Tests to Implement

### E2E Tests (file: `test/workload.e2e-spec.ts`)

| ID | Test Name | Done |
|----|-----------|------|
| E-WL-01 | Get workload returns all DEVELOPERs in project sorted by `openTicketCount` ascending | [ ] |
| E-WL-02 | Completed (DONE) tickets are NOT counted in workload | [ ] |
| E-WL-03 | ADMIN users are excluded from workload list | [ ] |
| E-WL-04 | Project with no users returns empty workload array | [ ] |
| E-WL-05 | Non-existent projectId returns 404 | [ ] |

## Agent Checklist (complete in order)
- [ ] Read MASTER.md
- [ ] Read this file
- [ ] Read TESTS.md section 14 for full contract detail
- [ ] Implement e2e tests → run `npm run test:e2e workload` → all green
- [ ] Update STATUS.md row for Phase 14
- [ ] Commit: "test(phase-14): workload API — N tests passing"
- [ ] Output session summary

## Known Gotchas for This Phase
- "Open ticket count" means tickets with `status IN (TODO, IN_PROGRESS, IN_REVIEW)` — DONE tickets must not be counted. Create a DONE ticket in the setup and verify the count excludes it in E-WL-02.
- The response is sorted ascending by `openTicketCount` — create at least two developers with different counts (e.g., 0 and 2) and assert the ordering.
- ADMIN users must be excluded from the workload list even if they are assigned tickets — assert no ADMIN entry appears in the response array.
- For E-WL-04, create a fresh project with `createProject(adminToken)` but assign no developers to it before querying workload — assert `[]`.
- For E-WL-05, use a random UUID as the projectId and assert 404.
- The response shape for each entry is likely `{ userId, username, openTicketCount }` — assert all three fields are present.
- This phase has no unit tests (section 14 of TESTS.md shows 0 unit tests) — only implement the e2e file.
