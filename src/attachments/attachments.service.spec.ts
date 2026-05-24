import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { AttachmentsService, MAX_FILE_SIZE } from './attachments.service';
import { Attachment } from '../entities/attachment.entity';
import {
  Ticket,
  TicketPriority,
  TicketStatus,
  TicketType,
} from '../entities/ticket.entity';
import { AuditLogService } from '../audit-log/audit-log.service';
import { StorageService } from '../storage/storage.service';

// ── Minimal magic-bytes buffers for each allowed MIME type ──────────────────

/** 8-byte PNG signature */
const PNG_BUFFER = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);

/** JFIF JPEG header */
const JPEG_BUFFER = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00,
]);

/** %PDF-1.4 */
const PDF_BUFFER = Buffer.from([
  0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34,
]);

const TEXT_BUFFER = Buffer.from('Hello, world!');

// ── Factory helpers ──────────────────────────────────────────────────────────

function makeFile(
  mimetype: string,
  buffer: Buffer,
  overrides: Partial<Express.Multer.File> = {},
): Express.Multer.File {
  return {
    fieldname: 'file',
    originalname: `test.${mimetype.split('/')[1]}`,
    encoding: '7bit',
    mimetype,
    buffer,
    size: buffer.length,
    stream: null as any,
    destination: '',
    filename: '',
    path: '',
    ...overrides,
  } as Express.Multer.File;
}

function makeTicket(overrides: Partial<Ticket> = {}): Ticket {
  return {
    id: 'ticket-1',
    title: 'Test',
    description: null,
    status: TicketStatus.TODO,
    priority: TicketPriority.MEDIUM,
    type: TicketType.BUG,
    projectId: 'project-1',
    assigneeId: null,
    dueDate: null,
    isOverdue: false,
    deletedAt: null,
    createdAt: new Date(),
    project: null,
    assignee: null,
    ...overrides,
  } as Ticket;
}

function makeAttachment(overrides: Partial<Attachment> = {}): Attachment {
  return {
    id: 'att-1',
    ticketId: 'ticket-1',
    filename: 'test.png',
    contentType: 'image/png',
    sizeBytes: 100,
    s3Key: 'attachments/uuid-test.png',
    uploadedAt: new Date(),
    ...overrides,
  } as unknown as Attachment;
}

// ── Test suite ───────────────────────────────────────────────────────────────

describe('AttachmentsService – Phase 08', () => {
  let service: AttachmentsService;
  let attachmentsRepo: {
    create: jest.Mock;
    save: jest.Mock;
    findOne: jest.Mock;
    find: jest.Mock;
    remove: jest.Mock;
  };
  let ticketsRepo: { findOne: jest.Mock };
  let storageService: {
    upload: jest.Mock;
    getPresignedUrl: jest.Mock;
    delete: jest.Mock;
  };
  let auditLog: { log: jest.Mock };

  beforeEach(async () => {
    attachmentsRepo = {
      create: jest.fn(),
      save: jest.fn(),
      findOne: jest.fn(),
      find: jest.fn(),
      remove: jest.fn(),
    };
    ticketsRepo = { findOne: jest.fn() };
    storageService = {
      upload: jest.fn().mockResolvedValue(undefined),
      getPresignedUrl: jest
        .fn()
        .mockResolvedValue('https://example.com/presigned'),
      delete: jest.fn().mockResolvedValue(undefined),
    };
    auditLog = { log: jest.fn().mockResolvedValue(undefined) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AttachmentsService,
        { provide: getRepositoryToken(Attachment), useValue: attachmentsRepo },
        { provide: getRepositoryToken(Ticket), useValue: ticketsRepo },
        { provide: StorageService, useValue: storageService },
        { provide: AuditLogService, useValue: auditLog },
      ],
    }).compile();

    service = module.get<AttachmentsService>(AttachmentsService);
  });

  // Helper: seed a valid ticket so ticket-existence check passes
  function seedTicket() {
    ticketsRepo.findOne.mockResolvedValue(makeTicket());
  }

  // Helper: seed the repo to return a saved attachment
  function seedSave(att: Attachment) {
    attachmentsRepo.create.mockReturnValue(att);
    attachmentsRepo.save.mockResolvedValue(att);
  }

  // ── U-ATT-01: upload() accepts image/png ─────────────────────────────────
  it('U-ATT-01: create() accepts image/png', async () => {
    seedTicket();
    const att = makeAttachment({ contentType: 'image/png' });
    seedSave(att);

    const file = makeFile('image/png', PNG_BUFFER);
    const result = await service.create('ticket-1', file, 'admin-1');

    expect(result.contentType).toBe('image/png');
    expect(storageService.upload).toHaveBeenCalled();
    expect(attachmentsRepo.save).toHaveBeenCalled();
  });

  // ── U-ATT-02: upload() accepts image/jpeg ────────────────────────────────
  it('U-ATT-02: create() accepts image/jpeg', async () => {
    seedTicket();
    const att = makeAttachment({
      contentType: 'image/jpeg',
      filename: 'test.jpeg',
    });
    seedSave(att);

    const file = makeFile('image/jpeg', JPEG_BUFFER, {
      originalname: 'test.jpeg',
    });
    const result = await service.create('ticket-1', file, 'admin-1');

    expect(result.contentType).toBe('image/jpeg');
    expect(storageService.upload).toHaveBeenCalled();
  });

  // ── U-ATT-03: upload() accepts application/pdf ───────────────────────────
  it('U-ATT-03: create() accepts application/pdf', async () => {
    seedTicket();
    const att = makeAttachment({
      contentType: 'application/pdf',
      filename: 'test.pdf',
    });
    seedSave(att);

    const file = makeFile('application/pdf', PDF_BUFFER, {
      originalname: 'test.pdf',
    });
    const result = await service.create('ticket-1', file, 'admin-1');

    expect(result.contentType).toBe('application/pdf');
    expect(storageService.upload).toHaveBeenCalled();
  });

  // ── U-ATT-04: upload() accepts text/plain ────────────────────────────────
  it('U-ATT-04: create() accepts text/plain', async () => {
    seedTicket();
    const att = makeAttachment({
      contentType: 'text/plain',
      filename: 'test.txt',
    });
    seedSave(att);

    const file = makeFile('text/plain', TEXT_BUFFER, {
      originalname: 'test.txt',
    });
    const result = await service.create('ticket-1', file, 'admin-1');

    expect(result.contentType).toBe('text/plain');
    expect(storageService.upload).toHaveBeenCalled();
  });

  // ── U-ATT-05: upload() rejects application/zip ───────────────────────────
  it('U-ATT-05: create() rejects application/zip with BadRequestException', async () => {
    seedTicket();
    const zipBuffer = Buffer.from([0x50, 0x4b, 0x03, 0x04]); // ZIP magic bytes
    const file = makeFile('application/zip', zipBuffer, {
      originalname: 'archive.zip',
    });

    await expect(service.create('ticket-1', file)).rejects.toThrow(
      BadRequestException,
    );
    expect(storageService.upload).not.toHaveBeenCalled();
  });

  // ── U-ATT-06: upload() rejects file > 10 MB ─────────────────────────────
  it('U-ATT-06: create() rejects file larger than 10 MB with BadRequestException', async () => {
    seedTicket();
    const oversizeBuffer = Buffer.alloc(MAX_FILE_SIZE + 100);
    // Put PNG magic bytes at the start so MIME check passes — only size check should trigger
    PNG_BUFFER.copy(oversizeBuffer);
    const file = makeFile('image/png', oversizeBuffer, {
      size: MAX_FILE_SIZE + 100,
    });

    await expect(service.create('ticket-1', file)).rejects.toThrow(
      BadRequestException,
    );
    expect(storageService.upload).not.toHaveBeenCalled();
  });

  // ── U-ATT-07: upload() rejects file of exactly 10 MB + 1 byte ───────────
  it('U-ATT-07: create() rejects a file of exactly MAX_FILE_SIZE + 1 byte', async () => {
    seedTicket();
    const oversizeBuffer = Buffer.alloc(MAX_FILE_SIZE + 1);
    PNG_BUFFER.copy(oversizeBuffer);
    const file = makeFile('image/png', oversizeBuffer, {
      size: MAX_FILE_SIZE + 1,
    });

    await expect(service.create('ticket-1', file)).rejects.toThrow(
      BadRequestException,
    );
    expect(storageService.upload).not.toHaveBeenCalled();
  });

  // ── U-ATT-08: file of exactly 10 MB is accepted ─────────────────────────
  it('U-ATT-08: create() accepts a file of exactly MAX_FILE_SIZE (10 MiB)', async () => {
    seedTicket();
    const exactBuffer = Buffer.alloc(MAX_FILE_SIZE);
    PNG_BUFFER.copy(exactBuffer);
    const att = makeAttachment({ sizeBytes: MAX_FILE_SIZE });
    seedSave(att);

    const file = makeFile('image/png', exactBuffer, { size: MAX_FILE_SIZE });
    const result = await service.create('ticket-1', file, 'admin-1');

    expect(result.sizeBytes).toBe(MAX_FILE_SIZE);
    expect(storageService.upload).toHaveBeenCalled();
  });

  // ── U-ATT-09: delete() removes the attachment record ────────────────────
  it('U-ATT-09: remove() deletes the attachment record from repo and storage', async () => {
    const att = makeAttachment({ s3Key: 'attachments/uuid-test.png' });
    attachmentsRepo.findOne.mockResolvedValue(att);
    attachmentsRepo.remove.mockResolvedValue(att);

    await service.remove('att-1', 'admin-1');

    expect(storageService.delete).toHaveBeenCalledWith(att.s3Key);
    expect(attachmentsRepo.remove).toHaveBeenCalledWith(att);
    expect(auditLog.log).toHaveBeenCalledWith(
      'admin-1',
      'DELETE_ATTACHMENT',
      'ATTACHMENT',
      'att-1',
      expect.objectContaining({
        ticketId: att.ticketId,
        filename: att.filename,
      }),
    );
  });

  // ── Extra: remove() throws NotFoundException for missing attachment ───────
  it('remove() throws NotFoundException when attachment does not exist', async () => {
    attachmentsRepo.findOne.mockResolvedValue(null);

    await expect(service.remove('missing-att')).rejects.toThrow(
      NotFoundException,
    );
    expect(storageService.delete).not.toHaveBeenCalled();
  });
});
