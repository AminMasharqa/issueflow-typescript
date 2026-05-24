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

describe('Auth Guard Sweep E2E – Phase 16', () => {
  let app: INestApplication;
  let userId: string;
  let projectId: string;
  let ticketId: string;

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
    app.useGlobalInterceptors(new ClassSerializerInterceptor(app.get(Reflector)));
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();

    setSeedApp(app);

    // Seed real IDs so parameterised routes hit the auth guard, not a 404
    const admin = await createAdminUser();
    userId = admin.user.id;
    const project = await createProject(admin.token);
    projectId = project.id;
    const ticket = await createTicket(admin.token, projectId);
    ticketId = ticket.id;
  });

  afterAll(async () => {
    await app.close();
  });

  // Helper — fires a request with NO Authorization header and asserts 401
  async function expectUnauthorized(method: string, path: string): Promise<void> {
    let req = request(app.getHttpServer())[method.toLowerCase()](path);

    // POST /tickets/import needs a multipart body so body-parser doesn't
    // short-circuit before the guard runs
    if (method === 'POST' && path.includes('/import')) {
      req = req.attach('file', Buffer.from(''), 'test.csv');
    }

    const res = await req;
    expect(res.status).toBe(401);
  }

  // Route table: [id, method, path]
  const routes: [string, string, string][] = [
    ['E-AUTH-GUARD-01', 'GET',    '/users'],
    ['E-AUTH-GUARD-02', 'POST',   '/users'],
    ['E-AUTH-GUARD-03', 'GET',    `/users/${'{userId}'}`],
    ['E-AUTH-GUARD-04', 'POST',   `/users/update/${'{userId}'}`],
    ['E-AUTH-GUARD-05', 'DELETE', `/users/${'{userId}'}`],
    ['E-AUTH-GUARD-06', 'GET',    '/projects'],
    ['E-AUTH-GUARD-07', 'POST',   '/projects'],
    ['E-AUTH-GUARD-08', 'GET',    `/projects/${'{projectId}'}`],
    ['E-AUTH-GUARD-09', 'PATCH',  `/projects/${'{projectId}'}`],
    ['E-AUTH-GUARD-10', 'DELETE', `/projects/${'{projectId}'}`],
    ['E-AUTH-GUARD-11', 'GET',    '/tickets'],
    ['E-AUTH-GUARD-12', 'POST',   '/tickets'],
    ['E-AUTH-GUARD-13', 'GET',    `/tickets/${'{ticketId}'}`],
    ['E-AUTH-GUARD-14', 'PATCH',  `/tickets/${'{ticketId}'}`],
    ['E-AUTH-GUARD-15', 'DELETE', `/tickets/${'{ticketId}'}`],
    ['E-AUTH-GUARD-16', 'GET',    `/tickets/${'{ticketId}'}/comments`],
    ['E-AUTH-GUARD-17', 'POST',   `/tickets/${'{ticketId}'}/comments`],
    ['E-AUTH-GUARD-18', 'GET',    '/audit-logs'],
    ['E-AUTH-GUARD-19', 'GET',    `/tickets/${'{ticketId}'}/dependencies`],
    ['E-AUTH-GUARD-20', 'POST',   `/tickets/${'{ticketId}'}/dependencies`],
    ['E-AUTH-GUARD-21', 'POST',   `/tickets/${'{ticketId}'}/attachments`],
    ['E-AUTH-GUARD-22', 'GET',    '/tickets/export'],
    ['E-AUTH-GUARD-23', 'POST',   '/tickets/import'],
    ['E-AUTH-GUARD-24', 'GET',    '/tickets/deleted'],
    ['E-AUTH-GUARD-25', 'GET',    '/projects/deleted'],
    ['E-AUTH-GUARD-26', 'GET',    `/users/${'{userId}'}/mentions`],
    ['E-AUTH-GUARD-27', 'GET',    `/projects/${'{projectId}'}/workload`],
    ['E-AUTH-GUARD-28', 'GET',    '/auth/me'],
  ];

  it.each(routes)(
    '%s: %s %s → 401 without token',
    async (id, method, pathTemplate) => {
      // Substitute real seeded IDs into path placeholders
      const path = pathTemplate
        .replace('{userId}', userId)
        .replace('{projectId}', projectId)
        .replace('{ticketId}', ticketId);

      await expectUnauthorized(method, path);
    },
  );
});
