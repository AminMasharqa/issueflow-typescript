# Phase 03 – Project Management

## Context
Tests for `ProjectsService` (unit) and the `/projects` HTTP endpoints (e2e).
This phase covers section 3 of TESTS.md.

## Prerequisites
- Application running (npm run start:dev or test app module)
- Docker: postgres container up
- Seed helpers available (`test/SeedHelpers.ts`)
- Phase 02 passing (ADMIN user seeding via SeedHelpers)

## Output Files
- `src/projects/projects.service.spec.ts`   ← unit tests
- `test/projects.e2e-spec.ts`               ← e2e tests

## Tests to Implement

### Unit Tests (file: `src/projects/projects.service.spec.ts`)

| ID | Test Name | Done |
|----|-----------|------|
| U-PROJ-01 | `create()` stores name, description, ownerId | [ ] |
| U-PROJ-02 | `create()` throws NotFoundException if ownerId does not exist | [ ] |
| U-PROJ-03 | `findOne()` throws NotFoundException for missing project | [ ] |
| U-PROJ-04 | `update()` only patches provided fields | [ ] |
| U-PROJ-05 | `softDelete()` sets `deletedAt` and hides project from `findAll()` | [ ] |

### E2E Tests (file: `test/projects.e2e-spec.ts`)

| ID | Test Name | Done |
|----|-----------|------|
| E-PROJ-01 | Create project with valid payload | [ ] |
| E-PROJ-02 | Create project with missing `name` returns 400 | [ ] |
| E-PROJ-03 | Create project with non-existent ownerId returns 404/400 | [ ] |
| E-PROJ-04 | Get all projects excludes soft-deleted ones | [ ] |
| E-PROJ-05 | Get project by ID | [ ] |
| E-PROJ-06 | Get soft-deleted project by ID returns 404 | [ ] |
| E-PROJ-07 | Update project name and description | [ ] |
| E-PROJ-08 | Update non-existent project returns 404 | [ ] |
| E-PROJ-09 | Soft-delete project removes it from GET /projects | [ ] |
| E-PROJ-10 | All /projects routes require JWT | [ ] |

## Agent Checklist (complete in order)
- [ ] Read MASTER.md
- [ ] Read this file
- [ ] Read TESTS.md section 3 for full contract detail
- [ ] Implement unit tests → run `npm run test projects` → all green
- [ ] Implement e2e tests → run `npm run test:e2e projects` → all green
- [ ] Update STATUS.md row for Phase 03
- [ ] Commit: "test(phase-03): project management — N tests passing"
- [ ] Output session summary

## Known Gotchas for This Phase
- `GET /projects` filters out soft-deleted records — `deletedAt IS NULL` is the default query scope. Confirm the service uses this filter before writing E-PROJ-04.
- `GET /projects/:id` on a soft-deleted project must return 404, not the deleted record (E-PROJ-06).
- For unit tests, mock both the `ProjectsRepository` and `UsersRepository` (needed to validate ownerId existence in U-PROJ-02).
- `softDelete()` sets `deletedAt` but does NOT remove the row — use a raw repository query in unit tests to confirm the field is set.
- E-PROJ-03: the expected status may be 404 (NotFoundException) or 400 depending on whether the service or a validation pipe catches the invalid ownerId first — check the actual controller/service behavior and assert whichever status the app returns.
- For E-PROJ-10, test unauthenticated access for all three verbs: GET, POST, PATCH, DELETE.
