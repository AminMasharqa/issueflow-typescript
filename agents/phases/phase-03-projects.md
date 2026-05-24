# Phase 03 – Project Management

## Context
Tests for `ProjectsService` (unit) and the `/projects` HTTP endpoints (e2e).
This phase covers section 3 of TESTS.md.

## Status: ✅ DONE — 2026-05-24 — 15 tests passing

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
| U-PROJ-01 | `create()` stores name, description, ownerId | [x] |
| U-PROJ-02 | `create()` throws NotFoundException if ownerId does not exist | [x] |
| U-PROJ-03 | `findOne()` throws NotFoundException for missing project | [x] |
| U-PROJ-04 | `update()` only patches provided fields | [x] |
| U-PROJ-05 | `softDelete()` sets `deletedAt` and hides project from `findAll()` | [x] |

### E2E Tests (file: `test/projects.e2e-spec.ts`)

| ID | Test Name | Done |
|----|-----------|------|
| E-PROJ-01 | Create project with valid payload | [x] |
| E-PROJ-02 | Create project with missing `name` returns 400 | [x] |
| E-PROJ-03 | Create project with non-existent ownerId returns 404 | [x] |
| E-PROJ-04 | Get all projects excludes soft-deleted ones | [x] |
| E-PROJ-05 | Get project by ID | [x] |
| E-PROJ-06 | Get soft-deleted project by ID returns 404 | [x] |
| E-PROJ-07 | Update project name and description | [x] |
| E-PROJ-08 | Update non-existent project returns 404 | [x] |
| E-PROJ-09 | Soft-delete project removes it from GET /projects | [x] |
| E-PROJ-10 | All /projects routes require JWT | [x] |

## Agent Checklist (complete in order)
- [x] Read MASTER.md
- [x] Read this file
- [x] Read TESTS.md section 3 for full contract detail
- [x] Implement unit tests → run `npm run test projects` → all green
- [x] Implement e2e tests → run `npm run test:e2e projects` → all green
- [x] Update STATUS.md row for Phase 03
- [x] Commit: "test(phase-03): project management — 15 tests passing"
- [x] Output session summary

## Code Fix Applied
`ProjectsService.create()` was missing ownerId validation — a non-existent ownerId
would reach the DB and surface as a 500 FK constraint error.
Fix: injected `Repository<User>` and added an explicit `findOne` guard that throws
`NotFoundException` before the insert. `User` was already in the module's `forFeature`.

## Known Gotchas for This Phase
- `GET /projects` filters out soft-deleted records — `deletedAt IS NULL` is the default query scope.
- `GET /projects/:id` on a soft-deleted project must return 404, not the deleted record (E-PROJ-06).
- For unit tests, mock both the `ProjectsRepository` and `UsersRepository`.
- `softDelete()` sets `deletedAt` but does NOT remove the row.
- Non-existent IDs in route params must be valid UUID v4 format (`0000-4000-8xxx`) to pass
  `@IsUUID()` validation and reach the service; all-zero UUIDs like `00000000-0000-0000-0000-...`
  fail UUID v4 validation and return 400 before hitting the service.
