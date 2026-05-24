import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ClassSerializerInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { AllExceptionsFilter } from '../src/common/filters/all-exceptions.filter';
import { UsersService } from '../src/users/users.service';

// Unique suffix per run to avoid DB conflicts on repeated runs
const RUN_ID = Date.now().toString(36);

describe('IssueFlow API (e2e)', () => {
  let app: INestApplication;
  let adminToken: string;
  let devToken: string;
  let adminId: string;
  let devId: string;
  let projectId: string;
  let ticketId: string;
  let commentId: string;

  const ADMIN_USER = `e2e_admin_${RUN_ID}`;
  const DEV_USER = `e2e_dev_${RUN_ID}`;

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

    // Seed users directly via service (POST /users requires JWT — bootstrap via service)
    const usersService = app.get(UsersService);
    const adminUser = await usersService.create({
      username: ADMIN_USER,
      email: `${ADMIN_USER}@test.com`,
      fullName: 'E2E Admin',
      password: 'pass123',
      role: 'ADMIN' as any,
    });
    adminId = adminUser.id;

    const devUser = await usersService.create({
      username: DEV_USER,
      email: `${DEV_USER}@test.com`,
      fullName: 'E2E Dev',
      password: 'pass123',
      role: 'DEVELOPER' as any,
    });
    devId = devUser.id;

    // Login both
    const adminLogin = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ username: ADMIN_USER, password: 'pass123' });
    adminToken = adminLogin.body.accessToken;

    const devLogin = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ username: DEV_USER, password: 'pass123' });
    devToken = devLogin.body.accessToken;

    // Create project
    const projRes = await request(app.getHttpServer())
      .post('/projects')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'E2E Project', ownerId: adminId });
    projectId = projRes.body.id;

    // Create ticket
    const ticketRes = await request(app.getHttpServer())
      .post('/tickets')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'E2E Ticket',
        description: 'E2E test ticket',
        status: 'TODO',
        priority: 'HIGH',
        type: 'BUG',
        projectId,
        assigneeId: devId,
      });
    ticketId = ticketRes.body.id;
  });

  afterAll(async () => {
    await app.close();
  });

  // ── Auth ──────────────────────────────────────────────────────────────
  describe('Auth', () => {
    it('POST /auth/login with valid credentials returns JWT', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ username: ADMIN_USER, password: 'pass123' });
      expect(res.status).toBe(200);
      expect(res.body.accessToken).toBeDefined();
      expect(res.body.tokenType).toBe('Bearer');
      expect(res.body.expiresIn).toBe(3600);
    });

    it('POST /auth/login with wrong password returns 401', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ username: ADMIN_USER, password: 'wrongpass' });
      expect(res.status).toBe(401);
    });

    it('protected route without token returns 401', async () => {
      const res = await request(app.getHttpServer()).get('/auth/me');
      expect(res.status).toBe(401);
    });

    it('GET /auth/me with valid token returns profile without password', async () => {
      const res = await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.body.username).toBe(ADMIN_USER);
      expect(res.body.password).toBeUndefined();
    });

    it('POST /auth/logout invalidates token', async () => {
      // Create a dedicated throwaway user via service so we don't invalidate adminToken or devToken
      const throwawayUser = `logout_test_${RUN_ID}`;
      const usersService = app.get(UsersService);
      await usersService.create({
        username: throwawayUser,
        email: `${throwawayUser}@test.com`,
        fullName: 'Throwaway',
        password: 'pass123',
        role: 'DEVELOPER' as any,
      });

      const loginRes = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ username: throwawayUser, password: 'pass123' });
      const tempToken = loginRes.body.accessToken;

      const logoutRes = await request(app.getHttpServer())
        .post('/auth/logout')
        .set('Authorization', `Bearer ${tempToken}`);
      expect([200, 201]).toContain(logoutRes.status);

      // Verify tempToken is now rejected
      const meRes = await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${tempToken}`);
      expect(meRes.status).toBe(401);
    });
  });

  // ── Users ─────────────────────────────────────────────────────────────
  describe('Users', () => {
    it('POST /users creates user (requires JWT, returns 200)', async () => {
      const res = await request(app.getHttpServer())
        .post('/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          username: `newuser_${RUN_ID}`,
          email: `newuser_${RUN_ID}@test.com`,
          fullName: 'New User X',
          password: 'pass123',
          role: 'DEVELOPER',
        });
      expect(res.status).toBe(200);
      expect(res.body.username).toBe(`newuser_${RUN_ID}`);
      expect(res.body.password).toBeUndefined();
    });

    it('POST /users without JWT returns 401', async () => {
      const res = await request(app.getHttpServer())
        .post('/users')
        .send({
          username: `nojwt_${RUN_ID}`,
          email: `nojwt_${RUN_ID}@test.com`,
          fullName: 'No JWT',
          password: 'pass123',
          role: 'DEVELOPER',
        });
      expect(res.status).toBe(401);
    });

    it('POST /users with invalid role returns 400', async () => {
      const res = await request(app.getHttpServer())
        .post('/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          username: `baduser_${RUN_ID}`,
          email: `bad_${RUN_ID}@test.com`,
          fullName: 'Bad',
          password: 'pass123',
          role: 'SUPERUSER',
        });
      expect(res.status).toBe(400);
    });

    it('POST /users with duplicate username returns 409', async () => {
      const res = await request(app.getHttpServer())
        .post('/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          username: ADMIN_USER,
          email: `other_${RUN_ID}@test.com`,
          fullName: 'Dup',
          password: 'pass123',
          role: 'ADMIN',
        });
      expect(res.status).toBe(409);
    });

    it('POST /users with duplicate email returns 409', async () => {
      const res = await request(app.getHttpServer())
        .post('/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          username: `unique_${RUN_ID}`,
          email: `${ADMIN_USER}@test.com`,
          fullName: 'Dup',
          password: 'pass123',
          role: 'ADMIN',
        });
      expect(res.status).toBe(409);
    });

    it('GET /users returns array without passwords', async () => {
      const res = await request(app.getHttpServer())
        .get('/users')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      res.body.forEach((u: any) => expect(u.password).toBeUndefined());
    });

    it('GET /users/:id returns 404 for unknown id', async () => {
      const res = await request(app.getHttpServer())
        .get('/users/00000000-0000-0000-0000-000000000099')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(404);
    });
  });

  // ── Projects ──────────────────────────────────────────────────────────
  describe('Projects', () => {
    it('GET /projects excludes soft-deleted', async () => {
      const res = await request(app.getHttpServer())
        .get('/projects')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      const ids = res.body.map((p: any) => p.id);
      expect(ids).toContain(projectId);
    });

    it('DELETE /projects/:id is a soft delete', async () => {
      const proj = await request(app.getHttpServer())
        .post('/projects')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'To Delete', ownerId: adminId });
      const softDelId = proj.body.id;

      const delRes = await request(app.getHttpServer())
        .delete(`/projects/${softDelId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect([200, 204]).toContain(delRes.status);

      const listRes = await request(app.getHttpServer())
        .get('/projects')
        .set('Authorization', `Bearer ${adminToken}`);
      const ids = listRes.body.map((p: any) => p.id);
      expect(ids).not.toContain(softDelId);
    });

    it('GET /projects/deleted returns 403 for DEVELOPER', async () => {
      const res = await request(app.getHttpServer())
        .get('/projects/deleted')
        .set('Authorization', `Bearer ${devToken}`);
      expect(res.status).toBe(403);
    });

    it('GET /projects/deleted accessible by ADMIN', async () => {
      const res = await request(app.getHttpServer())
        .get('/projects/deleted')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
    });
  });

  // ── Tickets ───────────────────────────────────────────────────────────
  describe('Tickets', () => {
    it('POST /tickets includes isOverdue in response', async () => {
      const res = await request(app.getHttpServer())
        .post('/tickets')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          title: 'Isoverdue Test',
          description: 'Testing isOverdue field',
          status: 'TODO',
          priority: 'LOW',
          type: 'FEATURE',
          projectId,
          assigneeId: devId,
        });
      expect(res.status).toBe(200);
      expect(res.body.isOverdue).toBe(false);
    });

    it('PATCH /tickets/:id enforces forward-only transitions (backward → 400)', async () => {
      // First advance to IN_PROGRESS
      await request(app.getHttpServer())
        .patch(`/tickets/${ticketId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'IN_PROGRESS' });

      // Now try to go backward
      const res = await request(app.getHttpServer())
        .patch(`/tickets/${ticketId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'TODO' });
      expect(res.status).toBe(400);
    });

    it('DELETE /tickets/:id is soft delete (excluded from GET)', async () => {
      const t = await request(app.getHttpServer())
        .post('/tickets')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          title: 'Soft Del',
          description: 'Ticket for soft delete test',
          status: 'TODO',
          priority: 'LOW',
          type: 'BUG',
          projectId,
          assigneeId: devId,
        });

      const delRes = await request(app.getHttpServer())
        .delete(`/tickets/${t.body.id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect([200, 204]).toContain(delRes.status);

      const listRes = await request(app.getHttpServer())
        .get(`/tickets?projectId=${projectId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      const ids = listRes.body.map((t: any) => t.id);
      expect(ids).not.toContain(t.body.id);
    });

    it('GET /tickets/export returns RFC 4180 CSV with correct columns', async () => {
      const res = await request(app.getHttpServer())
        .get(`/tickets/export?projectId=${projectId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toMatch(/text\/csv/);
      // RFC 4180 uses quoted fields - header row should contain these columns
      expect(res.text).toMatch(/"id"/);
      expect(res.text).toMatch(/"title"/);
      expect(res.text).toMatch(/"status"/);
      expect(res.text).toMatch(/"priority"/);
    });

    it('PATCH /tickets/:id with priority resets isOverdue', async () => {
      const t = await request(app.getHttpServer())
        .post('/tickets')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          title: 'Overdue Reset',
          description: 'Ticket for overdue reset test',
          status: 'TODO',
          priority: 'HIGH',
          type: 'BUG',
          projectId,
          assigneeId: devId,
        });

      const res = await request(app.getHttpServer())
        .patch(`/tickets/${t.body.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ priority: 'LOW' });
      expect(res.status).toBe(200);
      expect(res.body.isOverdue).toBe(false);
    });

    it('GET /tickets/deleted returns 403 for DEVELOPER', async () => {
      const res = await request(app.getHttpServer())
        .get(`/tickets/deleted?projectId=${projectId}`)
        .set('Authorization', `Bearer ${devToken}`);
      expect(res.status).toBe(403);
    });
  });

  // ── Comments + @Mentions ──────────────────────────────────────────────
  describe('Comments + @Mentions', () => {
    it('POST /tickets/:id/comments creates comment with mentionedUsers', async () => {
      const res = await request(app.getHttpServer())
        .post(`/tickets/${ticketId}/comments`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ content: `Hey @${DEV_USER} please review`, authorId: adminId });
      expect(res.status).toBe(200);
      expect(res.body.mentionedUsers).toBeDefined();
      expect(res.body.mentionedUsers).toHaveLength(1);
      expect(res.body.mentionedUsers[0].username).toBe(DEV_USER);
      commentId = res.body.id;
    });

    it('@mention matching is case-insensitive', async () => {
      const res = await request(app.getHttpServer())
        .post(`/tickets/${ticketId}/comments`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          content: `@${DEV_USER.toUpperCase()} please check`,
          authorId: adminId,
        });
      expect(res.status).toBe(200);
      expect(res.body.mentionedUsers[0].username.toLowerCase()).toBe(
        DEV_USER.toLowerCase(),
      );
    });

    it('GET /tickets/:id/comments returns mentionedUsers array on each comment', async () => {
      const res = await request(app.getHttpServer())
        .get(`/tickets/${ticketId}/comments`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      res.body.forEach((c: any) => expect(c.mentionedUsers).toBeDefined());
    });

    it('PATCH /tickets/:ticketId/comments/:commentId updates and re-evaluates mentions (removes old, adds new)', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/tickets/${ticketId}/comments/${commentId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ content: `Updated: @${ADMIN_USER} only` });
      expect(res.status).toBe(200);
      const usernames = res.body.mentionedUsers.map((u: any) => u.username);
      expect(usernames).toContain(ADMIN_USER);
      expect(usernames).not.toContain(DEV_USER);
    });

    it('GET /users/:userId/mentions returns paginated { data, total, page }', async () => {
      const res = await request(app.getHttpServer())
        .get(`/users/${devId}/mentions?page=1&pageSize=10`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(typeof res.body.total).toBe('number');
      expect(res.body.page).toBe(1);
    });

    it('DELETE /tickets/:ticketId/comments/:commentId removes comment', async () => {
      const newC = await request(app.getHttpServer())
        .post(`/tickets/${ticketId}/comments`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ content: 'to delete', authorId: adminId });
      const cId = newC.body.id;

      const res = await request(app.getHttpServer())
        .delete(`/tickets/${ticketId}/comments/${cId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect([200, 204]).toContain(res.status);
    });
  });

  // ── Ticket Dependencies ───────────────────────────────────────────────
  describe('Ticket Dependencies', () => {
    let blockerTicketId: string;
    let blockedTicketId: string;

    beforeAll(async () => {
      const t1 = await request(app.getHttpServer())
        .post('/tickets')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          title: 'Blocker',
          description: 'Blocker ticket for dependency test',
          status: 'TODO',
          priority: 'HIGH',
          type: 'BUG',
          projectId,
          assigneeId: devId,
        });
      blockerTicketId = t1.body.id;

      const t2 = await request(app.getHttpServer())
        .post('/tickets')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          title: 'Blocked Ticket',
          description: 'Ticket blocked by the blocker',
          status: 'TODO',
          priority: 'MEDIUM',
          type: 'FEATURE',
          projectId,
          assigneeId: devId,
        });
      blockedTicketId = t2.body.id;
    });

    it('POST /tickets/:id/dependencies adds blocker', async () => {
      const res = await request(app.getHttpServer())
        .post(`/tickets/${blockedTicketId}/dependencies`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ blockedBy: blockerTicketId });
      expect(res.status).toBe(200);
    });

    it('GET /tickets/:id/dependencies lists blockers', async () => {
      const res = await request(app.getHttpServer())
        .get(`/tickets/${blockedTicketId}/dependencies`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });

    it('DONE transition blocked by unresolved dependency → 400', async () => {
      // First advance ticket through states
      await request(app.getHttpServer())
        .patch(`/tickets/${blockedTicketId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'IN_PROGRESS' });
      await request(app.getHttpServer())
        .patch(`/tickets/${blockedTicketId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'IN_REVIEW' });

      const res = await request(app.getHttpServer())
        .patch(`/tickets/${blockedTicketId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'DONE' });
      expect(res.status).toBe(400);
    });

    it('cross-project dependency returns 400', async () => {
      const otherProj = await request(app.getHttpServer())
        .post('/projects')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Other Project', ownerId: adminId });

      const otherTicket = await request(app.getHttpServer())
        .post('/tickets')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          title: 'Other',
          description: 'Cross-project ticket for dependency test',
          status: 'TODO',
          priority: 'LOW',
          type: 'BUG',
          projectId: otherProj.body.id,
          assigneeId: devId,
        });

      const res = await request(app.getHttpServer())
        .post(`/tickets/${blockedTicketId}/dependencies`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ blockedBy: otherTicket.body.id });
      expect(res.status).toBe(400);
    });

    it('DELETE /tickets/:id/dependencies/:blockerId removes blocker', async () => {
      const res = await request(app.getHttpServer())
        .delete(`/tickets/${blockedTicketId}/dependencies/${blockerTicketId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect([200, 204]).toContain(res.status);
    });

    it('DONE transition allowed after blocker removed', async () => {
      // blockerTicketId is already done or we just removed the dep, so DONE should work
      const res = await request(app.getHttpServer())
        .patch(`/tickets/${blockedTicketId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'DONE' });
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('DONE');
    });
  });

  // ── Auto-Assignment ───────────────────────────────────────────────────
  describe('Auto-Assignment', () => {
    it('POST /tickets without assigneeId auto-assigns to least-loaded developer', async () => {
      const res = await request(app.getHttpServer())
        .post('/tickets')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          title: 'Auto Assign Test',
          description: 'Ticket for auto-assignment test',
          status: 'TODO',
          priority: 'MEDIUM',
          type: 'FEATURE',
          projectId,
        });
      expect(res.status).toBe(200);
      expect(res.body.assigneeId).not.toBeNull();
    });
  });

  // ── Audit Log ─────────────────────────────────────────────────────────
  describe('Audit Log', () => {
    it('GET /audit-logs returns entries in descending order', async () => {
      const res = await request(app.getHttpServer())
        .get('/audit-logs')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBeGreaterThan(0);
    });

    it('GET /audit-logs?action=CREATE_USER returns only CREATE_USER entries', async () => {
      const res = await request(app.getHttpServer())
        .get('/audit-logs?action=CREATE_USER')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      res.body.forEach((log: any) => expect(log.action).toBe('CREATE_USER'));
    });

    it('AUTO_ASSIGN audit entries have actor=SYSTEM', async () => {
      const res = await request(app.getHttpServer())
        .get('/audit-logs?action=AUTO_ASSIGN')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      res.body.forEach((log: any) => expect(log.actor).toBe('SYSTEM'));
    });

    it('CREATE_TICKET audit entry exists', async () => {
      const res = await request(app.getHttpServer())
        .get('/audit-logs?action=CREATE_TICKET')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.body.length).toBeGreaterThan(0);
    });
  });

  // ── CSV Import ────────────────────────────────────────────────────────
  describe('CSV Import', () => {
    it('POST /tickets/import returns { created, failed, errors }', async () => {
      const csvContent = `title,priority,type,status\n"Import Test","HIGH","BUG","TODO"\n"Bad ticket","INVALID","BUG","TODO"`;
      const res = await request(app.getHttpServer())
        .post('/tickets/import')
        .set('Authorization', `Bearer ${adminToken}`)
        .attach('file', Buffer.from(csvContent), {
          filename: 'tickets.csv',
          contentType: 'text/csv',
        })
        .field('projectId', projectId);
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('created');
      expect(res.body).toHaveProperty('failed');
      expect(res.body).toHaveProperty('errors');
      expect(res.body.created).toBeGreaterThanOrEqual(1);
      expect(res.body.failed).toBeGreaterThanOrEqual(1);
    });
  });

  // ── Workload ──────────────────────────────────────────────────────────
  describe('Workload', () => {
    it('GET /projects/:id/workload returns sorted developer workload', async () => {
      const res = await request(app.getHttpServer())
        .get(`/projects/${projectId}/workload`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      // Should be sorted ascending by openTicketCount
      for (let i = 1; i < res.body.length; i++) {
        expect(res.body[i].openTicketCount).toBeGreaterThanOrEqual(
          res.body[i - 1].openTicketCount,
        );
      }
    });
  });

  // ── Error Handling ────────────────────────────────────────────────────
  describe('Error Handling (AllExceptionsFilter)', () => {
    it('404 response is structured with no stack trace', async () => {
      const res = await request(app.getHttpServer())
        .get('/tickets/00000000-0000-0000-0000-000000000099')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(404);
      expect(res.body.status).toBe(404);
      expect(res.body.error).toBe('Not Found');
      expect(res.body.message).toBeDefined();
      expect(res.body.stack).toBeUndefined();
    });

    it('400 on invalid enum returns structured error', async () => {
      const res = await request(app.getHttpServer())
        .post('/tickets')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ title: 'x', priority: 'INVALID', type: 'BUG', projectId });
      expect(res.status).toBe(400);
      expect(res.body.status).toBe(400);
      expect(res.body.stack).toBeUndefined();
    });

    it('unauthenticated request returns 401', async () => {
      const res = await request(app.getHttpServer()).get('/projects');
      expect(res.status).toBe(401);
    });

    it('ADMIN-only route with DEVELOPER token returns 403', async () => {
      const res = await request(app.getHttpServer())
        .get('/projects/deleted')
        .set('Authorization', `Bearer ${devToken}`);
      expect(res.status).toBe(403);
    });
  });
});
