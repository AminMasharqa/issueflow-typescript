# Phase 08 – Attachments

## Context
Tests for `AttachmentsService` (unit) and the `/tickets/:ticketId/attachments` HTTP endpoints (e2e).
This phase covers section 8 of TESTS.md.

## Status: ✅ DONE — 2026-05-24 — 16 tests passing

## Prerequisites
- Application running (npm run start:dev or test app module)
- Docker: postgres + MinIO containers up (`docker compose up -d minio`)
- Seed helpers available (`test/SeedHelpers.ts`)
- A ticket must exist before attachments can be uploaded — use `createAdminUser()`, `createProject()`, and `createTicket()` in `beforeAll`.
- MinIO bucket must be created/accessible for e2e upload tests.

## Output Files
- `src/attachments/attachments.service.spec.ts`   ← unit tests (mocked MinIO)
- `test/attachments.e2e-spec.ts`                  ← e2e tests

## Tests to Implement

### Unit Tests (file: `src/attachments/attachments.service.spec.ts`)

| ID | Test Name | Done |
|----|-----------|------|
| U-ATT-01 | `upload()` accepts `image/png` | [x] |
| U-ATT-02 | `upload()` accepts `image/jpeg` | [x] |
| U-ATT-03 | `upload()` accepts `application/pdf` | [x] |
| U-ATT-04 | `upload()` accepts `text/plain` | [x] |
| U-ATT-05 | `upload()` rejects `application/zip` with 400 | [x] |
| U-ATT-06 | `upload()` rejects file > 10 MB with 400 | [x] |
| U-ATT-07 | `upload()` rejects file of exactly 10 MB + 1 byte | [x] |
| U-ATT-08 | File of exactly 10 MB is accepted | [x] |
| U-ATT-09 | `delete()` removes the attachment record | [x] |

### E2E Tests (file: `test/attachments.e2e-spec.ts`)

| ID | Test Name | Done |
|----|-----------|------|
| E-ATT-01 | Upload valid PNG file | [x] |
| E-ATT-02 | Upload file exceeding 10 MB returns 400 | [x] |
| E-ATT-03 | Upload disallowed file type (e.g. `.exe`) returns 400 | [x] |
| E-ATT-04 | Upload to non-existent ticket returns 404 | [x] |
| E-ATT-05 | Delete attachment | [x] |
| E-ATT-06 | Delete non-existent attachment returns 404 | [x] |

## Agent Checklist (complete in order)
- [x] Read MASTER.md
- [x] Read this file
- [x] Read TESTS.md section 8 for full contract detail
- [x] Implement unit tests → run `npm run test attachments` → all green
- [x] Implement e2e tests → run `npm run test:e2e attachments` → all green
- [x] Update STATUS.md row for Phase 08
- [x] Commit: "test(phase-08): attachments — 16 tests passing"
- [x] Output session summary

## Application Code Changes Applied
Two defensive guards were added to `AttachmentsService.create()`:
1. **Ticket existence check** — `ticketsRepo.findOne({ where: { id: ticketId } })` before inserting;
   throws `NotFoundException` so E-ATT-04 returns 404 rather than a 500 FK violation.
   `Ticket` was added to `AttachmentsModule`'s `TypeOrmModule.forFeature([…])`.
2. **Service-layer size guard** — `if (file.size > MAX_FILE_SIZE)` throws `BadRequestException`;
   mirrors the multer transport limit for defense-in-depth (enables U-ATT-06/07/08).

## Known Gotchas for This Phase
- Unit tests must mock the MinIO/StorageService client — do NOT call the real MinIO in unit tests.
- The 10 MB limit boundary: exactly 10 MB (10 * 1024 * 1024 bytes) is **allowed** (U-ATT-08); 10 MB + 1 byte is **rejected** (U-ATT-07).
- For e2e upload tests, use supertest's `.attach(fieldName, buffer, { filename, contentType })` to simulate multipart/form-data uploads.
- For E-ATT-02, generate a buffer slightly larger than 10 MB in the test — do not read a real file from disk.
- `@aws-sdk/s3-request-presigner` uses ESM dynamic imports that fail in Jest's CJS VM sandbox. E2E tests override `StorageService` with a mock; the real MinIO round-trip is covered by Phase 18.
- E-ATT-02 may receive 400 or 413 depending on whether multer or the HTTP layer intercepts the oversize request first — both are acceptable.
