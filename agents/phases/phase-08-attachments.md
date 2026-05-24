# Phase 08 – Attachments

## Context
Tests for `AttachmentsService` (unit) and the `/tickets/:ticketId/attachments` HTTP endpoints (e2e).
This phase covers section 8 of TESTS.md.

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
| U-ATT-01 | `upload()` accepts `image/png` | [ ] |
| U-ATT-02 | `upload()` accepts `image/jpeg` | [ ] |
| U-ATT-03 | `upload()` accepts `application/pdf` | [ ] |
| U-ATT-04 | `upload()` accepts `text/plain` | [ ] |
| U-ATT-05 | `upload()` rejects `application/zip` with 400 | [ ] |
| U-ATT-06 | `upload()` rejects file > 10 MB with 400 | [ ] |
| U-ATT-07 | `upload()` rejects file of exactly 10 MB + 1 byte | [ ] |
| U-ATT-08 | File of exactly 10 MB is accepted | [ ] |
| U-ATT-09 | `delete()` removes the attachment record | [ ] |

### E2E Tests (file: `test/attachments.e2e-spec.ts`)

| ID | Test Name | Done |
|----|-----------|------|
| E-ATT-01 | Upload valid PNG file | [ ] |
| E-ATT-02 | Upload file exceeding 10 MB returns 400 | [ ] |
| E-ATT-03 | Upload disallowed file type (e.g. `.exe`) returns 400 | [ ] |
| E-ATT-04 | Upload to non-existent ticket returns 404 | [ ] |
| E-ATT-05 | Delete attachment | [ ] |
| E-ATT-06 | Delete non-existent attachment returns 404 | [ ] |

## Agent Checklist (complete in order)
- [ ] Read MASTER.md
- [ ] Read this file
- [ ] Read TESTS.md section 8 for full contract detail
- [ ] Implement unit tests → run `npm run test attachments` → all green
- [ ] Implement e2e tests → run `npm run test:e2e attachments` → all green
- [ ] Update STATUS.md row for Phase 08
- [ ] Commit: "test(phase-08): attachments — N tests passing"
- [ ] Output session summary

## Known Gotchas for This Phase
- Unit tests must mock the MinIO/StorageService client — do NOT call the real MinIO in unit tests. Use `jest.fn()` to stub `putObject` and `removeObject`.
- The 10 MB limit boundary: exactly 10 MB (10 * 1024 * 1024 bytes) is **allowed** (U-ATT-08); 10 MB + 1 byte is **rejected** (U-ATT-07). Use `Buffer.alloc()` to generate precise byte sizes.
- For e2e upload tests, use supertest's `.attach(fieldName, buffer, { filename, contentType })` to simulate multipart/form-data uploads.
- For E-ATT-02, generate a buffer slightly larger than 10 MB in the test (e.g., `Buffer.alloc(10 * 1024 * 1024 + 1)`) — do not read a real file from disk.
- For E-ATT-03, send a buffer with `contentType: 'application/octet-stream'` and a `.exe` filename extension to simulate a disallowed type.
- The attachment endpoint likely uses `@UseInterceptors(FileInterceptor('file'))` — the field name in `.attach()` must match.
- For E-ATT-04, use a random UUID as the ticketId to guarantee it does not exist.
- Confirm whether the attachment delete endpoint is `DELETE /tickets/:ticketId/attachments/:attId` or a different path before writing e2e tests.
