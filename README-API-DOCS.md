# API Documentation

## Swagger UI (Development)

| Endpoint | URL |
|---|---|
| **Swagger UI** | http://localhost:3000/api/docs |
| **JSON spec** | http://localhost:3000/api/docs-json |
| **YAML spec** | http://localhost:3000/api/docs-yaml |

## Environment Variables

| Variable | Default | Purpose |
|---|---|---|
| `API_TITLE` | `IssueFlow API` | Title shown in Swagger UI |
| `API_DESCRIPTION` | `IssueFlow – Ticket Management Backend Platform` | Description shown in Swagger UI |
| `API_VERSION` | `1.0.0` | Semver version label |
| `API_DOCS_PATH` | `api/docs` | Mount path for Swagger UI |
| `ENABLE_DOCS_IN_PROD` | `false` | Set to `true` to expose docs in production (not recommended) |

## Authentication

All endpoints require a **JWT Bearer token** except:

- `GET /` — health check
- `POST /auth/login` — obtain a token

To authenticate in Swagger UI:
1. Call `POST /auth/login` with your credentials.
2. Copy the `accessToken` from the response.
3. Click **Authorize** (🔒) in the top-right of the Swagger UI.
4. Paste the token and click **Authorize**.

All subsequent requests will automatically include the `Authorization: Bearer <token>` header.

## Endpoint Groups (Tags)

| Tag | Routes |
|---|---|
| `app` | `GET /` |
| `auth` | `POST /auth/login`, `POST /auth/logout`, `GET /auth/me` |
| `users` | `POST /users`, `GET /users`, `GET /users/:userId`, `POST /users/update/:userId`, `PATCH /users/:userId`, `DELETE /users/:userId` |
| `tickets` | `POST /tickets`, `GET /tickets`, `GET /tickets/export`, `GET /tickets/deleted`, `POST /tickets/import`, `GET /tickets/:ticketId`, `PATCH /tickets/:ticketId`, `DELETE /tickets/:ticketId`, `POST /tickets/:ticketId/restore` |
| `projects` | `POST /projects`, `GET /projects`, `GET /projects/deleted`, `GET /projects/:projectId`, `PATCH /projects/:projectId`, `DELETE /projects/:projectId`, `POST /projects/:projectId/restore`, `GET /projects/:projectId/workload` |
| `comments` | `POST /tickets/:ticketId/comments`, `GET /tickets/:ticketId/comments`, `PATCH /tickets/:ticketId/comments/:commentId`, `DELETE /tickets/:ticketId/comments/:commentId` |
| `mentions` | `GET /users/:userId/mentions` |
| `attachments` | `POST /tickets/:ticketId/attachments`, `GET /tickets/:ticketId/attachments`, `DELETE /tickets/:ticketId/attachments/:attachmentId` |
| `dependencies` | `POST /tickets/:ticketId/dependencies`, `GET /tickets/:ticketId/dependencies`, `DELETE /tickets/:ticketId/dependencies/:blockerId` |
| `audit-logs` | `GET /audit-logs` |

## Regenerating the Spec

```powershell
# Start server
npm run start:dev

# In a separate terminal, after the server starts:
Invoke-RestMethod -Uri "http://localhost:3000/api/docs-json" -OutFile "openapi.json"
Invoke-RestMethod -Uri "http://localhost:3000/api/docs-yaml" -OutFile "openapi.yaml"
```

## Static Files

- `openapi.json` — OpenAPI 3.x spec (machine-readable, use with Postman / Insomnia / code generators)
- `openapi.yaml` — OpenAPI 3.x spec (human-readable)
