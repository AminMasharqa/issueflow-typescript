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

describe('Audit Log E2E – Phase 06', () => {
  let app: INestApplication;
  let adminToken: string;

  // IDs captured in beforeAll for the filter tests
  let createdTicketId: string;
  let updatedTicketId: string;
  let deletedProjectId: string;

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

    // E-AUDIT-01 seed: create a ticket
    const project1 = await createProject(adminToken);
    const ticket = await createTicket(adminToken, project1.id);
    createdTicketId = ticket.id;

    // E-AUDIT-02 seed: update a ticket
    const project2 = await createProject(adminToken);
    const ticket2 = await createTicket(adminToken, project2.id);
    updatedTicketId = ticket2.id;
    await request(app.getHttpServer())
      .patch(`/tickets/${updatedTicketId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'Updated by audit test' });

    // E-AUDIT-03 seed: delete a project
    const project3 = await createProject(adminToken);
    deletedProjectId = project3.id;
    await request(app.getHttpServer())
      .delete(`/projects/${deletedProjectId}`)
      .set('Authorization', `Bearer ${adminToken}`);
  });

  afterAll(async () => {
    await app.close();
  });

  // ─────────────────────────────────────────────────────────────
  // E-AUDIT-01 – Creating a ticket writes an audit log entry
  // ─────────────────────────────────────────────────────────────
  it('E-AUDIT-01: creating a ticket writes a CREATE_TICKET audit log entry', async () => {
    const res = await request(app.getHttpServer())
      .get('/audit-logs')
      .set('Authorization', `Bearer ${adminToken}`)
      .query({ action: 'CREATE_TICKET', entityId: createdTicketId });

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    const entry = res.body.find(
      (e: any) =>
        e.entityId === createdTicketId && e.action === 'CREATE_TICKET',
    );
    expect(entry).toBeDefined();
    expect(entry.entityType).toBe('TICKET');
    expect(entry.actor).toBe('USER');
  });

  // ─────────────────────────────────────────────────────────────
  // E-AUDIT-02 – Updating a ticket writes an audit log entry
  // ─────────────────────────────────────────────────────────────
  it('E-AUDIT-02: updating a ticket writes an UPDATE_TICKET audit log entry', async () => {
    const res = await request(app.getHttpServer())
      .get('/audit-logs')
      .set('Authorization', `Bearer ${adminToken}`)
      .query({ action: 'UPDATE_TICKET', entityId: updatedTicketId });

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    const entry = res.body.find(
      (e: any) =>
        e.entityId === updatedTicketId && e.action === 'UPDATE_TICKET',
    );
    expect(entry).toBeDefined();
    expect(entry.entityType).toBe('TICKET');
  });

  // ─────────────────────────────────────────────────────────────
  // E-AUDIT-03 – Deleting a project writes an audit log entry
  // ─────────────────────────────────────────────────────────────
  it('E-AUDIT-03: deleting a project writes a DELETE_PROJECT audit log entry', async () => {
    const res = await request(app.getHttpServer())
      .get('/audit-logs')
      .set('Authorization', `Bearer ${adminToken}`)
      .query({ action: 'DELETE_PROJECT', entityId: deletedProjectId });

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    const entry = res.body.find(
      (e: any) =>
        e.entityId === deletedProjectId && e.action === 'DELETE_PROJECT',
    );
    expect(entry).toBeDefined();
    expect(entry.entityType).toBe('PROJECT');
  });

  // ─────────────────────────────────────────────────────────────
  // E-AUDIT-04 – Filter logs by action
  // ─────────────────────────────────────────────────────────────
  it('E-AUDIT-04: filter by action returns only matching entries', async () => {
    const res = await request(app.getHttpServer())
      .get('/audit-logs')
      .set('Authorization', `Bearer ${adminToken}`)
      .query({ action: 'DELETE_PROJECT' });

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThan(0);
    for (const entry of res.body) {
      expect(entry.action).toBe('DELETE_PROJECT');
    }
  });

  // ─────────────────────────────────────────────────────────────
  // E-AUDIT-05 – Filter logs by entityType
  // ─────────────────────────────────────────────────────────────
  it('E-AUDIT-05: filter by entityType returns only matching entries', async () => {
    const res = await request(app.getHttpServer())
      .get('/audit-logs')
      .set('Authorization', `Bearer ${adminToken}`)
      .query({ entityType: 'PROJECT' });

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThan(0);
    for (const entry of res.body) {
      expect(entry.entityType).toBe('PROJECT');
    }
  });

  // ─────────────────────────────────────────────────────────────
  // E-AUDIT-06 – Logs are immutable (no PUT/DELETE on audit-logs)
  // ─────────────────────────────────────────────────────────────
  it('E-AUDIT-06: PUT /audit-logs/:id returns 404 or 405 (route does not exist)', async () => {
    const res = await request(app.getHttpServer())
      .put('/audit-logs/some-id')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'tampered' });

    expect([404, 405]).toContain(res.status);
  });

  it('E-AUDIT-06: DELETE /audit-logs/:id returns 404 or 405 (route does not exist)', async () => {
    const res = await request(app.getHttpServer())
      .delete('/audit-logs/some-id')
      .set('Authorization', `Bearer ${adminToken}`);

    expect([404, 405]).toContain(res.status);
  });

  // ─────────────────────────────────────────────────────────────
  // E-AUDIT-07 – Unauthenticated request returns 401
  // ─────────────────────────────────────────────────────────────
  it('E-AUDIT-07: GET /audit-logs without token returns 401', async () => {
    const res = await request(app.getHttpServer()).get('/audit-logs');
    expect(res.status).toBe(401);
  });
});
