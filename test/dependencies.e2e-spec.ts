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
import { TicketStatus } from '../src/entities/ticket.entity';

const RUN_ID = Date.now().toString(36);

async function advanceToInReview(
  app: INestApplication,
  token: string,
  ticketId: string,
): Promise<void> {
  await request(app.getHttpServer())
    .patch(`/tickets/${ticketId}`)
    .set('Authorization', `Bearer ${token}`)
    .send({ status: TicketStatus.IN_PROGRESS });

  await request(app.getHttpServer())
    .patch(`/tickets/${ticketId}`)
    .set('Authorization', `Bearer ${token}`)
    .send({ status: TicketStatus.IN_REVIEW });
}

async function advanceToDone(
  app: INestApplication,
  token: string,
  ticketId: string,
): Promise<void> {
  await advanceToInReview(app, token, ticketId);
  await request(app.getHttpServer())
    .patch(`/tickets/${ticketId}`)
    .set('Authorization', `Bearer ${token}`)
    .send({ status: TicketStatus.DONE });
}

describe('Dependencies E2E – Phase 07', () => {
  let app: INestApplication;
  let adminToken: string;
  let projectId: string;
  let otherProjectId: string;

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

    const project = await createProject(adminToken);
    projectId = project.id;

    const otherProject = await createProject(adminToken);
    otherProjectId = otherProject.id;
  });

  afterAll(async () => {
    await app.close();
  });

  // E-DEP-01
  it('E-DEP-01: add valid dependency returns 200', async () => {
    const blocked = await createTicket(adminToken, projectId, {
      title: `E-DEP-01 blocked ${RUN_ID}`,
    });
    const blocker = await createTicket(adminToken, projectId, {
      title: `E-DEP-01 blocker ${RUN_ID}`,
    });

    const res = await request(app.getHttpServer())
      .post(`/tickets/${blocked.id}/dependencies`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ blockedBy: blocker.id });

    expect(res.status).toBe(200);
    expect(res.body.ticketId).toBe(blocked.id);
    expect(res.body.blockedById).toBe(blocker.id);
  });

  // E-DEP-02
  it('E-DEP-02: add dependency with non-existent blockerTicketId returns 404', async () => {
    const blocked = await createTicket(adminToken, projectId, {
      title: `E-DEP-02 blocked ${RUN_ID}`,
    });
    const missingBlockerId = '00000000-0000-4000-8000-000000000099';

    const res = await request(app.getHttpServer())
      .post(`/tickets/${blocked.id}/dependencies`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ blockedBy: missingBlockerId });

    expect(res.status).toBe(404);
  });

  // E-DEP-03
  it('E-DEP-03: add dependency across different projects returns 400', async () => {
    const blocked = await createTicket(adminToken, projectId, {
      title: `E-DEP-03 blocked ${RUN_ID}`,
    });
    const blocker = await createTicket(adminToken, otherProjectId, {
      title: `E-DEP-03 blocker ${RUN_ID}`,
    });

    const res = await request(app.getHttpServer())
      .post(`/tickets/${blocked.id}/dependencies`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ blockedBy: blocker.id });

    expect(res.status).toBe(400);
  });

  // E-DEP-04
  it('E-DEP-04: list dependencies for a ticket returns blockers', async () => {
    const blocked = await createTicket(adminToken, projectId, {
      title: `E-DEP-04 blocked ${RUN_ID}`,
    });
    const blocker = await createTicket(adminToken, projectId, {
      title: `E-DEP-04 blocker ${RUN_ID}`,
    });

    await request(app.getHttpServer())
      .post(`/tickets/${blocked.id}/dependencies`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ blockedBy: blocker.id });

    const res = await request(app.getHttpServer())
      .get(`/tickets/${blocked.id}/dependencies`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.some((dep: { id: string }) => dep.id === blocker.id)).toBe(
      true,
    );
    const entry = res.body.find((dep: { id: string }) => dep.id === blocker.id);
    expect(entry.title).toBe(`E-DEP-04 blocker ${RUN_ID}`);
    expect(entry.status).toBeDefined();
  });

  // E-DEP-05
  it('E-DEP-05: remove a dependency returns 200', async () => {
    const blocked = await createTicket(adminToken, projectId, {
      title: `E-DEP-05 blocked ${RUN_ID}`,
    });
    const blocker = await createTicket(adminToken, projectId, {
      title: `E-DEP-05 blocker ${RUN_ID}`,
    });

    await request(app.getHttpServer())
      .post(`/tickets/${blocked.id}/dependencies`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ blockedBy: blocker.id });

    const res = await request(app.getHttpServer())
      .delete(`/tickets/${blocked.id}/dependencies/${blocker.id}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);

    const listRes = await request(app.getHttpServer())
      .get(`/tickets/${blocked.id}/dependencies`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(listRes.body).toHaveLength(0);
  });

  // E-DEP-06
  it('E-DEP-06: move ticket to DONE with open blocker returns 400', async () => {
    const blocked = await createTicket(adminToken, projectId, {
      title: `E-DEP-06 blocked ${RUN_ID}`,
    });
    const blocker = await createTicket(adminToken, projectId, {
      title: `E-DEP-06 blocker ${RUN_ID}`,
      status: TicketStatus.IN_PROGRESS,
    });

    await request(app.getHttpServer())
      .post(`/tickets/${blocked.id}/dependencies`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ blockedBy: blocker.id });

    await advanceToInReview(app, adminToken, blocked.id);

    const res = await request(app.getHttpServer())
      .patch(`/tickets/${blocked.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: TicketStatus.DONE });

    expect(res.status).toBe(400);
  });

  // E-DEP-07
  it('E-DEP-07: move ticket to DONE after all blockers are DONE succeeds', async () => {
    const blocked = await createTicket(adminToken, projectId, {
      title: `E-DEP-07 blocked ${RUN_ID}`,
    });
    const blocker = await createTicket(adminToken, projectId, {
      title: `E-DEP-07 blocker ${RUN_ID}`,
    });

    await request(app.getHttpServer())
      .post(`/tickets/${blocked.id}/dependencies`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ blockedBy: blocker.id });

    await advanceToDone(app, adminToken, blocker.id);
    await advanceToInReview(app, adminToken, blocked.id);

    const res = await request(app.getHttpServer())
      .patch(`/tickets/${blocked.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: TicketStatus.DONE });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe(TicketStatus.DONE);
  });
});
