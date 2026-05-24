# Phase 18 – Integration: MinIO – Attachment Object Store

## Context
Unit tests for `AttachmentsService` with a mocked MinIO client, and integration tests against a real MinIO container for full object-store round-trips.
This phase covers section 18 of TESTS.md.

## Prerequisites
- Docker: MinIO container up on port 9000 (`docker compose up -d minio`)
- Application running for integration tests
- Seed helpers available (`test/SeedHelpers.ts`) for integration tests that need a ticket to attach files to
- A dedicated test bucket (`issueflow-test`) must be created in `beforeAll` and fully cleaned up (all objects deleted, bucket removed) in `afterAll`
- A separate Jest config is needed for integration tests: `jest.integration.config.ts` with `testTimeout: 30000`

## Output Files
- `src/attachments/attachments.service.spec.ts`                   ← unit tests (mocked MinIO) — may already exist from Phase 08; extend it
- `test/integration/minio-attachments.integration-spec.ts`        ← integration tests (real MinIO)

## Tests to Implement

### Unit Tests (file: `src/attachments/attachments.service.spec.ts`)

| ID | Test Name | Done |
|----|-----------|------|
| U-MINIO-01 | `upload()` calls `putObject` with correct bucket, key, content-type, and size | [ ] |
| U-MINIO-02 | `upload()` rejects file > 10 MB before calling `putObject` | [ ] |
| U-MINIO-03 | `upload()` rejects disallowed MIME type before calling `putObject` | [ ] |
| U-MINIO-04 | `delete()` calls `removeObject` with correct bucket and key | [ ] |
| U-MINIO-05 | `upload()` propagates MinIO client error as 503 | [ ] |

### Integration Tests (file: `test/integration/minio-attachments.integration-spec.ts`)

| ID | Test Name | Done |
|----|-----------|------|
| I-MINIO-01 | App startup creates the target bucket if it does not exist | [ ] |
| I-MINIO-02 | Uploading a valid PNG lands as an object in the MinIO bucket | [ ] |
| I-MINIO-03 | Uploading a valid PDF lands as an object in the MinIO bucket | [ ] |
| I-MINIO-04 | Uploaded object is retrievable by its stored key | [ ] |
| I-MINIO-05 | Deleting an attachment removes the object from MinIO | [ ] |
| I-MINIO-06 | Uploading a file > 10 MB is rejected at the API layer; no object is created in MinIO | [ ] |
| I-MINIO-07 | Uploading a disallowed MIME type (`application/zip`) is rejected; no object created | [ ] |
| I-MINIO-08 | Uploading to a non-existent ticket returns 404; no object is created in MinIO | [ ] |
| I-MINIO-09 | MinIO connection failure causes `POST /tickets/:id/attachments` to return 503 | [ ] |
| I-MINIO-10 | Object key follows expected naming convention (`tickets/{ticketId}/{uuid}.{ext}`) | [ ] |

## Agent Checklist (complete in order)
- [ ] Read MASTER.md
- [ ] Read this file
- [ ] Read TESTS.md section 18 for full contract detail
- [ ] Implement unit tests → run `npm run test attachments` → all green
- [ ] Implement integration tests → run `npm run test:integration` → all green
- [ ] Update STATUS.md row for Phase 18
- [ ] Commit: "test(phase-18): MinIO attachment object store — N tests passing"
- [ ] Output session summary

## Known Gotchas for This Phase
- Unit tests (U-MINIO-01/04) must mock the MinIO/S3 client with `jest.fn()` and assert the client methods are called with the exact arguments — do not call a real MinIO instance in unit tests.
- U-MINIO-02/03: assert that `putObject` is NEVER called when a guard fires. Use `expect(mockPutObject).not.toHaveBeenCalled()`.
- U-MINIO-05: when `putObject` rejects, the service must catch the error and re-throw as a 503 `ServiceUnavailableException` — verify the HTTP status in the caught exception.
- For integration tests, connect to MinIO directly (via the MinIO JS SDK or the S3 client already in the app) to verify object presence/absence using `statObject` / `headObject`.
- I-MINIO-01: `onModuleInit` (or equivalent) should create the bucket if it doesn't exist — test this by deleting the bucket before initialising the module in the integration test.
- I-MINIO-09: simulate a connection failure by pointing the MinIO client at a non-existent port or stopping the container, then assert 503.
- I-MINIO-10: extract the `key` (or `storageKey`) from the attachment response and match it against the regex `/^tickets\/[0-9a-f-]+\/[0-9a-f-]+\.\w+$/`.
- The `afterAll` cleanup must delete all objects in the test bucket before deleting the bucket itself — MinIO rejects `deleteBucket` if the bucket is non-empty.
- Integration tests must NOT run as part of `npm run test` or `npm run test:e2e` — ensure `jest.integration.config.ts` uses a distinct `testRegex` (e.g., `.integration-spec.ts$`).
- If Phase 08 unit tests already cover the mocked-MinIO path, extend that spec file rather than creating a duplicate.
