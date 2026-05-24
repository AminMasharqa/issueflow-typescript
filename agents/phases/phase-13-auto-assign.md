# Phase 13 – Auto-Assignment

## Context
Tests for auto-assignment logic (unit) and the auto-assignment behavior on ticket creation (e2e).
This phase covers section 13 of TESTS.md.

## Auto-Assign Algorithm (source of truth)
When a ticket is created **without** an explicit `assigneeId`:

1. Query ALL `DEVELOPER` role users globally.
2. LEFT JOIN their open (non-DONE, non-deleted) tickets scoped to **this project** (`project_id = $projectId`).
3. Count open tickets per developer in this project → `open_count`.
4. ORDER BY `open_count ASC`, then `u.created_at ASC` (oldest registration breaks ties).
5. LIMIT 1 → assign the winner.

**Edge cases:**
- **Brand-new project (no tickets yet):** every developer has `open_count = 0`; tie-break by `created_at ASC` → oldest globally-registered developer is assigned.
- **No DEVELOPER users exist in the system:** `assigneeId` remains `null`; no error thrown.
- **Explicit `assigneeId` in DTO:** skip auto-assign entirely — query is never called.
- **PATCH (update):** never triggers auto-assign regardless of current `assigneeId` value.

## Prerequisites
- Application running (npm run start:dev or test app module)
- Docker: postgres container up
- Seed helpers available (`test/SeedHelpers.ts`)
- No `project_members` table usage — candidates are all global DEVELOPER users.

## Output Files
- `src/tickets/auto-assign.service.spec.ts`   ← unit tests
- `test/auto-assign.e2e-spec.ts`              ← e2e tests

## Tests to Implement

### Unit Tests (file: `src/tickets/auto-assign.service.spec.ts`)

| ID | Test Name | Done |
|----|-----------|------|
| U-AA-01 | Ticket without assigneeId triggers auto-assignment (query called) | [ ] |
| U-AA-02 | SQL filters by DEVELOPER role and scopes ticket count to project_id | [ ] |
| U-AA-03 | User with fewest non-DONE tickets in the project is selected | [ ] |
| U-AA-04 | Tie-broken by earliest `createdAt` — SQL orders by open_count ASC then created_at ASC | [ ] |
| U-AA-05 | If no DEVELOPER exists in the system, `assigneeId` remains null and no error is thrown | [ ] |
| U-AA-06 | Ticket with explicit `assigneeId` bypasses auto-assign — query never called | [ ] |
| U-AA-07 | Auto-assignment is not triggered on ticket `PATCH` | [ ] |
| U-AA-08 | Audit log entry created with `actor = null` (`SYSTEM`) and `action = AUTO_ASSIGN` | [ ] |

### E2E Tests (file: `test/auto-assign.e2e-spec.ts`)

| ID | Test Name | Done |
|----|-----------|------|
| E-AA-01 | Create ticket without assigneeId in a project that has a developer → response has a valid assigneeId | [ ] |
| E-AA-02 | Brand-new project with no prior tickets → global least-loaded DEVELOPER is assigned (not null) | [ ] |
| E-AA-03 | Audit log has AUTO_ASSIGN entry with `actor = SYSTEM` after auto-assignment | [ ] |
| E-AA-04 | Least-loaded DEVELOPER (by open tickets in the project) is picked when two exist with different workloads | [ ] |

## Agent Checklist (complete in order)
- [ ] Read MASTER.md
- [ ] Read this file
- [ ] Fix `autoAssign()` in `src/tickets/tickets.service.ts` if needed
- [ ] Implement unit tests → run `npm run test auto-assign` → all green
- [ ] Implement e2e tests → run `npm run test:e2e auto-assign` → all green
- [ ] Update STATUS.md row for Phase 13
- [ ] Commit: "test(phase-13): auto-assignment — N tests passing"
- [ ] Output session summary

## Known Gotchas for This Phase
- "Non-DONE tickets" means `status IN (TODO, IN_PROGRESS, IN_REVIEW)` — DONE tickets must NOT count toward workload.
- The LEFT JOIN means a developer with zero tickets in the project still appears (with `open_count = 0`).
- For E-AA-04, seed two developers and assign one 3 tickets in the project before the assertion ticket — the dev with 0 project tickets must win.
- For E-AA-02, create a fresh project and a fresh dev user, then create a ticket — the new dev (0 global open tickets) must be assigned.
- The audit entry must have `action = 'AUTO_ASSIGN'` and `performedBy = null` (`actor = 'SYSTEM'`).
- No `project_members` table is involved — do NOT use or import `addProjectMember`.
