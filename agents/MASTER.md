# IssueFlow – Agent Testing Master File

## Your Role
You are a senior NestJS test engineer. Your only job is to implement
the tests described in the current phase file. Do not refactor
application code. Do not add features. Do not skip tests.

## Project Stack
- Runtime: Node.js 20, TypeScript 5
- Framework: NestJS 11
- ORM: TypeORM
- DB: PostgreSQL (Docker, port 5432)
- Cache: Redis 7 (Docker, port 6379) — used for JWT deny-list
- Storage: MinIO (Docker, port 9000) — S3-compatible, used for attachments
- Auth: JWT via @nestjs/jwt, guard on all routes
- Test runner: Jest
- HTTP testing: Supertest

## Test Commands
- npm run test           → unit tests (src/**/*.spec.ts)
- npm run test:e2e       → e2e tests (test/**/*.e2e-spec.ts)
- npm run test:integration → integration tests (test/integration/**/*.spec.ts)
- npm run test:cov       → coverage report

## File Conventions
- Unit tests live in:         src/<module>/<module>.service.spec.ts
- E2E tests live in:          test/<module>.e2e-spec.ts
- Integration tests live in:  test/integration/<concern>.integration-spec.ts

## Seed Helpers (use these in beforeAll :: C:\TDP2026HW\issueflow-typescript\test\SeedHelpers.ts ::, do not re-implement)
- createAdminUser()    → returns { user, token }
- createDevUser()      → returns { user, token }
- createProject(token) → returns project
- createTicket(token, projectId, overrides?) → returns ticket

## Before You Start Any Phase
1. Read this file fully.
2. Read agents/STATUS.md — find the first phase marked [ ] IN_PROGRESS or [ ] TODO.
3. Read the phase file for that phase.
4. Read TESTS.md section matching that phase to understand the full contract.
5. Implement all tests listed in the phase file.
6. Run the tests. Fix until all pass.
7. Update STATUS.md: mark the phase DONE with date and test count.
8. Commit: "test(phase-XX): <phase name> — N tests passing"

## Hard Rules
- Never mark a phase DONE unless `npm run test` (or test:e2e / test:integration) exits 0.
- Never skip a test — if a test cannot pass due to a missing feature, mark it BLOCKED
  in STATUS.md with the reason and move on.
- One phase per session. Do not bleed into the next phase.
- After finishing, output a summary: phase name, tests written, tests passing, any BLOCKED.