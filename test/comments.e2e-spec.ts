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
  createProject,
  createTicket,
} from './SeedHelpers';

const RUN_ID = Date.now().toString(36);

describe('Comments E2E – Phase 05', () => {
  let app: INestApplication;
  let adminToken: string;
  let adminId: string;
  let ticketId: string;

  // Shared across tests so E-COMM-05 and E-COMM-06 can reuse the same comment
  let sharedCommentId: string;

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

    const project = await createProject(adminToken);
    const ticket = await createTicket(adminToken, project.id);
    ticketId = ticket.id;
  });

  afterAll(async () => {
    await app.close();
  });

  // ── E-COMM-01 ─────────────────────────────────────────────────────────────
  it('E-COMM-01: Add comment to valid ticket returns 200 + comment', async () => {
    const res = await request(app.getHttpServer())
      .post(`/tickets/${ticketId}/comments`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ content: `First comment ${RUN_ID}`, authorId: adminId });

    expect(res.status).toBe(200);
    expect(res.body.id).toBeDefined();
    expect(res.body.ticketId).toBe(ticketId);
    expect(res.body.authorId).toBe(adminId);
    expect(res.body.content).toBe(`First comment ${RUN_ID}`);
    expect(Array.isArray(res.body.mentionedUsers)).toBe(true);

    // Store for E-COMM-05 / E-COMM-06
    sharedCommentId = res.body.id;
  });

  // ── E-COMM-02 ─────────────────────────────────────────────────────────────
  it('E-COMM-02: Add comment to non-existent ticket returns 404', async () => {
    const res = await request(app.getHttpServer())
      .post('/tickets/00000000-0000-4000-8000-000000000099/comments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ content: 'Ghost comment', authorId: adminId });

    expect(res.status).toBe(404);
  });

  // ── E-COMM-03 ─────────────────────────────────────────────────────────────
  it('E-COMM-03: Add comment with empty content returns 400', async () => {
    const res = await request(app.getHttpServer())
      .post(`/tickets/${ticketId}/comments`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ content: '', authorId: adminId });

    expect(res.status).toBe(400);
  });

  // ── E-COMM-04 ─────────────────────────────────────────────────────────────
  it('E-COMM-04: Get all comments for a ticket returns array with mentionedUsers', async () => {
    // Create a second comment to ensure the list has at least one entry
    await request(app.getHttpServer())
      .post(`/tickets/${ticketId}/comments`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ content: `Second comment ${RUN_ID}`, authorId: adminId });

    const res = await request(app.getHttpServer())
      .get(`/tickets/${ticketId}/comments`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThan(0);

    // Every comment must include mentionedUsers
    for (const comment of res.body) {
      expect(Array.isArray(comment.mentionedUsers)).toBe(true);
    }
  });

  // ── E-COMM-05 ─────────────────────────────────────────────────────────────
  it('E-COMM-05: Update comment content returns 200 + updated content', async () => {
    const updatedContent = `Updated content ${RUN_ID}`;

    const res = await request(app.getHttpServer())
      .patch(`/tickets/${ticketId}/comments/${sharedCommentId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ content: updatedContent });

    expect(res.status).toBe(200);
    expect(res.body.content).toBe(updatedContent);
    expect(Array.isArray(res.body.mentionedUsers)).toBe(true);
  });

  // ── E-COMM-06 ─────────────────────────────────────────────────────────────
  it('E-COMM-06: Delete comment returns 200; comment absent from list', async () => {
    const delRes = await request(app.getHttpServer())
      .delete(`/tickets/${ticketId}/comments/${sharedCommentId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(delRes.status).toBe(200);

    const listRes = await request(app.getHttpServer())
      .get(`/tickets/${ticketId}/comments`)
      .set('Authorization', `Bearer ${adminToken}`);

    const ids = listRes.body.map((c: any) => c.id);
    expect(ids).not.toContain(sharedCommentId);
  });

  // ── E-COMM-07 ─────────────────────────────────────────────────────────────
  it('E-COMM-07: Comment response includes mentionedUsers array (always present)', async () => {
    // Create a fresh comment with no mentions — mentionedUsers should be []
    const createRes = await request(app.getHttpServer())
      .post(`/tickets/${ticketId}/comments`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ content: 'Plain comment no mentions', authorId: adminId });

    expect(createRes.status).toBe(200);
    expect(createRes.body).toHaveProperty('mentionedUsers');
    expect(Array.isArray(createRes.body.mentionedUsers)).toBe(true);

    // GET by ticket should also include mentionedUsers on every item
    const listRes = await request(app.getHttpServer())
      .get(`/tickets/${ticketId}/comments`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(listRes.status).toBe(200);
    for (const comment of listRes.body) {
      expect(comment).toHaveProperty('mentionedUsers');
      expect(Array.isArray(comment.mentionedUsers)).toBe(true);
    }
  });
});
