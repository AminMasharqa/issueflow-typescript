# IssueFlow — AI Prompts Log

## Model Used

**Claude Sonnet 4.6 via Cursor** (running as an autonomous coding agent inside the Cursor IDE).

---

## Overview

This project was implemented end-to-end by an AI agent. The human provided the specification documents and high-level phase instructions. The agent read the specs, designed the architecture, wrote all source code and tests, ran the server, tested every endpoint after each phase, fixed bugs, and committed the work following the prescribed git workflow.

---

## Key Prompts

### 1 — Initial handoff and mission definition

> "You are taking over an active NestJS backend implementation. Before writing a single line of code, read these files IN THIS ORDER — they contain everything you need:
> 1. `AGENT_HANDOFF.md`
> 2. `IMPLEMENTATION_PLAN.md`
> 3. `ISSUEFLOW_IMPLEMENTATION_SPEC.md`
> 4. `compose.yml`
>
> Your mission — complete phases 6 through 13 in order [...] Start by reading all 4 files listed above, then begin Phase 6."

This prompt established the full context before any code was written.

---

### 2 — Enforcing live endpoint testing after each phase

> "Why you are not testing the endpoints that you implemented in each phase before proceeding to the next phase?"

This feedback caused a complete change in approach. The agent paused mid-implementation, wired all completed modules into `AppModule`, started the dev server, and ran live HTTP tests against every endpoint (including 409 concurrent lock, @mention case-insensitivity, dependency blocking, MIME type rejection, soft deletes) before writing any new code.

---

## Implementation Decisions Driven by Agent

### Phase 6 — Comments + @Mentions

The agent designed `MentionsService` as a standalone injectable service (not baked into `CommentsService`) to keep mention logic testable and reusable. The regex `/\B@([a-z0-9_.-]+)/gi` was chosen to avoid matching email addresses.

Bug found and fixed during live testing: `MentionsService.getMentionsForUser()` used the DB column name `m.user_id` in a TypeORM QueryBuilder `.where()` clause instead of the entity property name `m.userId`. Caught when `GET /users/:userId/mentions` returned 500 — fixed and retested before proceeding.

### Phase 7 — Audit Log

All service methods that create/update/delete entities were modified to accept an `actorUsername: string` parameter. Controllers pass `user.username` (from the JWT payload). Auto-assign and escalation events use `actor = 'SYSTEM'`.

The audit log entity was confirmed append-only: the `AuditLogService` has no `update` or `delete` methods. This was verified as an explicit unit test assertion.

### Phase 8 — Ticket Dependencies

The agent implemented the cross-project guard (400) and the DONE-blocking check inside `TicketsService.update()` to keep the enforcement at the service layer (not controller), ensuring it is covered by unit tests.

### Phase 9 — Attachments

`crypto.randomUUID()` (Node.js built-in) was used instead of the `uuid` npm package to avoid TypeScript type-definition issues on the target environment.

### Phase 10 — Escalation Cron

The cron expression is configurable via `process.env.ESCALATION_CRON` (defaulting to `* * * * *`). This allows the e2e tests and production deployments to use different schedules without code changes. The idempotency rule for CRITICAL tickets (set `isOverdue = true` but do not re-save if already set) was verified by a dedicated unit test.

### Phase 11 — AllExceptionsFilter

The filter normalises all errors to `{ status, error, message }` and explicitly omits stack traces in the response body. HTTP status-to-error-string mapping is done inline rather than importing external libraries.

### Phase 12 — Tests

The agent discovered that running e2e tests against a shared database requires unique usernames per test run (used `Date.now().toString(36)` as a suffix). A subtle bug was found: the logout test was logging out `devToken` indirectly because two JWTs issued within the same clock-second have identical `iat` values and therefore identical token strings. The fix was to use a dedicated throwaway user for the logout test rather than re-logging in as `DEV_USER`.

---

## Agent Handoff Used

The previous agent session (transcript ID `91386d84-71ea-44f8-8005-a478ef269faf`) completed phases 1–5 and part of phase 6. This session continued from the phase 6 branch and implemented phases 6–13 with live endpoint testing after each phase.

---

## Test Results (Final)

| Suite | Tests | Result |
|-------|-------|--------|
| Unit tests (`npm run test`) | 37 | All passing |
| E2E tests (`npm run test:e2e`) | 44 | All passing |
| **Total** | **81** | **All green** |
