import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ClassSerializerInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { AllExceptionsFilter } from '../src/common/filters/all-exceptions.filter';
import { StorageService } from '../src/storage/storage.service';
import {
  setSeedApp,
  createAdminUser,
  createProject,
  createTicket,
} from './SeedHelpers';
import { MAX_FILE_SIZE } from '../src/attachments/attachments.service';

/**
 * Stub StorageService — the real AWS SDK client uses ESM dynamic imports that
 * fail inside Jest's CJS VM sandbox.  Phase 18 (MinIO – Attachments) covers the
 * real storage round-trip; here we only test the HTTP/service/DB layer.
 */
const mockStorageService = {
  onModuleInit: jest.fn().mockResolvedValue(undefined),
  upload: jest.fn().mockResolvedValue(undefined),
  delete: jest.fn().mockResolvedValue(undefined),
  getPresignedUrl: jest
    .fn()
    .mockResolvedValue('https://mock.example.com/presigned'),
};

// ── PNG 1×1 pixel – valid magic bytes + minimal IHDR so the service is happy ─
// Full minimal PNG (67 bytes)
const MINIMAL_PNG = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a' +
    '49444154789c6260000000020001e221bc330000000049454e44ae426082',
  'hex',
);

// ── Text content – no magic-bytes check for text/plain ───────────────────────
const TEXT_CONTENT = Buffer.from('Hello from IssueFlow e2e test\n');

describe('Attachments E2E – Phase 08', () => {
  let app: INestApplication;
  let adminToken: string;
  let ticketId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(StorageService)
      .useValue(mockStorageService)
      .compile();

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
    const ticket = await createTicket(adminToken, project.id);
    ticketId = ticket.id;
  });

  afterAll(async () => {
    await app.close();
  });

  // ── E-ATT-01: Upload valid PNG ──────────────────────────────────────────
  it('E-ATT-01: upload valid PNG returns 200 with attachment metadata', async () => {
    const res = await request(app.getHttpServer())
      .post(`/tickets/${ticketId}/attachments`)
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('file', MINIMAL_PNG, {
        filename: 'test.png',
        contentType: 'image/png',
      });

    expect(res.status).toBe(200);
    expect(res.body.id).toBeDefined();
    expect(res.body.filename).toBe('test.png');
    expect(res.body.contentType).toBe('image/png');
    expect(res.body.ticketId).toBe(ticketId);
    expect(res.body.downloadUrl).toBeDefined();
  });

  // ── E-ATT-02: Upload > 10 MB returns 400 ──────────────────────────────────
  it('E-ATT-02: upload file exceeding 10 MB returns 400', async () => {
    const oversized = Buffer.alloc(MAX_FILE_SIZE + 1);

    const res = await request(app.getHttpServer())
      .post(`/tickets/${ticketId}/attachments`)
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('file', oversized, {
        filename: 'big.bin',
        contentType: 'image/png',
      });

    // Multer signals LIMIT_FILE_SIZE as 400 via AllExceptionsFilter; some
    // HTTP-layer implementations return 413 before multer processes the body.
    // Both codes indicate "file too large" and are acceptable here.
    expect([400, 413]).toContain(res.status);
  });

  // ── E-ATT-03: Upload disallowed file type returns 400 ─────────────────────
  it('E-ATT-03: upload disallowed MIME type (.exe) returns 400', async () => {
    const exeBuf = Buffer.from([0x4d, 0x5a, 0x90, 0x00]); // MZ header

    const res = await request(app.getHttpServer())
      .post(`/tickets/${ticketId}/attachments`)
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('file', exeBuf, {
        filename: 'malware.exe',
        contentType: 'application/octet-stream',
      });

    expect(res.status).toBe(400);
  });

  // ── E-ATT-04: Upload to non-existent ticket returns 404 ───────────────────
  it('E-ATT-04: upload to non-existent ticket returns 404', async () => {
    const missingTicketId = '00000000-0000-4000-8000-000000000099';

    const res = await request(app.getHttpServer())
      .post(`/tickets/${missingTicketId}/attachments`)
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('file', MINIMAL_PNG, {
        filename: 'test.png',
        contentType: 'image/png',
      });

    expect(res.status).toBe(404);
  });

  // ── E-ATT-05: Delete attachment ────────────────────────────────────────────
  it('E-ATT-05: delete uploaded attachment returns 200', async () => {
    // First upload
    const uploadRes = await request(app.getHttpServer())
      .post(`/tickets/${ticketId}/attachments`)
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('file', TEXT_CONTENT, {
        filename: 'delete-me.txt',
        contentType: 'text/plain',
      });

    expect(uploadRes.status).toBe(200);
    const attId = uploadRes.body.id as string;

    // Then delete
    const delRes = await request(app.getHttpServer())
      .delete(`/tickets/${ticketId}/attachments/${attId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(delRes.status).toBe(200);
  });

  // ── E-ATT-06: Delete non-existent attachment returns 404 ──────────────────
  it('E-ATT-06: delete non-existent attachment returns 404', async () => {
    const missingAttId = '00000000-0000-4000-8000-000000000098';

    const res = await request(app.getHttpServer())
      .delete(`/tickets/${ticketId}/attachments/${missingAttId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(404);
  });
});
