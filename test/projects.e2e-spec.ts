import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ClassSerializerInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { AllExceptionsFilter } from '../src/common/filters/all-exceptions.filter';
import { setSeedApp, createAdminUser } from './SeedHelpers';

const RUN_ID = Date.now().toString(36);

describe('Projects E2E – Phase 03', () => {
  let app: INestApplication;
  let adminToken: string;
  let adminId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalInterceptors(
      new ClassSerializerInterceptor(app.get(Reflector)),
    );
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();

    setSeedApp(app);
    const admin = await createAdminUser();
    adminToken = admin.token;
    adminId = admin.user.id;
  });

  afterAll(async () => {
    await app.close();
  });

  // ── E-PROJ-01 ──────────────────────────────────────────────────────────
  it('E-PROJ-01: Create project with valid payload returns 200 + project', async () => {
    const res = await request(app.getHttpServer())
      .post('/projects')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: `Proj ${RUN_ID}`,
        description: 'A test project',
        ownerId: adminId,
      });

    expect(res.status).toBe(200);
    expect(res.body.id).toBeDefined();
    expect(res.body.name).toBe(`Proj ${RUN_ID}`);
    expect(res.body.ownerId).toBe(adminId);
  });

  // ── E-PROJ-02 ──────────────────────────────────────────────────────────
  it('E-PROJ-02: Create project with missing name returns 400', async () => {
    const res = await request(app.getHttpServer())
      .post('/projects')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ownerId: adminId });

    expect(res.status).toBe(400);
  });

  // ── E-PROJ-03 ──────────────────────────────────────────────────────────
  it('E-PROJ-03: Create project with non-existent ownerId returns 404', async () => {
    // Must be a valid UUID v4 (version nibble = 4, variant nibble = 8-b)
    // so it passes @IsUUID() validation and reaches the service ownerId check
    const res = await request(app.getHttpServer())
      .post('/projects')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Ghost Project',
        ownerId: '00000000-0000-4000-8000-000000000099',
      });

    expect(res.status).toBe(404);
  });

  // ── E-PROJ-04 ──────────────────────────────────────────────────────────
  it('E-PROJ-04: GET /projects excludes soft-deleted projects', async () => {
    // Create and then soft-delete a project
    const createRes = await request(app.getHttpServer())
      .post('/projects')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: `ToDelete ${RUN_ID}`, ownerId: adminId });
    const deletedId = createRes.body.id;

    await request(app.getHttpServer())
      .delete(`/projects/${deletedId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    const listRes = await request(app.getHttpServer())
      .get('/projects')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(listRes.status).toBe(200);
    expect(Array.isArray(listRes.body)).toBe(true);
    const ids = listRes.body.map((p: any) => p.id);
    expect(ids).not.toContain(deletedId);
  });

  // ── E-PROJ-05 ──────────────────────────────────────────────────────────
  it('E-PROJ-05: Get project by ID returns 200 + project', async () => {
    const createRes = await request(app.getHttpServer())
      .post('/projects')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: `FetchMe ${RUN_ID}`, ownerId: adminId });
    const projectId = createRes.body.id;

    const res = await request(app.getHttpServer())
      .get(`/projects/${projectId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.id).toBe(projectId);
  });

  // ── E-PROJ-06 ──────────────────────────────────────────────────────────
  it('E-PROJ-06: Get soft-deleted project by ID returns 404', async () => {
    const createRes = await request(app.getHttpServer())
      .post('/projects')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: `SoftDelFetch ${RUN_ID}`, ownerId: adminId });
    const projectId = createRes.body.id;

    await request(app.getHttpServer())
      .delete(`/projects/${projectId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    const res = await request(app.getHttpServer())
      .get(`/projects/${projectId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(404);
  });

  // ── E-PROJ-07 ──────────────────────────────────────────────────────────
  it('E-PROJ-07: Update project name and description returns 200', async () => {
    const createRes = await request(app.getHttpServer())
      .post('/projects')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: `UpdateMe ${RUN_ID}`, ownerId: adminId });
    const projectId = createRes.body.id;

    const res = await request(app.getHttpServer())
      .patch(`/projects/${projectId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Updated Name', description: 'Updated desc' });

    expect(res.status).toBe(200);
    expect(res.body.name).toBe('Updated Name');
    expect(res.body.description).toBe('Updated desc');
  });

  // ── E-PROJ-08 ──────────────────────────────────────────────────────────
  it('E-PROJ-08: Update non-existent project returns 404', async () => {
    const res = await request(app.getHttpServer())
      .patch('/projects/00000000-0000-4000-8000-000000000099')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Ghost Update' });

    expect(res.status).toBe(404);
  });

  // ── E-PROJ-09 ──────────────────────────────────────────────────────────
  it('E-PROJ-09: Soft-delete project removes it from GET /projects', async () => {
    const createRes = await request(app.getHttpServer())
      .post('/projects')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: `DeleteMe ${RUN_ID}`, ownerId: adminId });
    const projectId = createRes.body.id;

    const delRes = await request(app.getHttpServer())
      .delete(`/projects/${projectId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delRes.status).toBe(200);

    const listRes = await request(app.getHttpServer())
      .get('/projects')
      .set('Authorization', `Bearer ${adminToken}`);
    const ids = listRes.body.map((p: any) => p.id);
    expect(ids).not.toContain(projectId);
  });

  // ── E-PROJ-10 ──────────────────────────────────────────────────────────
  it('E-PROJ-10: All /projects routes require JWT (unauthenticated → 401)', async () => {
    const [get, post, patch, del] = await Promise.all([
      request(app.getHttpServer()).get('/projects'),
      request(app.getHttpServer()).post('/projects').send({}),
      request(app.getHttpServer()).patch('/projects/some-id').send({}),
      request(app.getHttpServer()).delete('/projects/some-id'),
    ]);

    expect(get.status).toBe(401);
    expect(post.status).toBe(401);
    expect(patch.status).toBe(401);
    expect(del.status).toBe(401);
  });
});
