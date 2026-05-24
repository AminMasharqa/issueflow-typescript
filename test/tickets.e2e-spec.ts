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
import {
  TicketStatus,
  TicketPriority,
  TicketType,
} from '../src/entities/ticket.entity';

const RUN_ID = Date.now().toString(36);

describe('Tickets E2E – Phase 04', () => {
  let app: INestApplication;
  let adminToken: string;
  let devToken: string;
  let projectId: string;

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

    // DEVELOPER needed for auto-assignment test (E-TICK-02)
    const dev = await createDevUser();
    devToken = dev.token;

    const project = await createProject(adminToken);
    projectId = project.id;
  });

  afterAll(async () => {
    await app.close();
  });

  // ── E-TICK-01 ────────────────────────────────────────────────────────────────
  it('E-TICK-01: Create ticket with all required fields returns 200 + ticket', async () => {
    const res = await request(app.getHttpServer())
      .post('/tickets')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: `E-TICK-01 ${RUN_ID}`,
        description: 'E2E test ticket',
        status: TicketStatus.TODO,
        priority: TicketPriority.MEDIUM,
        type: TicketType.BUG,
        projectId,
      });

    expect(res.status).toBe(200);
    expect(res.body.id).toBeDefined();
    expect(res.body.title).toBe(`E-TICK-01 ${RUN_ID}`);
    expect(res.body.status).toBe(TicketStatus.TODO);
    expect(res.body.priority).toBe(TicketPriority.MEDIUM);
    expect(res.body.type).toBe(TicketType.BUG);
    expect(res.body.projectId).toBe(projectId);
  });

  // ── E-TICK-02 ────────────────────────────────────────────────────────────────
  it('E-TICK-02: Create ticket without assigneeId triggers auto-assignment', async () => {
    // A DEVELOPER was created in beforeAll, so auto-assign should pick them up
    const res = await request(app.getHttpServer())
      .post('/tickets')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: `E-TICK-02 ${RUN_ID}`,
        description: 'Auto-assign test',
        status: TicketStatus.TODO,
        priority: TicketPriority.LOW,
        type: TicketType.FEATURE,
        projectId,
        // no assigneeId
      });

    expect(res.status).toBe(200);
    expect(res.body.assigneeId).not.toBeNull();
  });

  // ── E-TICK-03 ────────────────────────────────────────────────────────────────
  it('E-TICK-03: Create ticket with invalid status returns 400', async () => {
    const res = await request(app.getHttpServer())
      .post('/tickets')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Bad status',
        description: 'Test',
        status: 'INVALID_STATUS',
        priority: TicketPriority.MEDIUM,
        type: TicketType.BUG,
        projectId,
      });

    expect(res.status).toBe(400);
  });

  // ── E-TICK-04 ────────────────────────────────────────────────────────────────
  it('E-TICK-04: Create ticket with invalid priority returns 400', async () => {
    const res = await request(app.getHttpServer())
      .post('/tickets')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Bad priority',
        description: 'Test',
        status: TicketStatus.TODO,
        priority: 'EXTREME',
        type: TicketType.BUG,
        projectId,
      });

    expect(res.status).toBe(400);
  });

  // ── E-TICK-05 ────────────────────────────────────────────────────────────────
  it('E-TICK-05: Create ticket with invalid type returns 400', async () => {
    const res = await request(app.getHttpServer())
      .post('/tickets')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Bad type',
        description: 'Test',
        status: TicketStatus.TODO,
        priority: TicketPriority.MEDIUM,
        type: 'HOTFIX',
        projectId,
      });

    expect(res.status).toBe(400);
  });

  // ── E-TICK-06 ────────────────────────────────────────────────────────────────
  it('E-TICK-06: Create ticket with non-existent projectId returns 404', async () => {
    const res = await request(app.getHttpServer())
      .post('/tickets')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Ghost ticket',
        description: 'Test',
        status: TicketStatus.TODO,
        priority: TicketPriority.MEDIUM,
        type: TicketType.BUG,
        projectId: '00000000-0000-4000-8000-000000000099',
      });

    expect(res.status).toBe(404);
  });

  // ── E-TICK-07 ────────────────────────────────────────────────────────────────
  it("E-TICK-07: GET /tickets?projectId returns only that project's tickets", async () => {
    // Create a second project with a ticket; the main project should not include it
    const otherProject = await createProject(adminToken);
    await createTicket(adminToken, otherProject.id);

    const ticket = await createTicket(adminToken, projectId);

    const res = await request(app.getHttpServer())
      .get(`/tickets?projectId=${projectId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    const ids = res.body.map((t: any) => t.id);
    expect(ids).toContain(ticket.id);
    // None of the tickets should belong to otherProject
    const projectIds = res.body.map((t: any) => t.projectId);
    expect(projectIds.every((pid: string) => pid === projectId)).toBe(true);
  });

  // ── E-TICK-08 ────────────────────────────────────────────────────────────────
  it('E-TICK-08: GET /tickets without projectId returns 400', async () => {
    const res = await request(app.getHttpServer())
      .get('/tickets')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(400);
  });

  // ── E-TICK-09 ────────────────────────────────────────────────────────────────
  it('E-TICK-09: Get ticket by ID returns 200 + ticket', async () => {
    const ticket = await createTicket(adminToken, projectId);

    const res = await request(app.getHttpServer())
      .get(`/tickets/${ticket.id}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.id).toBe(ticket.id);
  });

  // ── E-TICK-10 ────────────────────────────────────────────────────────────────
  it('E-TICK-10: Get deleted ticket by ID returns 404', async () => {
    const ticket = await createTicket(adminToken, projectId);

    await request(app.getHttpServer())
      .delete(`/tickets/${ticket.id}`)
      .set('Authorization', `Bearer ${adminToken}`);

    const res = await request(app.getHttpServer())
      .get(`/tickets/${ticket.id}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(404);
  });

  // ── E-TICK-11 ────────────────────────────────────────────────────────────────
  it('E-TICK-11: Update ticket status forward (TODO → IN_PROGRESS) returns 200', async () => {
    const ticket = await createTicket(adminToken, projectId, {
      status: TicketStatus.TODO,
    });

    const res = await request(app.getHttpServer())
      .patch(`/tickets/${ticket.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: TicketStatus.IN_PROGRESS });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe(TicketStatus.IN_PROGRESS);
  });

  // ── E-TICK-12 ────────────────────────────────────────────────────────────────
  it('E-TICK-12: Update ticket status backward (IN_PROGRESS → TODO) returns 400', async () => {
    const ticket = await createTicket(adminToken, projectId, {
      status: TicketStatus.TODO,
    });

    // Advance to IN_PROGRESS first
    await request(app.getHttpServer())
      .patch(`/tickets/${ticket.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: TicketStatus.IN_PROGRESS });

    const res = await request(app.getHttpServer())
      .patch(`/tickets/${ticket.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: TicketStatus.TODO });

    expect(res.status).toBe(400);
  });

  // ── E-TICK-13 ────────────────────────────────────────────────────────────────
  it('E-TICK-13: Update a DONE ticket returns 403', async () => {
    // Walk the ticket through all stages to reach DONE
    const ticket = await createTicket(adminToken, projectId, {
      status: TicketStatus.TODO,
    });

    await request(app.getHttpServer())
      .patch(`/tickets/${ticket.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: TicketStatus.IN_PROGRESS });

    await request(app.getHttpServer())
      .patch(`/tickets/${ticket.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: TicketStatus.IN_REVIEW });

    await request(app.getHttpServer())
      .patch(`/tickets/${ticket.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: TicketStatus.DONE });

    const res = await request(app.getHttpServer())
      .patch(`/tickets/${ticket.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'Attempting to edit DONE ticket' });

    expect(res.status).toBe(403);
  });

  // ── E-TICK-14 ────────────────────────────────────────────────────────────────
  it('E-TICK-14: Soft-delete ticket removes it from GET /tickets', async () => {
    const ticket = await createTicket(adminToken, projectId);

    const delRes = await request(app.getHttpServer())
      .delete(`/tickets/${ticket.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delRes.status).toBe(200);

    const listRes = await request(app.getHttpServer())
      .get(`/tickets?projectId=${projectId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(listRes.status).toBe(200);
    const ids = listRes.body.map((t: any) => t.id);
    expect(ids).not.toContain(ticket.id);
  });

  // ── E-TICK-15 ────────────────────────────────────────────────────────────────
  it('E-TICK-15: All /tickets routes require JWT (unauthenticated → 401)', async () => {
    const [getAll, post, getOne, patch, del] = await Promise.all([
      request(app.getHttpServer()).get(`/tickets?projectId=${projectId}`),
      request(app.getHttpServer()).post('/tickets').send({}),
      request(app.getHttpServer()).get('/tickets/some-id'),
      request(app.getHttpServer()).patch('/tickets/some-id').send({}),
      request(app.getHttpServer()).delete('/tickets/some-id'),
    ]);

    expect(getAll.status).toBe(401);
    expect(post.status).toBe(401);
    expect(getOne.status).toBe(401);
    expect(patch.status).toBe(401);
    expect(del.status).toBe(401);
  });

  // ── E-TICK-16 ────────────────────────────────────────────────────────────────
  it('E-TICK-16: Ticket response includes isOverdue field', async () => {
    const ticket = await createTicket(adminToken, projectId);

    const res = await request(app.getHttpServer())
      .get(`/tickets/${ticket.id}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('isOverdue');
    expect(typeof res.body.isOverdue).toBe('boolean');
  });

  // ── E-TICK-17 ────────────────────────────────────────────────────────────────
  it('E-TICK-17: Ticket response includes dueDate when set', async () => {
    const dueDate = '2027-12-31T23:59:59.000Z';
    const ticket = await createTicket(adminToken, projectId, { dueDate });

    const res = await request(app.getHttpServer())
      .get(`/tickets/${ticket.id}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.dueDate).toBeDefined();
  });
});
