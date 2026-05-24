# IssueFlow — Complete Postman Test Plan
> Aligned with: `README.md` API contract + `TDP_issueflow_requirements.pdf`

## How to use this document

1. Execute every test case **in the exact order listed**.
2. After every request, fill in the `📋 Copy to Docs` block and paste it into `manual-tests-documentation.md`.
3. Variables in `{{double_braces}}` are Postman Collection Variables — set them as described in Section 0.
4. Every test has an **Expected** block. Compare it to your actual result and mark ✅ PASS or ❌ FAIL.

---

## Section 0 — Environment & Postman Setup

### 0.1 Postman Collection Variables

Create a **Collection** in Postman named `IssueFlow API Tests` and add these initial variables:

| Variable           | Initial Value           | Description                              |
|--------------------|-------------------------|------------------------------------------|
| `BASE_URL`         | `http://localhost:3000` | App base URL                             |
| `ADMIN_TOKEN`      | *(empty)*               | JWT for seeded admin — filled by test    |
| `DEV1_TOKEN`       | *(empty)*               | JWT for developer 1 — filled by test     |
| `DEV2_TOKEN`       | *(empty)*               | JWT for developer 2 — filled by test     |
| `ADMIN_ID`         | *(empty)*               | Seeded admin user UUID                   |
| `DEV1_ID`          | *(empty)*               | Developer 1 UUID                         |
| `DEV2_ID`          | *(empty)*               | Developer 2 UUID                         |
| `DEV3_ID`          | *(empty)*               | Developer 3 UUID (for tie-break tests)   |
| `PROJECT1_ID`      | *(empty)*               | Project 1 UUID                           |
| `PROJECT2_ID`      | *(empty)*               | Project 2 UUID                           |
| `TICKET1_ID`       | *(empty)*               | Ticket 1 UUID                            |
| `TICKET2_ID`       | *(empty)*               | Ticket 2 UUID (used as blocker)          |
| `TICKET3_ID`       | *(empty)*               | Ticket 3 UUID (auto-assigned)            |
| `COMMENT1_ID`      | *(empty)*               | Comment 1 UUID                           |
| `ATTACHMENT1_ID`   | *(empty)*               | Attachment 1 UUID                        |

### 0.2 Authorization Header Convention

For all authenticated requests use:

- **Type**: `Bearer Token`
- **Token**: Reference the appropriate variable (e.g., `{{ADMIN_TOKEN}}`)

Or add manually to every request:
```
Authorization: Bearer {{ADMIN_TOKEN}}
```

### 0.3 Prerequisites

- App running: `npm run start:dev`
- Docker PostgreSQL running: `docker compose up -d`
- Database is **clean** (fresh Docker volume)
- Have these test files ready:
  - `test.png` — any PNG image under 1 MB
  - `test.pdf` — any PDF under 1 MB
  - `test.txt` — any plain text file
  - `bigfile.txt` — 12 MB file (create with `dd if=/dev/zero of=bigfile.txt bs=1M count=12`)
  - `test.mp4` or `test.exe` — any disallowed file type

### 0.4 Seeded Admin Credentials

The app seeds a default admin on first boot (via `SeedService`):

| Field    | Value                     |
|----------|---------------------------|
| username | `admin`                   |
| password | `admin123`                |
| role     | `ADMIN`                   |
| email    | `admin@issueflow.local`   |

> All users are created by this admin. No public registration endpoint exists.

---

## Section 1 — Authentication

> **Source**: PDF §2.2 — `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`
> README auth table: login returns `{ accessToken, tokenType, expiresIn }`.

---

### TEST-AUTH-01: Login with valid admin credentials

**Request:**
```
POST {{BASE_URL}}/auth/login
Content-Type: application/json

{
  "username": "admin",
  "password": "admin123"
}
```

**Expected:**
- Status: `200 OK`
- Body contains: `accessToken` (non-empty string), `tokenType: "Bearer"`, `expiresIn: 3600`
- Body does NOT contain: `password`

**Action:** Copy `accessToken` value → set `{{ADMIN_TOKEN}}` collection variable.
Also call `GET /users` with this token to find the seeded admin's `id` → set `{{ADMIN_ID}}`.

```
GET {{BASE_URL}}/users
Authorization: Bearer {{ADMIN_TOKEN}}
```
Find the user with `username: "admin"` and save its `id` as `{{ADMIN_ID}}`.

📋 **Copy to Docs:**
```
### TEST-AUTH-01 — Login with valid credentials
- Request: POST /auth/login
- Body: { "username": "admin", "password": "admin123" }
- Status: [paste actual status]
- Response Body: [paste full response JSON]
- accessToken present and non-empty: YES ✅ / NO ❌
- tokenType is "Bearer": YES ✅ / NO ❌
- expiresIn is 3600: YES ✅ / NO ❌
- password field NOT present: YES ✅ / NO ❌
- ADMIN_ID obtained: [paste UUID]
- Result: ✅ PASS / ❌ FAIL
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
- Body contains informative error message

📋 **Copy to Docs:**
```
### TEST-AUTH-02 — Login with wrong password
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

### TEST-AUTH-04: Login with missing password field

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
- Body contains: `message` describing missing `password`

📋 **Copy to Docs:**
```
### TEST-AUTH-04 — Login with missing password field
- Status: [actual] | Response: [paste JSON] | Result: ✅ PASS / ❌ FAIL
```

---

### TEST-AUTH-05: Access protected route without JWT token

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

> **Source**: PDF §2.2 — `GET /auth/me` returns currently authenticated user profile.

**Request:**
```
GET {{BASE_URL}}/auth/me
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:**
- Status: `200 OK`
- Body contains: `id`, `username`, `email`, `fullName`, `role`
- Body does NOT contain: `password`

📋 **Copy to Docs:**
```
### TEST-AUTH-07 — GET /auth/me
- Status: [actual]
- Response Body: [paste JSON]
- Fields present (id, username, email, fullName, role): YES ✅ / NO ❌
- password field absent: YES ✅ / NO ❌
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-AUTH-08: POST /auth/logout — invalidates token server-side

> **Source**: PDF §2.2 — `POST /auth/logout` invalidates the current token (server-side deny-list or stateless expiry).

**Step 1 — Login to get a fresh token for invalidation:**
```
POST {{BASE_URL}}/auth/login
Body: { "username": "admin", "password": "admin123" }
```
Save returned `accessToken` as `TEMP_TOKEN`.

**Step 2 — Logout with that token:**
```
POST {{BASE_URL}}/auth/logout
Authorization: Bearer TEMP_TOKEN_VALUE_HERE
```

**Expected for Step 2:**
- Status: `200 OK`

**Step 3 — Try to use the invalidated token:**
```
GET {{BASE_URL}}/auth/me
Authorization: Bearer TEMP_TOKEN_VALUE_HERE
```

**Expected for Step 3:**
- Status: `401 Unauthorized` — token is invalidated

📋 **Copy to Docs:**
```
### TEST-AUTH-08 — Logout invalidates token server-side
- Step 2 (logout) status: [actual] (expected 200)
- Step 3 (re-use after logout) status: [actual] (expected 401)
- Token truly invalidated: YES ✅ / NO ❌
- Result: ✅ PASS / ❌ FAIL
```

---

## Section 2 — User Management

> **Source**: PDF §2.1. README Users API table.
> `POST /users` — JWT required, ADMIN role required.
> `POST /users/update/:userId` — update fullName and role (note: POST, not PATCH, per README).
> `DELETE /users/:userId` — hard delete per README.
> Role must be: `ADMIN` or `DEVELOPER`.

---

### TEST-USER-01: Create Developer 1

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
- Body: `{ id, username: "dev1", email, fullName: "Developer One", role: "DEVELOPER" }`
- Body does NOT contain: `password`

**Action:** Save `id` as `{{DEV1_ID}}`.

Then login as dev1 to get their token:
```
POST {{BASE_URL}}/auth/login
Body: { "username": "dev1", "password": "Password123!" }
```
Save `accessToken` as `{{DEV1_TOKEN}}`.

📋 **Copy to Docs:**
```
### TEST-USER-01 — Create Developer 1
- Status: [actual]
- Response Body: [paste full JSON]
- password field absent: YES ✅ / NO ❌
- DEV1_ID: [paste UUID]
- DEV1_TOKEN obtained: YES ✅ / NO ❌
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-USER-02: Create Developer 2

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

**Expected:**
- Status: `200 OK`
- `role: "DEVELOPER"`, `password` absent

**Action:** Save `id` as `{{DEV2_ID}}`. Login as dev2 and save token as `{{DEV2_TOKEN}}`.

📋 **Copy to Docs:**
```
### TEST-USER-02 — Create Developer 2
- Status: [actual] | DEV2_ID: [paste UUID]
- DEV2_TOKEN obtained: YES ✅ / NO ❌
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-USER-03: Create Developer 3 (for tie-break auto-assignment tests)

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
### TEST-USER-03 — Create Developer 3 (tie-break)
- Status: [actual] | DEV3_ID: [paste UUID]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-USER-04: Create user without JWT → 401

> Verifies that `POST /users` is protected (ADMIN only, per PDF §2.1 + §2.2).

**Request:**
```
POST {{BASE_URL}}/users
Content-Type: application/json
(No Authorization header)

{
  "username": "hacker",
  "email": "hack@example.com",
  "fullName": "Hacker",
  "password": "Password123!",
  "role": "ADMIN"
}
```

**Expected:**
- Status: `401 Unauthorized`

📋 **Copy to Docs:**
```
### TEST-USER-04 — POST /users without JWT → 401
- Status: [actual] | Result: ✅ PASS / ❌ FAIL
```

---

### TEST-USER-05: Create user as DEVELOPER (non-ADMIN) → 403

**Request:**
```
POST {{BASE_URL}}/users
Authorization: Bearer {{DEV1_TOKEN}}
Content-Type: application/json

{
  "username": "unauthorized",
  "email": "unauth@example.com",
  "fullName": "Unauth",
  "password": "Password123!",
  "role": "DEVELOPER"
}
```

**Expected:**
- Status: `403 Forbidden`

📋 **Copy to Docs:**
```
### TEST-USER-05 — POST /users as DEVELOPER → 403
- Status: [actual] | Result: ✅ PASS / ❌ FAIL
```

---

### TEST-USER-06: Duplicate username → 409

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
- Body contains informative error message

📋 **Copy to Docs:**
```
### TEST-USER-06 — Duplicate username → 409
- Status: [actual]
- Response Body: [paste JSON]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-USER-07: Duplicate email → 409

**Request:**
```
POST {{BASE_URL}}/users
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{
  "username": "uniqueuser",
  "email": "dev1@example.com",
  "fullName": "Unique User",
  "password": "Password123!",
  "role": "DEVELOPER"
}
```

**Expected:**
- Status: `409 Conflict`

📋 **Copy to Docs:**
```
### TEST-USER-07 — Duplicate email → 409
- Status: [actual] | Result: ✅ PASS / ❌ FAIL
```

---

### TEST-USER-08: Invalid role value → 400

> **Source**: PDF §2.1 — Role must be one of: `ADMIN`, `DEVELOPER`.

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
- Message mentions `role` must be `ADMIN` or `DEVELOPER`

📋 **Copy to Docs:**
```
### TEST-USER-08 — Invalid role value → 400
- Status: [actual]
- Response Body: [paste JSON]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-USER-09: Invalid email format → 400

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

**Expected:**
- Status: `400 Bad Request`

📋 **Copy to Docs:**
```
### TEST-USER-09 — Invalid email format → 400
- Status: [actual] | Response: [paste JSON] | Result: ✅ PASS / ❌ FAIL
```

---

### TEST-USER-10: GET /users — returns all users, no passwords

> **Source**: README — `GET /users` → `200 OK` → array of users.

**Request:**
```
GET {{BASE_URL}}/users
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:**
- Status: `200 OK`
- Body: array containing at least the seeded admin + 3 developers
- Each item has: `id`, `username`, `email`, `fullName`, `role`
- None of the items have a `password` field

📋 **Copy to Docs:**
```
### TEST-USER-10 — GET /users list
- Status: [actual]
- Number of users returned: [count]
- Fields present (id, username, email, fullName, role): YES ✅ / NO ❌
- password field absent on all items: YES ✅ / NO ❌
- Response Body (first 2 items): [paste JSON]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-USER-11: GET /users/:userId — returns single user

> **Source**: README — `GET /users/:userId` → `200 OK`.

**Request:**
```
GET {{BASE_URL}}/users/{{DEV1_ID}}
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:**
- Status: `200 OK`
- Body: single user object with `id: {{DEV1_ID}}`, correct fields
- `password` absent

📋 **Copy to Docs:**
```
### TEST-USER-11 — GET /users/:userId
- Status: [actual]
- Response Body: [paste JSON]
- id matches DEV1_ID: YES ✅ / NO ❌
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-USER-12: GET /users/:userId — non-existent ID → 404

**Request:**
```
GET {{BASE_URL}}/users/00000000-0000-0000-0000-000000000000
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:**
- Status: `404 Not Found`

📋 **Copy to Docs:**
```
### TEST-USER-12 — GET non-existent user → 404
- Status: [actual] | Result: ✅ PASS / ❌ FAIL
```

---

### TEST-USER-13: POST /users/update/:userId — update fullName and role

> **Source**: README — endpoint is `POST /users/update/:userId` (not PATCH).
> Body accepts: `fullName`, `role`.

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
- Body shows updated `fullName: "Developer One Updated"` and `role: "ADMIN"`

📋 **Copy to Docs:**
```
### TEST-USER-13 — POST /users/update/:userId
- Status: [actual]
- Response Body: [paste JSON]
- fullName updated correctly: YES ✅ / NO ❌
- role updated to ADMIN: YES ✅ / NO ❌
- Result: ✅ PASS / ❌ FAIL
```

**Cleanup:** Revert dev1 back to DEVELOPER:
```
POST {{BASE_URL}}/users/update/{{DEV1_ID}}
Authorization: Bearer {{ADMIN_TOKEN}}
Body: { "role": "DEVELOPER", "fullName": "Developer One" }
```

---

### TEST-USER-14: DELETE /users/:userId — hard delete

> **Source**: README — `DELETE /users/:userId` → `200 OK`.

**First create a throwaway user:**
```
POST {{BASE_URL}}/users
Authorization: Bearer {{ADMIN_TOKEN}}
Body: {
  "username": "tobedeleted",
  "email": "delete@test.com",
  "fullName": "Delete Me",
  "password": "Password123!",
  "role": "DEVELOPER"
}
```
Save `id` as `TEMP_USER_ID`.

**Delete it:**
```
DELETE {{BASE_URL}}/users/TEMP_USER_ID
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:** Status: `200 OK`

**Verify deletion:**
```
GET {{BASE_URL}}/users/TEMP_USER_ID
Authorization: Bearer {{ADMIN_TOKEN}}
```
Expected: `404 Not Found`

📋 **Copy to Docs:**
```
### TEST-USER-14 — DELETE /users/:userId
- Delete status: [actual] (expected 200)
- Follow-up GET status: [actual] (expected 404)
- Result: ✅ PASS / ❌ FAIL
```

---

## Section 3 — Projects

> **Source**: PDF §2.3. README Projects API table.
> `POST /projects` — create with `name`, `description`, `ownerId`.
> `PATCH /projects/:projectId` — update `name` or `description`.
> `DELETE /projects/:projectId` — **soft delete** (PDF §3.5).
> `GET /projects/deleted` — ADMIN only (PDF §3.5).
> `POST /projects/:projectId/restore` — ADMIN only (PDF §3.5).

---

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
- Body: `{ id, name: "Alpha Project", description: "First test project", ownerId: "{{ADMIN_ID}}" }`
- No `deletedAt` field in response

**Action:** Save `id` as `{{PROJECT1_ID}}`.

📋 **Copy to Docs:**
```
### TEST-PROJ-01 — Create Project 1
- Status: [actual]
- Response Body: [paste JSON]
- deletedAt absent: YES ✅ / NO ❌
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

### TEST-PROJ-04: GET /projects — list all active projects

> **Source**: README — `GET /projects` → `200 OK` → array of projects.

**Request:**
```
GET {{BASE_URL}}/projects
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:**
- Status: `200 OK`
- Array with at least 2 items
- Each item has: `id`, `name`, `description`, `ownerId`
- No `deletedAt` field in any item

📋 **Copy to Docs:**
```
### TEST-PROJ-04 — GET /projects list
- Status: [actual]
- Count returned: [number]
- Fields present (id, name, description, ownerId): YES ✅ / NO ❌
- deletedAt absent: YES ✅ / NO ❌
- Response Body (first item): [paste JSON]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-PROJ-05: GET /projects/:projectId — single project

> **Source**: README — `GET /projects/:projectId` → `200 OK`.

**Request:**
```
GET {{BASE_URL}}/projects/{{PROJECT1_ID}}
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:**
- Status: `200 OK`
- `id` matches `{{PROJECT1_ID}}`

📋 **Copy to Docs:**
```
### TEST-PROJ-05 — GET /projects/:projectId
- Status: [actual]
- Response Body: [paste JSON]
- id matches PROJECT1_ID: YES ✅ / NO ❌
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-PROJ-06: PATCH /projects/:projectId — update name and description

> **Source**: README — `PATCH /projects/:projectId` with `{ name, description }`.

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
- Updated `name` and `description` reflected in response

📋 **Copy to Docs:**
```
### TEST-PROJ-06 — PATCH /projects/:projectId
- Status: [actual]
- Response Body: [paste JSON]
- name updated: YES ✅ / NO ❌
- description updated: YES ✅ / NO ❌
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-PROJ-07: DELETE /projects/:projectId — soft delete

> **Source**: PDF §3.5 — Projects can only be soft-deleted. Soft-deleted records hidden from standard API responses.

**Create a project to soft-delete:**
```
POST {{BASE_URL}}/projects
Authorization: Bearer {{ADMIN_TOKEN}}
Body: { "name": "To Be Deleted", "description": "temp", "ownerId": "{{ADMIN_ID}}" }
```
Save `id` as `SOFT_DEL_PROJ_ID`.

**Soft delete it:**
```
DELETE {{BASE_URL}}/projects/SOFT_DEL_PROJ_ID
Authorization: Bearer {{ADMIN_TOKEN}}
```
**Expected:** Status: `200 OK`

**Verify it is hidden from standard GET:**
```
GET {{BASE_URL}}/projects/SOFT_DEL_PROJ_ID
Authorization: Bearer {{ADMIN_TOKEN}}
```
**Expected:** Status: `404 Not Found` (soft-deleted, hidden from standard responses)

📋 **Copy to Docs:**
```
### TEST-PROJ-07 — Soft delete project
- Delete status: [actual] (expected 200)
- GET after delete: [actual] (expected 404)
- Soft delete confirmed (not hard delete): YES ✅ (will be restored below)
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-PROJ-08: GET /projects/deleted — ADMIN sees soft-deleted projects

> **Source**: PDF §3.5 — `GET /projects/deleted` lists only soft-deleted records (ADMIN only).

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

### TEST-PROJ-09: GET /projects/deleted — DEVELOPER → 403

> **Source**: PDF §3.5 — ADMIN only endpoint.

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

> **Source**: PDF §3.5 — `POST /projects/{id}/restore` recovers a soft-deleted record (ADMIN only).

**Request:**
```
POST {{BASE_URL}}/projects/SOFT_DEL_PROJ_ID/restore
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:** Status: `200 OK`

**Verify it's back in active list:**
```
GET {{BASE_URL}}/projects/SOFT_DEL_PROJ_ID
Authorization: Bearer {{ADMIN_TOKEN}}
```
Expected: `200 OK` with project data

📋 **Copy to Docs:**
```
### TEST-PROJ-10 — Restore soft-deleted project
- Restore status: [actual] (expected 200)
- GET after restore: [actual] (expected 200)
- Project data returned: YES ✅ / NO ❌
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-PROJ-11: GET /projects/:projectId/workload — sorted by openTicketCount ASC

> **Source**: PDF §3.8 — `GET /projects/{projectId}/workload` returns `{ userId, username, openTicketCount }` for all DEVELOPER users, sorted by `openTicketCount` ascending.

**Request:**
```
GET {{BASE_URL}}/projects/{{PROJECT1_ID}}/workload
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:**
- Status: `200 OK`
- Array of `{ userId, username, openTicketCount }`
- Sorted by `openTicketCount` ASC
- ADMIN users do NOT appear in the list (only DEVELOPER role)

📋 **Copy to Docs:**
```
### TEST-PROJ-11 — GET /projects/:projectId/workload
- Status: [actual]
- Response Body: [paste JSON array]
- Contains only DEVELOPER users (no ADMIN): YES ✅ / NO ❌
- Sorted by openTicketCount ASC: YES ✅ / NO ❌
- Result: ✅ PASS / ❌ FAIL
```

---

## Section 4 — Tickets

> **Source**: PDF §2.4. README Tickets API table.
> Required fields: `title`, `priority`, `type`, `projectId`.
> Optional fields: `description`, `status` (defaults TODO), `assigneeId`, `dueDate`.
> Status enum: `TODO`, `IN_PROGRESS`, `IN_REVIEW`, `DONE`.
> Priority enum: `LOW`, `MEDIUM`, `HIGH`, `CRITICAL`.
> Type enum: `BUG`, `FEATURE`, `TECHNICAL`.
> Response includes `isOverdue` field (PDF §3.7).

---

### TEST-TICK-01: Create Ticket 1 with all fields (explicit assigneeId)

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
- Body has: `id`, `title: "Fix login bug"`, `description`, `status: "TODO"`, `priority: "HIGH"`, `type: "BUG"`, `projectId`, `assigneeId: {{DEV1_ID}}`, `dueDate`, `isOverdue: false`

**Action:** Save `id` as `{{TICKET1_ID}}`.

📋 **Copy to Docs:**
```
### TEST-TICK-01 — Create Ticket 1 (explicit assignee)
- Status: [actual]
- Response Body: [paste full JSON]
- All fields present (id, title, description, status, priority, type, projectId, assigneeId, dueDate, isOverdue): YES ✅ / NO ❌
- status is TODO: YES ✅ / NO ❌
- isOverdue is false: YES ✅ / NO ❌
- assigneeId matches DEV1_ID: YES ✅ / NO ❌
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

### TEST-TICK-03: Create Ticket 3 — auto-assignment (no assigneeId)

> **Source**: PDF §3.8 — When `assigneeId` is not provided, system auto-assigns to least-loaded DEVELOPER.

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
- `assigneeId` is NOT null — auto-assigned to a developer
- `assigneeId` is one of `{{DEV1_ID}}`, `{{DEV2_ID}}`, or `{{DEV3_ID}}`
- `status` defaults to `TODO`

**Action:** Save `id` as `{{TICKET3_ID}}`. Note which developer was auto-assigned.

📋 **Copy to Docs:**
```
### TEST-TICK-03 — Auto-assignment (no assigneeId provided)
- Status: [actual]
- assigneeId in response: [value] (must be a developer UUID, not null)
- status defaults to TODO: YES ✅ / NO ❌
- Response Body: [paste JSON]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-TICK-04: Create ticket with invalid priority enum → 400

> **Source**: PDF §2.4 — Priority must be one of: `LOW`, `MEDIUM`, `HIGH`, `CRITICAL`.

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

### TEST-TICK-05: Create ticket with invalid type enum → 400

> **Source**: PDF §2.4 — Type must be one of: `BUG`, `FEATURE`, `TECHNICAL`.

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

### TEST-TICK-06: GET /tickets?projectId — list tickets for project

> **Source**: README — `GET /tickets?projectId=:projectId` → `200 OK` → array of tickets.

**Request:**
```
GET {{BASE_URL}}/tickets?projectId={{PROJECT1_ID}}
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:**
- Status: `200 OK`
- Array with at least 3 tickets
- Each item has: `id`, `title`, `description`, `status`, `priority`, `type`, `projectId`, `assigneeId`, `dueDate`, `isOverdue`

📋 **Copy to Docs:**
```
### TEST-TICK-06 — GET /tickets?projectId
- Status: [actual]
- Count returned: [number]
- isOverdue field on all items: YES ✅ / NO ❌
- Response Body (first item): [paste JSON]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-TICK-07: GET /tickets without projectId → 400

> **Source**: PDF §2.4 — Tickets belong to exactly one project; projectId is required for listing.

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

> **Source**: README — `GET /tickets/:ticketId` → `200 OK`.

**Request:**
```
GET {{BASE_URL}}/tickets/{{TICKET1_ID}}
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:**
- Status: `200 OK`
- `id` matches `{{TICKET1_ID}}`
- `isOverdue: false`

📋 **Copy to Docs:**
```
### TEST-TICK-08 — GET /tickets/:ticketId
- Status: [actual]
- Response Body: [paste JSON]
- id matches TICKET1_ID: YES ✅ / NO ❌
- isOverdue field present: YES ✅ / NO ❌
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-TICK-09: PATCH ticket — forward status transition TODO → IN_PROGRESS

> **Source**: PDF §2.4 — Status lifecycle: `TODO → IN_PROGRESS → IN_REVIEW → DONE`. Backward transitions not allowed.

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
- New status in response: [value] (expected IN_PROGRESS)
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-TICK-10: PATCH ticket — backward status transition → 400

> **Source**: PDF §2.4 — "Backward transitions are not allowed."

**Request:**
```
PATCH {{BASE_URL}}/tickets/{{TICKET1_ID}}
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{
  "status": "TODO"
}
```
(Ticket is currently IN_PROGRESS — going back to TODO is backward)

**Expected:**
- Status: `400 Bad Request`
- Message mentions backward transition is not allowed

📋 **Copy to Docs:**
```
### TEST-TICK-10 — Backward status transition → 400
- Status: [actual]
- Error message: [paste message field]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-TICK-11: PATCH ticket — skip status step IN_PROGRESS → DONE → 400

> **Source**: PDF §2.4 — Must advance one step at a time: `TODO → IN_PROGRESS → IN_REVIEW → DONE`.

**Request:**
```
PATCH {{BASE_URL}}/tickets/{{TICKET1_ID}}
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{
  "status": "DONE"
}
```
(Ticket is IN_PROGRESS — jumping to DONE skips IN_REVIEW)

**Expected:**
- Status: `400 Bad Request`
- Message mentions must advance one step at a time

📋 **Copy to Docs:**
```
### TEST-TICK-11 — Skip status step (IN_PROGRESS → DONE) → 400
- Status: [actual]
- Error message: [paste]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-TICK-12: Advance Ticket 1 to IN_REVIEW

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
- Status: [actual] | New status: [value] | Result: ✅ PASS / ❌ FAIL
```

---

### TEST-TICK-13: Advance Ticket 1 to DONE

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
- Status: [actual] | New status: [value] | Result: ✅ PASS / ❌ FAIL
```

---

### TEST-TICK-14: Update DONE ticket → 400

> **Source**: PDF §2.4 — "A ticket can't be updated once it's DONE."

**Request:**
```
PATCH {{BASE_URL}}/tickets/{{TICKET1_ID}}
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{ "title": "Trying to update a DONE ticket" }
```

**Expected:**
- Status: `400 Bad Request`
- Message indicates ticket cannot be updated once DONE

📋 **Copy to Docs:**
```
### TEST-TICK-14 — Update DONE ticket → 400
- Status: [actual]
- Error message: [paste]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-TICK-15: PATCH ticket — update multiple fields at once

> **Source**: PDF §2.4 — Update: `title`, `description`, `status`, `priority`, `assigneeId`.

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
- All updated fields reflected in response
- `isOverdue: false` (manual priority change resets auto-escalation state per PDF §3.7)

📋 **Copy to Docs:**
```
### TEST-TICK-15 — PATCH multiple fields
- Status: [actual]
- Response Body: [paste JSON]
- All fields updated correctly: YES ✅ / NO ❌
- isOverdue reset to false: YES ✅ / NO ❌
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-TICK-16: DELETE /tickets/:ticketId — soft delete

> **Source**: PDF §3.5 — Tickets can only be soft-deleted. Soft-deleted records hidden from standard API responses.

**Create a throwaway ticket:**
```
POST {{BASE_URL}}/tickets
Authorization: Bearer {{ADMIN_TOKEN}}
Body: { "title": "Temp ticket", "priority": "LOW", "type": "BUG", "projectId": "{{PROJECT1_ID}}" }
```
Save `id` as `TEMP_TICKET_ID`.

**Soft delete it:**
```
DELETE {{BASE_URL}}/tickets/TEMP_TICKET_ID
Authorization: Bearer {{ADMIN_TOKEN}}
```
**Expected:** `200 OK`

**Verify hidden from standard GET by ID:**
```
GET {{BASE_URL}}/tickets/TEMP_TICKET_ID
Authorization: Bearer {{ADMIN_TOKEN}}
```
**Expected:** `404 Not Found`

**Verify absent from project ticket list:**
```
GET {{BASE_URL}}/tickets?projectId={{PROJECT1_ID}}
Authorization: Bearer {{ADMIN_TOKEN}}
```
Confirm `TEMP_TICKET_ID` is NOT in the list.

📋 **Copy to Docs:**
```
### TEST-TICK-16 — Soft delete ticket
- Delete status: [actual] (expected 200)
- GET by ID after delete: [actual] (expected 404)
- Absent from project ticket list: YES ✅ / NO ❌
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-TICK-17: GET /tickets/deleted?projectId — ADMIN sees soft-deleted

> **Source**: PDF §3.5 — `GET /tickets/deleted?projectId={id}` lists only soft-deleted records (ADMIN only).

**Request:**
```
GET {{BASE_URL}}/tickets/deleted?projectId={{PROJECT1_ID}}
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:**
- Status: `200 OK`
- Array includes the ticket soft-deleted in TEST-TICK-16

📋 **Copy to Docs:**
```
### TEST-TICK-17 — GET /tickets/deleted (ADMIN)
- Status: [actual]
- Soft-deleted ticket present in list: YES ✅ / NO ❌
- Response Body: [paste JSON array]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-TICK-18: GET /tickets/deleted — DEVELOPER → 403

> **Source**: PDF §3.5 — ADMIN only.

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

> **Source**: PDF §3.5 — `POST /tickets/{id}/restore` recovers a soft-deleted record (ADMIN only).

**Request:**
```
POST {{BASE_URL}}/tickets/TEMP_TICKET_ID/restore
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:** Status `200 OK`

**Verify it's back:**
```
GET {{BASE_URL}}/tickets/TEMP_TICKET_ID
Authorization: Bearer {{ADMIN_TOKEN}}
```
Expected: `200 OK` with ticket data

📋 **Copy to Docs:**
```
### TEST-TICK-19 — Restore soft-deleted ticket
- Restore status: [actual] (expected 200)
- GET after restore: [actual] (expected 200)
- Result: ✅ PASS / ❌ FAIL
```

---

## Section 5 — Ticket Status Lifecycle with Dependencies

> **Source**: PDF §3.2 — "A ticket cannot transition to DONE if it has unresolved blockers."

---

### TEST-LIFE-01: Dependency blocks DONE transition

**Create a "Deploy" ticket:**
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

**Add dependency — DEPLOY blocked by TICKET2 (CI pipeline):**
```
POST {{BASE_URL}}/tickets/{{DEPLOY_TICKET_ID}}/dependencies
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{
  "blockedBy": "{{TICKET2_ID}}"
}
```
**Expected:** `200 OK`

**Advance DEPLOY to IN_REVIEW:**
```
PATCH {{BASE_URL}}/tickets/{{DEPLOY_TICKET_ID}}
Body: { "status": "IN_PROGRESS" }
```
```
PATCH {{BASE_URL}}/tickets/{{DEPLOY_TICKET_ID}}
Body: { "status": "IN_REVIEW" }
```

**Attempt to mark DEPLOY as DONE while TICKET2 (blocker) is still TODO:**
```
PATCH {{BASE_URL}}/tickets/{{DEPLOY_TICKET_ID}}
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{ "status": "DONE" }
```

**Expected:**
- Status: `400 Bad Request`
- Error message mentions the blocking ticket

📋 **Copy to Docs:**
```
### TEST-LIFE-01 — Dependency blocks DONE transition
- Add dependency status: [actual] (expected 200)
- Attempt DONE with unresolved blocker status: [actual] (expected 400)
- Error message: [paste full message]
- Blocking ticket mentioned in error: YES ✅ / NO ❌
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-LIFE-02: Resolve blocker then DONE succeeds

**Advance TICKET2 (CI pipeline blocker) through full lifecycle:**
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
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{ "status": "DONE" }
```

**Expected:**
- Status: `200 OK`
- `status: "DONE"`

📋 **Copy to Docs:**
```
### TEST-LIFE-02 — DONE succeeds after blocker resolved
- Blocker (TICKET2) advanced to DONE: ✅
- DEPLOY ticket DONE status: [actual] (expected 200)
- Response status field: [value] (expected DONE)
- Result: ✅ PASS / ❌ FAIL
```

---

## Section 6 — Ticket Dependencies

> **Source**: PDF §3.2. Endpoints:
> `POST /tickets/{ticketId}/dependencies` with body `{ "blockedBy": <id> }`
> `GET /tickets/{ticketId}/dependencies`
> `DELETE /tickets/{ticketId}/dependencies/{blockerId}`
> Both tickets must exist and belong to the same project.

---

### TEST-DEP-01: Add dependency — same project ✅

**Request:**
```
POST {{BASE_URL}}/tickets/{{TICKET3_ID}}/dependencies
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{
  "blockedBy": "{{TICKET2_ID}}"
}
```

> Note: TICKET2 is now DONE. The dependency can be added; it just won't block DONE since TICKET2 is already resolved.

**Expected:** `200 OK`

📋 **Copy to Docs:**
```
### TEST-DEP-01 — Add dependency (same project)
- Status: [actual] | Result: ✅ PASS / ❌ FAIL
```

---

### TEST-DEP-02: Add dependency — cross-project → 400

> **Source**: PDF §3.2 — "Both tickets must exist and belong to the same project."

**Create a ticket in PROJECT2:**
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

**Attempt cross-project dependency:**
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
- Message: both tickets must belong to the same project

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
- Message indicates a ticket cannot block itself

📋 **Copy to Docs:**
```
### TEST-DEP-03 — Self-dependency → 400
- Status: [actual]
- Error message: [paste]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-DEP-04: GET /tickets/:ticketId/dependencies

> **Source**: PDF §3.2 — `GET /tickets/{ticketId}/dependencies` returns all tickets this ticket is blocked by.

**Request:**
```
GET {{BASE_URL}}/tickets/{{TICKET3_ID}}/dependencies
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:**
- Status: `200 OK`
- Array of blocker ticket objects, each with at minimum: `id`, `title`, `status`

📋 **Copy to Docs:**
```
### TEST-DEP-04 — GET /tickets/:ticketId/dependencies
- Status: [actual]
- Response Body: [paste JSON array]
- Each blocker has id, title, status: YES ✅ / NO ❌
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-DEP-05: DELETE /tickets/:ticketId/dependencies/:blockerId

> **Source**: PDF §3.2 — `DELETE /tickets/{ticketId}/dependencies/{blockerId}`.

**Request:**
```
DELETE {{BASE_URL}}/tickets/{{TICKET3_ID}}/dependencies/{{TICKET2_ID}}
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:** `200 OK`

**Verify dependency removed:**
```
GET {{BASE_URL}}/tickets/{{TICKET3_ID}}/dependencies
Authorization: Bearer {{ADMIN_TOKEN}}
```
TICKET2 should no longer appear in the list.

📋 **Copy to Docs:**
```
### TEST-DEP-05 — DELETE dependency
- Delete status: [actual] (expected 200)
- Dependency absent from subsequent GET: YES ✅ / NO ❌
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-DEP-06: Add dependency — non-existent blocker ticket → 404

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

## Section 7 — Comments & @Mentions

> **Source**: PDF §2.5 (Comments), PDF §3.6 (@Mentions).
> Endpoints: `POST /tickets/:ticketId/comments`, `GET /tickets/:ticketId/comments`,
> `PATCH /tickets/:ticketId/comments/:commentId` (update), `DELETE /tickets/:ticketId/comments/:commentId`.
> Comment response includes `mentionedUsers: [{ id, username, fullName }]`.
> Mentions are case-insensitive. On update, mention list is re-evaluated.

---

### TEST-COMM-01: POST comment with @mention — mentionedUsers in response

> **Source**: PDF §2.5 — Add a comment with `content` and `authorId`.
> PDF §3.6 — `mentionedUsers` included in each comment response.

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
- `mentionedUsers` includes dev1 and dev2 (case-insensitive: `@DEV2` matches `dev2`)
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
- Each mentionedUser has id, username, fullName: YES ✅ / NO ❌
- COMMENT1_ID: [paste UUID]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-COMM-02: POST comment with no @mentions — mentionedUsers is empty array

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
- Status: `200 OK`
- `mentionedUsers: []` (empty array, NOT absent from response)

📋 **Copy to Docs:**
```
### TEST-COMM-02 — Comment without mentions
- Status: [actual]
- mentionedUsers is empty array []: YES ✅ / NO ❌
- Response Body: [paste JSON]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-COMM-03: GET /tickets/:ticketId/comments — all comments for ticket

> **Source**: PDF §2.5 — `GET` all comments for a given ticket. PDF §3.6 — `mentionedUsers` in each comment response.

**Request:**
```
GET {{BASE_URL}}/tickets/{{TICKET3_ID}}/comments
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:**
- Status: `200 OK`
- Array of comments
- Each comment has `mentionedUsers` field

📋 **Copy to Docs:**
```
### TEST-COMM-03 — GET ticket comments
- Status: [actual]
- Count: [number]
- All items have mentionedUsers field: YES ✅ / NO ❌
- Response Body: [paste JSON array]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-COMM-04: PATCH comment — update content, mention list re-evaluated

> **Source**: PDF §3.6 — "On comment update the mention list is re-evaluated: newly added mentions are created, removed mentions are deleted."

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
- dev1 and dev2 are removed (no longer mentioned)

📋 **Copy to Docs:**
```
### TEST-COMM-04 — Update comment, mention list re-evaluated
- Status: [actual]
- Response Body: [paste JSON]
- mentionedUsers contains only dev3: YES ✅ / NO ❌
- dev1 and dev2 removed from mentionedUsers: YES ✅ / NO ❌
- mentionedUsers: [paste array]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-COMM-05: GET /users/:userId/mentions — paginated, newest first

> **Source**: PDF §3.6 — `GET /users/{userId}/mentions` returns all comments where that user was mentioned, newest first. Response shape: `{ data, total, page }`.

**Request:**
```
GET {{BASE_URL}}/users/{{DEV3_ID}}/mentions?page=1&pageSize=10
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:**
- Status: `200 OK`
- Body shape: `{ "data": [...], "total": <number>, "page": 1 }`
- `data` contains the comment from TEST-COMM-04 (dev3 mentioned there)
- Each comment in `data` has `mentionedUsers` field
- Results sorted newest first

📋 **Copy to Docs:**
```
### TEST-COMM-05 — GET /users/:userId/mentions
- Status: [actual]
- Response Body: [paste full JSON]
- Shape is { data, total, page }: YES ✅ / NO ❌
- total: [value]
- data contains comment mentioning dev3: YES ✅ / NO ❌
- Each item has mentionedUsers: YES ✅ / NO ❌
- Sorted newest first: YES ✅ / NO ❌
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-COMM-06: @Mention is case-insensitive and de-duplicated

> **Source**: PDF §3.6 — "Mentions are case-insensitive when matching usernames."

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
- mentionedUsers count (expected 1 not 3): [value]
- Response Body: [paste JSON]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-COMM-07: DELETE comment

> **Source**: PDF §2.5 — Delete a comment.

**Create a throwaway comment:**
```
POST {{BASE_URL}}/tickets/{{TICKET3_ID}}/comments
Authorization: Bearer {{ADMIN_TOKEN}}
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
- Delete status: [actual] (expected 200)
- Result: ✅ PASS / ❌ FAIL
```

---

## Section 8 — Attachments

> **Source**: PDF §3.3.
> `POST /tickets/:ticketId/attachments` — multipart/form-data, field name `file`.
> `DELETE /tickets/:ticketId/attachments/:attachmentId`.
> Max file size: 10 MB. Allowed types: `image/png`, `image/jpeg`, `application/pdf`, `text/plain`.
> Response: `{ id, ticketId, filename, contentType }`.

---

### TEST-ATT-01: Upload valid PNG attachment

**Request:**
```
POST {{BASE_URL}}/tickets/{{TICKET3_ID}}/attachments
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: multipart/form-data

form-data key: file
form-data value: [select test.png]
```

**Expected:**
- Status: `200 OK`
- Body: `{ id, ticketId, filename, contentType: "image/png" }`

**Action:** Save `id` as `{{ATTACHMENT1_ID}}`.

📋 **Copy to Docs:**
```
### TEST-ATT-01 — Upload PNG attachment
- Status: [actual]
- Response Body: [paste JSON]
- contentType: [value] (expected image/png)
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

### TEST-ATT-03: Upload valid TXT attachment

**Request:**
```
POST {{BASE_URL}}/tickets/{{TICKET3_ID}}/attachments
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: multipart/form-data

file: [select test.txt]
```

**Expected:**
- Status: `200 OK`
- `contentType: "text/plain"`

📋 **Copy to Docs:**
```
### TEST-ATT-03 — Upload TXT attachment
- Status: [actual] | contentType: [value] | Result: ✅ PASS / ❌ FAIL
```

---

### TEST-ATT-04: Upload disallowed MIME type → 400

> **Source**: PDF §3.3 — "Reject all others" (only png, jpeg, pdf, text/plain allowed).

**Request:**
```
POST {{BASE_URL}}/tickets/{{TICKET3_ID}}/attachments
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: multipart/form-data

file: [select a .mp4 or .exe file]
```

**Expected:**
- Status: `400 Bad Request`
- Message mentions unsupported/invalid MIME type

📋 **Copy to Docs:**
```
### TEST-ATT-04 — Disallowed MIME type → 400
- Status: [actual]
- Error message: [paste]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-ATT-05: Upload file exceeding 10 MB → 400

> **Source**: PDF §3.3 — "Maximum file size: 10 MB. Uploads exceeding this limit must be rejected."

Create a 12 MB file:
- Linux/Mac: `dd if=/dev/zero of=bigfile.txt bs=1M count=12`
- Windows: `fsutil file createnew bigfile.txt 12582912`

**Request:**
```
POST {{BASE_URL}}/tickets/{{TICKET3_ID}}/attachments
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: multipart/form-data

file: [select bigfile.txt — 12 MB]
```

**Expected:**
- Status: `400 Bad Request`
- Message mentions 10 MB file size limit

📋 **Copy to Docs:**
```
### TEST-ATT-05 — File exceeds 10 MB → 400
- Status: [actual]
- Error message: [paste]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-ATT-06: GET /tickets/:ticketId/attachments — list attachments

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
- Count: [number] (expected at least 3)
- Response Body: [paste JSON array]
- Each item has id, ticketId, filename, contentType: YES ✅ / NO ❌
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

**Verify removed from list:**
```
GET {{BASE_URL}}/tickets/{{TICKET3_ID}}/attachments
Authorization: Bearer {{ADMIN_TOKEN}}
```
ATTACHMENT1_ID should not appear.

📋 **Copy to Docs:**
```
### TEST-ATT-07 — DELETE attachment
- Delete status: [actual] (expected 200)
- Attachment absent from subsequent GET: YES ✅ / NO ❌
- Result: ✅ PASS / ❌ FAIL
```

---

## Section 9 — Audit Log

> **Source**: PDF §3.1 — System maintains a persistent, append-only record of all state-changing actions.
> All state-changing actions recorded — both user-initiated and automatic (SYSTEM actor).
> Endpoint: `GET /audit-logs` with optional filters. No mutation endpoints.

---

### TEST-AUDIT-01: GET /audit-logs — no filters, returns all entries

**Request:**
```
GET {{BASE_URL}}/audit-logs
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:**
- Status: `200 OK`
- Large array of entries from all previous operations
- Each entry has: `id`, `action`, `entityType`, `entityId`, `performedBy` (or `actor`), `timestamp`

📋 **Copy to Docs:**
```
### TEST-AUDIT-01 — GET /audit-logs (all)
- Status: [actual]
- Total entries returned: [count]
- Response Body (first 3 entries): [paste JSON]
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
- All returned entries have `entityType: "TICKET"`

📋 **Copy to Docs:**
```
### TEST-AUDIT-02 — Filter by entityType=TICKET
- Status: [actual]
- All entries entityType=TICKET: YES ✅ / NO ❌
- Count: [number]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-AUDIT-03: Filter by action=AUTO_ASSIGN — verify actor is SYSTEM

> **Source**: PDF §3.8 — "Each auto-assignment is recorded in the Audit Log with actor = SYSTEM, action = AUTO_ASSIGN."

**Request:**
```
GET {{BASE_URL}}/audit-logs?action=AUTO_ASSIGN
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:**
- Status: `200 OK`
- All entries have `actor: "SYSTEM"`
- Corresponds to auto-assigned tickets (at minimum TICKET3 from TEST-TICK-03)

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

### TEST-AUDIT-04: Filter by entityId — specific ticket's full history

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
- Returns entries within date range (should include all test entries since running today in 2026)

📋 **Copy to Docs:**
```
### TEST-AUDIT-06 — Filter by date range
- Status: [actual]
- Count: [number]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-AUDIT-07: Audit log is append-only — no DELETE route

> **Source**: PDF §3.1 — "persistent, append-only record". No mutation endpoints should exist.

**Request:**
```
DELETE {{BASE_URL}}/audit-logs/any-id
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:** `404 Not Found` (route does not exist)

📋 **Copy to Docs:**
```
### TEST-AUDIT-07 — No DELETE route on audit logs
- DELETE status: [actual] (expected 404)
- Audit log append-only confirmed: YES ✅ / NO ❌
- Result: ✅ PASS / ❌ FAIL
```

---

## Section 10 — CSV Export & Import

> **Source**: PDF §3.4.
> Export: `GET /tickets/export?projectId={id}` → CSV file. Fields: `id, title, description, status, priority, type, assigneeId`.
> Import: `POST /tickets/import` — multipart/form-data with `file` (CSV) and `projectId` form field.
> Import response: `{ "created": N, "failed": N, "errors": [...] }`.
> CSV must handle commas and quotes inside field values correctly (RFC 4180).

---

### TEST-CSV-01: Export tickets to CSV — correct headers and Content-Type

**Request:**
```
GET {{BASE_URL}}/tickets/export?projectId={{PROJECT1_ID}}
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:**
- Status: `200 OK`
- Response header: `Content-Type: text/csv`
- Response header includes: `Content-Disposition: attachment; filename="tickets.csv"` (or similar)
- CSV body starts with header row: `id,title,description,status,priority,type,assigneeId`
- Columns in exact order per PDF: `id, title, description, status, priority, type, assigneeId`

📋 **Copy to Docs:**
```
### TEST-CSV-01 — Export tickets to CSV
- Status: [actual]
- Content-Type header: [paste value]
- Content-Disposition header: [paste value]
- CSV first line (header row): [paste exactly]
- Column order matches id,title,description,status,priority,type,assigneeId: YES ✅ / NO ❌
- Sample data rows (paste 2-3): [paste]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-CSV-02: Export CSV — commas and quotes in field values properly quoted (RFC 4180)

> **Source**: PDF §3.4 — "The CSV format must handle commas and quotes inside field values correctly."

**First, create a ticket with comma and quotes in fields:**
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

**Export again:**
```
GET {{BASE_URL}}/tickets/export?projectId={{PROJECT1_ID}}
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:**
- Title field is wrapped in double-quotes in CSV
- Commas inside quoted fields do not break column structure
- Embedded quotes are escaped as `""` per RFC 4180

📋 **Copy to Docs:**
```
### TEST-CSV-02 — RFC 4180 quoting in CSV export
- Ticket with comma and quotes created: YES ✅
- Field with comma is double-quoted in CSV: YES ✅ / NO ❌
- CSV line for that ticket: [paste raw CSV line]
- Columns correctly parsed (no broken structure): YES ✅ / NO ❌
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-CSV-03: Import tickets from CSV — full success

**Create file `import_test.csv`:**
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

### TEST-CSV-04: Import CSV — partial failure with invalid row

> **Source**: PDF §3.4 — Import returns `{ "created": N, "failed": N, "errors": [...] }`.

**Create file `import_partial.csv`:**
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
- `errors` array describes the invalid row

📋 **Copy to Docs:**
```
### TEST-CSV-04 — CSV import partial failure
- Status: [actual]
- Response Body: [paste full JSON]
- created: [value] (expected 2)
- failed: [value] (expected 1)
- errors array: [paste array]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-CSV-05: Import CSV — missing projectId form field → 400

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

## Section 11 — Auto-Assignment

> **Source**: PDF §3.8.
> When `assigneeId` is absent on ticket creation, system assigns to DEVELOPER with lowest open (non-DONE) ticket count in same project.
> Tie-break: oldest registration order (lowest `createdAt`).
> Only DEVELOPER role users are candidates (not ADMIN).
> Auto-assignment NOT triggered on PATCH.

---

### TEST-AUTO-01: Auto-assign goes to least-loaded developer

**Check current workload first:**
```
GET {{BASE_URL}}/projects/{{PROJECT1_ID}}/workload
Authorization: Bearer {{ADMIN_TOKEN}}
```
Note which developer has the lowest `openTicketCount`.

**Create ticket without assigneeId:**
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
- `assigneeId` matches the developer with lowest `openTicketCount` from the workload check above

📋 **Copy to Docs:**
```
### TEST-AUTO-01 — Auto-assign to least-loaded developer
- Workload before creation: [paste workload JSON]
- Expected assignee (least loaded): [username]
- Actual assigneeId in response: [value]
- Match: YES ✅ / NO ❌
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-AUTO-02: Auto-assign NOT triggered on PATCH update

> **Source**: PDF §3.8 — "Auto-assignment is not triggered on ticket update, only on creation when assigneeId is absent."

**Create ticket WITHOUT assigneeId (gets auto-assigned):**
```
POST {{BASE_URL}}/tickets
Authorization: Bearer {{ADMIN_TOKEN}}
Body: { "title": "Patch no-reassign test", "priority": "LOW", "type": "BUG", "projectId": "{{PROJECT1_ID}}" }
```
Note `assigneeId`. Save ticket `id` as `PATCH_TEST_TICKET`.

**PATCH the ticket — change title only, no assigneeId:**
```
PATCH {{BASE_URL}}/tickets/PATCH_TEST_TICKET
Authorization: Bearer {{ADMIN_TOKEN}}
Body: { "title": "Patch no-reassign test (updated)" }
```

**Expected:**
- Status: `200 OK`
- `assigneeId` is UNCHANGED (same developer as after creation)

📋 **Copy to Docs:**
```
### TEST-AUTO-02 — PATCH doesn't trigger auto-assign
- assigneeId after create: [value]
- assigneeId after PATCH: [value]
- Same value (no re-assignment): YES ✅ / NO ❌
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-AUTO-03: Auto-assign tie-break — oldest registered developer wins

> **Source**: PDF §3.8 — "Ties are broken by user registration order (oldest registrant first)."

**Create ticket in PROJECT2 where no tickets exist yet (all devs have 0 open tickets → tie):**
```
POST {{BASE_URL}}/tickets
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{
  "title": "Auto-assign tie-break test",
  "priority": "LOW",
  "type": "FEATURE",
  "projectId": "{{PROJECT2_ID}}"
}
```

**Expected:**
- `assigneeId` matches `{{DEV1_ID}}` (dev1 was registered first — oldest registrant wins tie)

📋 **Copy to Docs:**
```
### TEST-AUTO-03 — Auto-assign tie-break (oldest dev wins)
- assigneeId in response: [value]
- Expected DEV1_ID (oldest registered): [paste DEV1_ID]
- Match: YES ✅ / NO ❌
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-AUTO-04: Verify auto-assign audit log entry — actor=SYSTEM

> **Source**: PDF §3.8 — "Each auto-assignment is recorded in the Audit Log with actor = SYSTEM, action = AUTO_ASSIGN."

**Request:**
```
GET {{BASE_URL}}/audit-logs?action=AUTO_ASSIGN
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:**
- At least one entry
- All entries have `actor: "SYSTEM"`
- Each entry payload contains `assigneeId`

📋 **Copy to Docs:**
```
### TEST-AUTO-04 — Auto-assign audit log entry (actor=SYSTEM)
- Entries found: [count]
- actor=SYSTEM on all entries: YES ✅ / NO ❌
- Sample entry: [paste JSON]
- Result: ✅ PASS / ❌ FAIL
```

---

## Section 12 — Priority Escalation Scheduler

> **Source**: PDF §3.7.
> Tickets with past `dueDate` and priority below CRITICAL are automatically escalated one level: `LOW → MEDIUM → HIGH → CRITICAL`.
> When CRITICAL and still overdue, `isOverdue` is set to `true`.
> Escalation is idempotent — CRITICAL tickets are never escalated further.
> Only tickets with `dueDate` set are eligible.
> Manual priority change via PATCH resets `isOverdue` to false.
> Scheduler runs every minute by default.

---

### TEST-ESC-01: Overdue ticket escalates from LOW → MEDIUM

**Create ticket with past dueDate:**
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
Save `id` as `OVERDUE_TICKET_ID`.

**Wait 60–90 seconds for the scheduler to run.**

**Check ticket:**
```
GET {{BASE_URL}}/tickets/OVERDUE_TICKET_ID
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:**
- `priority: "MEDIUM"` (escalated from LOW)
- `status` unchanged (still TODO — escalation does NOT change status per PDF §3.7)
- `isOverdue: false` (only set to true when reaching CRITICAL)

📋 **Copy to Docs:**
```
### TEST-ESC-01 — Escalation: LOW → MEDIUM after scheduler run
- Ticket created with priority=LOW, dueDate=2020-01-01 (past)
- Waited 60+ seconds
- priority after scheduler: [value] (expected MEDIUM)
- status after scheduler: [value] (expected unchanged, e.g. TODO)
- isOverdue after scheduler: [value] (expected false — only true at CRITICAL)
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-ESC-02: CRITICAL overdue ticket — isOverdue=true, not escalated further (idempotent)

> **Source**: PDF §3.7 — "Escalation is idempotent: a CRITICAL ticket is never escalated further."
> "When a ticket reaches CRITICAL and is still overdue, its is_overdue flag is set to true."

**Create a CRITICAL ticket with past dueDate:**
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
Save as `CRITICAL_OVERDUE_ID`. Wait one scheduler cycle (60+ seconds).

**Check:**
```
GET {{BASE_URL}}/tickets/CRITICAL_OVERDUE_ID
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:**
- `priority: "CRITICAL"` (NOT escalated beyond CRITICAL)
- `isOverdue: true`

**Wait another cycle and check again — values must remain the same (idempotent).**

📋 **Copy to Docs:**
```
### TEST-ESC-02 — Escalation idempotency (CRITICAL stays CRITICAL, isOverdue=true)
- After 1st cycle: priority=[value], isOverdue=[value]
- After 2nd cycle: priority=[value], isOverdue=[value]
- priority unchanged from CRITICAL: YES ✅ / NO ❌
- isOverdue=true: YES ✅ / NO ❌
- Idempotent (same result each cycle): YES ✅ / NO ❌
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-ESC-03: Manual priority change resets isOverdue

> **Source**: PDF §3.7 — "A manual priority change by a user (via PATCH /tickets/{id}) resets the auto-escalation state for that ticket (is_overdue is cleared)."

**Take the CRITICAL overdue ticket (isOverdue=true) and manually change priority:**
```
PATCH {{BASE_URL}}/tickets/CRITICAL_OVERDUE_ID
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{ "priority": "LOW" }
```

**Expected:**
- Status: `200 OK`
- `priority: "LOW"`
- `isOverdue: false` (cleared by manual update)

📋 **Copy to Docs:**
```
### TEST-ESC-03 — Manual priority change resets isOverdue
- PATCH status: [actual]
- priority after PATCH: [value] (expected LOW)
- isOverdue after PATCH: [value] (expected false)
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-ESC-04: Verify escalation recorded in audit log — actor=SYSTEM

> **Source**: PDF §3.1 — All state-changing actions including automatic ones must be recorded.

**Request:**
```
GET {{BASE_URL}}/audit-logs?action=ESCALATE_PRIORITY
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:**
- Entries present
- All have `actor: "SYSTEM"`
- Payload contains `oldPriority` and `newPriority`

📋 **Copy to Docs:**
```
### TEST-ESC-04 — Escalation audit log entries
- Count: [number]
- actor=SYSTEM on all: YES ✅ / NO ❌
- Sample entry (paste JSON): [paste]
- payload has oldPriority and newPriority: YES ✅ / NO ❌
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-ESC-05: Ticket WITHOUT dueDate is NOT escalated

> **Source**: PDF §3.7 — "Escalation only applies to tickets for which dueDate has been set."

**Create ticket without dueDate:**
```
POST {{BASE_URL}}/tickets
Authorization: Bearer {{ADMIN_TOKEN}}
Body: { "title": "No due date ticket", "priority": "LOW", "type": "FEATURE", "projectId": "{{PROJECT1_ID}}" }
```
Save as `NO_DUE_ID`.

**Wait 60+ seconds, then check:**
```
GET {{BASE_URL}}/tickets/NO_DUE_ID
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:**
- `priority: "LOW"` (unchanged — no escalation without dueDate)
- `isOverdue: false`

📋 **Copy to Docs:**
```
### TEST-ESC-05 — No escalation without dueDate
- priority after 60s: [value] (expected LOW, unchanged)
- isOverdue: [value] (expected false)
- Result: ✅ PASS / ❌ FAIL
```

---

## Section 13 — Input Validation & Error Handling

> **Source**: PDF §4.1 — "Don't allow invalid values into the API. In case of error, make sure to return an informative error."

---

### TEST-VAL-01: Request with unknown/extra field → 400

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

**Expected:** `400 Bad Request` — unknown field not allowed

📋 **Copy to Docs:**
```
### TEST-VAL-01 — Unknown field in body → 400
- Status: [actual]
- Response Body: [paste JSON]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-VAL-02: Invalid UUID format in path param

**Request:**
```
GET {{BASE_URL}}/tickets/not-a-valid-uuid
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:** `400 Bad Request` or `404 Not Found` — UUID format is invalid

📋 **Copy to Docs:**
```
### TEST-VAL-02 — Invalid UUID in path param
- Status: [actual]
- Response Body: [paste JSON]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-VAL-03: Invalid status enum on ticket creation → 400

> **Source**: PDF §2.4 — Status must be one of: `TODO`, `IN_PROGRESS`, `IN_REVIEW`, `DONE`.

**Request:**
```
POST {{BASE_URL}}/tickets
Authorization: Bearer {{ADMIN_TOKEN}}
Content-Type: application/json

{
  "title": "Bad status ticket",
  "priority": "HIGH",
  "type": "BUG",
  "status": "OPEN",
  "projectId": "{{PROJECT1_ID}}"
}
```

**Expected:** `400 Bad Request`

📋 **Copy to Docs:**
```
### TEST-VAL-03 — Invalid status enum → 400
- Status: [actual]
- Error message: [paste]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-VAL-04: Error response shape verification

Verify that ALL error responses conform to an informative shape with at minimum:
- A status/error code
- A descriptive message

From any previous 400/401/403/404/409 response, confirm the shape.

📋 **Copy to Docs:**
```
### TEST-VAL-04 — Error response shape
- Error response reference: [name of test used for comparison]
- Contains status/error code field: YES ✅ / NO ❌
- Contains descriptive message field: YES ✅ / NO ❌
- No raw stack trace exposed: YES ✅ / NO ❌
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-VAL-05: DEVELOPER accesses ADMIN-only endpoint → 403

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

> **Source**: Combines all features from PDF §2 and §3 in a single realistic flow.

---

### TEST-E2E-01: Complete project and ticket lifecycle

**Step 1 — Create a fresh project:**
```
POST {{BASE_URL}}/projects
Authorization: Bearer {{ADMIN_TOKEN}}
Body: { "name": "E2E Project", "description": "Full workflow test", "ownerId": "{{ADMIN_ID}}" }
```
Save `id` as `E2E_PROJECT_ID`.

**Step 2 — Create a ticket with auto-assignment (no assigneeId) and future dueDate:**
```
POST {{BASE_URL}}/tickets
Authorization: Bearer {{ADMIN_TOKEN}}
Body: { "title": "E2E Feature", "priority": "HIGH", "type": "FEATURE", "projectId": "E2E_PROJECT_ID", "dueDate": "2030-12-01T00:00:00Z" }
```
Save `id` as `E2E_TICKET_ID`. Verify `assigneeId` is NOT null.

**Step 3 — Add a comment with @mention:**
```
POST {{BASE_URL}}/tickets/E2E_TICKET_ID/comments
Authorization: Bearer {{ADMIN_TOKEN}}
Body: { "authorId": "{{ADMIN_ID}}", "content": "Implementation started @dev1" }
```
Save comment `id`.

**Step 4 — Upload an attachment:**
```
POST {{BASE_URL}}/tickets/E2E_TICKET_ID/attachments
Authorization: Bearer {{ADMIN_TOKEN}}
file: test.png
```

**Step 5 — Advance ticket through full lifecycle:**
```
PATCH E2E_TICKET_ID → { "status": "IN_PROGRESS" }   (expected 200)
PATCH E2E_TICKET_ID → { "status": "IN_REVIEW" }     (expected 200)
PATCH E2E_TICKET_ID → { "status": "DONE" }          (expected 200)
```

**Step 6 — Verify audit log captures all actions:**
```
GET {{BASE_URL}}/audit-logs?entityId=E2E_TICKET_ID
Authorization: Bearer {{ADMIN_TOKEN}}
```

**Expected:** Entries for: `CREATE_TICKET`, `AUTO_ASSIGN` (actor=SYSTEM), `UPDATE_TICKET` (×3 status changes)

**Step 7 — Soft delete the project:**
```
DELETE {{BASE_URL}}/projects/E2E_PROJECT_ID
Authorization: Bearer {{ADMIN_TOKEN}}
```
Expected: `200 OK`

**Step 8 — Verify project is hidden from standard GET:**
```
GET {{BASE_URL}}/projects/E2E_PROJECT_ID
Authorization: Bearer {{ADMIN_TOKEN}}
```
Expected: `404 Not Found`

**Step 9 — Restore project:**
```
POST {{BASE_URL}}/projects/E2E_PROJECT_ID/restore
Authorization: Bearer {{ADMIN_TOKEN}}
```
Expected: `200 OK`

**Step 10 — Verify project is accessible again:**
```
GET {{BASE_URL}}/projects/E2E_PROJECT_ID
Authorization: Bearer {{ADMIN_TOKEN}}
```
Expected: `200 OK`

📋 **Copy to Docs:**
```
### TEST-E2E-01 — Full project/ticket lifecycle
- Step 1 (create project): [status]
- Step 2 (create ticket): [status] | assigneeId auto-assigned (not null): YES ✅ / NO ❌
- Step 3 (add comment): [status] | mentionedUsers includes dev1: YES ✅ / NO ❌
- Step 4 (upload attachment): [status]
- Step 5a (→ IN_PROGRESS): [status]
- Step 5b (→ IN_REVIEW): [status]
- Step 5c (→ DONE): [status]
- Step 6 (audit log — CREATE_TICKET present): YES ✅ / NO ❌
- Step 6 (audit log — AUTO_ASSIGN actor=SYSTEM present): YES ✅ / NO ❌
- Step 6 (audit log — UPDATE_TICKET ×3 present): YES ✅ / NO ❌
- Step 7 (soft delete project): [status]
- Step 8 (GET deleted project): [status] (expected 404)
- Step 9 (restore project): [status] (expected 200)
- Step 10 (GET restored project): [status] (expected 200)
- Overall Result: ✅ PASS / ❌ FAIL
```

---

## Section 15 — Security & Edge Cases

---

### TEST-SEC-01: Password never returned in any response

Check all of the following responses for a `password` field:

```
GET {{BASE_URL}}/users                  → password absent?
GET {{BASE_URL}}/users/{{DEV1_ID}}      → password absent?
POST {{BASE_URL}}/users (response)      → password absent?
GET {{BASE_URL}}/auth/me                → password absent?
```

📋 **Copy to Docs:**
```
### TEST-SEC-01 — Password never in response
- GET /users: password absent YES ✅ / NO ❌
- GET /users/:id: password absent YES ✅ / NO ❌
- POST /users response: password absent YES ✅ / NO ❌
- GET /auth/me: password absent YES ✅ / NO ❌
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-SEC-02: deletedAt never exposed in standard responses

Verify standard `GET /projects` and `GET /tickets?projectId=...` responses do not include `deletedAt`.

📋 **Copy to Docs:**
```
### TEST-SEC-02 — deletedAt not in standard GET responses
- GET /projects response has deletedAt: YES ❌ / NO ✅
- GET /tickets response has deletedAt: YES ❌ / NO ✅
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-SEC-03: Soft-deleted ticket absent from standard GET list

Verify that `GET /tickets?projectId=...` does NOT include soft-deleted tickets (reference TEMP_TICKET_ID from TEST-TICK-16 before restore).

📋 **Copy to Docs:**
```
### TEST-SEC-03 — Soft-deleted ticket hidden from standard GET list
- Ticket soft-deleted: YES ✅ (from TEST-TICK-16)
- Absent from GET /tickets list: YES ✅ / NO ❌
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-SEC-04: Expired/invalid token returns 401

(Covered by TEST-AUTH-06 and TEST-AUTH-08 — reference those results.)

📋 **Copy to Docs:**
```
### TEST-SEC-04 — Invalid/expired token → 401
- TEST-AUTH-06 (malformed JWT): [result]
- TEST-AUTH-08 (used after logout): [result]
- Result: ✅ PASS / ❌ FAIL
```

---

### TEST-SEC-05: HTTP methods match README contract exactly

> **Source**: README API table — the exact HTTP methods are contractual.

Verify these exact method+path combinations work and are tested:

- `POST /users` (not PUT)
- `POST /users/update/:userId` (not PATCH — update user per README)
- `PATCH /projects/:projectId` (update project)
- `POST /tickets/:ticketId/restore` (not PUT)
- `POST /projects/:projectId/restore` (not PUT)
- `DELETE /projects/:projectId` (soft delete — not hard)
- `DELETE /tickets/:ticketId` (soft delete — not hard)

📋 **Copy to Docs:**
```
### TEST-SEC-05 — HTTP methods match README exactly
- POST /users: ✅ PASS / ❌ FAIL
- POST /users/update/:userId: ✅ PASS / ❌ FAIL
- PATCH /projects/:projectId: ✅ PASS / ❌ FAIL
- POST /tickets/:ticketId/restore: ✅ PASS / ❌ FAIL
- POST /projects/:projectId/restore: ✅ PASS / ❌ FAIL
- DELETE /projects soft (not hard): ✅ PASS / ❌ FAIL
- DELETE /tickets soft (not hard): ✅ PASS / ❌ FAIL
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
**Model used:** claude-sonnet-4-20250514

## Test Summary
| Section                        | Total | Pass | Fail | Notes |
|-------------------------------|-------|------|------|-------|
| 1. Authentication              |   8   |      |      |       |
| 2. User Management             |  14   |      |      |       |
| 3. Projects                    |  11   |      |      |       |
| 4. Tickets                     |  19   |      |      |       |
| 5. Status Lifecycle            |   2   |      |      |       |
| 6. Ticket Dependencies         |   6   |      |      |       |
| 7. Comments & Mentions         |   7   |      |      |       |
| 8. Attachments                 |   7   |      |      |       |
| 9. Audit Log                   |   7   |      |      |       |
| 10. CSV Export/Import          |   6   |      |      |       |
| 11. Auto-Assignment            |   4   |      |      |       |
| 12. Escalation Scheduler       |   5   |      |      |       |
| 13. Input Validation           |   5   |      |      |       |
| 14. End-to-End                 |   1   |      |      |       |
| 15. Security & Edge Cases      |   5   |      |      |       |
| **TOTAL**                      | **107**|     |      |       |

## Detailed Results
[Paste each TEST-XXX-XX block here as you complete them]
```

---

## Appendix B — Variable State After Section 2

After completing Section 2, your collection variables should be:

| Variable       | Expected Value                     |
|----------------|------------------------------------|
| `ADMIN_TOKEN`  | JWT from seeded admin login        |
| `DEV1_TOKEN`   | JWT from dev1 login                |
| `DEV2_TOKEN`   | JWT from dev2 login                |
| `ADMIN_ID`     | UUID of seeded admin user          |
| `DEV1_ID`      | UUID of dev1                       |
| `DEV2_ID`      | UUID of dev2                       |
| `DEV3_ID`      | UUID of dev3                       |
| `PROJECT1_ID`  | UUID of Alpha Project (set in §3)  |
| `PROJECT2_ID`  | UUID of Beta Project (set in §3)   |
| `TICKET1_ID`   | UUID of "Fix login bug"            |
| `TICKET2_ID`   | UUID of "Setup CI pipeline"        |
| `TICKET3_ID`   | UUID of "Write unit tests"         |
| `COMMENT1_ID`  | UUID of first comment              |
| `ATTACHMENT1_ID` | UUID of first PNG attachment     |

---

## Appendix C — Test Execution Order

Execute sections strictly in this order:

1. **Section 0** — Postman setup
2. **Section 1** — Auth (get `ADMIN_TOKEN` first)
3. **Section 2** — Users (create all users, set all user IDs and tokens)
4. **Section 3** — Projects (create `PROJECT1_ID`, `PROJECT2_ID`)
5. **Section 4** — Tickets (create tickets, set all ticket IDs)
6. **Section 5** — Status lifecycle with dependency blocking
7. **Section 6** — Dependencies (requires tickets from §4)
8. **Section 7** — Comments & Mentions (requires tickets and users)
9. **Section 8** — Attachments (requires tickets)
10. **Section 9** — Audit Log (requires all previous operations)
11. **Section 10** — CSV Export/Import (requires project and tickets)
12. **Section 11** — Auto-Assignment (requires users and projects)
13. **Section 12** — Escalation Scheduler (create past-dueDate tickets, wait 60s)
14. **Section 13** — Input Validation (can run anytime)
15. **Section 14** — End-to-End (fresh resources)
16. **Section 15** — Security checks (verify across all previous sections)

---

## Appendix D — Key PDF Requirements Cross-Reference

| PDF Requirement                                                   | Test(s)                        |
|-------------------------------------------------------------------|--------------------------------|
| JWT protects all endpoints                                        | TEST-AUTH-05, TEST-AUTH-06     |
| POST /auth/login returns accessToken, tokenType, expiresIn        | TEST-AUTH-01                   |
| POST /auth/logout invalidates token server-side                   | TEST-AUTH-08                   |
| Invalid role                                   | TEST-USER-08                   |
| Status: TODO → IN_PROGRESS → IN_REVIEW → DONE (no backward)      | TEST-TICK-09, TEST-TICK-10, TEST-TICK-11 |
| Ticket cannot be updated once DONE                                | TEST-TICK-14                   |
| Tickets soft-deleted only                                         | TEST-TICK-16, TEST-TICK-17, TEST-TICK-19 |
| Projects soft-deleted only                                        | TEST-PROJ-07, TEST-PROJ-08, TEST-PROJ-10 |
| GET /projects/deleted — ADMIN only                                | TEST-PROJ-08, TEST-PROJ-09     |
| GET /tickets/deleted — ADMIN only                                 | TEST-TICK-17, TEST-TICK-18     |
| Dependency blocks DONE transition                                 | TEST-LIFE-01, TEST-LIFE-02     |
| Both tickets must be in same project for dependency               | TEST-DEP-02                    |
| Attachment max 10 MB                                              | TEST-ATT-05                    |
| Allowed MIME types: png, jpeg, pdf, text/plain                    | TEST-ATT-01–04                 |
| CSV export columns: id,title,description,status,priority,type,assigneeId | TEST-CSV-01           |
| CSV import returns { created, failed, errors }                    | TEST-CSV-03, TEST-CSV-04       |
| @mention case-insensitive                                         | TEST-COMM-01, TEST-COMM-06     |
| Mention list re-evaluated on comment update                       | TEST-COMM-04                   |
| GET /users/:userId/mentions — paginated, newest first             | TEST-COMM-05                   |
| Auto-assign to least-loaded DEVELOPER                             | TEST-TICK-03, TEST-AUTO-01     |
| Tie-break by oldest registration                                  | TEST-AUTO-03                   |
| AUTO_ASSIGN logged with actor=SYSTEM                              | TEST-AUTO-04                   |
| Priority escalation for overdue tickets                           | TEST-ESC-01, TEST-ESC-02       |
| isOverdue=true only when CRITICAL and overdue                     | TEST-ESC-02                    |
| Manual priority change resets isOverdue                           | TEST-ESC-03                    |
| Escalation logged with actor=SYSTEM                               | TEST-ESC-04                    |
| No escalation without dueDate                                     | TEST-ESC-05                    |
| Audit log is append-only                                          | TEST-AUDIT-07                  |
| All state changes recorded in audit log                           | TEST-AUDIT-01–06               |
| Workload endpoint — DEVELOPER only, sorted ASC                    | TEST-PROJ-11                   |