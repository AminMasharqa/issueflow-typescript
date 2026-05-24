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

describe('Soft Delete & Restore E2E – Phase 10', () => {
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

    const dev = await createDevUser();
    devToken = dev.token;

    const project = await createProject(adminToken);
    projectId = project.id;
  });

  afterAll(async () => {
    await app.close();
  });

  // ── E-SD-01: ADMIN can list soft-deleted tickets ────────────────────────────

  it('E-SD-01: ADMIN can list soft-deleted tickets for a project', async () => {
    const ticket = await createTicket(adminToken, projectId);

    // Soft-delete the ticket
    await request(app.getHttpServer())
      .delete(`/tickets/${ticket.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    // Admin should see it in deleted list
    const res = await request(app.getHttpServer())
      .get(`/tickets/deleted?projectId=${projectId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    const ids = (res.body as any[]).map((t) => t.id);
    expect(ids).toContain(ticket.id);
  });

  // ── E-SD-02: DEVELOPER cannot list soft-deleted tickets (403) ───────────────

  it('E-SD-02: DEVELOPER cannot list soft-deleted tickets — returns 403', async () => {
    const res = await request(app.getHttpServer())
      .get(`/tickets/deleted?projectId=${projectId}`)
      .set('Authorization', `Bearer ${devToken}`);

    expect(res.status).toBe(403);
  });

  // ── E-SD-03: ADMIN can restore a soft-deleted ticket ───────────────────────

  it('E-SD-03: ADMIN can restore a soft-deleted ticket', async () => {
    const ticket = await createTicket(adminToken, projectId);

    // Soft-delete it first
    await request(app.getHttpServer())
      .delete(`/tickets/${ticket.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    // Then restore
    const res = await request(app.getHttpServer())
      .post(`/tickets/${ticket.id}/restore`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.id).toBe(ticket.id);
  });

  // ── E-SD-04: Restored ticket reappears in GET /tickets ──────────────────────

  it('E-SD-04: restored ticket appears in GET /tickets?projectId=...', async () => {
    const ticket = await createTicket(adminToken, projectId);

    // Soft-delete
    await request(app.getHttpServer())
      .delete(`/tickets/${ticket.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    // Confirm it's gone from the active list
    const beforeRestore = await request(app.getHttpServer())
      .get(`/tickets?projectId=${projectId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    const idsBefore = (beforeRestore.body as any[]).map((t) => t.id);
    expect(idsBefore).not.toContain(ticket.id);

    // Restore
    await request(app.getHttpServer())
      .post(`/tickets/${ticket.id}/restore`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    // Now it should appear in the active list again
    const afterRestore = await request(app.getHttpServer())
      .get(`/tickets?projectId=${projectId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    const idsAfter = (afterRestore.body as any[]).map((t) => t.id);
    expect(idsAfter).toContain(ticket.id);
  });

  // ── E-SD-05: ADMIN can list soft-deleted projects ───────────────────────────

  it('E-SD-05: ADMIN can list soft-deleted projects', async () => {
    const project = await createProject(adminToken);

    // Soft-delete the project
    await request(app.getHttpServer())
      .delete(`/projects/${project.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    // Admin should see it in deleted projects list
    const res = await request(app.getHttpServer())
      .get('/projects/deleted')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    const ids = (res.body as any[]).map((p) => p.id);
    expect(ids).toContain(project.id);
  });

  // ── E-SD-06: DEVELOPER cannot list soft-deleted projects (403) ──────────────

  it('E-SD-06: DEVELOPER cannot list soft-deleted projects — returns 403', async () => {
    const res = await request(app.getHttpServer())
      .get('/projects/deleted')
      .set('Authorization', `Bearer ${devToken}`);

    expect(res.status).toBe(403);
  });

  // ── E-SD-07: ADMIN can restore a soft-deleted project ───────────────────────

  it('E-SD-07: ADMIN can restore a soft-deleted project', async () => {
    const project = await createProject(adminToken);

    // Soft-delete it
    await request(app.getHttpServer())
      .delete(`/projects/${project.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    // Restore it
    const res = await request(app.getHttpServer())
      .post(`/projects/${project.id}/restore`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.id).toBe(project.id);

    // Confirm it reappears in GET /projects
    const listRes = await request(app.getHttpServer())
      .get('/projects')
      .set('Authorization', `Bearer ${adminToken}`);
    const ids = (listRes.body as any[]).map((p) => p.id);
    expect(ids).toContain(project.id);
  });

  // ── E-SD-08: Restore non-existent record returns 404 ────────────────────────

  it('E-SD-08: restoring a non-existent ticket UUID returns 404', async () => {
    const nonExistentId = '00000000-0000-4000-8000-000000000099';

    const res = await request(app.getHttpServer())
      .post(`/tickets/${nonExistentId}/restore`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(404);
  });
});
