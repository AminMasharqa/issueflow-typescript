import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ClassSerializerInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import * as request from 'supertest';
import Redis from 'ioredis';
import { AppModule } from '../../src/app.module';
import { AllExceptionsFilter } from '../../src/common/filters/all-exceptions.filter';
import {
  REDIS_CLIENT,
  JwtDenyListService,
} from '../../src/auth/jwt-deny-list.service';
import {
  setSeedApp,
  createAdminUser,
  createProject,
  createTicket,
} from '../SeedHelpers';

// Shared Redis client on DB 1 — isolated from production DB 0
let testRedis: Redis;

async function buildApp(redisOverride?: Redis): Promise<INestApplication> {
  const builder = Test.createTestingModule({ imports: [AppModule] });

  if (redisOverride) {
    builder.overrideProvider(REDIS_CLIENT).useValue(redisOverride);
  } else {
    builder.overrideProvider(REDIS_CLIENT).useValue(testRedis);
  }

  const moduleFixture: TestingModule = await builder.compile();

  const app = moduleFixture.createNestApplication();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalInterceptors(new ClassSerializerInterceptor(app.get(Reflector)));
  app.useGlobalFilters(new AllExceptionsFilter());
  await app.init();
  return app;
}

describe('Redis JWT Deny-List Integration – Phase 17', () => {
  let app: INestApplication;

  beforeAll(async () => {
    testRedis = new Redis('redis://localhost:6379/1', {
      maxRetriesPerRequest: 0,
    });
    app = await buildApp();
    setSeedApp(app);
  });

  beforeEach(async () => {
    await testRedis.flushdb();
  });

  afterAll(async () => {
    await app.close();
    testRedis.disconnect();
  });

  // I-REDIS-01 ─────────────────────────────────────────────────────────────────
  it('I-REDIS-01: token added to deny-list is immediately rejected on next request', async () => {
    const { token } = await createAdminUser();
    const project = await createProject(token);

    // Token works before logout
    const before = await request(app.getHttpServer())
      .get(`/projects/${project.id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(before.status).toBe(200);

    // Logout — adds token to deny-list
    const logoutRes = await request(app.getHttpServer())
      .post('/auth/logout')
      .set('Authorization', `Bearer ${token}`);
    expect(logoutRes.status).toBe(200);

    // Token rejected after logout
    const after = await request(app.getHttpServer())
      .get(`/projects/${project.id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(after.status).toBe(401);
  });

  // I-REDIS-02 ─────────────────────────────────────────────────────────────────
  it('I-REDIS-02: deny-list entry expires after TTL; token accepted again after expiry', async () => {
    const denyList = app.get(JwtDenyListService);
    const testJti = 'test-jti-ttl-expiry';

    // Add with 1s TTL
    await denyList.deny(testJti, 1);
    expect(await denyList.isDenied(testJti)).toBe(true);

    // Wait for Redis to auto-evict
    await new Promise((r) => setTimeout(r, 1100));

    expect(await denyList.isDenied(testJti)).toBe(false);
  });

  // I-REDIS-03 ─────────────────────────────────────────────────────────────────
  it('I-REDIS-03: two different JTIs tracked independently', async () => {
    const admin1 = await createAdminUser();
    const admin2 = await createAdminUser();
    const project = await createProject(admin1.token);

    // Logout admin1 only
    await request(app.getHttpServer())
      .post('/auth/logout')
      .set('Authorization', `Bearer ${admin1.token}`);

    // admin1 rejected
    const res1 = await request(app.getHttpServer())
      .get(`/projects/${project.id}`)
      .set('Authorization', `Bearer ${admin1.token}`);
    expect(res1.status).toBe(401);

    // admin2 still accepted
    const res2 = await request(app.getHttpServer())
      .get(`/projects/${project.id}`)
      .set('Authorization', `Bearer ${admin2.token}`);
    expect(res2.status).toBe(200);
  });

  // I-REDIS-04 ─────────────────────────────────────────────────────────────────
  it('I-REDIS-04: fresh Redis (after flush) has empty deny-list; valid token passes', async () => {
    const { token } = await createAdminUser();

    // Redis is flushed in beforeEach — deny-list is empty
    const res = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  // I-REDIS-05 ─────────────────────────────────────────────────────────────────
  it('I-REDIS-05: Redis connection failure causes POST /auth/logout to return 503', async () => {
    // Build a separate app instance with a disconnected Redis client
    const failingRedis = new Redis('redis://localhost:6379/1', {
      maxRetriesPerRequest: 0,
    });

    let failApp: INestApplication | null = null;
    try {
      failApp = await buildApp(failingRedis);
      setSeedApp(failApp);

      const { token } = await createAdminUser();

      // Disconnect Redis to simulate failure
      failingRedis.disconnect();

      const res = await request(failApp.getHttpServer())
        .post('/auth/logout')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(503);
    } finally {
      if (failApp) await failApp.close();
      // Restore seed app to main instance
      setSeedApp(app);
    }
  });

  // I-REDIS-06 ─────────────────────────────────────────────────────────────────
  it('I-REDIS-06: logout audit log entry is still written even if Redis momentarily fails', async () => {
    const failingRedis = new Redis('redis://localhost:6379/1', {
      maxRetriesPerRequest: 0,
    });

    let failApp: INestApplication | null = null;
    try {
      failApp = await buildApp(failingRedis);
      setSeedApp(failApp);

      const { token, user } = await createAdminUser();

      // Fetch audit log count before logout attempt
      const beforeRes = await request(failApp.getHttpServer())
        .get('/audit-logs')
        .set('Authorization', `Bearer ${token}`);
      const countBefore: number = beforeRes.body.length;

      // Disconnect Redis — logout will throw 503 but audit log must still be written
      failingRedis.disconnect();

      const logoutRes = await request(failApp.getHttpServer())
        .post('/auth/logout')
        .set('Authorization', `Bearer ${token}`);
      expect(logoutRes.status).toBe(503);

      // Use a fresh token for the same user to check audit logs
      // (the old token is not denied since Redis failed)
      const loginRes = await request(failApp.getHttpServer())
        .post('/auth/login')
        .send({ username: user.username, password: 'pass123' });
      const freshToken: string = loginRes.body.accessToken;

      const afterRes = await request(failApp.getHttpServer())
        .get('/audit-logs')
        .set('Authorization', `Bearer ${freshToken}`);
      const countAfter: number = afterRes.body.length;

      // Audit log should have one more entry (LOGOUT event)
      expect(countAfter).toBeGreaterThan(countBefore);
    } finally {
      if (failApp) await failApp.close();
      setSeedApp(app);
    }
  });
});
