### TEST-AUTH-01 — Login with valid credentials
- Request: POST /auth/login
- Body: { "username": "admin", "password": "admin123" }
- Status: [200 ok]
- Response Body: [{
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIwM2ZiZDVlOS0yYzllLTRjOTQtOGQ3Yy1hMmI2ZjE2YzllMGMiLCJ1c2VybmFtZSI6ImFkbWluIiwicm9sZSI6IkFETUlOIiwianRpIjoiNDJjMWEwOTYtNWM2Ni00M2I1LWFiYTAtMmQzNTU2YTZhODBhIiwiaWF0IjoxNzc5MzgzMzA4LCJleHAiOjE3NzkzODY5MDh9.BTcI-QZxMG_3Kj9fSG3pl0ninxnQFTA9C_j8eUUJxoo",
    "tokenType": "Bearer",
    "expiresIn": 3600
}]
- accessToken present and non-empty: YES ✅ 
- tokenType is "Bearer": YES ✅ 
- expiresIn is 3600: YES ✅ 
- password field NOT present: YES ✅ 
- ADMIN_ID obtained: [paste UUID]
- Result: ✅ PASS 



### TEST-AUTH-02 — Login with wrong password
- Status: [401 Unauthorized]
- Response Body: [{
    "status": 401,
    "error": "Unauthorized",
    "message": "Invalid credentials"
}]
- Result: ✅ PASS 


### TEST-AUTH-03 — Login with non-existent username
- Status: [401 Unauthorized] | Result: ✅ PASS 



### TEST-AUTH-04 — Login with missing password field
- Status: [400 Bad Request] | Response: [{
    "status": 400,
    "error": "Bad Request",
    "message": "password is required; password must be a string"
}] 
| Result: ✅ PASS 


### TEST-AUTH-05 — Protected route without JWT
- Request: GET /users (no token)
- Status: [ 401 Unauthorized] | Result: ✅ PASS 



### TEST-AUTH-06 — Malformed JWT token
- Status: [{
    401
Unauthorized
}] | Result: ✅ PASS 




### TEST-AUTH-07 — GET /auth/me
- Status: [200 ok]
- Response Body: [{
    "id": "03fbd5e9-2c9e-4c94-8d7c-a2b6f16c9e0c",
    "username": "admin",
    "email": "admin@issueflow.local",
    "fullName": "System Administrator",
    "role": "ADMIN"
}]
- Fields present (id, username, email, fullName, role): YES ✅ 
- password field absent: YES ✅ 
- Result: ✅ PASS 



### TEST-AUTH-08 — Logout invalidates token server-side

step 1 done token : "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIwM2ZiZDVlOS0yYzllLTRjOTQtOGQ3Yy1hMmI2ZjE2YzllMGMiLCJ1c2VybmFtZSI6ImFkbWluIiwicm9sZSI6IkFETUlOIiwianRpIjoiYjU1ODU1MTktNGFlYS00MTZiLThlZGMtZjcxZDViMjczNGZiIiwiaWF0IjoxNzc5Mzg5NzY5LCJleHAiOjE3NzkzOTMzNjl9.hyHdvfKY7P9yZ42rYDDZB9971CPAvXA3TyDVBx6MV9Y"

- Step 2 (logout) status:200 OK  [{
    "message": "Logged out successfully"
}] (expected 200)
- Step 3 (re-use after logout) status: [actual] (expected 401)
{
    "status": 401,
    "error": "Unauthorized",
    "message": "Token has been invalidated"
}
- Token truly invalidated: YES ✅ 
- Result: ✅ PASS 



Section 2 — User Management

### TEST-USER-01 — Create Developer 1
- Status: [200 ok]
- Response Body: [{
    "username": "dev1",
    "email": "dev1@example.com",
    "fullName": "Developer One",
    "role": "DEVELOPER",
    "id": "01cb70c7-c7a6-422e-8a4d-80ec6eb22790"
}]

- password field absent: YES ✅ 
- DEV1_ID: ["01cb70c7-c7a6-422e-8a4d-80ec6eb22790"]
- Result: ✅ PASS


### TEST-USER-02 — Create Developer 2
- Status: [{
    "username": "dev2",
    "email": "dev2@example.com",
    "fullName": "Developer Two",
    "role": "DEVELOPER",
    "id": "2d7469b7-487d-4dc6-8217-836135cbbd65"
}] |
 DEV2_ID: ["2d7469b7-487d-4dc6-8217-836135cbbd65"]
- Result: ✅ PASS 



### TEST-USER-03 — Create Developer 3 (tie-break)
- Status: [{
    "username": "dev3",
    "email": "dev3@example.com",
    "fullName": "Developer Three",
    "role": "DEVELOPER",
    "id": "853530e5-ec12-4a76-9b33-4297bb3c1239"
}] | DEV3_ID: ["853530e5-ec12-4a76-9b33-4297bb3c1239"]
- Result: ✅ PASS 


## TEST-USER-04 — POST /users without JWT → 401
- Status: [{
    "status": 401,
    "error": "Unauthorized",
    "message": "Unauthorized"
}] | Result: ✅ PASS


### TEST-USER-05 — POST /users as DEVELOPER → 403
- Status: [{
    "status": 403,
    "error": "Forbidden",
    "message": "Insufficient role"
}] | Result: ✅ PASS 



### TEST-USER-06 — Duplicate username → 409
- Status: [{
    "status": 409,
    "error": "Conflict",
    "message": "A user with that username or email already exists"
}]
- Response Body: 
- Result: ✅ PASS 


### TEST-USER-07 — Duplicate email → 409
- Status: [{
    "status": 409,
    "error": "Conflict",
    "message": "A user with that username or email already exists"
}] | Result: ✅ PASS 


### TEST-USER-08 — Invalid role value → 400
- Status: [{
    "status": 400,
    "error": "Bad Request",
    "message": "Invalid role"
}]
- Response Body: [paste JSON]
- Result: ✅ PASS / 


### TEST-USER-09 — Invalid email format → 400
- Status: [{
    "status": 400,
    "error": "Bad Request",
    "message": "email must be an email"
}] |
 Response: [paste JSON] |
 Result: ✅ PASS 



 
### TEST-USER-10 — GET /users list
- Status: [200 ok]
- Number of users returned: [4]
- Fields present (id, username, email, fullName, role): YES ✅ 
- password field absent on all items: YES ✅ 
- Response Body (first 2 items): [[
    {
        "id": "03fbd5e9-2c9e-4c94-8d7c-a2b6f16c9e0c",
        "username": "admin",
        "email": "admin@issueflow.local",
        "fullName": "System Administrator",
        "role": "ADMIN"
    },
    {
        "id": "01cb70c7-c7a6-422e-8a4d-80ec6eb22790",
        "username": "dev1",
        "email": "dev1@example.com",
        "fullName": "Developer One",
        "role": "DEVELOPER"
    },
    {
        "id": "2d7469b7-487d-4dc6-8217-836135cbbd65",
        "username": "dev2",
        "email": "dev2@example.com",
        "fullName": "Developer Two",
        "role": "DEVELOPER"
    },
    {
        "id": "853530e5-ec12-4a76-9b33-4297bb3c1239",
        "username": "dev3",
        "email": "dev3@example.com",
        "fullName": "Developer Three",
        "role": "DEVELOPER"
    }
]]
- Result: ✅ PASS 




### TEST-USER-11 — GET /users/:userId
- Status: [200 ok]
- Response Body: [{
    "id": "853530e5-ec12-4a76-9b33-4297bb3c1239",
    "username": "dev3",
    "email": "dev3@example.com",
    "fullName": "Developer Three",
    "role": "DEVELOPER"
}]
- id matches DEV1_ID: YES ✅ 
- Result: ✅ PASS 




### TEST-USER-12 — GET non-existent user → 404
- Status: [actual]
{
    "status": 404,
    "error": "Not Found",
    "message": "User 853530e5-ec12-4a76-9b33-4297bb3c1232 not found"
} | Result: ✅ PASS 


### TEST-USER-13 — POST /users/update/:userId
- Status: [actual]
- Response Body: [paste JSON]
- fullName updated correctly: YES ✅ / NO ❌
- role updated to ADMIN: YES ✅ / NO ❌
- Result: ✅ PASS / ❌ FAIL

Actor	Target	fullName	role
ADMIN
anyone
✅ allowed
✅ allowed
DEVELOPER
own profile
✅ allowed
❌ 403 Only an ADMIN can change a user role
DEVELOPER
other user
❌ 403 You can only update your own profile
❌ 403   TESTED ALL OF THEESE CASES 




### TEST-USER-14 — DELETE /users/:userId
- Delete status: [EMPTY] ( 200)
- Follow-up GET status: [{
    "status": 404,
    "error": "Not Found",
    "message": "User 853530e5-ec12-4a76-9b33-4297bb3c1239 not found"
}] ( 404)
- Result: ✅ PASS





### TEST-PROJ-01 — Create Project 1
- Status: [actual]
- Response Body: [{
    "name": "Alpha Project",
    "description": "First test project",
    "ownerId": "b37384f3-4e61-4703-b90d-8519d59b6cef",
    "id": "543caece-f2d6-494e-8f9f-280e5fbe8a20"
}]
- deletedAt absent: YES ✅ 
- PROJECT1_ID: [543caece-f2d6-494e-8f9f-280e5fbe8a20]
- Result: ✅ PASS 



### TEST-PROJ-02 — Create Project 2
- Status: [{
    "name": "Beta Project",
    "description": "Second test project",
    "ownerId": "b37384f3-4e61-4703-b90d-8519d59b6cef",
    "id": "a56b9c49-a359-4029-99f5-ba94cadab02f"
}] | PROJECT2_ID: [a56b9c49-a359-4029-99f5-ba94cadab02f]
- Result: ✅ PASS 


### TEST-PROJ-03 — Create project missing name → 400
- Status: [{
    "status": 400,
    "error": "Bad Request",
    "message": "name must be a string"
}] | Result: ✅ PASS 


### TEST-PROJ-04 — GET /projects list
- Status: [200 ok]
- Count returned: [3]
- Fields present (id, name, description, ownerId): YES ✅ 
- deletedAt absent: YES ✅ / NO ❌
- Response Body (first item): [[
    {
        "id": "1bdace71-d997-4a45-9d70-e2cac7bc4af2",
        "name": "Alpha Project",
        "description": "First test project",
        "ownerId": "b37384f3-4e61-4703-b90d-8519d59b6cef"
    },
    {
        "id": "543caece-f2d6-494e-8f9f-280e5fbe8a20",
        "name": "Alpha Project",
        "description": "First test project",
        "ownerId": "b37384f3-4e61-4703-b90d-8519d59b6cef"
    },
    {
        "id": "a56b9c49-a359-4029-99f5-ba94cadab02f",
        "name": "Beta Project",
        "description": "Second test project",
        "ownerId": "b37384f3-4e61-4703-b90d-8519d59b6cef"
    }
]]
- Result: ✅ PASS 

### TEST-PROJ-05 — GET /projects/:projectId
- Status: [200 ok]
- Response Body: [{
    "id": "a56b9c49-a359-4029-99f5-ba94cadab02f",
    "name": "Beta Project",
    "description": "Second test project",
    "ownerId": "b37384f3-4e61-4703-b90d-8519d59b6cef"
}]
- id matches PROJECT1_ID: YES ✅ 
- Result: ✅ PASS 



### TEST-PROJ-06 — PATCH /projects/:projectId
- Status: [200 ok]
- Response Body: [{
    "id": "a56b9c49-a359-4029-99f5-ba94cadab02f",
    "name": "Alpha Project (Updated)",
    "description": "Updated description",
    "ownerId": "b37384f3-4e61-4703-b90d-8519d59b6cef"
}]
- name updated: YES ✅ 
- description updated: YES ✅ 
- Result: ✅ PASS 







































































