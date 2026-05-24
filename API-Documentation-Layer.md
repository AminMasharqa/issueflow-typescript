# Prompt: Add API Documentation Layer — NestJS + TypeScript + TypeORM + PostgreSQL

> Drop this file into your project root and pass it to your AI coding agent.
> The agent will scan your codebase and implement the documentation layer non-destructively.

---

## 🎯 Objective

You are a **Staff-level Backend Engineer** specializing in API documentation and developer experience.

Add a **production-grade Swagger/OpenAPI documentation layer** to this NestJS + TypeScript + TypeORM + PostgreSQL backend.

**Prime directive: add only. Do not modify any existing business logic, validation, entity definitions, service methods, guards, interceptors, or configuration. You are layering documentation on top of working code.**

---

## 📋 Pre-Task: Codebase Audit (Read-Only)

Before writing any code, read the following and report a structured summary:

```
1. Entry point file (main.ts location)
2. Global prefix set via setGlobalPrefix() — note the exact string or "none"
3. Auth mechanism in use — JWT guard, API key, none, or other
4. List of all module files (*.module.ts)
5. List of all controller files (*.controller.ts) and their route prefixes
6. List of all DTO files (*.dto.ts) — note which are request bodies vs response shapes
7. List of all entity files (*.entity.ts) — note which are exposed in responses
8. Any existing Swagger setup in main.ts or elsewhere
9. Port the app listens on (default or from config)
```

If anything is ambiguous, ask before proceeding. Do not guess.

---

## 🏗️ Implementation — Follow Steps in Order

### Step 1 — Install Dependencies

Run this exactly. Do not install anything else.

```bash
npm install --save @nestjs/swagger swagger-ui-express
```

If `swagger-ui-express` is already in `package.json`, skip it.

---

### Step 2 — Bootstrap Swagger in `main.ts`

Open `main.ts`. Add the Swagger block **immediately before** `await app.listen(...)`. Touch nothing else in the file.

```typescript
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';

// --- Swagger Setup ---
const swaggerEnabled =
  process.env.NODE_ENV !== 'production' ||
  process.env.ENABLE_DOCS_IN_PROD === 'true';

if (swaggerEnabled) {
  const config = new DocumentBuilder()
    .setTitle(process.env.API_TITLE ?? 'API Documentation')
    .setDescription(process.env.API_DESCRIPTION ?? 'Auto-generated API reference')
    .setVersion(process.env.API_VERSION ?? '1.0.0')
    // CONDITIONAL: add only the auth scheme(s) detected in the audit
    // JWT:    .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }, 'access-token')
    // ApiKey: .addApiKey({ type: 'apiKey', in: 'header', name: 'X-API-Key' }, 'api-key')
    .build();

  const documentFactory = () => SwaggerModule.createDocument(app, config);

  SwaggerModule.setup(
    process.env.API_DOCS_PATH ?? 'api/docs',
    app,
    documentFactory,
    {
      jsonDocumentUrl: 'api/docs-json',
      yamlDocumentUrl: 'api/docs-yaml',
      swaggerOptions: {
        persistAuthorization: true,
        tagsSorter: 'alpha',
        operationsSorter: 'alpha',
      },
    },
  );
}
// --- End Swagger Setup ---
```

**Auth lines:** uncomment only the scheme(s) detected in the audit. If no auth exists, leave both commented.

---

### Step 3 — Annotate Every Controller

For each `*.controller.ts`, add decorators at the class level and method level. **Do not touch method bodies, existing decorators, parameter types, or return statements.**

#### 3a — Class level: add `@ApiTags()`

```typescript
import { ApiTags } from '@nestjs/swagger';

@ApiTags('users')           // infer tag from controller name: UsersController → 'users'
@Controller('users')
export class UsersController { ... }
```

#### 3b — Method level: add operation + param + response decorators

Apply to **every** route method:

```typescript
import {
  ApiOperation, ApiParam, ApiQuery, ApiBody,
  ApiResponse, ApiCreatedResponse, ApiNotFoundResponse,
  ApiBearerAuth, ApiSecurity,
} from '@nestjs/swagger';

// GET collection
@Get()
@ApiOperation({ summary: 'List all users' })
@ApiResponse({ status: 200, description: 'Array of users', type: [UserResponseDto] })
findAll() { ... }

// GET by ID
@Get(':id')
@ApiOperation({ summary: 'Get a user by ID' })
@ApiParam({ name: 'id', description: 'User UUID' })
@ApiResponse({ status: 200, description: 'User found', type: UserResponseDto })
@ApiNotFoundResponse({ description: 'User not found' })
findOne(@Param('id') id: string) { ... }

// POST
@Post()
@ApiOperation({ summary: 'Create a new user' })
@ApiBody({ type: CreateUserDto })
@ApiCreatedResponse({ description: 'User created', type: UserResponseDto })
@ApiResponse({ status: 400, description: 'Validation error' })
create(@Body() dto: CreateUserDto) { ... }

// PATCH / PUT
@Patch(':id')
@ApiOperation({ summary: 'Update a user' })
@ApiParam({ name: 'id', description: 'User UUID' })
@ApiBody({ type: UpdateUserDto })
@ApiResponse({ status: 200, description: 'User updated', type: UserResponseDto })
@ApiNotFoundResponse({ description: 'User not found' })
update(@Param('id') id: string, @Body() dto: UpdateUserDto) { ... }

// DELETE
@Delete(':id')
@ApiOperation({ summary: 'Delete a user' })
@ApiParam({ name: 'id', description: 'User UUID' })
@ApiResponse({ status: 200, description: 'User deleted' })
@ApiNotFoundResponse({ description: 'User not found' })
remove(@Param('id') id: string) { ... }
```

**Auth annotation on protected routes** (apply only if route uses a guard):
```typescript
@ApiBearerAuth('access-token')   // for JWT
@ApiSecurity('api-key')          // for API key
```

**Summary inference rules** — use these when the method name is the only signal:

| Method name | Summary |
|---|---|
| `findAll` / `list` / `getAll` | `List all {resources}` |
| `findOne` / `getOne` / `show` | `Get a {resource} by ID` |
| `create` / `store` | `Create a new {resource}` |
| `update` / `edit` | `Update a {resource}` |
| `remove` / `delete` / `destroy` | `Delete a {resource}` |
| `login` / `signin` | `Authenticate and receive a token` |
| `register` / `signup` | `Register a new account` |
| `refresh` | `Refresh access token` |
| `me` / `profile` | `Get the authenticated user's profile` |

If a method name doesn't match any pattern, infer from the HTTP method + controller name.

---

### Step 4 — Annotate DTOs

For every `*.dto.ts` file, decorate each property with `@ApiProperty` or `@ApiPropertyOptional`. **Do not add, remove, or change any `class-validator` or `class-transformer` decorators.**

```typescript
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateUserDto {
  @ApiProperty({ description: 'User email address', example: 'user@example.com' })
  @IsEmail()
  email: string;

  @ApiProperty({ description: 'Password — minimum 8 characters', example: 'S3cur3P@ss!' })
  @MinLength(8)
  password: string;

  @ApiPropertyOptional({ description: 'Display name', example: 'Jane Doe' })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiProperty({ description: 'User role', enum: Role, enumName: 'Role', example: Role.USER })
  @IsEnum(Role)
  role: Role;

  @ApiProperty({ description: 'Tag IDs to assign', type: [String], example: ['uuid-1', 'uuid-2'] })
  @IsArray()
  tagIds: string[];
}
```

**Rules — apply to every property:**

| Property shape | Decorator to use |
|---|---|
| Required field | `@ApiProperty({ description, example })` |
| Optional field (`?` or `@IsOptional`) | `@ApiPropertyOptional({ description, example })` |
| Enum | add `enum: EnumType, enumName: 'EnumTypeName'` |
| Array of primitives | add `type: [String]` / `type: [Number]` |
| Array of DTOs | add `type: () => [ItemDto]` |
| Nested DTO | add `type: () => AddressDto` |
| Date field | add `example: '2024-01-15T10:30:00.000Z'` |
| UUID field | add `example: '550e8400-e29b-41d4-a716-446655440000'`, `format: 'uuid'` |
| Number field | add `example: 42` |
| Boolean field | add `example: true` |

**NestJS CLI Plugin alternative:** If the project has `@nestjs/swagger` CLI plugin configured in `nest-cli.json`, `@ApiProperty` can be omitted on most fields — check first. If the plugin is present, only add decorators for enums, arrays of DTOs, and `@ApiPropertyOptional` on optional fields.

---

### Step 5 — Annotate TypeORM Entities Used as Response Types

For entities that are returned directly from controllers (not mapped to a DTO), add `@ApiProperty` to their columns. **Do not change any `@Column`, `@Entity`, `@PrimaryGeneratedColumn`, or relation decorators.**

```typescript
import { ApiProperty } from '@nestjs/swagger';
import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';

@Entity()
export class User {
  @ApiProperty({ description: 'Auto-generated UUID', example: '550e8400-e29b-41d4-a716-446655440000', format: 'uuid' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({ description: 'User email', example: 'user@example.com' })
  @Column({ unique: true })
  email: string;

  @ApiProperty({ description: 'Record creation timestamp', example: '2024-01-15T10:30:00.000Z' })
  @CreateDateColumn()
  createdAt: Date;
}
```

**Important:** If a controller returns an entity that contains a `password` or other sensitive `@Column`, do **not** add `@ApiProperty` to that column — this signals to reviewers that it is intentionally excluded from the response schema.

---

### Step 6 — Environment Variables

Add these to `.env.example` (create the file if it does not exist; do not modify `.env`):

```dotenv
# Swagger / API Documentation
API_TITLE=API Documentation
API_DESCRIPTION=Auto-generated API reference
API_VERSION=1.0.0
API_DOCS_PATH=api/docs
# Set to 'true' to expose Swagger UI in production (not recommended)
ENABLE_DOCS_IN_PROD=false
```

---

### Step 7 — Generate Static Spec Files

After the implementation is complete and the server starts cleanly, generate and commit the static spec:

```bash
# Start server in background
npm run start:dev &
sleep 8

# Pull the spec
curl -s http://localhost:${PORT:-3000}/api/docs-json -o openapi.json
curl -s http://localhost:${PORT:-3000}/api/docs-yaml -o openapi.yaml

# Stop background server
kill %1
```

Commit `openapi.json` and `openapi.yaml` to the repo root (or `/docs` if that directory already exists).

Add both to `.gitignore` exclusions check — they should **not** be ignored.

---

### Step 8 — Create `README-API-DOCS.md`

Create this file in the project root. Do not modify the existing `README.md`.

```markdown
# API Documentation

## Swagger UI (Development)
- **UI:** http://localhost:{PORT}/api/docs
- **JSON:** http://localhost:{PORT}/api/docs-json
- **YAML:** http://localhost:{PORT}/api/docs-yaml

## Environment Variables

| Variable | Default | Purpose |
|---|---|---|
| `API_TITLE` | `API Documentation` | Title in Swagger UI |
| `API_DESCRIPTION` | `Auto-generated API reference` | Description in Swagger UI |
| `API_VERSION` | `1.0.0` | Semver version label |
| `API_DOCS_PATH` | `api/docs` | Mount path for Swagger UI |
| `ENABLE_DOCS_IN_PROD` | `false` | Expose docs in production |

## Authentication
<!-- Fill in based on audit findings -->
{JWT Bearer / API Key / None — describe scheme here}

## Regenerating the Spec
```bash
npm run start:dev &
sleep 8
curl http://localhost:3000/api/docs-json -o openapi.json
curl http://localhost:3000/api/docs-yaml -o openapi.yaml
kill %1
```

## Static Files
- `openapi.json` — OpenAPI 3.x spec (machine-readable)
- `openapi.yaml` — OpenAPI 3.x spec (human-readable)
```

---

## ✅ Acceptance Criteria

Every item must be true before the task is considered done:

- [ ] `npm run start:dev` starts without errors
- [ ] `npm run build` compiles without TypeScript errors
- [ ] All existing tests pass (`npm run test`)
- [ ] Swagger UI loads at `/api/docs` in development
- [ ] Every controller endpoint appears in the UI with a summary
- [ ] Every route with a request body shows its schema with examples
- [ ] Every route lists its possible response codes
- [ ] Protected routes show the lock icon in Swagger UI
- [ ] `ENABLE_DOCS_IN_PROD=false` hides the UI when `NODE_ENV=production`
- [ ] `openapi.json` and `openapi.yaml` are generated and valid
- [ ] `.env.example` contains all Swagger-related variables
- [ ] `README-API-DOCS.md` exists in the project root
- [ ] Zero changes to any entity, service, repository, guard, interceptor, or pipe

---

## ⛔ Hard Constraints

1. **No refactoring.** Document what exists. Do not rename, restructure, or clean up.
2. **No new validation.** Do not add `class-validator` decorators.
3. **No entity changes.** TypeORM column/relation decorators are untouchable.
4. **No new modules.** Do not create a `SwaggerModule` or documentation module — bootstrap only in `main.ts`.
5. **No breaking the build.** If an `@ApiProperty` causes a TypeScript error, fix the decorator — not the underlying code.
6. **No `.env` modification.** Write only to `.env.example`.
7. **Sensitive fields stay hidden.** Never add `@ApiProperty` to password, secret, token, or hash columns on entities.

---

## 🔁 Edge Cases

| Situation | Action |
|---|---|
| Method purpose is unclear | Use summary `"[Undocumented — review required]"` |
| DTO field has no obvious example | Use generic: `"string"`, `0`, `true`, `[]` |
| Route returns a raw TypeORM entity | Annotate the entity columns per Step 5 |
| Endpoint returns `void` / 204 | Use `@ApiResponse({ status: 204, description: 'No content' })` |
| Route has `@Query()` params | Add `@ApiQuery({ name, required, description, example })` per param |
| Paginated response | Use `@ApiQuery` for `page`, `limit`; document response as `{ data: [Dto], total: number }` |
| File upload endpoint | Use `@ApiConsumes('multipart/form-data')` + `@ApiBody` with file schema |

---

*Compatible with Claude Code, Cursor Agent, GitHub Copilot Workspace, and similar agentic tools.*