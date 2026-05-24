# Phase 18 – Integration: MinIO – Attachment Object Store

## Status: ✅ DONE — manually verified (Postman + MinIO Console)

## Context

Attachments are stored in MinIO (S3-compatible) through `StorageService`. This phase confirms objects land in the bucket and can be downloaded via presigned URLs.

## Prerequisites

- `docker compose up -d minio` (and postgres/redis as needed for the app)
- App running: `npm run start:dev`
- `.env` S3 settings aligned with Docker (see below)

## MinIO & app configuration

| Setting | Local value (`.env.example` / `compose.yml`) |
|---------|-----------------------------------------------|
| S3 API | `http://localhost:9000` |
| Web console | `http://localhost:9001` |
| Access key | `issueflow` (`S3_ACCESS_KEY` / `MINIO_ROOT_USER`) |
| Secret key | `issueflow123` (`S3_SECRET_KEY` / `MINIO_ROOT_PASSWORD`) |
| Bucket | `issueflow-attachments` (`S3_BUCKET`) |

## Manual verification (Postman + MinIO Console)

### 1. Upload via Postman

Follow **[POSTMAN_TEST_PLAN.md](../../POSTMAN_TEST_PLAN.md) — Section 8 (Attachments)**:

- **TEST-ATT-01** — upload a valid PNG (`POST /tickets/:ticketId/attachments`, field `file`)
- **TEST-ATT-02** / **TEST-ATT-03** — PDF and TXT uploads (optional extra coverage)
- **TEST-ATT-06** — list attachments on the ticket

After a successful upload, the JSON body includes a **`downloadUrl`** (presigned link). Open that URL in Postman (GET, no auth header) or a browser — the file downloads with the correct content.

### 2. Confirm object in MinIO Console

1. Open **http://localhost:9001** (MinIO Console).
2. Sign in with `issueflow` / `issueflow123` (same as `.env` or `compose.yml`).
3. Open bucket **`issueflow-attachments`**.
4. Browse objects under `tickets/{ticketId}/…` — the uploaded file appears with the expected key shape (`tickets/{ticketId}/{uuid}.{ext}`).

### 3. Optional checks from the same Postman section

- **TEST-ATT-04** / **TEST-ATT-05** — rejected MIME / oversize file (no new object in the bucket)
- **TEST-ATT-07** — delete attachment; object disappears from the console and from a later GET list

## Known gotchas

- MinIO Console is on port **9001**; the S3 API is on **9000** — do not confuse the two URLs.
- Exactly 10 MB is allowed; 10 MB + 1 byte is rejected.
