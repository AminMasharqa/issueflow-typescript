# Seed the Database

The `POST /users` endpoint has been removed. All API routes require a valid JWT.
Seed the two initial users directly via SQL before making any API calls.

## Prerequisites

Docker container must be running:

```bash
docker compose up -d
```

## Seed SQL

Connect to the database and run the following INSERT statements.
The passwords below are already bcrypt-hashed (cost factor 10).

| Username | Password (plain) | Role      |
|----------|-----------------|-----------|
| `admin`  | `admin123`      | ADMIN     |
| `dev`    | `dev123`        | DEVELOPER |

```sql
INSERT INTO "user" (id, username, email, full_name, password, role, created_at)
VALUES
  (
    gen_random_uuid(),
    'admin',
    'admin@issueflow.dev',
    'Admin User',
    '$2b$10$K1QiY.BdWBkhXcEqZiWQ8Ou5eUcKFI3N1mUmrxJy5IeL.6MO/fBp2',
    'ADMIN',
    NOW()
  ),
  (
    gen_random_uuid(),
    'dev',
    'dev@issueflow.dev',
    'Developer User',
    '$2b$10$q2ocENek3FaQoY7wrMqmN.8GwGV03m8/GYtb50BVEGt9HZI/NCOyW',
    'DEVELOPER',
    NOW()
  );
```

### Run it with docker exec (no psql client needed)

```bash
docker exec -i issueflow-db psql -U postgres -d issueflow -c "
INSERT INTO \"user\" (id, username, email, full_name, password, role, created_at)
VALUES
  (gen_random_uuid(), 'admin', 'admin@issueflow.dev', 'Admin User',
   '\$2b\$10\$K1QiY.BdWBkhXcEqZiWQ8Ou5eUcKFI3N1mUmrxJy5IeL.6MO/fBp2', 'ADMIN', NOW()),
  (gen_random_uuid(), 'dev', 'dev@issueflow.dev', 'Developer User',
   '\$2b\$10\$q2ocENek3FaQoY7wrMqmN.8GwGV03m8/GYtb50BVEGt9HZI/NCOyW', 'DEVELOPER', NOW());
"
```

> Replace `issueflow-db` with the actual container name if different (`docker ps` to check).

## Login after seeding

```bash
# Admin
POST /auth/login
{ "username": "admin", "password": "admin123" }

# Developer
POST /auth/login
{ "username": "dev", "password": "dev123" }
```

Use the returned `access_token` as `Authorization: Bearer <token>` on all subsequent requests.
