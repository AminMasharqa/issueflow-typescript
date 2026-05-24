# Phase 09 – Export & Import

## Context
Tests for export/import CSV functionality (unit) and the `/tickets/export` + `/tickets/import` HTTP endpoints (e2e).
This phase covers section 9 of TESTS.md.

## Prerequisites
- Application running (npm run start:dev or test app module)
- Docker: postgres container up
- Seed helpers available (`test/SeedHelpers.ts`)
- At least one ticket must exist in a project for export tests — seed in `beforeAll`.

## Output Files
- `src/tickets/export-import.service.spec.ts`   ← unit tests
- `test/export-import.e2e-spec.ts`              ← e2e tests

## Tests to Implement

### Unit Tests (file: `src/tickets/export-import.service.spec.ts`)

| ID | Test Name | Done |
|----|-----------|------|
| U-EXP-01 | `exportCsv()` returns all tickets for a project as valid CSV | [x] |
| U-EXP-02 | CSV fields: id, title, description, status, priority, type, assigneeId | [x] |
| U-EXP-03 | CSV correctly escapes commas inside field values | [x] |
| U-EXP-04 | CSV correctly escapes double-quotes inside field values | [x] |
| U-IMP-01 | `importCsv()` creates all valid rows and returns `{ created, failed, errors }` | [x] |
| U-IMP-02 | Row missing required `title` is counted in `failed` | [x] |
| U-IMP-03 | Row with invalid status enum is counted in `failed` | [x] |
| U-IMP-04 | Row with invalid priority enum is counted in `failed` | [x] |
| U-IMP-05 | Valid rows in a partially invalid file are still created | [x] |
| U-IMP-06 | `errors` array contains row number and reason for each failure | [x] |

### E2E Tests (file: `test/export-import.e2e-spec.ts`)

| ID | Test Name | Done |
|----|-----------|------|
| E-EXP-01 | Export tickets for a project returns CSV file | [x] |
| E-EXP-02 | Export with no tickets returns empty CSV (header row only) | [x] |
| E-EXP-03 | Export without projectId returns 400 | [x] |
| E-IMP-01 | Import valid CSV creates tickets and returns summary | [x] |
| E-IMP-02 | Import CSV with some invalid rows returns partial success | [x] |
| E-IMP-03 | Import non-CSV file returns 400 | [x] |
| E-IMP-04 | Import without projectId form field returns 400 | [x] |
| E-IMP-05 | Exported CSV can be re-imported successfully (round-trip) | [x] |

## Agent Checklist (complete in order)
- [x] Read MASTER.md
- [x] Read this file
- [x] Read TESTS.md section 9 for full contract detail
- [x] Implement unit tests → run `npm run test export` → all green
- [x] Implement e2e tests → run `npm run test:e2e export` → all green
- [x] Update STATUS.md row for Phase 09
- [x] Commit: "test(phase-09): export & import — 18 tests passing"
- [x] Output session summary

## Status: ✅ DONE — 2026-05-24 — 18 tests passing

## Known Gotchas for This Phase
- The CSV must follow RFC 4180: fields with commas or double-quotes must be wrapped in double-quotes, and internal double-quotes must be escaped as `""`.
- For U-EXP-03/04, construct a ticket with a title containing a comma and another with a double-quote in the title, then assert the exported CSV string is correctly escaped.
- `importCsv()` must be row-tolerant: a single invalid row must not abort the whole import. Each row is processed independently.
- `errors` entries must include both the row number (1-indexed, excluding header) and a human-readable reason — test both fields in U-IMP-06.
- For E-EXP-01, assert `Content-Type: text/csv` on the response and check that the header row contains at minimum: `id`, `title`, `status`, `priority`.
- For E-IMP-01, send a multipart/form-data request with a `file` field (CSV buffer) and a `projectId` field — use supertest's `.attach()` and `.field()`.
- For E-IMP-03, send a file with `contentType: 'application/json'` to simulate an invalid type.
- E-IMP-05 (round-trip): export the project's tickets, then import the resulting CSV into a fresh project and compare the ticket count and key fields.
- The import endpoint is `POST /tickets/import` and the export is `GET /tickets/export?projectId=...` — confirm these routes are registered before the `/:id` wildcard in the controller.
