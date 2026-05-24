# IssueFlow – AI Prompts Log

> **Project:** IssueFlow – TDP 2026 Home Assignment
> **Stack:** NestJS · TypeScript · PostgreSQL · Redis · MinIO
> **Period:** May 19 – May 24, 2026
>
> ## How AI Was Used
>
> This project was built using **two complementary AI tools** with distinct roles:
>
> **Cursor IDE (Claude Sonnet 4.6) — Primary Builder**
> Used as an autonomous coding agent inside the Cursor IDE for the majority of the work:
> reading specs, writing all source code, debugging, running tests, fixing regressions,
> committing to git, and handing off context between sessions.
>
> **Claude Web App (Claude Sonnet 4.6) — Architect & Decision Advisor**
> Used for high-level engineering decisions that required reasoning before code was written:
> architecture choices, security design, technology selection (Redis, MinIO), scalable
> long-term solutions, and test strategy planning. These were the prompts that shaped
> *what* was built before Cursor built it.
>
> The prompts below are ordered **chronologically** as the app was built — from first
> structural decision to final test validation. Each entry identifies which tool was used.

---

## Stage 1 — Architecture & Project Setup (May 19)

### P-01 · Directory Structure
**Tool:** Claude Web App
**Date:** May 19, 2026

> "what is a good dir structure for simple, tickets project management system
> with comments on tickets that may include attachment, nestjs typescript
> just the dir structure"

**Impact:** Established the module-per-domain layout — `tickets/`, `comments/`, `users/`,
`projects/`, `attachments/`, `audit-log/`, `scheduler/`, `storage/` — that every subsequent
module followed. Set the NestJS architectural pattern (modules → controllers → services → repos)
as the law of the project.

---

### P-02 · Implementation Plan + Agent Handoff System
**Tool:** Cursor (Claude Sonnet 4.6)
**Date:** May 19, 2026

> "@ISSUEFLOW_IMPLEMENTATION_SPEC.md @README.md read these two files carefully and read
> the codebase entirely in this dir, so you can get context, then you are tasked to build
> an md file of implementation plan broken into phases, must be ai-agentic friendly so
> ai tool coding assistant can read this file and start implement, you should also build
> a handoff md file that agentics will handoff one to another to keep context and
> consistency of the work, what implemented already till now and what should be implemented,
> it must includes the rules of git, github, best practices like start with develop branch,
> for each feature we branch a new branch test it, if success to make a PR with the develop
> branch and then to merge and then to merge with the main branch"

**Impact:** Produced `IMPLEMENTATION_PLAN.md` (14 phases, all 30 spec constraints mapped)
and `AGENT_HANDOFF.md` (git workflow, phase status table, session log template). This
two-document system was the backbone that allowed multiple Cursor agent sessions to pick
up exactly where the last left off without losing context or architectural consistency.

---

## Stage 2 — Core Backend Implementation (May 19–20)

### P-03 · Bootstrap Entities + Kick Off Phase 1
**Tool:** Cursor (Claude Sonnet 4.6)
**Date:** May 19, 2026

> "ok lets start"

**Impact:** Triggered Phase 0 (git init, `main`/`develop` branches, `.env`) and Phase 1
(all 8 TypeORM entities, `ConfigModule`/`TypeOrmModule`/`ScheduleModule` wired into
`AppModule`). Simple prompt, high leverage — it set the database schema for the entire app.

---

### P-04 · Cloud Storage: One Implementation for All Providers
**Tool:** Claude Web App
**Date:** May 20, 2026

> "is there a solution for this case? abstract, generic one code"
>
> *(after pushback)*: "no i want one implementation at all, not even to implement
> than one more, i want one implementation works for all providers"
>
> *(final ask)*: "suggest me a solution in format of prompt to ai agentic tool
> coding llm agentic solution that works for all providers"

**Impact:** A three-step reasoning conversation that resolved the S3/Azure/GCP
three-SDK problem. The answer: use a single `S3Client` with a configurable `endpoint`
env var — MinIO locally, AWS in production, same code. This architecture decision
defined `StorageService` for the entire project and made the Phase 18 mock-based
attachment tests possible. The final output was an agentic prompt for Cursor to
implement the module cleanly.

---

### P-05 · Concurrency — How to Handle Two Users Editing Simultaneously
**Tool:** Cursor (Claude Sonnet 4.6)
**Date:** May 19–20, 2026

> "stop just asking how you will handle the edge case of two users edit
> the comment in the same time?"

**Impact:** Forced a clear design decision before code was written. Produced the
pessimistic lock pattern (`lockedBy` + `lockExpiresAt`, 30-second TTL, 409 on conflict)
for both tickets and comments — later upgraded in Session 6 to PostgreSQL advisory locks
(`pg_try_advisory_xact_lock`) for true atomicity. This is one of the features that
distinguishes the submission as production-grade.

---

## Stage 3 — API Contract & Security Decisions (May 21)

### P-06 · POST /users — Public or JWT-Protected?
**Tool:** Claude Web App
**Date:** May 21, 2026

> "what these files says, about POST, create user endpoint, should it be public,
> private, protected with jwt or not? what is the industry standards? to protect
> it or not, how to create the users so how they create users in the industry,
> how to create admin, its my hiring process assignment and must be perfect"

**Impact:** Resolved the most ambiguous requirement in the spec. The PDF said "protect
all endpoints with JWT" but someone must be able to create the first user. Answer:
Pattern 2 — admin-only creation, seeded ADMIN on startup. This is the Jira/enterprise
model. The `SeedService` (OnApplicationBootstrap, `admin`/`admin123`) and the
`@Roles(UserRole.ADMIN)` guard on `POST /users` both come from this decision.

---

### P-07 · Login Response for Non-Existent Users — What to Return?
**Tool:** Claude Web App
**Date:** May 21, 2026

> "what is the correct HTTP status and response format when login is attempted
> with a non-existent user — industry standard?"

**Impact:** Established the security-correct behavior: return identical `401` for both
"wrong password" and "user not found" — never distinguish between them. User enumeration
attack prevention. Applied directly in `AuthService` and tested by `E-AUTH-02`/`E-AUTH-03`.

---

### P-08 · README Compliance Audit — Report All Gaps
**Tool:** Cursor (Claude Sonnet 4.6)
**Date:** May 21, 2026

> "go through the readme file make sure that we implemented it as expected,
> and report the gaps, do not edit any files @README.md"

**Impact:** Produced a structured 7-point gap report: wrong HTTP method for user update,
login response shape mismatch (`access_token` vs `accessToken`), comment path mismatch,
mentions envelope missing `{ data, total, page }`, wrong status codes on creates. This
single audit prompt prevented a failed automated review by the hiring team.

---

### P-09 · Enforce README Fixes — Generate Agent Task File
**Tool:** Cursor (Claude Sonnet 4.6)
**Date:** May 21, 2026

> "report it well-documented in an md file give it to ai agentic tool to strict
> stick to readme file, no more no less exactly as readme file requests"

**Impact:** Produced `AGENT_TASK.md` — a machine-readable brief with exact before/after
code for all 6 required changes. This file was the input to Session 4 which fixed everything
in one pass.

---

### P-10 · API Documentation Layer — Agentic Prompt
**Tool:** Claude Web App
**Date:** May 21, 2026

> "you are a staff software engineer expert in api documentation, build me a
> prompt for ai agentic tool, or md file if needed, that requests the ai agentic
> llm coding model to implement, or add layer for api documentation, in an already
> working backend server"

**Impact:** Produced `ADD_API_DOCS.md` — a drop-in instruction file for Cursor to add
Swagger/OpenAPI decorators non-destructively. Also resolved the NestJS `@ApiTags` class
vs method merge constraint, which led to the `MentionsController` split — keeping Swagger
semantically clean and avoiding a duplicate-tag bug.

---

## Stage 4 — Infrastructure Upgrades (May 24)

### P-11 · Redis JWT Deny-List — Why and How
**Tool:** Claude Web App
**Date:** May 24, 2026

> "what you suggest? as you are staff software engineer we want a scalable long
> term solution as professional industry standards?"

*(After being shown the in-memory `Set<string>` deny-list that existed)*

**Impact:** Recommended replacing the in-memory deny-list with a Redis-backed JTI deny-list
(`ioredis`, `SETEX deny:{jti} <ttl>`). Justified on: persistence across restarts, TTL
auto-eviction, horizontal scalability. This conversation produced the architecture before
Cursor implemented it — `redis:7-alpine` added to `compose.yml`, `jti: randomUUID()` in
JWT payload, `JwtDenyListService` rewritten. Tested end-to-end in Phase 17 (6 tests).

---

### P-12 · PostgreSQL Advisory Lock — Replace Application-Level Pessimistic Lock
**Tool:** Claude Web App
**Date:** May 24, 2026

> "why to do this? Lock atomicity — The ticket/comment pessimistic lock has a
> check-then-write race. Fix: replace the two-round-trip pattern with a single
> PostgreSQL advisory lock (SELECT pg_try_advisory_xact_lock(hashtext(ticket_id)))
> inside a transaction."

**Impact:** Identified the TOCTOU race condition in the existing `lockedBy`/`lockExpiresAt`
pattern — two concurrent requests could both pass the "is locked?" check before either
sets the lock. Replaced with `pg_try_advisory_xact_lock` inside a TypeORM transaction:
single atomic call, auto-released on transaction end, no stale lock scenario. The
`lockedBy` and `lockExpiresAt` columns were removed entirely. Tested by `E-CONC-01`/`E-CONC-02`.

---

## Stage 5 — Test Suite Construction (May 24)

### P-13 · Full Test Plan Blueprint
**Tool:** Claude Web App
**Date:** May 24, 2026

> "you are a staff software engineer expert, based on this documents, which tests
> must be included in the submission to get full mark to be the best candidate,
> to hire as backend engineer role, provide me a well documented md file, that
> contains all the tests must be in the repo, that when the hiring team see them
> will see that i cover all cases"

**Impact:** The single most strategically important prompt of the project. Produced
`TESTS.md` — the complete test plan covering all 18 phases with test IDs. Every test
in the final 164-test passing suite (`E-AUTH-01` through `EDGE-10`) was written against
this document. This is what the hiring team's automated runner verified.

---

### P-14 · SeedHelpers Utility — Reusable Test Setup
**Tool:** Cursor (Claude Sonnet 4.6)
**Date:** May 24, 2026

> "please implement me in a separated file, that the application can run,
> createAdminUser() → returns { user, token }
> createDevUser()   → returns { user, token }
> createProject(token) → returns project
> createTicket(token, projectId, overrides?) → returns ticket
> SeedHelpers.ts"

**Impact:** Produced `test/SeedHelpers.ts` — the shared test utility used by all 18
E2E phase suites. Without this, each test file would have re-implemented user/project/ticket
creation from scratch. Unique-per-call suffixes prevent DB collisions across parallel helpers.

---

### P-15 · Phase Agent System — 18 Phase Files
**Tool:** Cursor (Claude Sonnet 4.6)
**Date:** May 24, 2026

> "Read TESTS.md and agents/MASTER.md. Your job in this session is NOT to write any
> tests. Your job is to generate all 18 phase files under agents/phases/. Each phase
> file must follow exactly the structure of this template … Generate phases 02 through 18."

**Impact:** Generated 17 phase markdown files (`phase-02-users.md` through `phase-18-minio.md`)
— each with test ID tables, prerequisites, output file paths, and Known Gotchas sections.
This system allowed every subsequent agent session to open one file, know exactly what to
implement, and proceed without planning. 271 tests catalogued across 18 phases.

---

### P-16 · Per-Phase Test Implementation (Phases 01–18)
**Tool:** Cursor (Claude Sonnet 4.6)
**Date:** May 24, 2026

The repeating prompt used for every phase from 01 to 18:

> "Read agents/MASTER.md, read agents/STATUS.md, find the next TODO phase,
> implement it. — if you stuck and struggle with case that not handled you can
> suggest me a fix in a code and ask me to implement it or not, the ultimate goal
> to pass all tests, with logical code, long-term well engineered fixes and
> implementations — and after this edit the phase file as done in the tables and
> add Status: ✅ DONE — 2026-05-24 — DO NOT FORGET TO ADD COMMIT at the end"

**Impact:** This one repeatable prompt drove the implementation of all 164 tests across
18 phases. Each run: agent reads the status file, picks the next TODO phase, implements
all tests, fixes any application gaps found along the way, marks the phase done, commits.
Notable fixes triggered by tests: `ownerId` existence check in `ProjectsService.create()`,
`ForbiddenException` (not `BadRequestException`) on DONE ticket update, `CommentsService`
ticket existence guard, `exportCsv()` header always emitted for empty projects, and
`INNER JOIN` fix in the workload query.

---

### P-17 · Auto-Assignment Algorithm Design
**Tool:** Claude Web App + Cursor (Claude Sonnet 4.6)
**Date:** May 24, 2026

> "no project members, you can know them or group them by get all tickets of the
> project then to group by assignee id of each ticket you get all project members"
>
> "no if the project has no tickets you can assign the ticket to the least DEVELOPER
> has open tickets globally, lets chat and ask me questions i will guide you"

**Impact:** Defined the auto-assignment algorithm through conversation: no `project_members`
table needed — infer project involvement from ticket `assigneeId`s via GROUP BY. Fallback
for brand-new projects: global least-loaded DEVELOPER by `created_at ASC`. `null` only
if no DEVELOPERs exist at all. This conversation replaced a broken implementation that
depended on a non-existent `project_members` join table.

---

### P-18 · MinIO Integration Test — Precise Technical Instruction
**Tool:** Claude Web App
**Date:** May 24, 2026

> "Both diagnoses are correct. Approve the plan with one refinement on Problem 1.
> Do NOT mock or replace StorageService. Instead, before calling NestFactory or
> Test.createTestingModule(), set the environment variables at the top of the file,
> before any imports that trigger module loading: process.env.S3_BUCKET = 'issueflow-test'
> … These must be the very first lines of the file … The real StorageService must run
> against the real MinIO container. That is the entire point of the integration test."

**Impact:** Fixed the MinIO integration test architecture — env vars must be set at module
level before any import triggers NestJS module initialization, otherwise ConfigService reads
stale cached values. Also removed all `ListObjectsV2Command` state checks from rejected-upload
tests (guard fires before storage is called; assert HTTP status only). Phase 18 passed cleanly.

---

## Stage 6 — Final Validation (May 24)

### P-19 · E2E Parallel Test Race Fix
**Tool:** Claude Web App
**Date:** May 24, 2026

> *(Pasted Jest output showing TypeORM deprecation warning firing on every suite)*

**Impact:** Diagnosed root cause: Jest running E2E suites in parallel workers all hitting
the same PostgreSQL instance during `synchronize: true`. Fix: `--runInBand` as a CLI flag
only (not in `jest-e2e.json` where it's invalid). Resolved both the config warning and
the underlying test flakiness risk. This is what enabled the clean 164/164 final run.

---

### P-20 · Final Test Run Verification
**Tool:** Claude Web App
**Date:** May 24, 2026

> "read the all three files, make sure that the test file really checks the
> requirements, then check if all passed"

**Impact:** Cross-referenced all 3 files (requirements PDF, `full_e2e-spec.ts`, test log)
and confirmed: every functional requirement has a dedicated test, all 164 pass,
no requirement is untested. Produced the coverage matrix that confirmed submission readiness.

---

## Summary Table

| # | Stage | Tool | Prompt Theme | Key Output |
|---|-------|------|---|---|
| P-01 | Architecture | Claude Web | NestJS dir structure | Module layout for entire codebase |
| P-02 | Architecture | Cursor | Implementation plan + agent handoff | `IMPLEMENTATION_PLAN.md` + `AGENT_HANDOFF.md` |
| P-03 | Core build | Cursor | Start implementation | All 8 entities, AppModule wired |
| P-04 | Core build | Claude Web | Cloud storage — one impl for all providers | MinIO/S3-compatible `StorageService` |
| P-05 | Core build | Cursor | Concurrency edge case design | Pessimistic lock → PostgreSQL advisory lock |
| P-06 | API design | Claude Web | `POST /users` security model | Seeded admin + JWT-only pattern |
| P-07 | API design | Claude Web | Login response for non-existent user | 401 + user enumeration prevention |
| P-08 | API design | Cursor | README compliance audit | 7-gap report, prevented failed automated review |
| P-09 | API design | Cursor | Fix all README gaps | `AGENT_TASK.md` → all 6 gaps fixed in one session |
| P-10 | API design | Claude Web | API documentation agentic prompt | Swagger layer + `MentionsController` split |
| P-11 | Infrastructure | Claude Web | Redis JWT deny-list — why + how | Redis-backed JTI deny-list replacing in-memory Set |
| P-12 | Infrastructure | Claude Web | PostgreSQL advisory lock | Atomic concurrency guard, TOCTOU race eliminated |
| P-13 | Testing | Claude Web | Full test plan for submission | `TESTS.md` — blueprint for all 164 tests |
| P-14 | Testing | Cursor | SeedHelpers utility | Shared test setup for all 18 E2E suites |
| P-15 | Testing | Cursor | 18 agent phase files | Per-phase test blueprints, 271 test IDs |
| P-16 | Testing | Cursor | Per-phase implementation (×18) | All 164 tests written + app gaps fixed |
| P-17 | Testing | Both | Auto-assignment algorithm design | Correct GROUP BY approach, no project_members table |
| P-18 | Testing | Claude Web | MinIO integration test architecture | Env-before-import pattern, correct assert strategy |
| P-19 | Validation | Claude Web | E2E parallel race fix | `--runInBand` fix, clean 164/164 run |
| P-20 | Validation | Claude Web | Final requirement coverage check | Full cross-reference confirmed, submission ready |