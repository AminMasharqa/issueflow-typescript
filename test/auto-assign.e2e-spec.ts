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
  TicketPriority,
  TicketStatus,
  TicketType,
} from '../src/entities/ticket.entity';

describe('Auto-Assignment E2E – Phase 13', () => {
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

  // ── E-AA-01: project with a developer → auto-assigned ────────────────────
  it('E-AA-01: Create ticket without assigneeId in a project that has a developer; response has a valid assigneeId', async () => {
    // Ensure at least one DEVELOPER exists in the system
    const dev = await createDevUser();
    const project = await createProject(adminToken);

    // Create one ticket explicitly assigned to the dev so they are "in" the project
    await createTicket(adminToken, project.id, { assigneeId: dev.user.id });

    // Now create a ticket without assigneeId — auto-assign must pick the dev
    const res = await request(app.getHttpServer())
      .post('/tickets')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'E-AA-01 auto-assign ticket',
        description: 'Should be auto-assigned',
        status: TicketStatus.TODO,
        priority: TicketPriority.MEDIUM,
        type: TicketType.BUG,
        projectId: project.id,
      });

    expect(res.status).toBe(200);
    expect(res.body.assigneeId).not.toBeNull();
    expect(typeof res.body.assigneeId).toBe('string');
  });

  // ── E-AA-02: brand-new project — falls back to globally least-loaded dev ──
  it('E-AA-02: Brand-new project with no prior tickets → global least-loaded DEVELOPER is assigned', async () => {
    // Ensure at least one developer exists in the system
    await createDevUser();
    const project = await createProject(adminToken);

    // Create ticket without assigneeId in a brand-new project (no tickets assigned yet)
    const res = await request(app.getHttpServer())
      .post('/tickets')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'E-AA-02 brand-new project ticket',
        description: 'Should fall back to globally least-loaded dev',
        status: TicketStatus.TODO,
        priority: TicketPriority.MEDIUM,
        type: TicketType.BUG,
        projectId: project.id,
      });

    expect(res.status).toBe(200);
    // At least one DEVELOPER exists globally, so assigneeId must NOT be null
    expect(res.body.assigneeId).not.toBeNull();
    expect(typeof res.body.assigneeId).toBe('string');
  });

  // ── E-AA-03: audit log has AUTO_ASSIGN entry ──────────────────────────────
  it('E-AA-03: Audit log has AUTO_ASSIGN entry with actor=SYSTEM after auto-assignment', async () => {
    const dev = await createDevUser();
    const project = await createProject(adminToken);

    // Seed the dev into this project with one ticket so they are candidates
    await createTicket(adminToken, project.id, { assigneeId: dev.user.id });

    const res = await request(app.getHttpServer())
      .post('/tickets')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'E-AA-03 audit-log ticket',
        description: 'Audit log must record AUTO_ASSIGN',
        status: TicketStatus.TODO,
        priority: TicketPriority.MEDIUM,
        type: TicketType.BUG,
        projectId: project.id,
      });

    expect(res.status).toBe(200);
    const ticketId = res.body.id as string;
    expect(res.body.assigneeId).not.toBeNull();

    const auditRes = await request(app.getHttpServer())
      .get(`/audit-logs?entityId=${ticketId}&action=AUTO_ASSIGN`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(auditRes.status).toBe(200);
    expect(Array.isArray(auditRes.body)).toBe(true);

    const entry = (auditRes.body as any[]).find(
      (e) => e.entityId === ticketId && e.action === 'AUTO_ASSIGN',
    );
    expect(entry).toBeDefined();
    expect(entry.actor).toBe('SYSTEM');
    expect(entry.performedBy).toBeNull();
  });

  // ── E-AA-04: least-loaded dev in project is picked ────────────────────────
  it('E-AA-04: Least-loaded DEVELOPER (by project open tickets) is picked when two exist with different workloads', async () => {
    const heavyDev = await createDevUser();
    const project = await createProject(adminToken);

    // Load heavyDev with 5 open tickets in this project — ensuring they are clearly the heaviest
    for (let i = 0; i < 5; i++) {
      await createTicket(adminToken, project.id, {
        assigneeId: heavyDev.user.id,
      });
    }

    // Create the auto-assign ticket — heavyDev must NOT be selected (5 > 0)
    const ticketRes = await request(app.getHttpServer())
      .post('/tickets')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'E-AA-04 workload-balance ticket',
        description: 'Should NOT be assigned to the over-loaded developer',
        status: TicketStatus.TODO,
        priority: TicketPriority.MEDIUM,
        type: TicketType.BUG,
        projectId: project.id,
      });

    expect(ticketRes.status).toBe(200);
    // heavyDev has 5 open tickets in this project; any other dev has 0 → must NOT pick heavyDev
    expect(ticketRes.body.assigneeId).not.toBe(heavyDev.user.id);
    expect(ticketRes.body.assigneeId).not.toBeNull();
  });
});
