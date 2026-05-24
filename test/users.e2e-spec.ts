import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ClassSerializerInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { AllExceptionsFilter } from '../src/common/filters/all-exceptions.filter';
import { setSeedApp, createAdminUser } from './SeedHelpers';

const RUN_ID = Date.now().toString(36);

describe('Users E2E – Phase 02', () => {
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

  // ── E-USER-01 ──────────────────────────────────────────────────────────
  it('E-USER-01: Create user with all valid fields returns 200 + user object', async () => {
    const res = await request(app.getHttpServer())
      .post('/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        username: `valid_user_${RUN_ID}`,
        email: `valid_${RUN_ID}@test.com`,
        fullName: 'Valid User',
        password: 'pass123',
        role: 'DEVELOPER',
      });

    expect(res.status).toBe(200);
    expect(res.body.id).toBeDefined();
    expect(res.body.username).toBe(`valid_user_${RUN_ID}`);
    expect(res.body.password).toBeUndefined();
  });

  // ── E-USER-02 ──────────────────────────────────────────────────────────
  it('E-USER-02: Create user with missing username returns 400', async () => {
    const res = await request(app.getHttpServer())
      .post('/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        email: `no_username_${RUN_ID}@test.com`,
        fullName: 'No Username',
        password: 'pass123',
        role: 'DEVELOPER',
      });

    expect(res.status).toBe(400);
  });

  // ── E-USER-03 ──────────────────────────────────────────────────────────
  it('E-USER-03: Create user with missing email returns 400', async () => {
    const res = await request(app.getHttpServer())
      .post('/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        username: `no_email_${RUN_ID}`,
        fullName: 'No Email',
        password: 'pass123',
        role: 'DEVELOPER',
      });

    expect(res.status).toBe(400);
  });

  // ── E-USER-04 ──────────────────────────────────────────────────────────
  it('E-USER-04: Create user with invalid email format returns 400', async () => {
    const res = await request(app.getHttpServer())
      .post('/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        username: `bad_email_${RUN_ID}`,
        email: 'not-an-email',
        fullName: 'Bad Email',
        password: 'pass123',
        role: 'DEVELOPER',
      });

    expect(res.status).toBe(400);
  });

  // ── E-USER-05 ──────────────────────────────────────────────────────────
  it('E-USER-05: Create user with role SUPERUSER (invalid) returns 400', async () => {
    const res = await request(app.getHttpServer())
      .post('/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        username: `bad_role_${RUN_ID}`,
        email: `bad_role_${RUN_ID}@test.com`,
        fullName: 'Bad Role',
        password: 'pass123',
        role: 'SUPERUSER',
      });

    expect(res.status).toBe(400);
  });

  // ── E-USER-06 ──────────────────────────────────────────────────────────
  it('E-USER-06: Create duplicate username returns 409', async () => {
    const username = `dup_user_${RUN_ID}`;
    // Create the first user
    await request(app.getHttpServer())
      .post('/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        username,
        email: `dup1_${RUN_ID}@test.com`,
        fullName: 'Dup One',
        password: 'pass123',
        role: 'DEVELOPER',
      });

    // Duplicate attempt
    const res = await request(app.getHttpServer())
      .post('/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        username,
        email: `dup2_${RUN_ID}@test.com`,
        fullName: 'Dup Two',
        password: 'pass123',
        role: 'DEVELOPER',
      });

    expect(res.status).toBe(409);
  });

  // ── E-USER-07 ──────────────────────────────────────────────────────────
  it('E-USER-07: Get all users returns array without passwords', async () => {
    const res = await request(app.getHttpServer())
      .get('/users')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    res.body.forEach((u: any) => expect(u.password).toBeUndefined());
  });

  // ── E-USER-08 ──────────────────────────────────────────────────────────
  it('E-USER-08: Get user by valid ID returns 200 + user object', async () => {
    const res = await request(app.getHttpServer())
      .get(`/users/${adminId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.id).toBe(adminId);
    expect(res.body.password).toBeUndefined();
  });

  // ── E-USER-09 ──────────────────────────────────────────────────────────
  it('E-USER-09: Get user by non-existent ID returns 404', async () => {
    const res = await request(app.getHttpServer())
      .get('/users/00000000-0000-0000-0000-000000000099')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(404);
  });

  // ── E-USER-10 ──────────────────────────────────────────────────────────
  it('E-USER-10: Update user fullName and role via POST /users/update/:id', async () => {
    // Create a user to update
    const createRes = await request(app.getHttpServer())
      .post('/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        username: `update_target_${RUN_ID}`,
        email: `update_target_${RUN_ID}@test.com`,
        fullName: 'Original Name',
        password: 'pass123',
        role: 'DEVELOPER',
      });
    const userId = createRes.body.id;

    const res = await request(app.getHttpServer())
      .post(`/users/update/${userId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ fullName: 'Updated Name', role: 'ADMIN' });

    expect(res.status).toBe(200);
    expect(res.body.fullName).toBe('Updated Name');
    expect(res.body.role).toBe('ADMIN');
    expect(res.body.password).toBeUndefined();
  });

  // ── E-USER-11 ──────────────────────────────────────────────────────────
  it('E-USER-11: Update user with invalid role returns 400', async () => {
    const res = await request(app.getHttpServer())
      .post(`/users/update/${adminId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: 'SUPERUSER' });

    expect(res.status).toBe(400);
  });

  // ── E-USER-12 ──────────────────────────────────────────────────────────
  it('E-USER-12: Update non-existent user returns 404', async () => {
    const res = await request(app.getHttpServer())
      .post('/users/update/00000000-0000-0000-0000-000000000099')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ fullName: 'Ghost' });

    expect(res.status).toBe(404);
  });

  // ── E-USER-13 ──────────────────────────────────────────────────────────
  it('E-USER-13: Delete existing user returns 200', async () => {
    const createRes = await request(app.getHttpServer())
      .post('/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        username: `delete_me_${RUN_ID}`,
        email: `delete_me_${RUN_ID}@test.com`,
        fullName: 'Delete Me',
        password: 'pass123',
        role: 'DEVELOPER',
      });
    const userId = createRes.body.id;

    const res = await request(app.getHttpServer())
      .delete(`/users/${userId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
  });

  // ── E-USER-14 ──────────────────────────────────────────────────────────
  it('E-USER-14: Delete non-existent user returns 404', async () => {
    const res = await request(app.getHttpServer())
      .delete('/users/00000000-0000-0000-0000-000000000099')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(404);
  });

  // ── E-USER-15 ──────────────────────────────────────────────────────────
  it('E-USER-15: All /users routes require JWT (unauthenticated → 401)', async () => {
    const [getAll, getOne, post, postUpdate, patch, del] = await Promise.all([
      request(app.getHttpServer()).get('/users'),
      request(app.getHttpServer()).get(`/users/${adminId}`),
      request(app.getHttpServer()).post('/users').send({}),
      request(app.getHttpServer()).post(`/users/update/${adminId}`).send({}),
      request(app.getHttpServer()).patch(`/users/${adminId}`).send({}),
      request(app.getHttpServer()).delete(`/users/${adminId}`),
    ]);

    expect(getAll.status).toBe(401);
    expect(getOne.status).toBe(401);
    expect(post.status).toBe(401);
    expect(postUpdate.status).toBe(401);
    expect(patch.status).toBe(401);
    expect(del.status).toBe(401);
  });
});
