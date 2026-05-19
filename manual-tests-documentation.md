# IssueFlow — Manual API Test Results Documentation

**Tester:** _______________  
**Date:** _______________  
**Environment:** `http://localhost:3000`  
**App Version / Commit:** _______________  
**Postman Collection:** IssueFlow API Tests  

---

## Test Execution Summary

| Section | Total Tests | ✅ Pass | ❌ Fail | Notes |
|---------|-------------|---------|---------|-------|
| 1. Authentication | 8 | | | |
| 2. User Management | 13 | | | |
| 3. Projects | 11 | | | |
| 4. Tickets | 19 | | | |
| 5. Ticket Status Lifecycle | 2 | | | |
| 6. Ticket Dependencies | 6 | | | |
| 7. Comments & Mentions | 7 | | | |
| 8. Attachments | 7 | | | |
| 9. Audit Log | 7 | | | |
| 10. CSV Export & Import | 6 | | | |
| 11. Auto-Assignment | 4 | | | |
| 12. Escalation Scheduler | 5 | | | |
| 13. Input Validation | 5 | | | |
| 14. End-to-End Workflow | 1 | | | |
| 15. Security & Edge Cases | 5 | | | |
| **TOTAL** | **106** | | | |

---

## Collection Variables Set During Testing

| Variable | Value Set |
|----------|-----------|
| `ADMIN_TOKEN` | |
| `DEV1_TOKEN` | |
| `DEV2_TOKEN` | |
| `ADMIN_ID` | |
| `DEV1_ID` | |
| `DEV2_ID` | |
| `DEV3_ID` | |
| `PROJECT1_ID` | |
| `PROJECT2_ID` | |
| `TICKET1_ID` | |
| `TICKET2_ID` | |
| `TICKET3_ID` | |
| `COMMENT1_ID` | |
| `ATTACHMENT1_ID` | |

---

## Section 1 — Authentication

---

### TEST-AUTH-01 — Login with valid credentials
**Request:** `POST /auth/login`  
**Body:**
```json
{ "username": "admin", "password": "Admin123!" }
```
**Expected Status:** `200 OK`  
**Actual Status:**  
**Response Body:**
```json

```
**Checks:**
- [ ] `accessToken` present and non-empty string
- [ ] `tokenType` is `"Bearer"`
- [ ] `expiresIn` is `3600`
- [ ] `password` field NOT present in response

**Result:** ✅ PASS / ❌ FAIL  
**Notes:**

---

### TEST-AUTH-02 — Login with wrong password
**Request:** `POST /auth/login`  
**Body:** `{ "username": "admin", "password": "wrongpassword" }`  
**Expected Status:** `401 Unauthorized`  
**Actual Status:**  
**Response Body:**
```json

```
**Result:** ✅ PASS / ❌ FAIL  
**Notes:**

---

### TEST-AUTH-03 — Login with non-existent username
**Request:** `POST /auth/login`  
**Body:** `{ "username": "ghost_user", "password": "anything" }`  
**Expected Status:** `401 Unauthorized`  
**Actual Status:**  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-AUTH-04 — Login with missing password field
**Request:** `POST /auth/login`  
**Body:** `{ "username": "admin" }`  
**Expected Status:** `400 Bad Request`  
**Actual Status:**  
**Response Body:**
```json

```
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-AUTH-05 — Protected route without JWT
**Request:** `GET /users` (no Authorization header)  
**Expected Status:** `401 Unauthorized`  
**Actual Status:**  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-AUTH-06 — Malformed JWT token
**Request:** `GET /users` with `Authorization: Bearer this.is.not.a.real.jwt`  
**Expected Status:** `401 Unauthorized`  
**Actual Status:**  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-AUTH-07 — GET /auth/me returns user profile
**Request:** `GET /auth/me`  
**Expected Status:** `200 OK`  
**Actual Status:**  
**Response Body:**
```json

```
**Checks:**
- [ ] Has `id`, `username`, `email`, `fullName`, `role`
- [ ] `password` NOT present
- [ ] `createdAt` NOT present

**Result:** ✅ PASS / ❌ FAIL

---

### TEST-AUTH-08 — Logout invalidates token server-side
**Step 2 — POST /auth/logout status:** *(expected 200)*  
**Step 3 — Re-use invalidated token status:** *(expected 401)*  
**Response Body (Step 3):**
```json

```
**Checks:**
- [ ] Logout returns 200
- [ ] Re-use of same token returns 401
- [ ] Error message mentions token invalid/denied

**Result:** ✅ PASS / ❌ FAIL  
**Notes:**

---

## Section 2 — User Management

---

### TEST-USER-01 — Create Admin user
**Request:** `POST /users`  
**Expected Status:** `200 OK`  
**Actual Status:**  
**Response Body:**
```json

```
**Checks:**
- [ ] Status 200 (not 201)
- [ ] Has `id`, `username`, `email`, `fullName`, `role`
- [ ] `password` NOT in response
- [ ] `role` is `"ADMIN"`

**ADMIN_ID set to:**  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-USER-02 — Create Developer 1
**Request:** `POST /users`  
**Actual Status:**  
**DEV1_ID set to:**  
**DEV1_TOKEN obtained:** YES / NO  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-USER-03 — Create Developer 2
**Request:** `POST /users`  
**Actual Status:**  
**DEV2_ID set to:**  
**DEV2_TOKEN obtained:** YES / NO  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-USER-04 — Create Developer 3 (tie-break)
**Request:** `POST /users`  
**Actual Status:**  
**DEV3_ID set to:**  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-USER-05 — Duplicate username → 409
**Request:** `POST /users` with `username: "dev1"` again  
**Expected Status:** `409 Conflict`  
**Actual Status:**  
**Response Body:**
```json

```
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-USER-06 — Duplicate email → 409
**Request:** `POST /users` with `email: "dev1@example.com"` again  
**Expected Status:** `409 Conflict`  
**Actual Status:**  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-USER-07 — Invalid role value → 400
**Request:** `POST /users` with `role: "SUPERUSER"`  
**Expected Status:** `400 Bad Request`  
**Actual Status:**  
**Response Body:**
```json

```
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-USER-08 — Short password (< 6 chars) → 400
**Request:** `POST /users` with `password: "abc"`  
**Expected Status:** `400 Bad Request`  
**Actual Status:**  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-USER-09 — GET /users list
**Request:** `GET /users`  
**Expected Status:** `200 OK`  
**Actual Status:**  
**User count returned:**  
**Response Body (first item):**
```json

```
**Checks:**
- [ ] Returns array
- [ ] Each item has `id`, `username`, `email`, `fullName`, `role`
- [ ] No item contains `password`

**Result:** ✅ PASS / ❌ FAIL

---

### TEST-USER-10 — GET /users/:userId
**Request:** `GET /users/{{DEV1_ID}}`  
**Expected Status:** `200 OK`  
**Actual Status:**  
**Response Body:**
```json

```
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-USER-11 — GET non-existent user → 404
**Request:** `GET /users/00000000-0000-0000-0000-000000000000`  
**Expected Status:** `404 Not Found`  
**Actual Status:**  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-USER-12 — POST /users/update/:userId
**Request:** `POST /users/update/{{DEV1_ID}}`  
**Body:** `{ "fullName": "Developer One Updated", "role": "ADMIN" }`  
**Expected Status:** `200 OK`  
**Actual Status:**  
**Response Body:**
```json

```
**Checks:**
- [ ] Route is POST (not PATCH) as per README
- [ ] fullName updated correctly
- [ ] role updated correctly

**Result:** ✅ PASS / ❌ FAIL

---

### TEST-USER-13 — DELETE /users/:userId
**Create temp user status:**  
**Delete status:** *(expected 200)*  
**GET after delete status:** *(expected 404)*  
**Result:** ✅ PASS / ❌ FAIL

---

## Section 3 — Projects

---

### TEST-PROJ-01 — Create Project 1
**Request:** `POST /projects`  
**Expected Status:** `200 OK`  
**Actual Status:**  
**Response Body:**
```json

```
**Checks:**
- [ ] Status 200 (not 201)
- [ ] Has `id`, `name`, `description`, `ownerId`
- [ ] `deletedAt` NOT in response
- [ ] `owner` nested object NOT in response (just `ownerId` string)

**PROJECT1_ID set to:**  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-PROJ-02 — Create Project 2
**Actual Status:**  
**PROJECT2_ID set to:**  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-PROJ-03 — Create project missing name → 400
**Expected Status:** `400 Bad Request`  
**Actual Status:**  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-PROJ-04 — GET /projects list
**Request:** `GET /projects`  
**Expected Status:** `200 OK`  
**Actual Status:**  
**Count returned:**  
**Response Body (first item):**
```json

```
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-PROJ-05 — GET /projects/:projectId
**Request:** `GET /projects/{{PROJECT1_ID}}`  
**Actual Status:**  
**Response Body:**
```json

```
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-PROJ-06 — PATCH /projects/:projectId
**Request:** `PATCH /projects/{{PROJECT1_ID}}`  
**Actual Status:**  
**Response Body:**
```json

```
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-PROJ-07 — Soft delete project
**DELETE status:** *(expected 200)*  
**GET after delete status:** *(expected 404)*  
**Soft delete confirmed (row retained):** YES / NO  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-PROJ-08 — GET /projects/deleted (ADMIN)
**Expected Status:** `200 OK`  
**Actual Status:**  
**Deleted project in response:** YES / NO  
**Response Body:**
```json

```
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-PROJ-09 — GET /projects/deleted as DEVELOPER → 403
**Expected Status:** `403 Forbidden`  
**Actual Status:**  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-PROJ-10 — Restore soft-deleted project
**Restore status:** *(expected 200)*  
**GET after restore status:** *(expected 200)*  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-PROJ-11 — GET /projects/:projectId/workload
**Request:** `GET /projects/{{PROJECT1_ID}}/workload`  
**Expected Status:** `200 OK`  
**Actual Status:**  
**Response Body:**
```json

```
**Checks:**
- [ ] Returns array
- [ ] Each item has `userId`, `username`, `openTicketCount`
- [ ] ADMIN user absent (only DEVELOPERs)
- [ ] Sorted by `openTicketCount` ASC

**Result:** ✅ PASS / ❌ FAIL

---

## Section 4 — Tickets

---

### TEST-TICK-01 — Create Ticket 1 (explicit assignee)
**Request:** `POST /tickets`  
**Expected Status:** `200 OK`  
**Actual Status:**  
**Response Body:**
```json

```
**Checks:**
- [ ] Status 200 (not 201)
- [ ] Has `id`, `title`, `description`, `status`, `priority`, `type`, `projectId`, `assigneeId`, `dueDate`, `isOverdue`
- [ ] `isOverdue: false`
- [ ] `assigneeId` matches provided value

**TICKET1_ID set to:**  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-TICK-02 — Create Ticket 2 (blocker)
**Actual Status:**  
**TICKET2_ID set to:**  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-TICK-03 — Create Ticket 3 (auto-assign)
**Actual Status:**  
**assigneeId in response:** *(should be a developer, not null)*  
**Response Body:**
```json

```
**TICKET3_ID set to:**  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-TICK-04 — Invalid priority enum → 400
**Expected Status:** `400 Bad Request`  
**Actual Status:**  
**Response Body:**
```json

```
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-TICK-05 — Invalid type enum → 400
**Expected Status:** `400 Bad Request`  
**Actual Status:**  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-TICK-06 — GET /tickets?projectId
**Count returned:**  
**All items have isOverdue field:** YES / NO  
**Response Body (first item):**
```json

```
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-TICK-07 — GET /tickets without projectId → 400
**Actual Status:**  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-TICK-08 — GET /tickets/:ticketId
**Actual Status:**  
**isOverdue value:**  
**Response Body:**
```json

```
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-TICK-09 — Status: TODO → IN_PROGRESS
**Actual Status:** *(expected 200)*  
**New status in response:**  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-TICK-10 — Backward status transition → 400
**Expected Status:** `400 Bad Request`  
**Actual Status:**  
**Error message:**  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-TICK-11 — Skip status step (IN_PROGRESS → DONE) → 400
**Expected Status:** `400 Bad Request`  
**Actual Status:**  
**Error message:**  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-TICK-12 — Status: IN_PROGRESS → IN_REVIEW
**Actual Status:** *(expected 200)*  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-TICK-13 — Status: IN_REVIEW → DONE
**Actual Status:** *(expected 200)*  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-TICK-14 — Update DONE ticket → 400
**Expected Status:** `400 Bad Request`  
**Actual Status:**  
**Error message:**  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-TICK-15 — PATCH multiple ticket fields
**Actual Status:**  
**Response Body:**
```json

```
**isOverdue reset to false after manual priority change:** YES / NO  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-TICK-16 — Soft delete ticket
**Delete status:** *(expected 200)*  
**GET after delete status:** *(expected 404)*  
**Present in active ticket list:** YES / NO  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-TICK-17 — GET /tickets/deleted (ADMIN)
**Actual Status:**  
**Deleted ticket present:** YES / NO  
**Response Body:**
```json

```
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-TICK-18 — GET /tickets/deleted as DEVELOPER → 403
**Expected Status:** `403 Forbidden`  
**Actual Status:**  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-TICK-19 — Restore soft-deleted ticket
**Restore status:** *(expected 200)*  
**GET after restore status:** *(expected 200)*  
**Result:** ✅ PASS / ❌ FAIL

---

## Section 5 — Ticket Status Lifecycle

---

### TEST-LIFE-01 — Dependency blocks DONE transition
**Add dependency status:** *(expected 200)*  
**Attempt DONE while blocker unresolved — status:** *(expected 400)*  
**Error message:**  
**Blocking ticket IDs mentioned:** YES / NO  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-LIFE-02 — DONE succeeds after blocker resolved
**Blocker (TICKET2) advanced to DONE:** YES / NO  
**Blocked ticket DONE status:** *(expected 200)*  
**Response Body:**
```json

```
**Result:** ✅ PASS / ❌ FAIL

---

## Section 6 — Ticket Dependencies

---

### TEST-DEP-01 — Add dependency (same project)
**Actual Status:** *(expected 200)*  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-DEP-02 — Cross-project dependency → 400
**Expected Status:** `400 Bad Request`  
**Actual Status:**  
**Error message:**  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-DEP-03 — Self-dependency → 400
**Expected Status:** `400 Bad Request`  
**Actual Status:**  
**Error message:**  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-DEP-04 — GET ticket dependencies
**Actual Status:**  
**Response Body:**
```json

```
**Each blocker has id, title, status:** YES / NO  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-DEP-05 — DELETE dependency
**Delete status:** *(expected 200)*  
**Dependency absent from subsequent GET:** YES / NO  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-DEP-06 — Non-existent blocker → 404
**Expected Status:** `404 Not Found`  
**Actual Status:**  
**Result:** ✅ PASS / ❌ FAIL

---

## Section 7 — Comments & Mentions

---

### TEST-COMM-01 — Create comment with @mentions
**Request:** `POST /tickets/{{TICKET3_ID}}/comments`  
**Expected Status:** `200 OK`  
**Actual Status:**  
**Response Body:**
```json

```
**Checks:**
- [ ] `mentionedUsers` array present
- [ ] `dev1` in mentionedUsers
- [ ] `dev2` in mentionedUsers (case-insensitive @DEV2 matched)
- [ ] Each mention has `id`, `username`, `fullName`

**COMMENT1_ID set to:**  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-COMM-02 — Comment without mentions has empty mentionedUsers
**Actual Status:**  
**`mentionedUsers` is empty array (not missing):** YES / NO  
**Response Body:**
```json

```
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-COMM-03 — GET ticket comments
**Actual Status:**  
**Count:**  
**All items have mentionedUsers field:** YES / NO  
**Response Body:**
```json

```
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-COMM-04 — Update comment, re-evaluate mentions
**Request:** `PATCH /tickets/{{TICKET3_ID}}/comments/{{COMMENT1_ID}}`  
**Expected Status:** `200 OK`  
**Actual Status:**  
**Response Body:**
```json

```
**Checks:**
- [ ] Old mentions (dev1, dev2) REMOVED
- [ ] New mention (dev3) ADDED
- [ ] Only dev3 in mentionedUsers

**Result:** ✅ PASS / ❌ FAIL

---

### TEST-COMM-05 — GET /users/:userId/mentions (paginated)
**Request:** `GET /users/{{DEV3_ID}}/mentions?page=1&pageSize=10`  
**Expected Status:** `200 OK`  
**Actual Status:**  
**Response Body:**
```json

```
**Checks:**
- [ ] Shape is `{ data, total, page }` (not plain array)
- [ ] `total` is a number
- [ ] `page` is `1`
- [ ] Each comment in `data` has `mentionedUsers`
- [ ] Sorted newest first

**Result:** ✅ PASS / ❌ FAIL

---

### TEST-COMM-06 — Case-insensitive @mention deduplication
**Actual Status:**  
**mentionedUsers count for admin (should be 1 not 3):**  
**Response Body:**
```json

```
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-COMM-07 — DELETE comment
**Delete status:** *(expected 200)*  
**Result:** ✅ PASS / ❌ FAIL

---

## Section 8 — Attachments

---

### TEST-ATT-01 — Upload PNG attachment
**Request:** `POST /tickets/{{TICKET3_ID}}/attachments` (multipart, file=test.png)  
**Expected Status:** `200 OK`  
**Actual Status:**  
**Response Body:**
```json

```
**Checks:**
- [ ] Has `id`, `ticketId`, `filename`, `contentType`
- [ ] `contentType` is `"image/png"`
- [ ] `storagePath` NOT in response
- [ ] `sizeBytes` NOT in response

**ATTACHMENT1_ID set to:**  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-ATT-02 — Upload PDF attachment
**Actual Status:**  
**contentType in response:** *(expected application/pdf)*  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-ATT-03 — Upload TXT attachment
**Actual Status:**  
**contentType in response:** *(expected text/plain)*  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-ATT-04 — Disallowed MIME type → 400
**Expected Status:** `400 Bad Request`  
**Actual Status:**  
**Error message:**  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-ATT-05 — File > 10 MB → 400
**Expected Status:** `400 Bad Request`  
**Actual Status:**  
**Error message:**  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-ATT-06 — GET ticket attachments
**Actual Status:**  
**Count:**  
**Response Body:**
```json

```
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-ATT-07 — DELETE attachment
**Delete status:** *(expected 200)*  
**Attachment absent from subsequent GET:** YES / NO  
**Result:** ✅ PASS / ❌ FAIL

---

## Section 9 — Audit Log

---

### TEST-AUDIT-01 — GET /audit-logs (all)
**Actual Status:**  
**Total entries:**  
**Response Body (first 3 entries):**
```json

```
**Checks:**
- [ ] Each entry has `id`, `action`, `entityType`, `entityId`, `actor`, `performedBy`, `timestamp`

**Result:** ✅ PASS / ❌ FAIL

---

### TEST-AUDIT-02 — Filter by entityType=TICKET
**Actual Status:**  
**Count:**  
**All entries have entityType=TICKET:** YES / NO  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-AUDIT-03 — AUTO_ASSIGN entries have actor=SYSTEM
**Actual Status:**  
**Count:**  
**All entries actor=SYSTEM:** YES / NO  
**Sample entry:**
```json

```
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-AUDIT-04 — Filter by entityId
**Actual Status:**  
**Count:**  
**All entries for TICKET3:** YES / NO  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-AUDIT-05 — Filter by actor=SYSTEM
**Actual Status:**  
**Count:**  
**All entries actor=SYSTEM:** YES / NO  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-AUDIT-06 — Filter by date range
**Actual Status:**  
**Count:**  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-AUDIT-07 — No DELETE route on audit logs
**DELETE attempt status:** *(expected 404)*  
**Actual Status:**  
**Audit log is append-only:** YES / NO  
**Result:** ✅ PASS / ❌ FAIL

---

## Section 10 — CSV Export & Import

---

### TEST-CSV-01 — Export tickets to CSV
**Request:** `GET /tickets/export?projectId={{PROJECT1_ID}}`  
**Expected Status:** `200 OK`  
**Actual Status:**  
**Content-Type header:**  
**Content-Disposition header:**  
**CSV header row (first line):**  
**Column order correct (id,title,description,status,priority,type,assigneeId):** YES / NO  
**Sample data rows:**
```

```
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-CSV-02 — RFC 4180 quoting in CSV export
**Ticket with comma in title created:** YES / NO  
**CSV line for that ticket:**
```

```
**Quoted field shown:** YES / NO  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-CSV-03 — CSV import full success
**Request:** `POST /tickets/import` (3 valid rows)  
**Expected Status:** `200 OK`  
**Actual Status:**  
**Response Body:**
```json

```
**Checks:**
- [ ] `created: 3`
- [ ] `failed: 0`
- [ ] `errors: []`

**Result:** ✅ PASS / ❌ FAIL

---

### TEST-CSV-04 — CSV import partial failure
**Response Body:**
```json

```
**Checks:**
- [ ] `created: 2`
- [ ] `failed: 1`
- [ ] `errors` contains row-specific error message

**Result:** ✅ PASS / ❌ FAIL

---

### TEST-CSV-05 — Import without projectId → 400
**Actual Status:**  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-CSV-06 — Import without file → 400
**Actual Status:**  
**Result:** ✅ PASS / ❌ FAIL

---

## Section 11 — Auto-Assignment

---

### TEST-AUTO-01 — Auto-assign to least loaded developer
**Workload before creation:**
```json

```
**Expected assignee (least loaded):**  
**Actual assigneeId in response:**  
**Match:** YES / NO  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-AUTO-02 — PATCH doesn't trigger auto-assign
**assigneeId after creation:**  
**assigneeId after PATCH (title only):**  
**Same value (no re-assign):** YES / NO  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-AUTO-03 — Auto-assign in fresh project
**assigneeId in response:**  
**Expected: DEV1_ID (oldest developer, tie-break):**  
**Match:** YES / NO  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-AUTO-04 — AUTO_ASSIGN in audit log (actor=SYSTEM)
**Count:**  
**All entries actor=SYSTEM:** YES / NO  
**Sample entry:**
```json

```
**Result:** ✅ PASS / ❌ FAIL

---

## Section 12 — Escalation Scheduler

---

### TEST-ESC-01 — Escalation: LOW → MEDIUM after 1 scheduler run
**Ticket created with priority=LOW, dueDate=past:** YES / NO  
**Time waited:** _____ seconds  
**GET response priority:** *(expected MEDIUM)*  
**GET response status:** *(should be unchanged)*  
**GET response isOverdue:** *(expected false)*  
**Full GET Response:**
```json

```
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-ESC-02 — Escalation idempotency (CRITICAL stays CRITICAL)
**After 1st scheduler cycle — priority:** *(expected CRITICAL)* | **isOverdue:** *(expected true)*  
**After 2nd scheduler cycle — priority:** *(expected CRITICAL)* | **isOverdue:** *(expected true)*  
**priority unchanged from CRITICAL:** YES / NO  
**isOverdue=true:** YES / NO  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-ESC-03 — Manual priority change resets isOverdue
**PATCH status:** *(expected 200)*  
**priority after PATCH:** *(expected LOW)*  
**isOverdue after PATCH:** *(expected false)*  
**Response Body:**
```json

```
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-ESC-04 — Escalation audit log entries
**Count:**  
**All entries actor=SYSTEM:** YES / NO  
**Sample entry:**
```json

```
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-ESC-05 — No escalation without dueDate
**priority after 60s:** *(expected LOW)*  
**isOverdue:** *(expected false)*  
**Result:** ✅ PASS / ❌ FAIL

---

## Section 13 — Input Validation

---

### TEST-VAL-01 — Unknown field in body → 400
**Actual Status:**  
**Response Body:**
```json

```
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-VAL-02 — Invalid UUID in path param
**Actual Status:**  
**Response Body:**
```json

```
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-VAL-03 — Invalid email format → 400
**Expected Status:** `400 Bad Request`  
**Actual Status:**  
**Error message:**  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-VAL-04 — Error response shape verification
**Error response has `status` field:** YES / NO  
**Error response has `error` field:** YES / NO  
**Error response has `message` field:** YES / NO  
**No stack trace exposed:** YES / NO  
**Sample error response:**
```json

```
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-VAL-05 — ADMIN-only route as DEVELOPER → 403
**Actual Status:**  
**Response Body:**
```json

```
**Result:** ✅ PASS / ❌ FAIL

---

## Section 14 — End-to-End Workflow

---

### TEST-E2E-01 — Complete project/ticket lifecycle
| Step | Description | Actual Status | Expected |
|------|-------------|---------------|----------|
| 1 | Create E2E project | | 200 |
| 2 | Create ticket (auto-assign) | | 200 |
| 3 | Add comment with @mention | | 200 |
| 4 | Upload attachment | | 200 |
| 5a | Status → IN_PROGRESS | | 200 |
| 5b | Status → IN_REVIEW | | 200 |
| 5c | Status → DONE | | 200 |
| 6 | Audit log count for ticket | | ≥4 entries |
| 7 | Soft delete project | | 200 |
| 8 | GET deleted project | | 404 |
| 9 | Restore project | | 200 |

**Step 2 — assigneeId auto-assigned:**  
**Step 6 — Audit log entries for ticket:**
```json

```
**Overall Result:** ✅ PASS / ❌ FAIL  
**Notes:**

---

## Section 15 — Security & Edge Cases

---

### TEST-SEC-01 — Password never in any response
| Endpoint | password field absent? |
|----------|----------------------|
| GET /users | YES / NO |
| GET /users/:id | YES / NO |
| POST /users | YES / NO |
| GET /auth/me | YES / NO |

**Result:** ✅ PASS / ❌ FAIL

---

### TEST-SEC-02 — deletedAt not in standard responses
**GET /projects has deletedAt:** YES / NO *(should be NO)*  
**GET /tickets has deletedAt:** YES / NO *(should be NO)*  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-SEC-03 — Soft-deleted ticket hidden from standard GET
**Ticket soft-deleted:** YES  
**Absent from GET /tickets list:** YES / NO  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-SEC-04 — Expired/invalid token → 401
**Reference TEST-AUTH-06 result:** ✅ PASS / ❌ FAIL  
**Reference TEST-AUTH-08 (logout invalidation) result:** ✅ PASS / ❌ FAIL  
**Result:** ✅ PASS / ❌ FAIL

---

### TEST-SEC-05 — Correct HTTP methods
| Route | Correct Method Used | Result |
|-------|---------------------|--------|
| POST /users/update/:userId (not PATCH) | YES / NO | ✅ / ❌ |
| POST /tickets/:ticketId/restore (not PUT) | YES / NO | ✅ / ❌ |
| POST /projects/:projectId/restore (not PUT) | YES / NO | ✅ / ❌ |
| DELETE is soft (row retained) | YES / NO | ✅ / ❌ |

**Result:** ✅ PASS / ❌ FAIL

---

## Final Notes & Observations

### Issues Found
*(List any failing tests with a brief description of the problem)*

| Test ID | Issue Description | Severity |
|---------|-------------------|----------|
| | | |

### Overall Assessment

**Total Tests Run:** 106  
**Total Pass:** ___  
**Total Fail:** ___  
**Pass Rate:** ___%  

**Backend Application Status:**  
- [ ] All critical paths working
- [ ] All validation rules enforced
- [ ] All security constraints met
- [ ] All business logic (auto-assign, escalation, dependencies) working
- [ ] CSV export/import functional
- [ ] Audit logging complete

**Signed off by:** _______________  
**Date:** _______________
