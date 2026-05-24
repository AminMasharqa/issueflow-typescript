import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ClassSerializerInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import * as request from 'supertest';
import { v4 as uuidv4 } from 'uuid';
import { AppModule } from '../src/app.module';
import { AllExceptionsFilter } from '../src/common/filters/all-exceptions.filter';
import {
  setSeedApp,
  createAdminUser,
  createDevUser,
  createProject,
  createTicket,
} from './SeedHelpers';
import { TicketStatus } from '../src/entities/ticket.entity';

describe('Workload API E2E – Phase 14', () => {
  let app: INestApplication;
  let adminToken: string;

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
  });

  afterAll(async () => {
    await app.close();
  });

  // ── E-WL-01: sorted ascending by openTicketCount ──────────────────────────
  it('E-WL-01: Get workload returns all DEVELOPERs in project sorted by openTicketCount ascending', async () => {
    const dev0 = await createDevUser(); // will have 0 open tickets
    const dev2 = await createDevUser(); // will have 2 open tickets
    const project = await createProject(adminToken);

    // Give dev0 one ticket so they appear in the project, but then mark it as anchor (still open)
    // dev0 gets 1 ticket, dev2 gets 3 tickets → sorted: dev0 first
    await createTicket(adminToken, project.id, { assigneeId: dev0.user.id });
    await createTicket(adminToken, project.id, { assigneeId: dev2.user.id });
    await createTicket(adminToken, project.id, { assigneeId: dev2.user.id });
    await createTicket(adminToken, project.id, { assigneeId: dev2.user.id });

    const res = await request(app.getHttpServer())
      .get(`/projects/${project.id}/workload`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);

    // Find our two devs in the response
    const entries = res.body as Array<{
      userId: string;
      username: string;
      openTicketCount: number;
    }>;
    const entry0 = entries.find((e) => e.userId === dev0.user.id);
    const entry2 = entries.find((e) => e.userId === dev2.user.id);

    expect(entry0).toBeDefined();
    expect(entry2).toBeDefined();
    expect(entry0!.openTicketCount).toBe(1);
    expect(entry2!.openTicketCount).toBe(3);

    // Assert sorted ascending: dev0 (1) must appear before dev2 (3)
    const idx0 = entries.findIndex((e) => e.userId === dev0.user.id);
    const idx2 = entries.findIndex((e) => e.userId === dev2.user.id);
    expect(idx0).toBeLessThan(idx2);

    // Assert shape of each entry
    for (const entry of entries) {
      expect(typeof entry.userId).toBe('string');
      expect(typeof entry.username).toBe('string');
      expect(typeof entry.openTicketCount).toBe('number');
    }
  });

  // ── E-WL-02: DONE tickets NOT counted ─────────────────────────────────────
  it('E-WL-02: Completed (DONE) tickets are NOT counted in workload', async () => {
    const dev = await createDevUser();
    const project = await createProject(adminToken);

    // Create one open ticket and one DONE ticket for the same dev
    await createTicket(adminToken, project.id, { assigneeId: dev.user.id });
    await createTicket(adminToken, project.id, {
      assigneeId: dev.user.id,
      status: TicketStatus.DONE,
    });

    const res = await request(app.getHttpServer())
      .get(`/projects/${project.id}/workload`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    const entries = res.body as Array<{
      userId: string;
      openTicketCount: number;
    }>;

    const entry = entries.find((e) => e.userId === dev.user.id);
    expect(entry).toBeDefined();
    // Only the 1 open ticket counts — DONE ticket must be excluded
    expect(entry!.openTicketCount).toBe(1);
  });

  // ── E-WL-03: ADMIN users excluded from workload list ──────────────────────
  it('E-WL-03: ADMIN users are excluded from workload list', async () => {
    const admin2 = await createAdminUser();
    const dev = await createDevUser();
    const project = await createProject(adminToken);

    // Assign tickets to both admin and dev in the same project
    await createTicket(adminToken, project.id, { assigneeId: admin2.user.id });
    await createTicket(adminToken, project.id, { assigneeId: dev.user.id });

    const res = await request(app.getHttpServer())
      .get(`/projects/${project.id}/workload`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    const entries = res.body as Array<{ userId: string }>;

    // ADMIN must NOT appear
    const adminEntry = entries.find((e) => e.userId === admin2.user.id);
    expect(adminEntry).toBeUndefined();

    // DEVELOPER must appear
    const devEntry = entries.find((e) => e.userId === dev.user.id);
    expect(devEntry).toBeDefined();
  });

  // ── E-WL-04: project with no users returns empty array ────────────────────
  it('E-WL-04: Project with no users returns empty workload array', async () => {
    const project = await createProject(adminToken);

    const res = await request(app.getHttpServer())
      .get(`/projects/${project.id}/workload`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body).toHaveLength(0);
  });

  // ── E-WL-05: non-existent projectId returns 404 ───────────────────────────
  it('E-WL-05: Non-existent projectId returns 404', async () => {
    const fakeId = uuidv4();

    const res = await request(app.getHttpServer())
      .get(`/projects/${fakeId}/workload`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(404);
  });
});
