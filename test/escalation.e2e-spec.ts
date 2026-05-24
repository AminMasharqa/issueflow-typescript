import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ClassSerializerInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { AllExceptionsFilter } from '../src/common/filters/all-exceptions.filter';
import { EscalationService } from '../src/scheduler/escalation.service';
import {
  setSeedApp,
  createAdminUser,
  createProject,
  createTicket,
} from './SeedHelpers';
import { TicketPriority } from '../src/entities/ticket.entity';

/** A dueDate well in the past so the escalation query always picks these tickets up. */
const PAST_DUE = '2020-01-01T00:00:00.000Z';

describe('Auto-Escalation E2E – Phase 12', () => {
  let app: INestApplication;
  let adminToken: string;
  let escalationService: EscalationService;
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

    escalationService = app.get(EscalationService);

    const admin = await createAdminUser();
    adminToken = admin.token;

    const project = await createProject(adminToken);
    projectId = project.id;
  });

  afterAll(async () => {
    await app.close();
  });

  // ── E-ESC-01 ─────────────────────────────────────────────────────────────
  it('E-ESC-01: after scheduler runs, overdue LOW ticket priority is MEDIUM', async () => {
    const ticket = await createTicket(adminToken, projectId, {
      priority: TicketPriority.LOW,
      dueDate: PAST_DUE,
    });

    await escalationService.escalateOverdueTickets();

    const res = await request(app.getHttpServer())
      .get(`/tickets/${ticket.id}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.priority).toBe(TicketPriority.MEDIUM);
  });

  // ── E-ESC-02 ─────────────────────────────────────────────────────────────
  it('E-ESC-02: GET /tickets/:id exposes isOverdue: true on escalated CRITICAL ticket', async () => {
    const ticket = await createTicket(adminToken, projectId, {
      priority: TicketPriority.CRITICAL,
      dueDate: PAST_DUE,
    });

    // Pre-condition: isOverdue should be false before escalation
    const before = await request(app.getHttpServer())
      .get(`/tickets/${ticket.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(before.body.isOverdue).toBe(false);

    await escalationService.escalateOverdueTickets();

    const after = await request(app.getHttpServer())
      .get(`/tickets/${ticket.id}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(after.status).toBe(200);
    expect(after.body.isOverdue).toBe(true);
    expect(after.body.priority).toBe(TicketPriority.CRITICAL);
  });

  // ── E-ESC-03 ─────────────────────────────────────────────────────────────
  it('E-ESC-03: manual PATCH priority clears isOverdue flag', async () => {
    // Start with HIGH so escalation promotes it to CRITICAL + isOverdue=true
    const ticket = await createTicket(adminToken, projectId, {
      priority: TicketPriority.HIGH,
      dueDate: PAST_DUE,
    });

    await escalationService.escalateOverdueTickets();

    const afterEscalation = await request(app.getHttpServer())
      .get(`/tickets/${ticket.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(afterEscalation.body.priority).toBe(TicketPriority.CRITICAL);
    expect(afterEscalation.body.isOverdue).toBe(true);

    // Manually PATCH priority — this must reset isOverdue to false
    const patchRes = await request(app.getHttpServer())
      .patch(`/tickets/${ticket.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ priority: TicketPriority.LOW });

    expect(patchRes.status).toBe(200);

    const afterPatch = await request(app.getHttpServer())
      .get(`/tickets/${ticket.id}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(afterPatch.status).toBe(200);
    expect(afterPatch.body.isOverdue).toBe(false);
    expect(afterPatch.body.priority).toBe(TicketPriority.LOW);
  });

  // ── E-ESC-04 ─────────────────────────────────────────────────────────────
  it('E-ESC-04: audit log records escalation event with actor=SYSTEM', async () => {
    const ticket = await createTicket(adminToken, projectId, {
      priority: TicketPriority.MEDIUM,
      dueDate: PAST_DUE,
    });

    await escalationService.escalateOverdueTickets();

    const auditRes = await request(app.getHttpServer())
      .get(`/audit-logs?entityId=${ticket.id}&action=ESCALATE_PRIORITY`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(auditRes.status).toBe(200);
    expect(Array.isArray(auditRes.body)).toBe(true);

    const escalationEntry = (auditRes.body as any[]).find(
      (e) => e.entityId === ticket.id && e.action === 'ESCALATE_PRIORITY',
    );
    expect(escalationEntry).toBeDefined();
    expect(escalationEntry.actor).toBe('SYSTEM');
    expect(escalationEntry.performedBy).toBeNull();
  });
});
