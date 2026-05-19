# IssueFlow — Complete Manual Postman Test Plan

> **How to use this document**
>
> 1. Execute every test case in the order listed within each section.
> 2. After every request, look for the **📋 Copy to Docs** block — paste exactly those fields into `manual-tests-documentation.md` as instructed.
> 3. Variables in `{{double_braces}}` are Postman Collection Variables — set them as described in Section 0.
> 4. Every test case has an **Expected** block. Compare it to your actual result and mark ✅ PASS or ❌ FAIL.

---

## Section 0 — Environment & Postman Setup

### 0.1 Postman Collection Variables

Create a **Collection** in Postman named `IssueFlow API Tests` and add these initial variables:


| Variable         | Initial Value           | Description                            |
| ---------------- | ----------------------- | -------------------------------------- |
| `BASE_URL`       | `http://localhost:3000` | App base URL                           |
| `ADMIN_TOKEN`    | *(empty)*               | JWT for admin user — filled by test    |
| `DEV1_TOKEN`     | *(empty)*               | JWT for developer 1 — filled by test   |
| `DEV2_TOKEN`     | *(empty)*               | JWT for developer 2 — filled by test   |
| `ADMIN_ID`       | *(empty)*               | Admin user UUID                        |
| `DEV1_ID`        | *(empty)*               | Developer 1 UUID                       |
| `DEV2_ID`        | *(empty)*               | Developer 2 UUID                       |
| `DEV3_ID`        | *(empty)*               | Developer 3 UUID (for tie-break tests) |
| `PROJECT1_ID`    | *(empty)*               | Project 1 UUID                         |
| `PROJECT2_ID`    | *(empty)*               | Project 2 UUID                         |
| `TICKET1_ID`     | *(empty)*               | Ticket 1 UUID                          |
| `TICKET2_ID`     | *(empty)*               | Ticket 2 UUID (blocker)                |
| `TICKET3_ID`     | *(empty)*               | Ticket 3 UUID                          |
| `COMMENT1_ID`    | *(empty)*               | Comment 1 UUID                         |
| `ATTACHMENT1_ID` | *(empty)*               | Attachment 1 UUID                      |


### 0.2 Authorization Header Convention

For all authenticated requests use:

- **Type**: `Bearer Token`
- **Token**: Reference the appropriate token variable (e.g., `{{ADMIN_TOKEN}}`)

Alternatively, add to every request header:

```
Authorization: Bearer {{ADMIN_TOKEN}}
```

### 0.3 Prerequisites

- App running: `npm run start:dev`
- Docker PostgreSQL + Redis running: `docker compose up -d`
- Database is **clean** (no prior data) — restart docker volume if needed
- Have two small test files ready on your desktop:
  - `test.png` (any PNG image under 1 MB)
  - `test.pdf` (any PDF under 1 MB)
  - `test.txt` (any text file)
  - `test.exe` or `test.mp4` (for invalid MIME type test)

---

## Section 1 — Authentication

### TEST-AUTH-01: Login with valid credentials (needs a pre-existing user)

> **Note**: Since `POST /users` requires auth, the first user must be created via DB seed or by temporarily making the endpoint public. For this test plan, assume you have seeded one admin user: username `admin`, password `Admin123!`.

**Request:**

```
POST {{BASE_URL}}/auth/login
Content-Type: application/json

{
  "username": "admin",
  "password": "Admin123!"
}
```

**Expected:**

- Status: `200 OK`
- Body contains: `accessToken` (non-empty string), `tokenType: "Bearer"`, `expiresIn: 3600`
- Body does NOT contain: `password`

**Action:** Copy the `accessToken` value and set `{{ADMIN_TOKEN}}` collection variable.

📋 **Copy to Docs:**

```
### TEST-AUTH-01 — Login with valid credentials
- Request: POST /auth/login
- Body: { "username": "admin", "password": "Admin123!" }
- Status: [paste actual status code]
- Response Body: [paste full response JSON]
- Result: ✅ PASS / ❌ FAIL
- Notes: [any observations]
```

---

### TEST-AUTH-02: Login with wrong password

**Request:**

```
POST {{BASE_URL}}/auth/login
Content-Type: application/json

{
  "username": "admin",
  "password": "wrongpassword"
}
```

**Expected:**

- Status: `401 Unauthorized`
- Body contains: `message: "Invalid credentials"`

📋 **Copy to Docs:**

```
### TEST-AUTH-02 — Login with wrong password
- Request: POST /auth/login
- Status: [actual]
- Response Body: [paste JSON]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-AUTH-03: Login with non-existent username

**Request:**

```
POST {{BASE_URL}}/auth/login
Content-Type: application/json

{
  "username": "ghost_user",
  "password": "anything"
}
```

**Expected:**

- Status: `401 Unauthorized`

📋 **Copy to Docs:**

```
### TEST-AUTH-03 — Login with non-existent username
- Status: [actual] | Result: ✅ PASS / ❌ FAIL
```

---

### TEST-AUTH-04: Login with missing fields (validation)

**Request:**

```
POST {{BASE_URL}}/auth/login
Content-Type: application/json

{
  "username": "admin"
}
```

**Expected:**

- Status: `400 Bad Request`
- Body contains: `error: "Bad Request"`, `message` describes missing `password`

📋 **Copy to Docs:**

```
### TEST-AUTH-04 — Login with missing password field
- Status: [actual] | Response: [paste JSON] | Result: ✅ PASS / ❌ FAIL
```

---

### TEST-AUTH-05: Access protected route without JWT

**Request:**

```
GET {{BASE_URL}}/users
(No Authorization header)
```

**Expected:**

- Status: `401 Unauthorized`

📋 **Copy to Docs:**

```
### TEST-AUTH-05 — Protected route without JWT
- Request: GET /users (no token)
- Status: [actual] | Result: ✅ PASS / ❌ FAIL
```

---

### TEST-AUTH-06: Access protected route with malformed JWT

**Request:**

```
GET {{BASE_URL}}/users
Authorization: Bearer this.is.not.a.real.jwt
```

**Expected:**

- Status: `401 Unauthorized`

📋 **Copy to Docs:**

```
### TEST-AUTH-06 — Malformed JWT token
- Status: [actual] | Result: ✅ PASS / ❌ FAIL
```

---

### TEST-AUTH-07: GET /auth/me — returns authenticated user profile

**Request:**

```
GET {{BASE_URL}}/auth/me
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:**

- Status: `200 OK`
- Body contains: `id`, `username`, `email`, `fullName`, `role`
- Body does NOT contain: `password`, `createdAt`

📋 **Copy to Docs:**

```
### TEST-AUTH-07 — GET /auth/me
- Status: [actual]
- Response Body: [paste JSON]
- Contains password field?: YES ❌ / NO ✅
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-AUTH-08: POST /auth/logout — invalidates token

**Step 1 — Login again to get a fresh token for invalidation:**

```
POST {{BASE_URL}}/auth/login
Body: { "username": "admin", "password": "Admin123!" }
```

Save the returned `accessToken` as `TEMP_TOKEN`.

**Step 2 — Use that token to call logout:**

```
POST {{BASE_URL}}/auth/logout
Authorization: Bearer TEMP_TOKEN_VALUE_HERE
```

**Expected for Step 2:**

- Status: `200 OK`

**Step 3 — Try to use the same (now invalidated) token:**

```
GET {{BASE_URL}}/auth/me
Authorization: Bearer TEMP_TOKEN_VALUE_HERE
```

**Expected for Step 3:**

- Status: `401 Unauthorized`
- Message confirms token is invalid/denied

📋 **Copy to Docs:**

```
### TEST-AUTH-08 — Logout invalidates token server-side
- Step 2 logout status: [actual]
- Step 3 re-use status: [actual] (expected 401)
- Token truly invalidated?: YES ✅ / NO ❌
- Result: ✅ PASS / ❌ FAIL
```

---

## Section 2 — User Management

### TEST-USER-01: Create Admin user (POST /users)

> Requires `{{ADMIN_TOKEN}}` from Section 1.

**Request:**

```
POST {{BASE_URL}}/users
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{
  "username": "alice_admin",
  "email": "alice@example.com",
  "fullName": "Alice Admin",
  "password": "Password123!",
  "role": "ADMIN"
}
```

**Expected:**

- Status: `200 OK`
- Body contains: `id`, `username: "alice_admin"`, `email`, `fullName`, `role: "ADMIN"`
- Body does NOT contain: `password`

**Action:** Save returned `id` as `{{ADMIN_ID}}` if this is your primary admin, or note the value.

📋 **Copy to Docs:**

```
### TEST-USER-01 — Create Admin user
- Status: [actual]
- Response Body: [paste full JSON]
- password field present?: YES ❌ / NO ✅
- id saved as ADMIN_ID: [paste UUID]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-USER-02: Create Developer user 1 (dev1)

**Request:**

```
POST {{BASE_URL}}/users
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{
  "username": "dev1",
  "email": "dev1@example.com",
  "fullName": "Developer One",
  "password": "Password123!",
  "role": "DEVELOPER"
}
```

**Expected:**

- Status: `200 OK`
- `role: "DEVELOPER"`

**Action:** Save `id` as `{{DEV1_ID}}`. Log in as dev1 and save token as `{{DEV1_TOKEN}}`:

```
POST {{BASE_URL}}/auth/login
Body: { "username": "dev1", "password": "Password123!" }
```

📋 **Copy to Docs:**

```
### TEST-USER-02 — Create Developer 1
- Status: [actual] | DEV1_ID: [paste UUID]
- DEV1_TOKEN obtained: YES ✅ / NO ❌
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-USER-03: Create Developer user 2 (dev2)

**Request:**

```
POST {{BASE_URL}}/users
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{
  "username": "dev2",
  "email": "dev2@example.com",
  "fullName": "Developer Two",
  "password": "Password123!",
  "role": "DEVELOPER"
}
```

**Action:** Save `id` as `{{DEV2_ID}}`. Login as dev2, save token as `{{DEV2_TOKEN}}`.

📋 **Copy to Docs:**

```
### TEST-USER-03 — Create Developer 2
- Status: [actual] | DEV2_ID: [paste UUID]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-USER-04: Create Developer user 3 (dev3) — for tie-break testing

**Request:**

```
POST {{BASE_URL}}/users
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{
  "username": "dev3",
  "email": "dev3@example.com",
  "fullName": "Developer Three",
  "password": "Password123!",
  "role": "DEVELOPER"
}
```

**Action:** Save `id` as `{{DEV3_ID}}`.

📋 **Copy to Docs:**

```
### TEST-USER-04 — Create Developer 3 (tie-break)
- Status: [actual] | DEV3_ID: [paste UUID]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-USER-05: Duplicate username returns 409

**Request:**

```
POST {{BASE_URL}}/users
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{
  "username": "dev1",
  "email": "different@example.com",
  "fullName": "Another Person",
  "password": "Password123!",
  "role": "DEVELOPER"
}
```

**Expected:**

- Status: `409 Conflict`
- Body: `{ "status": 409, "error": "Conflict", "message": "..." }`

📋 **Copy to Docs:**

```
### TEST-USER-05 — Duplicate username → 409
- Status: [actual]
- Response Body: [paste JSON]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-USER-06: Duplicate email returns 409

**Request:**

```
POST {{BASE_URL}}/users
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{
  "username": "uniqueuser",
  "email": "dev1@example.com",
  "fullName": "Another Person",
  "password": "Password123!",
  "role": "DEVELOPER"
}
```

**Expected:**

- Status: `409 Conflict`

📋 **Copy to Docs:**

```
### TEST-USER-06 — Duplicate email → 409
- Status: [actual] | Result: ✅ PASS / ❌ FAIL
```

---

### TEST-USER-07: Invalid role value returns 400

**Request:**

```
POST {{BASE_URL}}/users
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{
  "username": "baduser",
  "email": "bad@example.com",
  "fullName": "Bad User",
  "password": "Password123!",
  "role": "SUPERUSER"
}
```

**Expected:**

- Status: `400 Bad Request`
- Message mentions `role` is invalid / must be ADMIN or DEVELOPER

📋 **Copy to Docs:**

```
### TEST-USER-07 — Invalid role value → 400
- Status: [actual]
- Response Body: [paste JSON]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-USER-08: Short password (< 6 chars) returns 400

**Request:**

```
POST {{BASE_URL}}/users
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{
  "username": "shortpw",
  "email": "short@example.com",
  "fullName": "Short Pass",
  "password": "abc",
  "role": "DEVELOPER"
}
```

**Expected:**

- Status: `400 Bad Request`

📋 **Copy to Docs:**

```
### TEST-USER-08 — Short password → 400
- Status: [actual] | Result: ✅ PASS / ❌ FAIL
```

---

### TEST-USER-09: GET /users — returns all users (no passwords)

**Request:**

```
GET {{BASE_URL}}/users
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:**

- Status: `200 OK`
- Body: array of users
- Each item has: `id`, `username`, `email`, `fullName`, `role`
- None of the items have a `password` field

📋 **Copy to Docs:**

```
### TEST-USER-09 — GET /users list
- Status: [actual]
- Number of users returned: [count]
- All items have expected fields: YES ✅ / NO ❌
- Any item has password field: YES ❌ / NO ✅
- Response Body (first item): [paste first user JSON]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-USER-10: GET /users/:userId — returns single user

**Request:**

```
GET {{BASE_URL}}/users/{{DEV1_ID}}
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:**

- Status: `200 OK`
- Body: single user object with `id: {{DEV1_ID}}`

📋 **Copy to Docs:**

```
### TEST-USER-10 — GET /users/:userId
- Status: [actual]
- Response Body: [paste JSON]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-USER-11: GET /users/:userId — non-existent ID returns 404

**Request:**

```
GET {{BASE_URL}}/users/00000000-0000-0000-0000-000000000000
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:**

- Status: `404 Not Found`

📋 **Copy to Docs:**

```
### TEST-USER-11 — GET non-existent user → 404
- Status: [actual] | Result: ✅ PASS / ❌ FAIL
```

---

### TEST-USER-12: POST /users/update/:userId — update fullName and role

**Request:**

```
POST {{BASE_URL}}/users/update/{{DEV1_ID}}
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{
  "fullName": "Developer One Updated",
  "role": "ADMIN"
}
```

**Expected:**

- Status: `200 OK`
- Body shows updated `fullName` and `role`

📋 **Copy to Docs:**

```
### TEST-USER-12 — POST /users/update/:userId
- Status: [actual]
- Response Body: [paste JSON]
- fullName updated: [value shown]
- role updated: [value shown]
- Result: ✅ PASS / ❌ FAIL
```

**Cleanup:** Revert dev1 back to DEVELOPER role:

```
POST {{BASE_URL}}/users/update/{{DEV1_ID}}
Body: { "role": "DEVELOPER" }
```

---

### TEST-USER-13: DELETE /users/:userId — returns 200

**Create a throwaway user first:**

```
POST {{BASE_URL}}/users
Body: { "username": "tobedeleted", "email": "delete@test.com", "fullName": "Delete Me", "password": "Password123!", "role": "DEVELOPER" }
```

Save its `id` as `TEMP_USER_ID`.

**Request:**

```
DELETE {{BASE_URL}}/users/TEMP_USER_ID
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:**

- Status: `200 OK`

**Verify deletion:**

```
GET {{BASE_URL}}/users/TEMP_USER_ID
```

Expected: `404 Not Found`

📋 **Copy to Docs:**

```
### TEST-USER-13 — DELETE /users/:userId
- Delete status: [actual]
- Follow-up GET status: [actual] (expected 404)
- Result: ✅ PASS / ❌ FAIL
```

---

## Section 3 — Projects

### TEST-PROJ-01: Create Project 1

**Request:**

```
POST {{BASE_URL}}/projects
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{
  "name": "Alpha Project",
  "description": "First test project",
  "ownerId": "{{ADMIN_ID}}"
}
```

**Expected:**

- Status: `200 OK`
- Body: `{ id, name: "Alpha Project", description, ownerId }`
- No `deletedAt`, `createdAt`, or `owner` nested object

**Action:** Save `id` as `{{PROJECT1_ID}}`.

📋 **Copy to Docs:**

```
### TEST-PROJ-01 — Create Project 1
- Status: [actual]
- Response Body: [paste JSON]
- PROJECT1_ID: [paste UUID]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-PROJ-02: Create Project 2

**Request:**

```
POST {{BASE_URL}}/projects
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{
  "name": "Beta Project",
  "description": "Second test project",
  "ownerId": "{{ADMIN_ID}}"
}
```

**Action:** Save `id` as `{{PROJECT2_ID}}`.

📋 **Copy to Docs:**

```
### TEST-PROJ-02 — Create Project 2
- Status: [actual] | PROJECT2_ID: [paste UUID]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-PROJ-03: Create project with missing name → 400

**Request:**

```
POST {{BASE_URL}}/projects
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{
  "description": "Missing name",
  "ownerId": "{{ADMIN_ID}}"
}
```

**Expected:**

- Status: `400 Bad Request`

📋 **Copy to Docs:**

```
### TEST-PROJ-03 — Create project missing name → 400
- Status: [actual] | Result: ✅ PASS / ❌ FAIL
```

---

### TEST-PROJ-04: GET /projects — list active projects

**Request:**

```
GET {{BASE_URL}}/projects
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:**

- Status: `200 OK`
- Array with at least 2 items
- Each has: `id`, `name`, `description`, `ownerId`
- No `deletedAt` in body

📋 **Copy to Docs:**

```
### TEST-PROJ-04 — GET /projects list
- Status: [actual]
- Count returned: [number]
- Response Body (first item): [paste JSON]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-PROJ-05: GET /projects/:projectId — single project

**Request:**

```
GET {{BASE_URL}}/projects/{{PROJECT1_ID}}
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:**

- Status: `200 OK`
- `id == {{PROJECT1_ID}}`

📋 **Copy to Docs:**

```
### TEST-PROJ-05 — GET /projects/:projectId
- Status: [actual]
- Response Body: [paste JSON]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-PROJ-06: PATCH /projects/:projectId — update name and description

**Request:**

```
PATCH {{BASE_URL}}/projects/{{PROJECT1_ID}}
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{
  "name": "Alpha Project (Updated)",
  "description": "Updated description"
}
```

**Expected:**

- Status: `200 OK`
- Updated fields reflected in response

📋 **Copy to Docs:**

```
### TEST-PROJ-06 — PATCH /projects/:projectId
- Status: [actual]
- Response Body: [paste JSON]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-PROJ-07: DELETE /projects/:projectId — soft delete

**Create a project to soft-delete:**

```
POST {{BASE_URL}}/projects
Body: { "name": "To Be Deleted", "description": "temp", "ownerId": "{{ADMIN_ID}}" }
```

Save `id` as `SOFT_DEL_PROJ_ID`.

**Delete it:**

```
DELETE {{BASE_URL}}/projects/SOFT_DEL_PROJ_ID
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:** Status: `200 OK`

**Verify it's gone from active list:**

```
GET {{BASE_URL}}/projects/SOFT_DEL_PROJ_ID
```

**Expected:** Status: `404 Not Found` (soft-deleted projects are hidden from standard GET)

📋 **Copy to Docs:**

```
### TEST-PROJ-07 — Soft delete project
- Delete status: [actual]
- GET after delete status: [actual] (expected 404)
- Row removed from DB?: NO (soft delete) ✅ confirmed by ADMIN restore test below
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-PROJ-08: GET /projects/deleted — ADMIN only (sees soft-deleted)

**Request:**

```
GET {{BASE_URL}}/projects/deleted
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:**

- Status: `200 OK`
- Array includes the project deleted in TEST-PROJ-07

📋 **Copy to Docs:**

```
### TEST-PROJ-08 — GET /projects/deleted (ADMIN)
- Status: [actual]
- Deleted project appears in list: YES ✅ / NO ❌
- Response Body: [paste JSON array]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-PROJ-09: GET /projects/deleted — non-ADMIN returns 403

**Request:**

```
GET {{BASE_URL}}/projects/deleted
Authorization: Bearer {{DEV1_TOKEN}}
```

**Expected:**

- Status: `403 Forbidden`

📋 **Copy to Docs:**

```
### TEST-PROJ-09 — GET /projects/deleted as DEVELOPER → 403
- Status: [actual] | Result: ✅ PASS / ❌ FAIL
```

---

### TEST-PROJ-10: POST /projects/:projectId/restore — ADMIN only

**Request:**

```
POST {{BASE_URL}}/projects/SOFT_DEL_PROJ_ID/restore
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:**

- Status: `200 OK`

**Verify it's back in active list:**

```
GET {{BASE_URL}}/projects/SOFT_DEL_PROJ_ID
```

Expected: `200 OK` with project data

📋 **Copy to Docs:**

```
### TEST-PROJ-10 — Restore soft-deleted project
- Restore status: [actual]
- GET after restore status: [actual] (expected 200)
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-PROJ-11: GET /projects/workload — returns DEVELOPER workload

**Request:**

```
GET {{BASE_URL}}/projects/{{PROJECT1_ID}}/workload
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:**

- Status: `200 OK`
- Array of `{ userId, username, openTicketCount }` sorted by `openTicketCount` ASC
- Only DEVELOPER role users appear (no admin)

📋 **Copy to Docs:**

```
### TEST-PROJ-11 — GET /projects/:projectId/workload
- Status: [actual]
- Response Body: [paste JSON array]
- ADMIN user absent from list: YES ✅ / NO ❌
- Sorted by openTicketCount ASC: YES ✅ / NO ❌
- Result: ✅ PASS / ❌ FAIL
```

---

## Section 4 — Tickets

### TEST-TICK-01: Create Ticket 1 with explicit assigneeId

**Request:**

```
POST {{BASE_URL}}/tickets
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{
  "title": "Fix login bug",
  "description": "Users cannot login with correct credentials",
  "status": "TODO",
  "priority": "HIGH",
  "type": "BUG",
  "projectId": "{{PROJECT1_ID}}",
  "assigneeId": "{{DEV1_ID}}",
  "dueDate": "2030-01-01T00:00:00Z"
}
```

**Expected:**

- Status: `200 OK`
- Body has: `id`, `title`, `description`, `status: "TODO"`, `priority: "HIGH"`, `type: "BUG"`, `projectId`, `assigneeId`, `dueDate`, `isOverdue: false`

**Action:** Save `id` as `{{TICKET1_ID}}`.

📋 **Copy to Docs:**

```
### TEST-TICK-01 — Create Ticket 1 (explicit assignee)
- Status: [actual]
- Response Body: [paste full JSON]
- isOverdue field present: YES ✅ / NO ❌
- TICKET1_ID: [paste UUID]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-TICK-02: Create Ticket 2 (will be used as a blocker)

**Request:**

```
POST {{BASE_URL}}/tickets
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{
  "title": "Setup CI pipeline",
  "description": "Configure GitHub Actions",
  "status": "TODO",
  "priority": "MEDIUM",
  "type": "TECHNICAL",
  "projectId": "{{PROJECT1_ID}}",
  "assigneeId": "{{DEV2_ID}}"
}
```

**Action:** Save `id` as `{{TICKET2_ID}}`.

📋 **Copy to Docs:**

```
### TEST-TICK-02 — Create Ticket 2 (future blocker)
- Status: [actual] | TICKET2_ID: [paste UUID]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-TICK-03: Create Ticket 3 — auto-assign (no assigneeId)

**Request:**

```
POST {{BASE_URL}}/tickets
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{
  "title": "Write unit tests",
  "description": "Cover all service methods",
  "priority": "LOW",
  "type": "TECHNICAL",
  "projectId": "{{PROJECT1_ID}}"
}
```

**Expected:**

- Status: `200 OK`
- `assigneeId` is NOT null (auto-assigned to a developer)
- `assigneeId` is one of `{{DEV1_ID}}`, `{{DEV2_ID}}`, or `{{DEV3_ID}}`

**Action:** Save `id` as `{{TICKET3_ID}}`. Note which developer was auto-assigned.

📋 **Copy to Docs:**

```
### TEST-TICK-03 — Auto-assignment (no assigneeId provided)
- Status: [actual]
- assigneeId in response: [value] (should be a developer UUID)
- Response Body: [paste JSON]
- Correct auto-assignment: YES ✅ / NO ❌
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-TICK-04: Create Ticket with invalid enum values → 400

**Request:**

```
POST {{BASE_URL}}/tickets
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{
  "title": "Bad ticket",
  "priority": "URGENT",
  "type": "BUG",
  "projectId": "{{PROJECT1_ID}}"
}
```

**Expected:**

- Status: `400 Bad Request`
- Message mentions `priority` is invalid

📋 **Copy to Docs:**

```
### TEST-TICK-04 — Invalid priority enum → 400
- Status: [actual]
- Response Body: [paste JSON]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-TICK-05: Create Ticket with invalid type enum → 400

**Request:**

```
POST {{BASE_URL}}/tickets
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{
  "title": "Bad ticket",
  "priority": "HIGH",
  "type": "TASK",
  "projectId": "{{PROJECT1_ID}}"
}
```

**Expected:**

- Status: `400 Bad Request`

📋 **Copy to Docs:**

```
### TEST-TICK-05 — Invalid type enum → 400
- Status: [actual] | Result: ✅ PASS / ❌ FAIL
```

---

### TEST-TICK-06: GET /tickets?projectId — list project tickets

**Request:**

```
GET {{BASE_URL}}/tickets?projectId={{PROJECT1_ID}}
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:**

- Status: `200 OK`
- Array with at least 3 tickets
- Each item has: `isOverdue` field

📋 **Copy to Docs:**

```
### TEST-TICK-06 — GET /tickets?projectId
- Status: [actual]
- Count returned: [number]
- All items have isOverdue field: YES ✅ / NO ❌
- Response Body (first item): [paste JSON]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-TICK-07: GET /tickets without projectId → 400

**Request:**

```
GET {{BASE_URL}}/tickets
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:**

- Status: `400 Bad Request`
- Message says `projectId` is required

📋 **Copy to Docs:**

```
### TEST-TICK-07 — GET /tickets without projectId → 400
- Status: [actual] | Result: ✅ PASS / ❌ FAIL
```

---

### TEST-TICK-08: GET /tickets/:ticketId — single ticket

**Request:**

```
GET {{BASE_URL}}/tickets/{{TICKET1_ID}}
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:**

- Status: `200 OK`
- `id == {{TICKET1_ID}}`
- Has `isOverdue: false`

📋 **Copy to Docs:**

```
### TEST-TICK-08 — GET /tickets/:ticketId
- Status: [actual]
- Response Body: [paste JSON]
- isOverdue value: [value]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-TICK-09: PATCH /tickets/:ticketId — valid forward status transition TODO → IN_PROGRESS

**Request:**

```
PATCH {{BASE_URL}}/tickets/{{TICKET1_ID}}
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{
  "status": "IN_PROGRESS"
}
```

**Expected:**

- Status: `200 OK`
- `status: "IN_PROGRESS"` in response

📋 **Copy to Docs:**

```
### TEST-TICK-09 — Status: TODO → IN_PROGRESS
- Status: [actual]
- New status in response: [value]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-TICK-10: PATCH /tickets/:ticketId — backward status transition → 400

**Request:**

```
PATCH {{BASE_URL}}/tickets/{{TICKET1_ID}}
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{
  "status": "TODO"
}
```

**Expected:**

- Status: `400 Bad Request`
- Message mentions backward transition

📋 **Copy to Docs:**

```
### TEST-TICK-10 — Backward status transition → 400
- Status: [actual]
- Error message: [paste message field]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-TICK-11: PATCH /tickets/:ticketId — skip status step → 400

**Request:**

```
PATCH {{BASE_URL}}/tickets/{{TICKET1_ID}}
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{
  "status": "DONE"
}
```

(Ticket is currently IN_PROGRESS — jumping to DONE skips IN_REVIEW)

**Expected:**

- Status: `400 Bad Request`
- Message mentions must advance one step

📋 **Copy to Docs:**

```
### TEST-TICK-11 — Skip status step (IN_PROGRESS → DONE) → 400
- Status: [actual]
- Error message: [paste]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-TICK-12: Status lifecycle — advance to IN_REVIEW

**Request:**

```
PATCH {{BASE_URL}}/tickets/{{TICKET1_ID}}
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{ "status": "IN_REVIEW" }
```

**Expected:** Status `200 OK`, `status: "IN_REVIEW"`

📋 **Copy to Docs:**

```
### TEST-TICK-12 — Status: IN_PROGRESS → IN_REVIEW
- Status: [actual] | Result: ✅ PASS / ❌ FAIL
```

---

### TEST-TICK-13: Status lifecycle — advance to DONE

**Request:**

```
PATCH {{BASE_URL}}/tickets/{{TICKET1_ID}}
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{ "status": "DONE" }
```

**Expected:** Status `200 OK`, `status: "DONE"`

📋 **Copy to Docs:**

```
### TEST-TICK-13 — Status: IN_REVIEW → DONE
- Status: [actual] | Result: ✅ PASS / ❌ FAIL
```

---

### TEST-TICK-14: Update DONE ticket → 400

**Request:**

```
PATCH {{BASE_URL}}/tickets/{{TICKET1_ID}}
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{ "title": "Trying to update a DONE ticket" }
```

**Expected:**

- Status: `400 Bad Request`
- Message: "Cannot update a ticket with status DONE"

📋 **Copy to Docs:**

```
### TEST-TICK-14 — Update DONE ticket → 400
- Status: [actual]
- Error message: [paste]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-TICK-15: PATCH ticket — update multiple fields

**Request:**

```
PATCH {{BASE_URL}}/tickets/{{TICKET2_ID}}
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{
  "title": "Setup CI pipeline (Updated)",
  "description": "Configure GitHub Actions + CD pipeline",
  "assigneeId": "{{DEV1_ID}}",
  "priority": "HIGH",
  "dueDate": "2030-06-01T00:00:00Z"
}
```

**Expected:**

- Status: `200 OK`
- All fields updated in response
- `isOverdue: false` (manual priority change resets it)

📋 **Copy to Docs:**

```
### TEST-TICK-15 — PATCH multiple fields
- Status: [actual]
- Response Body: [paste JSON]
- isOverdue reset to false: YES ✅ / NO ❌
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-TICK-16: DELETE /tickets/:ticketId — soft delete

**Create a throw-away ticket:**

```
POST {{BASE_URL}}/tickets
Body: { "title": "Temp ticket", "priority": "LOW", "type": "BUG", "projectId": "{{PROJECT1_ID}}" }
```

Save `id` as `TEMP_TICKET_ID`.

**Delete it:**

```
DELETE {{BASE_URL}}/tickets/TEMP_TICKET_ID
Authorization: Bearer {{ADMIN_TOKEN}}
```

Expected: `200 OK`

**Verify it's gone from active list:**

```
GET {{BASE_URL}}/tickets/TEMP_TICKET_ID
Authorization: Bearer {{ADMIN_TOKEN}}
```

Expected: `404 Not Found`

**Verify it's NOT in normal list:**

```
GET {{BASE_URL}}/tickets?projectId={{PROJECT1_ID}}
```

Confirm TEMP_TICKET_ID is absent.

📋 **Copy to Docs:**

```
### TEST-TICK-16 — Soft delete ticket
- Delete status: [actual]
- GET after delete: [actual] (expected 404)
- Present in active ticket list: YES ❌ / NO ✅
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-TICK-17: GET /tickets/deleted — ADMIN only

**Request:**

```
GET {{BASE_URL}}/tickets/deleted?projectId={{PROJECT1_ID}}
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:**

- Status: `200 OK`
- Array includes the soft-deleted ticket from TEST-TICK-16

📋 **Copy to Docs:**

```
### TEST-TICK-17 — GET /tickets/deleted (ADMIN)
- Status: [actual]
- Deleted ticket present: YES ✅ / NO ❌
- Response Body: [paste JSON array]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-TICK-18: GET /tickets/deleted — DEVELOPER returns 403

**Request:**

```
GET {{BASE_URL}}/tickets/deleted?projectId={{PROJECT1_ID}}
Authorization: Bearer {{DEV1_TOKEN}}
```

**Expected:** Status `403 Forbidden`

📋 **Copy to Docs:**

```
### TEST-TICK-18 — GET /tickets/deleted as DEVELOPER → 403
- Status: [actual] | Result: ✅ PASS / ❌ FAIL
```

---

### TEST-TICK-19: POST /tickets/:ticketId/restore — ADMIN only

**Request:**

```
POST {{BASE_URL}}/tickets/TEMP_TICKET_ID/restore
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:** Status `200 OK`

**Verify it's back:**

```
GET {{BASE_URL}}/tickets/TEMP_TICKET_ID
```

Expected: `200 OK`

📋 **Copy to Docs:**

```
### TEST-TICK-19 — Restore soft-deleted ticket
- Restore status: [actual]
- GET after restore: [actual] (expected 200)
- Result: ✅ PASS / ❌ FAIL
```

---

## Section 5 — Ticket Status Lifecycle (Full Flow)

### TEST-LIFE-01: Full lifecycle with dependency blocking DONE transition

**Setup — Create two tickets in PROJECT1:**

- **Blocker ticket** (TICKET2 — already created): currently in TODO
- **Blocked ticket** (create new):

```
POST {{BASE_URL}}/tickets
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{
  "title": "Deploy application",
  "priority": "HIGH",
  "type": "TECHNICAL",
  "projectId": "{{PROJECT1_ID}}"
}
```

Save `id` as `{{DEPLOY_TICKET_ID}}`.

**Add dependency — Deploy ticket is blocked by CI ticket (TICKET2):**

```
POST {{BASE_URL}}/tickets/{{DEPLOY_TICKET_ID}}/dependencies
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{
  "blockedBy": "{{TICKET2_ID}}"
}
```

Expected: `200 OK`

**Advance DEPLOY ticket to IN_REVIEW:**

```
PATCH {{BASE_URL}}/tickets/{{DEPLOY_TICKET_ID}}
Body: { "status": "IN_PROGRESS" }
```

Then:

```
PATCH {{BASE_URL}}/tickets/{{DEPLOY_TICKET_ID}}
Body: { "status": "IN_REVIEW" }
```

**Attempt to mark DEPLOY ticket as DONE while CI (TICKET2) is still TODO:**

```
PATCH {{BASE_URL}}/tickets/{{DEPLOY_TICKET_ID}}
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{ "status": "DONE" }
```

**Expected:**

- Status: `400 Bad Request`
- Error message lists the blocking ticket ID

📋 **Copy to Docs:**

```
### TEST-LIFE-01 — Dependency blocks DONE transition
- Add dependency status: [actual]
- Attempt DONE while blocker unresolved status: [actual] (expected 400)
- Error message: [paste full message]
- Blocking ticket IDs mentioned: YES ✅ / NO ❌
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-LIFE-02: Resolve blocker then DONE succeeds

**Advance TICKET2 (CI) through full lifecycle:**

```
PATCH {{BASE_URL}}/tickets/{{TICKET2_ID}}
Body: { "status": "IN_PROGRESS" }
```

```
PATCH {{BASE_URL}}/tickets/{{TICKET2_ID}}
Body: { "status": "IN_REVIEW" }
```

```
PATCH {{BASE_URL}}/tickets/{{TICKET2_ID}}
Body: { "status": "DONE" }
```

**Now retry DONE on DEPLOY ticket:**

```
PATCH {{BASE_URL}}/tickets/{{DEPLOY_TICKET_ID}}
Body: { "status": "DONE" }
```

**Expected:**

- Status: `200 OK`
- `status: "DONE"`

📋 **Copy to Docs:**

```
### TEST-LIFE-02 — DONE succeeds after blocker resolved
- Blocker (TICKET2) advanced to DONE: ✅
- Blocked ticket DONE status: [actual]
- Response Body: [paste JSON]
- Result: ✅ PASS / ❌ FAIL
```

---

## Section 6 — Ticket Dependencies

### TEST-DEP-01: Add dependency — same project ✅

(Already done in TEST-LIFE-01. Reference that result here, or repeat if needed.)

**Request:**

```
POST {{BASE_URL}}/tickets/{{TICKET3_ID}}/dependencies
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{
  "blockedBy": "{{TICKET2_ID}}"
}
```

**Expected:** `200 OK`

📋 **Copy to Docs:**

```
### TEST-DEP-01 — Add dependency (same project)
- Status: [actual] | Result: ✅ PASS / ❌ FAIL
```

---

### TEST-DEP-02: Add dependency — cross-project → 400

**First create a ticket in PROJECT2:**

```
POST {{BASE_URL}}/tickets
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{
  "title": "Project 2 ticket",
  "priority": "LOW",
  "type": "FEATURE",
  "projectId": "{{PROJECT2_ID}}"
}
```

Save `id` as `PROJ2_TICKET_ID`.

**Try to add cross-project dependency:**

```
POST {{BASE_URL}}/tickets/{{TICKET3_ID}}/dependencies
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{
  "blockedBy": "PROJ2_TICKET_ID"
}
```

**Expected:**

- Status: `400 Bad Request`
- Message: "Both tickets must belong to the same project"

📋 **Copy to Docs:**

```
### TEST-DEP-02 — Cross-project dependency → 400
- Status: [actual]
- Error message: [paste]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-DEP-03: Self-dependency → 400

**Request:**

```
POST {{BASE_URL}}/tickets/{{TICKET3_ID}}/dependencies
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{
  "blockedBy": "{{TICKET3_ID}}"
}
```

**Expected:**

- Status: `400 Bad Request`
- Message: "A ticket cannot block itself"

📋 **Copy to Docs:**

```
### TEST-DEP-03 — Self-dependency → 400
- Status: [actual]
- Error message: [paste]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-DEP-04: GET /tickets/:ticketId/dependencies

**Request:**

```
GET {{BASE_URL}}/tickets/{{TICKET3_ID}}/dependencies
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:**

- Status: `200 OK`
- Array of blockers, each with: `id`, `title`, `status`

📋 **Copy to Docs:**

```
### TEST-DEP-04 — GET ticket dependencies
- Status: [actual]
- Response Body: [paste JSON array]
- Each blocker has id, title, status: YES ✅ / NO ❌
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-DEP-05: DELETE dependency

**Request:**

```
DELETE {{BASE_URL}}/tickets/{{TICKET3_ID}}/dependencies/{{TICKET2_ID}}
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:** `200 OK`

**Verify:**

```
GET {{BASE_URL}}/tickets/{{TICKET3_ID}}/dependencies
```

Expected: empty array or TICKET2 no longer in list.

📋 **Copy to Docs:**

```
### TEST-DEP-05 — DELETE dependency
- Delete status: [actual]
- Dependency absent from subsequent GET: YES ✅ / NO ❌
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-DEP-06: Add dependency where blocker ticket doesn't exist → 404

**Request:**

```
POST {{BASE_URL}}/tickets/{{TICKET3_ID}}/dependencies
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{ "blockedBy": "00000000-0000-0000-0000-000000000000" }
```

**Expected:** `404 Not Found`

📋 **Copy to Docs:**

```
### TEST-DEP-06 — Non-existent blocker → 404
- Status: [actual] | Result: ✅ PASS / ❌ FAIL
```

---

## Section 7 — Comments & Mentions

### TEST-COMM-01: POST comment with @mention

**Request:**

```
POST {{BASE_URL}}/tickets/{{TICKET3_ID}}/comments
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{
  "authorId": "{{ADMIN_ID}}",
  "content": "Please review this @dev1 and @DEV2 when you have time"
}
```

**Expected:**

- Status: `200 OK`
- Body contains `mentionedUsers` array
- `mentionedUsers` includes dev1 and dev2 (case-insensitive: `@DEV2` matches username `dev2`)
- Each mentioned user has: `id`, `username`, `fullName`

**Action:** Save `id` as `{{COMMENT1_ID}}`.

📋 **Copy to Docs:**

```
### TEST-COMM-01 — Create comment with @mentions
- Status: [actual]
- Response Body: [paste full JSON]
- mentionedUsers array present: YES ✅ / NO ❌
- dev1 found in mentionedUsers: YES ✅ / NO ❌
- dev2 found (case-insensitive @DEV2): YES ✅ / NO ❌
- COMMENT1_ID: [paste UUID]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-COMM-02: POST comment with no mentions — mentionedUsers is empty array

**Request:**

```
POST {{BASE_URL}}/tickets/{{TICKET3_ID}}/comments
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{
  "authorId": "{{ADMIN_ID}}",
  "content": "No mentions in this comment"
}
```

**Expected:**

- `mentionedUsers: []` (empty, not absent)

📋 **Copy to Docs:**

```
### TEST-COMM-02 — Comment without mentions
- Status: [actual]
- mentionedUsers is empty array: YES ✅ / NO ❌
- Response Body: [paste JSON]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-COMM-03: GET /tickets/:ticketId/comments — list all comments

**Request:**

```
GET {{BASE_URL}}/tickets/{{TICKET3_ID}}/comments
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:**

- Status: `200 OK`
- Array of comments, each with `mentionedUsers` field

📋 **Copy to Docs:**

```
### TEST-COMM-03 — GET ticket comments
- Status: [actual]
- Count: [number]
- All items have mentionedUsers: YES ✅ / NO ❌
- Response Body: [paste JSON array]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-COMM-04: PATCH comment — update content, re-evaluate mentions (add new, remove old)

**Request:**

```
PATCH {{BASE_URL}}/tickets/{{TICKET3_ID}}/comments/{{COMMENT1_ID}}
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{
  "content": "Updated: please check @dev3 (removed dev1 and dev2 mentions)"
}
```

**Expected:**

- Status: `200 OK`
- `mentionedUsers` now contains ONLY dev3
- dev1 and dev2 are NOT in mentionedUsers (removed)

📋 **Copy to Docs:**

```
### TEST-COMM-04 — Update comment, re-evaluate mentions
- Status: [actual]
- Response Body: [paste JSON]
- Old mentions (dev1, dev2) removed: YES ✅ / NO ❌
- New mention (dev3) added: YES ✅ / NO ❌
- mentionedUsers: [paste array]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-COMM-05: GET /users/:userId/mentions — paginated response

**Request:**

```
GET {{BASE_URL}}/users/{{DEV3_ID}}/mentions?page=1&pageSize=10
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:**

- Status: `200 OK`
- Body: `{ "data": [...], "total": <number>, "page": 1 }`
- `data` contains comments where dev3 is mentioned (at least the one from TEST-COMM-04)
- Each comment in `data` has `mentionedUsers` field
- Results are sorted newest first

📋 **Copy to Docs:**

```
### TEST-COMM-05 — GET /users/:userId/mentions
- Status: [actual]
- Response Body: [paste full JSON]
- Shape is { data, total, page }: YES ✅ / NO ❌
- total: [value]
- data[0] has mentionedUsers: YES ✅ / NO ❌
- Sorted newest first: YES ✅ / NO ❌
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-COMM-06: Mentions — case-insensitive matching (@ADMIN vs admin)

**Request:**

```
POST {{BASE_URL}}/tickets/{{TICKET3_ID}}/comments
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{
  "authorId": "{{DEV1_ID}}",
  "content": "CC @ADMIN @Admin @admin — all three should resolve to one mention"
}
```

**Expected:**

- Status: `200 OK`
- `mentionedUsers` has exactly 1 entry for the admin user (de-duplicated)

📋 **Copy to Docs:**

```
### TEST-COMM-06 — Case-insensitive @mention deduplication
- Status: [actual]
- mentionedUsers count (should be 1 not 3): [value]
- Response Body: [paste JSON]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-COMM-07: DELETE /tickets/:ticketId/comments/:commentId

**Create a throwaway comment:**

```
POST {{BASE_URL}}/tickets/{{TICKET3_ID}}/comments
Body: { "authorId": "{{ADMIN_ID}}", "content": "To be deleted" }
```

Save `id` as `TEMP_COMMENT_ID`.

**Delete it:**

```
DELETE {{BASE_URL}}/tickets/{{TICKET3_ID}}/comments/TEMP_COMMENT_ID
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:** `200 OK`

📋 **Copy to Docs:**

```
### TEST-COMM-07 — DELETE comment
- Status: [actual] | Result: ✅ PASS / ❌ FAIL
```

---

## Section 8 — Attachments

### TEST-ATT-01: Upload valid PNG attachment

**Request:**

```
POST {{BASE_URL}}/tickets/{{TICKET3_ID}}/attachments
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: multipart/form-data

form-data key: file
form-data value: [select test.png file]
```

**Expected:**

- Status: `200 OK`
- Body: `{ id, ticketId, filename, contentType: "image/png" }`
- Body does NOT contain: `storagePath`, `sizeBytes`, `uploadedAt`

**Action:** Save `id` as `{{ATTACHMENT1_ID}}`.

📋 **Copy to Docs:**

```
### TEST-ATT-01 — Upload PNG attachment
- Status: [actual]
- Response Body: [paste JSON]
- contentType: [value]
- storagePath in response: YES ❌ / NO ✅
- ATTACHMENT1_ID: [paste UUID]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-ATT-02: Upload valid PDF attachment

**Request:**

```
POST {{BASE_URL}}/tickets/{{TICKET3_ID}}/attachments
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: multipart/form-data

file: [select test.pdf]
```

**Expected:**

- Status: `200 OK`
- `contentType: "application/pdf"`

📋 **Copy to Docs:**

```
### TEST-ATT-02 — Upload PDF attachment
- Status: [actual] | contentType: [value] | Result: ✅ PASS / ❌ FAIL
```

---

### TEST-ATT-03: Upload TXT attachment

**Request:**

```
POST {{BASE_URL}}/tickets/{{TICKET3_ID}}/attachments
file: [select test.txt]
```

**Expected:**

- Status: `200 OK`
- `contentType: "text/plain"`

📋 **Copy to Docs:**

```
### TEST-ATT-03 — Upload TXT attachment
- Status: [actual] | Result: ✅ PASS / ❌ FAIL
```

---

### TEST-ATT-04: Upload disallowed MIME type → 400

**Request:**

```
POST {{BASE_URL}}/tickets/{{TICKET3_ID}}/attachments
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: multipart/form-data

file: [select test.exe or rename a file to test.mp4]
```

**Expected:**

- Status: `400 Bad Request`
- Message mentions unsupported MIME type

📋 **Copy to Docs:**

```
### TEST-ATT-04 — Disallowed MIME type → 400
- Status: [actual]
- Error message: [paste]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-ATT-05: Upload file exceeding 10 MB → 400

> Create a 12 MB file: in terminal `fsutil file createnew bigfile.bin 12582912` (Windows) or `dd if=/dev/zero of=bigfile.bin bs=1M count=12` (Linux/Mac). Rename to `bigfile.txt` so Multer doesn't reject on MIME first.

**Request:**

```
POST {{BASE_URL}}/tickets/{{TICKET3_ID}}/attachments
file: [select bigfile.txt — 12 MB text file]
```

**Expected:**

- Status: `400 Bad Request`
- Message: "File size exceeds the 10 MB limit"

📋 **Copy to Docs:**

```
### TEST-ATT-05 — File > 10MB → 400
- Status: [actual]
- Error message: [paste]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-ATT-06: GET /tickets/:ticketId/attachments

**Request:**

```
GET {{BASE_URL}}/tickets/{{TICKET3_ID}}/attachments
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:**

- Status: `200 OK`
- Array with at least 3 items (PNG, PDF, TXT from tests above)
- Each has: `id`, `ticketId`, `filename`, `contentType`

📋 **Copy to Docs:**

```
### TEST-ATT-06 — GET ticket attachments
- Status: [actual]
- Count: [number]
- Response Body: [paste JSON array]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-ATT-07: DELETE /tickets/:ticketId/attachments/:attachmentId

**Request:**

```
DELETE {{BASE_URL}}/tickets/{{TICKET3_ID}}/attachments/{{ATTACHMENT1_ID}}
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:** `200 OK`

**Verify file is gone from list:**

```
GET {{BASE_URL}}/tickets/{{TICKET3_ID}}/attachments
```

Confirm ATTACHMENT1_ID is absent.

📋 **Copy to Docs:**

```
### TEST-ATT-07 — DELETE attachment
- Delete status: [actual]
- Attachment absent from subsequent GET: YES ✅ / NO ❌
- Result: ✅ PASS / ❌ FAIL
```

---

## Section 9 — Audit Log

### TEST-AUDIT-01: GET /audit-logs — no filters (returns all)

**Request:**

```
GET {{BASE_URL}}/audit-logs
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:**

- Status: `200 OK`
- Large array of log entries from all previous operations
- Each entry has: `id`, `action`, `entityType`, `entityId`, `actor`, `performedBy`, `timestamp`

📋 **Copy to Docs:**

```
### TEST-AUDIT-01 — GET /audit-logs (all)
- Status: [actual]
- Total entries returned: [count]
- Response Body (first 3 entries): [paste JSON array sliced to 3]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-AUDIT-02: Filter by entityType=TICKET

**Request:**

```
GET {{BASE_URL}}/audit-logs?entityType=TICKET
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:**

- Status: `200 OK`
- All entries have `entityType: "TICKET"`

📋 **Copy to Docs:**

```
### TEST-AUDIT-02 — Filter audit logs by entityType=TICKET
- Status: [actual]
- All entries entityType=TICKET: YES ✅ / NO ❌
- Count: [number]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-AUDIT-03: Filter by action=AUTO_ASSIGN — verify SYSTEM actor

**Request:**

```
GET {{BASE_URL}}/audit-logs?action=AUTO_ASSIGN
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:**

- Status: `200 OK`
- All entries have `actor: "SYSTEM"`
- Corresponds to TICKET3 auto-assignment (and any others)

📋 **Copy to Docs:**

```
### TEST-AUDIT-03 — Audit logs for AUTO_ASSIGN (SYSTEM actor)
- Status: [actual]
- All entries actor=SYSTEM: YES ✅ / NO ❌
- Count: [number]
- Sample entry: [paste one entry JSON]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-AUDIT-04: Filter by entityId — specific ticket's history

**Request:**

```
GET {{BASE_URL}}/audit-logs?entityId={{TICKET3_ID}}
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:**

- Status: `200 OK`
- Only entries for TICKET3

📋 **Copy to Docs:**

```
### TEST-AUDIT-04 — Filter by entityId
- Status: [actual]
- Count: [number]
- All entries are for TICKET3: YES ✅ / NO ❌
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-AUDIT-05: Filter by actor=SYSTEM

**Request:**

```
GET {{BASE_URL}}/audit-logs?actor=SYSTEM
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:**

- All entries have `actor: "SYSTEM"`
- Includes AUTO_ASSIGN entries

📋 **Copy to Docs:**

```
### TEST-AUDIT-05 — Filter by actor=SYSTEM
- Status: [actual]
- Count: [number]
- All SYSTEM actor: YES ✅ / NO ❌
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-AUDIT-06: Filter by date range

**Request:**

```
GET {{BASE_URL}}/audit-logs?from=2026-01-01T00:00:00Z&to=2026-12-31T23:59:59Z
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:**

- Status: `200 OK`
- Returns entries within date range (should include all test entries if run today)

📋 **Copy to Docs:**

```
### TEST-AUDIT-06 — Filter audit logs by date range
- Status: [actual]
- Count: [number]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-AUDIT-07: Verify audit log is append-only (no direct DELETE route)

> The audit-log API exposes only `GET /audit-logs`. There is no DELETE or PATCH endpoint.

**Verify no audit-log mutation route exists:**

```
DELETE {{BASE_URL}}/audit-logs/any-id
Authorization: Bearer {{ADMIN_TOKEN}}
```

Expected: `404 Not Found` (route doesn't exist)

📋 **Copy to Docs:**

```
### TEST-AUDIT-07 — No DELETE route on audit logs
- DELETE status: [actual] (expected 404)
- Audit log append-only confirmed: YES ✅ / NO ❌
- Result: ✅ PASS / ❌ FAIL
```

---

## Section 10 — CSV Export & Import

### TEST-CSV-01: Export tickets to CSV — correct Content-Type

**Request:**

```
GET {{BASE_URL}}/tickets/export?projectId={{PROJECT1_ID}}
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:**

- Status: `200 OK`
- Response header: `Content-Type: text/csv`
- Response header: `Content-Disposition: attachment; filename="tickets.csv"`
- Body: CSV text with header row: `id,title,description,status,priority,type,assigneeId`
- Columns in exact order: id, title, description, status, priority, type, assigneeId

📋 **Copy to Docs:**

```
### TEST-CSV-01 — Export tickets to CSV
- Status: [actual]
- Content-Type header: [paste value]
- Content-Disposition header: [paste value]
- CSV first line (header row): [paste]
- Column order correct: YES ✅ / NO ❌
- Sample data rows: [paste 2-3 rows]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-CSV-02: Export CSV — fields with commas are properly quoted (RFC 4180)

**First, create a ticket with a comma in the description:**

```
POST {{BASE_URL}}/tickets
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{
  "title": "Ticket with, comma in title",
  "description": "Description with \"quotes\" and, commas",
  "priority": "LOW",
  "type": "FEATURE",
  "projectId": "{{PROJECT1_ID}}"
}
```

**Export again and check the CSV:**

```
GET {{BASE_URL}}/tickets/export?projectId={{PROJECT1_ID}}
```

**Expected:**

- Title field is wrapped in double-quotes in the CSV
- Commas inside quoted fields do not break the column structure

📋 **Copy to Docs:**

```
### TEST-CSV-02 — RFC 4180 quoting in CSV export
- Ticket with comma created: YES ✅
- Export shows quoted field: YES ✅ / NO ❌
- CSV line for that ticket: [paste the raw CSV line]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-CSV-03: Import tickets from CSV — full success

**Create a CSV file named `import_test.csv`:**

```csv
title,description,status,priority,type,assigneeId
"Import ticket 1","From CSV import","TODO","HIGH","BUG",""
"Import ticket 2","Another import","TODO","MEDIUM","FEATURE",""
"Import ticket 3","Third ticket","TODO","LOW","TECHNICAL",""
```

**Request:**

```
POST {{BASE_URL}}/tickets/import
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: multipart/form-data

file: [select import_test.csv]
projectId: {{PROJECT1_ID}}
```

**Expected:**

- Status: `200 OK`
- Body: `{ "created": 3, "failed": 0, "errors": [] }`

📋 **Copy to Docs:**

```
### TEST-CSV-03 — CSV import full success
- Status: [actual]
- Response Body: [paste JSON]
- created: [value] (expected 3)
- failed: [value] (expected 0)
- errors: [value] (expected [])
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-CSV-04: Import CSV — partial failure with invalid rows

**Create a CSV file named `import_partial.csv`:**

```csv
title,description,status,priority,type,assigneeId
"Valid ticket","Good row","TODO","HIGH","BUG",""
"Bad row","Invalid priority","TODO","EXTREME","BUG",""
"Another valid","Good row","TODO","LOW","FEATURE",""
```

**Request:**

```
POST {{BASE_URL}}/tickets/import
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: multipart/form-data

file: [select import_partial.csv]
projectId: {{PROJECT1_ID}}
```

**Expected:**

- Status: `200 OK`
- `created: 2`, `failed: 1`
- `errors[0]` mentions "row 3" and describes the invalid priority

📋 **Copy to Docs:**

```
### TEST-CSV-04 — CSV import partial failure
- Status: [actual]
- Response Body: [paste full JSON]
- created: [value] (expected 2)
- failed: [value] (expected 1)
- errors array: [paste array]
- Error mentions row number: YES ✅ / NO ❌
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-CSV-05: Import CSV — missing projectId → 400

**Request:**

```
POST {{BASE_URL}}/tickets/import
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: multipart/form-data

file: [select import_test.csv]
(no projectId field)
```

**Expected:** `400 Bad Request`

📋 **Copy to Docs:**

```
### TEST-CSV-05 — Import without projectId → 400
- Status: [actual] | Result: ✅ PASS / ❌ FAIL
```

---

### TEST-CSV-06: Import CSV — no file → 400

**Request:**

```
POST {{BASE_URL}}/tickets/import
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: multipart/form-data

projectId: {{PROJECT1_ID}}
(no file field)
```

**Expected:** `400 Bad Request`

📋 **Copy to Docs:**

```
### TEST-CSV-06 — Import without file → 400
- Status: [actual] | Result: ✅ PASS / ❌ FAIL
```

---

## Section 11 — Auto-Assignment Scenarios

### TEST-AUTO-01: Auto-assign goes to least-loaded developer

**Setup:** Check current workload for PROJECT1:

```
GET {{BASE_URL}}/projects/{{PROJECT1_ID}}/workload
```

Note which developer has the fewest open tickets.

**Create a ticket without assigneeId:**

```
POST {{BASE_URL}}/tickets
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{
  "title": "Auto-assign test ticket",
  "priority": "MEDIUM",
  "type": "FEATURE",
  "projectId": "{{PROJECT1_ID}}"
}
```

**Expected:**

- `assigneeId` is the developer with the lowest `openTicketCount` from the workload check

📋 **Copy to Docs:**

```
### TEST-AUTO-01 — Auto-assign to least loaded developer
- Workload before creation: [paste workload JSON]
- Expected assignee (least loaded): [username]
- Actual assigneeId in response: [value]
- Match: YES ✅ / NO ❌
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-AUTO-02: Auto-assign NOT triggered on PATCH

**Create ticket WITHOUT assigneeId (auto-assigned to some developer):**

```
POST {{BASE_URL}}/tickets
Body: { "title": "Patch test", "priority": "LOW", "type": "BUG", "projectId": "{{PROJECT1_ID}}" }
```

Note the `assigneeId` returned. Save ticket `id` as `PATCH_TEST_TICKET`.

**PATCH the ticket (change title only, do NOT include assigneeId):**

```
PATCH {{BASE_URL}}/tickets/PATCH_TEST_TICKET
Body: { "title": "Patch test (updated title)" }
```

**Expected:**

- Status: `200 OK`
- `assigneeId` UNCHANGED (same as after creation — not re-assigned)

📋 **Copy to Docs:**

```
### TEST-AUTO-02 — PATCH doesn't trigger auto-assign
- assigneeId after create: [value]
- assigneeId after PATCH: [value]
- Same value (no re-assign): YES ✅ / NO ❌
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-AUTO-03: Auto-assign with no DEVELOPER users — assigneeId is null

**Create a project with a new owner who is ADMIN, and NO developers in any workload:**

> This test requires creating a fresh project that no tickets are in yet, and verifying null assignment. Since all three devs exist, to simulate this you can:
>
> 1. Create a ticket with an explicit `assigneeId` = null (not provided), in PROJECT2 which no developer has tickets in.
>
> Actually, the auto-assign query looks at ALL developers globally (any DEVELOPER role user). Since DEV1, DEV2, DEV3 exist, they're always candidates. To test null-assignee, you would need to delete all developers — which is destructive. 
>
> **Alternative approach:** Verify the behavior via the workload endpoint and audit logs.

**Create ticket in PROJECT2 (no prior tickets for developers):**

```
POST {{BASE_URL}}/tickets
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{
  "title": "Auto-assign in project2",
  "priority": "LOW",
  "type": "FEATURE",
  "projectId": "{{PROJECT2_ID}}"
}
```

**Expected:**

- `assigneeId` is NOT null (developers exist globally)
- Assigned to developer with fewest tickets globally (all have same count = 0 in project2 scope, so tie-broken by oldest createdAt — should be DEV1)

📋 **Copy to Docs:**

```
### TEST-AUTO-03 — Auto-assign in fresh project
- assigneeId in response: [value]
- Expected: DEV1_ID (oldest registered developer) due to tie-break
- Match: YES ✅ / NO ❌
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-AUTO-04: Verify auto-assign audit log entry (actor=SYSTEM)

```
GET {{BASE_URL}}/audit-logs?action=AUTO_ASSIGN
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:**

- At least one entry
- `actor: "SYSTEM"` on all entries
- `payload` contains `assigneeId`

📋 **Copy to Docs:**

```
### TEST-AUTO-04 — Auto-assign audit log entry
- Entries found: [count]
- actor=SYSTEM on all: YES ✅ / NO ❌
- Sample entry: [paste JSON]
- Result: ✅ PASS / ❌ FAIL
```

---

## Section 12 — Priority Escalation Scheduler

> **Note**: The scheduler runs every minute by default (`ESCALATION_CRON=* * * * `*). To test escalation, create tickets with past `dueDate` and wait up to 60 seconds (or trigger manually if the scheduler supports it).

### TEST-ESC-01: Create overdue ticket and verify escalation

**Create a ticket with a past dueDate:**

```
POST {{BASE_URL}}/tickets
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{
  "title": "Overdue LOW priority ticket",
  "priority": "LOW",
  "type": "BUG",
  "projectId": "{{PROJECT1_ID}}",
  "dueDate": "2020-01-01T00:00:00Z"
}
```

Save `id` as `{{OVERDUE_TICKET_ID}}`.

**Wait 60–90 seconds for the scheduler to run.**

**Check the ticket:**

```
GET {{BASE_URL}}/tickets/{{OVERDUE_TICKET_ID}}
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:**

- `priority: "MEDIUM"` (escalated from LOW)
- `status` unchanged (still TODO)
- `isOverdue: false` (only set to true when CRITICAL)

📋 **Copy to Docs:**

```
### TEST-ESC-01 — Escalation: LOW → MEDIUM after 1 scheduler run
- Ticket created with priority=LOW, dueDate=past
- Waited 60+ seconds
- GET response priority: [value] (expected MEDIUM)
- GET response status: [value] (should be unchanged)
- GET response isOverdue: [value] (expected false)
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-ESC-02: Escalation is idempotent — CRITICAL with isOverdue

**Wait for the overdue ticket to reach CRITICAL (after 3+ scheduler runs, ~3–4 minutes). Or create a CRITICAL ticket and wait one cycle:**

```
POST {{BASE_URL}}/tickets
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{
  "title": "Already critical overdue ticket",
  "priority": "CRITICAL",
  "type": "BUG",
  "projectId": "{{PROJECT1_ID}}",
  "dueDate": "2020-01-01T00:00:00Z"
}
```

Save as `CRITICAL_OVERDUE_ID`. Wait one scheduler cycle.

**Check:**

```
GET {{BASE_URL}}/tickets/CRITICAL_OVERDUE_ID
```

**Expected:**

- `priority: "CRITICAL"` (NOT escalated further)
- `isOverdue: true`

**Wait another cycle and check again — values must be unchanged (idempotent).**

📋 **Copy to Docs:**

```
### TEST-ESC-02 — Escalation idempotency (CRITICAL stays CRITICAL)
- After 1st cycle: priority=[value], isOverdue=[value]
- After 2nd cycle: priority=[value], isOverdue=[value]
- priority unchanged from CRITICAL: YES ✅ / NO ❌
- isOverdue=true: YES ✅ / NO ❌
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-ESC-03: Manual priority change resets isOverdue

**Take the CRITICAL overdue ticket (with isOverdue=true) and manually change priority:**

```
PATCH {{BASE_URL}}/tickets/CRITICAL_OVERDUE_ID
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{ "priority": "LOW" }
```

**Expected:**

- Status: `200 OK`
- `priority: "LOW"` in response
- `isOverdue: false` (reset by manual update)

📋 **Copy to Docs:**

```
### TEST-ESC-03 — Manual priority change resets isOverdue
- PATCH status: [actual]
- priority after PATCH: [value] (expected LOW)
- isOverdue after PATCH: [value] (expected false)
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-ESC-04: Verify escalation audit log

```
GET {{BASE_URL}}/audit-logs?action=ESCALATE_PRIORITY
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:**

- `actor: "SYSTEM"` on all entries
- `payload` contains `oldPriority` and `newPriority`

📋 **Copy to Docs:**

```
### TEST-ESC-04 — Escalation audit log entries
- Count: [number]
- actor=SYSTEM on all: YES ✅ / NO ❌
- Sample entry: [paste JSON]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-ESC-05: Ticket without dueDate is NOT escalated

**Create ticket without dueDate:**

```
POST {{BASE_URL}}/tickets
Body: { "title": "No due date ticket", "priority": "LOW", "type": "FEATURE", "projectId": "{{PROJECT1_ID}}" }
```

Save as `NO_DUE_ID`.

**Wait 60+ seconds, then check:**

```
GET {{BASE_URL}}/tickets/NO_DUE_ID
```

**Expected:**

- `priority: "LOW"` (unchanged)
- `isOverdue: false`

📋 **Copy to Docs:**

```
### TEST-ESC-05 — No escalation without dueDate
- priority after 60s: [value] (expected LOW)
- isOverdue: [value] (expected false)
- Result: ✅ PASS / ❌ FAIL
```

---

## Section 13 — Input Validation & Error Handling

### TEST-VAL-01: POST request with unknown/extra field (forbidNonWhitelisted)

**Request:**

```
POST {{BASE_URL}}/projects
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{
  "name": "Test Project",
  "ownerId": "{{ADMIN_ID}}",
  "unknownField": "should be rejected"
}
```

**Expected:** `400 Bad Request` — `unknownField` is not allowed

📋 **Copy to Docs:**

```
### TEST-VAL-01 — Unknown field in body → 400
- Status: [actual]
- Response Body: [paste JSON]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-VAL-02: Invalid UUID format → 400

**Request:**

```
GET {{BASE_URL}}/tickets/not-a-valid-uuid
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:** `400 Bad Request` or `404 Not Found` (depending on whether UUID format validation catches it before DB lookup)

📋 **Copy to Docs:**

```
### TEST-VAL-02 — Invalid UUID in path param
- Status: [actual]
- Response Body: [paste JSON]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-VAL-03: Invalid email format → 400

**Request:**

```
POST {{BASE_URL}}/users
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{
  "username": "bademail",
  "email": "not-an-email",
  "fullName": "Bad Email",
  "password": "Password123!",
  "role": "DEVELOPER"
}
```

**Expected:** `400 Bad Request`

📋 **Copy to Docs:**

```
### TEST-VAL-03 — Invalid email format → 400
- Status: [actual]
- Error message: [paste]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-VAL-04: Error response shape verification

Verify that error responses conform to the spec:

```json
{
  "status": <number>,
  "error": "<string>",
  "message": "<string>"
}
```

From any previous 400/401/403/404/409 response, confirm the shape.

📋 **Copy to Docs:**

```
### TEST-VAL-04 — Error response shape
- Error response used for comparison: [name of test]
- Has 'status' field: YES ✅ / NO ❌
- Has 'error' field: YES ✅ / NO ❌
- Has 'message' field: YES ✅ / NO ❌
- No stack trace exposed: YES ✅ / NO ❌
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-VAL-05: 403 when DEVELOPER accesses ADMIN-only endpoint

**Request:**

```
POST {{BASE_URL}}/projects/{{PROJECT1_ID}}/restore
Authorization: Bearer {{DEV1_TOKEN}}
```

**Expected:** `403 Forbidden`

📋 **Copy to Docs:**

```
### TEST-VAL-05 — ADMIN-only route as DEVELOPER → 403
- Status: [actual]
- Error: [paste]
- Result: ✅ PASS / ❌ FAIL
```

---

## Section 14 — End-to-End Full Workflow

### TEST-E2E-01: Complete project and ticket lifecycle

> This test walks through a realistic end-to-end scenario.

**Step 1 — Create a project:**

```
POST {{BASE_URL}}/projects
Body: { "name": "E2E Project", "description": "Full workflow test", "ownerId": "{{ADMIN_ID}}" }
```

Save `id` as `E2E_PROJECT_ID`.

**Step 2 — Create a ticket with auto-assignment:**

```
POST {{BASE_URL}}/tickets
Body: { "title": "E2E Feature", "priority": "HIGH", "type": "FEATURE", "projectId": "E2E_PROJECT_ID", "dueDate": "2030-12-01T00:00:00Z" }
```

Save `id` as `E2E_TICKET_ID`. Verify `assigneeId` is set.

**Step 3 — Add a comment with mention:**

```
POST {{BASE_URL}}/tickets/E2E_TICKET_ID/comments
Body: { "authorId": "{{ADMIN_ID}}", "content": "Implementation started @dev1" }
```

Save comment `id`.

**Step 4 — Upload attachment:**

```
POST {{BASE_URL}}/tickets/E2E_TICKET_ID/attachments
file: test.png
```

**Step 5 — Advance ticket through lifecycle:**

```
PATCH E2E_TICKET_ID → { "status": "IN_PROGRESS" }
PATCH E2E_TICKET_ID → { "status": "IN_REVIEW" }
PATCH E2E_TICKET_ID → { "status": "DONE" }
```

**Step 6 — Verify audit log captures the full story:**

```
GET {{BASE_URL}}/audit-logs?entityId=E2E_TICKET_ID
```

**Expected at Step 6:**

- Entries for: CREATE_TICKET, AUTO_ASSIGN (if assigned), UPDATE_TICKET (×3 status changes)

**Step 7 — Soft delete the project:**

```
DELETE {{BASE_URL}}/projects/E2E_PROJECT_ID
```

**Step 8 — Verify project is hidden:**

```
GET {{BASE_URL}}/projects/E2E_PROJECT_ID
```

Expected: `404`

**Step 9 — Restore project:**

```
POST {{BASE_URL}}/projects/E2E_PROJECT_ID/restore
```

Expected: `200`

📋 **Copy to Docs:**

```
### TEST-E2E-01 — Full project/ticket lifecycle
- Step 1 (create project): [status]
- Step 2 (create ticket, auto-assign): [status], assigneeId: [value]
- Step 3 (add comment): [status]
- Step 4 (upload attachment): [status]
- Step 5a (→ IN_PROGRESS): [status]
- Step 5b (→ IN_REVIEW): [status]
- Step 5c (→ DONE): [status]
- Step 6 (audit logs count for ticket): [count]
- Step 7 (soft delete project): [status]
- Step 8 (GET deleted project): [status] (expected 404)
- Step 9 (restore project): [status]
- Overall Result: ✅ PASS / ❌ FAIL
```

---

## Section 15 — Security & Edge Cases

### TEST-SEC-01: Password never returned in any response

**Check the following responses for password field:**

- `GET /users` response — password absent?
- `GET /users/:id` response — password absent?
- `POST /users` response — password absent?
- `GET /auth/me` response — password absent?

📋 **Copy to Docs:**

```
### TEST-SEC-01 — Password never in response
- GET /users: password absent YES ✅ / NO ❌
- GET /users/:id: password absent YES ✅ / NO ❌
- POST /users: password absent YES ✅ / NO ❌
- GET /auth/me: password absent YES ✅ / NO ❌
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-SEC-02: deletedAt field never exposed in standard responses

Verify that project and ticket responses in standard GET endpoints do not include `deletedAt`.

📋 **Copy to Docs:**

```
### TEST-SEC-02 — deletedAt not in standard responses
- GET /projects response has deletedAt: YES ❌ / NO ✅
- GET /tickets response has deletedAt: YES ❌ / NO ✅
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-SEC-03: Soft-deleted ticket not returned in standard GET

Verify that `GET /tickets?projectId=...` does NOT include soft-deleted tickets:

- Reference TEMP_TICKET_ID deleted in TEST-TICK-16 (before restore)
- Before restore: confirm absent from list

📋 **Copy to Docs:**

```
### TEST-SEC-03 — Soft-deleted ticket hidden from standard GET
- Ticket soft-deleted: YES ✅
- Absent from GET /tickets list: YES ✅ / NO ❌
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-SEC-04: Expired/invalid token returns 401

(Covered by TEST-AUTH-06 and TEST-AUTH-08. Reference those results.)

📋 **Copy to Docs:**

```
### TEST-SEC-04 — Expired/invalid token → 401
- Reference TEST-AUTH-06: [result]
- Reference TEST-AUTH-08 (used-after-logout): [result]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-SEC-05: HTTP methods correctness

Verify these exact method+path combinations work:

- `POST /users/update/:userId` (not PATCH) — reference TEST-USER-12
- `POST /tickets/:ticketId/restore` (not PUT) — reference TEST-TICK-19
- `POST /projects/:projectId/restore` (not PUT) — reference TEST-PROJ-10
- `DELETE /projects/:projectId` (soft, not hard) — reference TEST-PROJ-07

📋 **Copy to Docs:**

```
### TEST-SEC-05 — Correct HTTP methods
- POST /users/update/:userId: ✅ PASS / ❌ FAIL
- POST /tickets/:ticketId/restore: ✅ PASS / ❌ FAIL
- POST /projects/:projectId/restore: ✅ PASS / ❌ FAIL
- DELETE is soft (not hard): ✅ PASS / ❌ FAIL
```

---

## Appendix A — Manual Test Results Summary Template

Paste this into `manual-tests-documentation.md` after all tests are run:

```markdown
# IssueFlow — Manual API Test Results
**Tester:** [Your Name]  
**Date:** [Date]  
**Environment:** localhost:3000  
**App Version / Commit:** [git commit hash]  

## Test Summary
| Section | Total | Pass | Fail | Notes |
|---------|-------|------|------|-------|
| 1. Authentication | 8 | | | |
| 2. User Management | 13 | | | |
| 3. Projects | 11 | | | |
| 4. Tickets | 19 | | | |
| 5. Status Lifecycle | 2 | | | |
| 6. Dependencies | 6 | | | |
| 7. Comments & Mentions | 7 | | | |
| 8. Attachments | 7 | | | |
| 9. Audit Log | 7 | | | |
| 10. CSV Export/Import | 6 | | | |
| 11. Auto-Assignment | 4 | | | |
| 12. Escalation Scheduler | 5 | | | |
| 13. Validation | 5 | | | |
| 14. End-to-End | 1 | | | |
| 15. Security/Edge Cases | 5 | | | |
| **TOTAL** | **106** | | | |

## Detailed Results
[Paste each TEST-XXX-XX block here as you complete them]
```

---

## Appendix B — Quick Variable Reference

After Section 2 tests, your variables should be set:


| Variable         | Expected Value                     |
| ---------------- | ---------------------------------- |
| `ADMIN_TOKEN`    | JWT string from admin login        |
| `DEV1_TOKEN`     | JWT string from dev1 login         |
| `DEV2_TOKEN`     | JWT string from dev2 login         |
| `ADMIN_ID`       | UUID of admin user                 |
| `DEV1_ID`        | UUID of dev1                       |
| `DEV2_ID`        | UUID of dev2                       |
| `DEV3_ID`        | UUID of dev3                       |
| `PROJECT1_ID`    | UUID of Alpha Project              |
| `PROJECT2_ID`    | UUID of Beta Project               |
| `TICKET1_ID`     | UUID of "Fix login bug" ticket     |
| `TICKET2_ID`     | UUID of "Setup CI pipeline" ticket |
| `TICKET3_ID`     | UUID of "Write unit tests" ticket  |
| `COMMENT1_ID`    | UUID of first comment              |
| `ATTACHMENT1_ID` | UUID of first attachment           |


---

## Appendix C — Test Execution Order

Execute sections strictly in this order to ensure dependencies (IDs) are set before use:

1. **Section 0** — Postman setup
2. **Section 1** — Auth (get ADMIN_TOKEN first)
3. **Section 2** — Users (create all users, get tokens)
4. **Section 3** — Projects (create PROJECT1, PROJECT2)
5. **Section 4** — Tickets (create tickets, set all TICKET IDs)
6. **Section 5** — Status Lifecycle (depends on tickets)
7. **Section 6** — Dependencies (depends on tickets)
8. **Section 7** — Comments & Mentions (depends on tickets and users)
9. **Section 8** — Attachments (depends on tickets)
10. **Section 9** — Audit Log (depends on all previous operations)
11. **Section 10** — CSV Export/Import (depends on project and tickets)
12. **Section 11** — Auto-Assignment (depends on users and projects)
13. **Section 12** — Escalation (create special past-dueDate tickets, wait)
14. **Section 13** — Validation edge cases (can run anytime)
15. **Section 14** — End-to-End (clean flow with fresh resources)
16. **Section 15** — Security checks (verify properties from all previous)

---

## Appendix D — What to Copy into `manual-tests-documentation.md`

For each test, copy **exactly** the content of the `📋 Copy to Docs` block. Use this format in your documentation file:

```markdown
---
### TEST-AUTH-01 — Login with valid credentials
**Request:** POST /auth/login  
**Body:** `{ "username": "admin", "password": "Admin123!" }`  
**Expected Status:** 200 OK  
**Actual Status:** 200 OK  
**Response Body:**
\`\`\`json
{
  "accessToken": "eyJhbGci...",
  "tokenType": "Bearer",
  "expiresIn": 3600
}
\`\`\`
**Checks:**
- [x] accessToken present and non-empty
- [x] tokenType is "Bearer"  
- [x] expiresIn is 3600
- [x] password field NOT present

**Result:** ✅ PASS
```

For failed tests, add:

```markdown
**Result:** ❌ FAIL  
**Failure Reason:** [describe what actually happened]  
**Screenshot/Evidence:** [paste response body or headers]
```

