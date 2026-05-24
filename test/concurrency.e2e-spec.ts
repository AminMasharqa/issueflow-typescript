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

describe('Concurrency Guards E2E – Phase 15', () => {
  let app: INestApplication;
  let adminToken: string;
  let adminId: string;
  let ticketId: string;
  let commentId: string;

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

    // Create a comment to use in comment concurrency test
    const commentRes = await request(app.getHttpServer())
      .post(`/tickets/${ticketId}/comments`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        content: 'Initial comment for concurrency test',
        authorId: adminId,
      });

    expect(commentRes.status).toBe(200);
    commentId = commentRes.body.id;
  });

  afterAll(async () => {
    await app.close();
  });

  // ── E-CONC-01 ──────────────────────────────────────────────────────────────
  it('E-CONC-01: Two simultaneous PATCH /tickets/:id requests: first succeeds (200), second gets 409', async () => {
    const req1 = request(app.getHttpServer())
      .patch(`/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'Concurrent update A' });

    const req2 = request(app.getHttpServer())
      .patch(`/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'Concurrent update B' });

    const [res1, res2] = await Promise.all([req1, req2]);

    const statuses = [res1.status, res2.status].sort();
    expect(statuses).toEqual([200, 409]);
  });

  // ── E-CONC-02 ──────────────────────────────────────────────────────────────
  it('E-CONC-02: Two simultaneous PATCH /comments/:id requests: first succeeds (200), second gets 409', async () => {
    const req1 = request(app.getHttpServer())
      .patch(`/tickets/${ticketId}/comments/${commentId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ content: 'Concurrent comment update A' });

    const req2 = request(app.getHttpServer())
      .patch(`/tickets/${ticketId}/comments/${commentId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ content: 'Concurrent comment update B' });

    const [res1, res2] = await Promise.all([req1, req2]);

    const statuses = [res1.status, res2.status].sort();
    expect(statuses).toEqual([200, 409]);
  });
});
