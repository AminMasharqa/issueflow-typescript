# Phase 10 – Soft Delete & Restore

## Context
Tests for soft-delete and restore behavior (unit) and the dedicated soft-delete/restore HTTP endpoints (e2e).
This phase covers section 10 of TESTS.md.

## Prerequisites
- Application running (npm run start:dev or test app module)
- Docker: postgres container up
- Seed helpers available (`test/SeedHelpers.ts`)
- Both an ADMIN and a DEVELOPER user must be seeded — DEVELOPER role must be denied the soft-delete list endpoints.

## Output Files
- `src/tickets/soft-delete.service.spec.ts`   ← unit tests (or inline in tickets.service.spec.ts)
- `test/soft-delete.e2e-spec.ts`              ← e2e tests

## Tests to Implement

### Unit Tests (file: `src/tickets/soft-delete.service.spec.ts`)

| ID | Test Name | Done |
|----|-----------|------|
| U-SD-01 | Soft-deleted ticket is absent from `findByProject()` | [x] |
| U-SD-02 | Soft-deleted project is absent from `findAll()` | [x] |
| U-SD-03 | `findDeleted()` returns only soft-deleted records | [x] |
| U-SD-04 | `restore()` clears `deletedAt` and record reappears in standard queries | [x] |
| U-SD-05 | Restoring already-active record throws BadRequestException | [x] |

### E2E Tests (file: `test/soft-delete.e2e-spec.ts`)

| ID | Test Name | Done |
|----|-----------|------|
| E-SD-01 | ADMIN can list soft-deleted tickets | [x] |
| E-SD-02 | DEVELOPER cannot list soft-deleted tickets (403) | [x] |
| E-SD-03 | ADMIN can restore soft-deleted ticket | [x] |
| E-SD-04 | Restored ticket appears in GET /tickets | [x] |
| E-SD-05 | ADMIN can list soft-deleted projects | [x] |
| E-SD-06 | DEVELOPER cannot list soft-deleted projects (403) | [x] |
| E-SD-07 | ADMIN can restore soft-deleted project | [x] |
| E-SD-08 | Restore non-existent record returns 404 | [x] |

## Agent Checklist (complete in order)
- [x] Read MASTER.md
- [x] Read this file
- [x] Read TESTS.md section 10 for full contract detail
- [x] Implement unit tests → run `npm run test soft-delete` → all green
- [x] Implement e2e tests → run `npm run test:e2e soft-delete` → all green
- [x] Update STATUS.md row for Phase 10
- [x] Commit: "test(phase-10): soft delete & restore — 14 tests passing"
- [x] Output session summary

## Status: ✅ DONE — 2026-05-24 — 14 tests passing

## Known Gotchas for This Phase
- Soft delete sets `deletedAt` to the current timestamp; restore clears it to `null`. Unit tests must assert both the field value and the query behavior (findByProject / findAll must filter by `deletedAt IS NULL`).
- U-SD-05: restoring an already-active record (where `deletedAt IS NULL`) should throw `BadRequestException` — check the service implementation to confirm this guard exists before testing it.
- The `GET /tickets/deleted` and `GET /projects/deleted` routes must return 403 for a DEVELOPER token. In e2e `beforeAll`, create both an admin and a developer via SeedHelpers.
- `POST /tickets/:id/restore` and `POST /projects/:id/restore` are the restore routes — confirm these paths exist in the controllers before writing tests.
- For E-SD-04, perform the restore and then immediately `GET /tickets?projectId=...` to confirm the ticket appears. Do not rely on the restore response body alone.
- For E-SD-08, use a random UUID that was never created — assert 404, not 400.
- Soft-deleted records must NOT appear in standard `findAll` / `findByProject` queries — do not add `withDeleted: true` to normal query helpers in the test setup.
