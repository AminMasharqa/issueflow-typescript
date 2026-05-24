import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ClassSerializerInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { AllExceptionsFilter } from '../src/common/filters/all-exceptions.filter';
import {
  setSeedApp,
  createAdminUser,
  createDevUser,
  createProject,
  createTicket,
} from './SeedHelpers';

describe('Mentions E2E – Phase 11', () => {
  let app: INestApplication;
  let adminToken: string;
  let adminId: string;
  let devUserId: string;
  let devUsername: string;
  let ticketId: string;

  // Created during E-MENT-01, used in E-MENT-05
  let commentIdForUpdate: string;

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

    const dev = await createDevUser();
    devUserId = dev.user.id;
    devUsername = dev.user.username;

    const project = await createProject(adminToken);
    const ticket = await createTicket(adminToken, project.id);
    ticketId = ticket.id;
  });

  afterAll(async () => {
    await app.close();
  });

  // ── E-MENT-01 ────────────────────────────────────────────────────────────
  it('E-MENT-01: Comment with @username creates mention record', async () => {
    const createRes = await request(app.getHttpServer())
      .post(`/tickets/${ticketId}/comments`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        content: `Hey @${devUsername} please review this`,
        authorId: adminId,
      });

    expect(createRes.status).toBe(200);
    commentIdForUpdate = createRes.body.id as string;

    const mentionsRes = await request(app.getHttpServer())
      .get(`/users/${devUserId}/mentions`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(mentionsRes.status).toBe(200);
    expect(mentionsRes.body.total).toBeGreaterThan(0);
    const ids = (mentionsRes.body.data as any[]).map((c) => c.id);
    expect(ids).toContain(commentIdForUpdate);
  });

  // ── E-MENT-02 ────────────────────────────────────────────────────────────
  it('E-MENT-02: Comment response includes mentionedUsers array', async () => {
    const commentsRes = await request(app.getHttpServer())
      .get(`/tickets/${ticketId}/comments`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(commentsRes.status).toBe(200);
    expect(Array.isArray(commentsRes.body)).toBe(true);

    const comment = (commentsRes.body as any[]).find(
      (c) => c.id === commentIdForUpdate,
    );
    expect(comment).toBeDefined();
    expect(Array.isArray(comment.mentionedUsers)).toBe(true);
    expect(comment.mentionedUsers.length).toBeGreaterThan(0);

    const mentionedUser = comment.mentionedUsers.find(
      (u: any) => u.id === devUserId,
    );
    expect(mentionedUser).toBeDefined();
    expect(mentionedUser.username).toBe(devUsername);
  });

  // ── E-MENT-03 ────────────────────────────────────────────────────────────
  it('E-MENT-03: Get mentions for a user, newest first', async () => {
    // Create a second comment mentioning the same dev so we have at least 2
    const secondRes = await request(app.getHttpServer())
      .post(`/tickets/${ticketId}/comments`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ content: `@${devUsername} second mention`, authorId: adminId });
    expect(secondRes.status).toBe(200);

    const mentionsRes = await request(app.getHttpServer())
      .get(`/users/${devUserId}/mentions`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(mentionsRes.status).toBe(200);
    const data: any[] = mentionsRes.body.data;
    expect(data.length).toBeGreaterThanOrEqual(2);

    // Verify newest-first order
    for (let i = 0; i < data.length - 1; i++) {
      const current = new Date(data[i].createdAt).getTime();
      const next = new Date(data[i + 1].createdAt).getTime();
      expect(current).toBeGreaterThanOrEqual(next);
    }
  });

  // ── E-MENT-04 ────────────────────────────────────────────────────────────
  it('E-MENT-04: Pagination returns correct page and total', async () => {
    // Create a third comment to ensure total >= 3
    const thirdRes = await request(app.getHttpServer())
      .post(`/tickets/${ticketId}/comments`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ content: `@${devUsername} third mention`, authorId: adminId });
    expect(thirdRes.status).toBe(200);

    // page=1, pageSize=2 — should give 2 items but total >= 3
    const mentionsRes = await request(app.getHttpServer())
      .get(`/users/${devUserId}/mentions?page=1&pageSize=2`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(mentionsRes.status).toBe(200);
    expect(mentionsRes.body).toHaveProperty('data');
    expect(mentionsRes.body).toHaveProperty('total');
    expect(mentionsRes.body).toHaveProperty('page');

    expect(Array.isArray(mentionsRes.body.data)).toBe(true);
    expect((mentionsRes.body.data as any[]).length).toBeLessThanOrEqual(2);
    expect(mentionsRes.body.total).toBeGreaterThanOrEqual(3);
    expect(mentionsRes.body.page).toBe(1);
  });

  // ── E-MENT-05 ────────────────────────────────────────────────────────────
  it('E-MENT-05: Updating comment to remove @username removes mention', async () => {
    // Update the comment created in E-MENT-01 to remove the @username
    const updateRes = await request(app.getHttpServer())
      .patch(`/tickets/${ticketId}/comments/${commentIdForUpdate}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ content: 'No mentions in this updated comment' });

    expect(updateRes.status).toBe(200);

    // The mention for devUser from comment E-MENT-01 should now be gone
    const mentionsRes = await request(app.getHttpServer())
      .get(`/users/${devUserId}/mentions`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(mentionsRes.status).toBe(200);
    const ids = (mentionsRes.body.data as any[]).map((c) => c.id);
    expect(ids).not.toContain(commentIdForUpdate);
  });

  // ── E-MENT-06 ────────────────────────────────────────────────────────────
  it('E-MENT-06: Get mentions for user with no mentions returns empty array', async () => {
    // Create a brand-new developer who has never been mentioned
    const freshDev = await createDevUser();

    const mentionsRes = await request(app.getHttpServer())
      .get(`/users/${freshDev.user.id}/mentions`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(mentionsRes.status).toBe(200);
    expect(mentionsRes.body.data).toEqual([]);
    expect(mentionsRes.body.total).toBe(0);
  });
});
