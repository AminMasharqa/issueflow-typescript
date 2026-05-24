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
import {
  TicketPriority,
  TicketStatus,
  TicketType,
} from '../src/entities/ticket.entity';

describe('Export & Import E2E – Phase 09', () => {
  let app: INestApplication;
  let adminToken: string;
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

    const project = await createProject(adminToken);
    projectId = project.id;

    // Seed two tickets for export tests
    await createTicket(adminToken, projectId, {
      title: 'Export Ticket A',
      status: TicketStatus.TODO,
      priority: TicketPriority.MEDIUM,
      type: TicketType.BUG,
    });
    await createTicket(adminToken, projectId, {
      title: 'Export Ticket B',
      status: TicketStatus.TODO,
      priority: TicketPriority.HIGH,
      type: TicketType.FEATURE,
    });
  });

  afterAll(async () => {
    await app.close();
  });

  // ── E-EXP-01: Export tickets for a project returns CSV ─────────────────────

  it('E-EXP-01: export returns Content-Type text/csv with header and data rows', async () => {
    const res = await request(app.getHttpServer())
      .get(`/tickets/export?projectId=${projectId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/csv/);

    const lines = (res.text as string).trim().split('\n');
    expect(lines.length).toBeGreaterThanOrEqual(3); // header + at least 2 seeded tickets

    const header = lines[0];
    expect(header).toContain('id');
    expect(header).toContain('title');
    expect(header).toContain('status');
    expect(header).toContain('priority');
  });

  // ── E-EXP-02: Export with no tickets returns header-only CSV ────────────────

  it('E-EXP-02: export for an empty project returns only the header row', async () => {
    const emptyProject = await createProject(adminToken);

    const res = await request(app.getHttpServer())
      .get(`/tickets/export?projectId=${emptyProject.id}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/csv/);

    const lines = (res.text as string).trim().split('\n');
    expect(lines.length).toBe(1); // header row only
    expect(lines[0]).toContain('title');
  });

  // ── E-EXP-03: Export without projectId returns 400 ─────────────────────────

  it('E-EXP-03: export without projectId query parameter returns 400', async () => {
    const res = await request(app.getHttpServer())
      .get('/tickets/export')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(400);
  });

  // ── E-IMP-01: Import valid CSV creates tickets and returns summary ──────────

  it('E-IMP-01: import valid CSV creates tickets and returns { created, failed, errors }', async () => {
    const importProject = await createProject(adminToken);
    const csvContent =
      'title,description,status,priority,type,assigneeId\n' +
      'Imported Ticket 1,First import,TODO,MEDIUM,BUG,\n' +
      'Imported Ticket 2,Second import,,HIGH,FEATURE,\n';

    const res = await request(app.getHttpServer())
      .post('/tickets/import')
      .set('Authorization', `Bearer ${adminToken}`)
      .field('projectId', importProject.id)
      .attach('file', Buffer.from(csvContent), {
        filename: 'tickets.csv',
        contentType: 'text/csv',
      });

    expect(res.status).toBe(200);
    expect(res.body.created).toBe(2);
    expect(res.body.failed).toBe(0);
    expect(res.body.errors).toHaveLength(0);
  });

  // ── E-IMP-02: Import CSV with some invalid rows returns partial success ──────

  it('E-IMP-02: import CSV with some invalid rows returns partial success', async () => {
    const importProject = await createProject(adminToken);
    // Second row has INVALID_STATUS — PostgreSQL rejects the enum value
    const csvContent =
      'title,description,status,priority,type,assigneeId\n' +
      'Valid Ticket,Desc,TODO,MEDIUM,BUG,\n' +
      'Bad Ticket,Desc,INVALID_STATUS,MEDIUM,BUG,\n';

    const res = await request(app.getHttpServer())
      .post('/tickets/import')
      .set('Authorization', `Bearer ${adminToken}`)
      .field('projectId', importProject.id)
      .attach('file', Buffer.from(csvContent), {
        filename: 'tickets.csv',
        contentType: 'text/csv',
      });

    expect(res.status).toBe(200);
    expect(res.body.created).toBe(1);
    expect(res.body.failed).toBe(1);
    expect(res.body.errors).toHaveLength(1);
  });

  // ── E-IMP-03: Import non-CSV file returns 400 ──────────────────────────────

  it('E-IMP-03: import with non-CSV content type (application/json) returns 400', async () => {
    const importProject = await createProject(adminToken);

    const res = await request(app.getHttpServer())
      .post('/tickets/import')
      .set('Authorization', `Bearer ${adminToken}`)
      .field('projectId', importProject.id)
      .attach('file', Buffer.from('{"not":"csv"}'), {
        filename: 'data.json',
        contentType: 'application/json',
      });

    expect(res.status).toBe(400);
  });

  // ── E-IMP-04: Import without projectId form field returns 400 ───────────────

  it('E-IMP-04: import without projectId form field returns 400', async () => {
    const csvContent =
      'title,description,status,priority,type,assigneeId\n' +
      'Some Ticket,Desc,TODO,MEDIUM,BUG,\n';

    const res = await request(app.getHttpServer())
      .post('/tickets/import')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('file', Buffer.from(csvContent), {
        filename: 'tickets.csv',
        contentType: 'text/csv',
      });

    expect(res.status).toBe(400);
  });

  // ── E-IMP-05: Round-trip: export then re-import ─────────────────────────────

  it('E-IMP-05: exported CSV can be re-imported into a new project (round-trip)', async () => {
    // Export from the seeded project
    const exportRes = await request(app.getHttpServer())
      .get(`/tickets/export?projectId=${projectId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(exportRes.status).toBe(200);

    const csvText = exportRes.text as string;
    const originalTicketCount = csvText.trim().split('\n').length - 1; // minus header

    // Import the exported CSV into a fresh project
    const freshProject = await createProject(adminToken);
    const importRes = await request(app.getHttpServer())
      .post('/tickets/import')
      .set('Authorization', `Bearer ${adminToken}`)
      .field('projectId', freshProject.id)
      .attach('file', Buffer.from(csvText), {
        filename: 'export.csv',
        contentType: 'text/csv',
      });

    expect(importRes.status).toBe(200);
    expect(importRes.body.created).toBe(originalTicketCount);
    expect(importRes.body.failed).toBe(0);

    // Verify the correct number of tickets now exist in the new project
    const ticketsRes = await request(app.getHttpServer())
      .get(`/tickets?projectId=${freshProject.id}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(ticketsRes.status).toBe(200);
    expect((ticketsRes.body as any[]).length).toBe(originalTicketCount);
  });
});
