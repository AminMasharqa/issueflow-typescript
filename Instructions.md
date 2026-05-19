# Getting Started

`POST /users` requires a valid JWT — create the first user directly via the service, or seed via SQL, then log in to obtain a token for all subsequent requests.

## Prerequisites

Docker container must be running:

```bash
docker compose up -d
```

## Seed the First User via SQL

Connect to the database and run the following INSERT to create an initial admin user.
The password below is already bcrypt-hashed (cost factor 10) for `admin123`.

| Username | Password (plain) | Role  |
|----------|-----------------|-------|
| `admin`  | `admin123`      | ADMIN |

```sql
INSERT INTO "user" (id, username, email, full_name, password, role, created_at)
VALUES (
  gen_random_uuid(),
  'admin',
  'admin@issueflow.dev',
  'Admin User',
  '$2b$10$K1QiY.BdWBkhXcEqZiWQ8Ou5eUcKFI3N1mUmrxJy5IeL.6MO/fBp2',
  'ADMIN',
  NOW()
);
```

### Run it with docker exec (no psql client needed)

```bash
docker exec -i issueflow-db psql -U issueflow -d issueflow -c "
INSERT INTO \"user\" (id, username, email, full_name, password, role, created_at)
VALUES (gen_random_uuid(), 'admin', 'admin@issueflow.dev', 'Admin User',
   '\$2b\$10\$K1QiY.BdWBkhXcEqZiWQ8Ou5eUcKFI3N1mUmrxJy5IeL.6MO/fBp2', 'ADMIN', NOW());
"
```

> Replace `issueflow-db` with the actual container name if different (`docker ps` to check).

## Login to get a JWT

```bash
POST /auth/login
{ "username": "admin", "password": "admin123" }
```

Response:

```json
{ "accessToken": "<jwt>", "tokenType": "Bearer", "expiresIn": 3600 }
```

Use the returned `accessToken` as `Authorization: Bearer <token>` on all subsequent requests.

## Create additional users via API

Once you have a JWT, use `POST /users` to create more users:

```bash
POST /users
Authorization: Bearer <token>
{ "username": "dev", "email": "dev@issueflow.dev", "fullName": "Developer User", "password": "dev123", "role": "DEVELOPER" }
```
