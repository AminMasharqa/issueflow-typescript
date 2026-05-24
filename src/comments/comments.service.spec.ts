import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { CommentsService } from './comments.service';
import { Comment } from '../entities/comment.entity';
import {
  Ticket,
  TicketStatus,
  TicketPriority,
  TicketType,
} from '../entities/ticket.entity';
import { AuditLogService } from '../audit-log/audit-log.service';
import { MentionsService } from '../mentions/mentions.service';

const makeComment = (overrides: Partial<Comment> = {}): Comment =>
  ({
    id: 'comment-1',
    ticketId: 'ticket-1',
    authorId: 'user-1',
    content: 'Hello @alice',
    createdAt: new Date('2024-01-01T10:00:00Z'),
    updatedAt: new Date('2024-01-01T10:00:00Z'),
    ticket: null,
    author: null,
    ...overrides,
  }) as Comment;

const makeTicket = (): Ticket =>
  ({
    id: 'ticket-1',
    title: 'Test Ticket',
    status: TicketStatus.TODO,
    priority: TicketPriority.MEDIUM,
    type: TicketType.BUG,
    projectId: 'project-1',
    deletedAt: null,
    createdAt: new Date(),
  }) as Ticket;

describe('CommentsService', () => {
  let service: CommentsService;
  let commentsRepo: any;
  let ticketsRepo: any;
  let mentionsService: any;
  let auditLogService: any;
  let mockManager: any;

  beforeEach(async () => {
    mockManager = {
      query: jest.fn().mockResolvedValue([{ locked: true }]),
      findOne: jest.fn(),
      save: jest.fn().mockImplementation(async (e: any) => e),
    };

    const mockCommentsRepo = {
      create: jest.fn(),
      save: jest.fn(),
      findOne: jest.fn(),
      find: jest.fn(),
      remove: jest.fn(),
    };
    const mockTicketsRepo = {
      findOne: jest.fn(),
    };
    const mockDataSource = {
      transaction: jest
        .fn()
        .mockImplementation(async (cb: (m: any) => any) => cb(mockManager)),
    };
    const mockMentions = {
      extractUsernames: jest.fn().mockReturnValue([]),
      resolveUsers: jest.fn().mockResolvedValue([]),
      createMentions: jest.fn().mockResolvedValue(undefined),
      getMentionedUsers: jest.fn().mockResolvedValue([]),
      syncMentions: jest.fn().mockResolvedValue([]),
    };
    const mockAudit = { log: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CommentsService,
        { provide: getRepositoryToken(Comment), useValue: mockCommentsRepo },
        { provide: getRepositoryToken(Ticket), useValue: mockTicketsRepo },
        { provide: DataSource, useValue: mockDataSource },
        { provide: MentionsService, useValue: mockMentions },
        { provide: AuditLogService, useValue: mockAudit },
      ],
    }).compile();

    service = module.get<CommentsService>(CommentsService);
    commentsRepo = mockCommentsRepo;
    ticketsRepo = mockTicketsRepo;
    mentionsService = mockMentions;
    auditLogService = mockAudit;
  });

  // ─── U-COMM-01: create() links comment to ticket and authorId ──────────────

  describe('U-COMM-01: create() links comment to ticket and authorId', () => {
    it('returns a comment with the correct ticketId and authorId', async () => {
      const saved = makeComment({
        id: 'new-c',
        ticketId: 'ticket-1',
        authorId: 'user-1',
      });
      ticketsRepo.findOne.mockResolvedValue(makeTicket());
      commentsRepo.create.mockReturnValue(saved);
      commentsRepo.save.mockResolvedValue(saved);

      const result = await service.create(
        'ticket-1',
        { content: 'Hey @alice', authorId: 'user-1' },
        'admin',
      );

      expect(result.ticketId).toBe('ticket-1');
      expect(result.authorId).toBe('user-1');
      expect(result.id).toBe('new-c');
      expect(mentionsService.createMentions).toHaveBeenCalled();
      expect(auditLogService.log).toHaveBeenCalledWith(
        'admin',
        'CREATE_COMMENT',
        'COMMENT',
        'new-c',
        expect.any(Object),
      );
    });
  });

  // ─── U-COMM-02: create() throws NotFoundException if ticketId is invalid ───

  describe('U-COMM-02: create() throws NotFoundException if ticketId is invalid', () => {
    it('throws NotFoundException when the ticket does not exist', async () => {
      ticketsRepo.findOne.mockResolvedValue(null);

      await expect(
        service.create(
          '00000000-0000-4000-8000-000000000099',
          { content: 'Ghost comment', authorId: 'user-1' },
          'admin',
        ),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ─── U-COMM-03: update() replaces comment content ──────────────────────────

  describe('U-COMM-03: update() replaces comment content', () => {
    it('updates content and logs audit entry', async () => {
      const comment = makeComment();
      mockManager.findOne.mockResolvedValue(comment);

      const result = await service.update(
        'comment-1',
        { content: 'New content' },
        'admin',
      );

      expect(result.content).toBe('New content');
      expect(auditLogService.log).toHaveBeenCalledWith(
        'admin',
        'UPDATE_COMMENT',
        'COMMENT',
        'comment-1',
        expect.any(Object),
      );
    });

    it('throws ConflictException when advisory lock cannot be acquired', async () => {
      mockManager.query.mockResolvedValue([{ locked: false }]);

      await expect(
        service.update('comment-1', { content: 'X' }, 'admin'),
      ).rejects.toThrow(ConflictException);
    });

    it('throws NotFoundException when comment does not exist', async () => {
      mockManager.findOne.mockResolvedValue(null);

      await expect(
        service.update('nonexistent', { content: 'X' }, 'admin'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ─── U-COMM-04: update() re-evaluates @mention list on content change ──────

  describe('U-COMM-04: update() re-evaluates @mention list on content change', () => {
    it('calls syncMentions with the new content', async () => {
      const comment = makeComment();
      mockManager.findOne.mockResolvedValue(comment);

      await service.update(
        'comment-1',
        { content: '@bob new mention' },
        'admin',
      );

      expect(mentionsService.syncMentions).toHaveBeenCalledWith(
        'comment-1',
        '@bob new mention',
      );
    });
  });

  // ─── U-COMM-05: delete() removes comment ───────────────────────────────────

  describe('U-COMM-05: delete() removes comment (hard delete)', () => {
    it('calls repo.remove and logs audit', async () => {
      const comment = makeComment();
      commentsRepo.findOne.mockResolvedValue(comment);
      commentsRepo.remove.mockResolvedValue(undefined);

      await service.remove('comment-1', 'admin');

      expect(commentsRepo.remove).toHaveBeenCalledWith(comment);
      expect(auditLogService.log).toHaveBeenCalledWith(
        'admin',
        'DELETE_COMMENT',
        'COMMENT',
        'comment-1',
        expect.any(Object),
      );
    });

    it('throws NotFoundException when comment to delete does not exist', async () => {
      commentsRepo.findOne.mockResolvedValue(null);

      await expect(service.remove('nonexistent', 'admin')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ─── U-COMM-06: findByTicket() returns newest-first order ──────────────────

  describe('U-COMM-06: findByTicket() returns newest-first (DESC) order', () => {
    it('calls repo.find with order: { createdAt: DESC }', async () => {
      const older = makeComment({
        id: 'c-old',
        createdAt: new Date('2024-01-01T08:00:00Z'),
        updatedAt: new Date('2024-01-01T08:00:00Z'),
      });
      const newer = makeComment({
        id: 'c-new',
        createdAt: new Date('2024-01-01T12:00:00Z'),
        updatedAt: new Date('2024-01-01T12:00:00Z'),
      });
      // Repo returns them already ordered DESC (newest first)
      commentsRepo.find.mockResolvedValue([newer, older]);

      const results = await service.findByTicket('ticket-1');

      expect(commentsRepo.find).toHaveBeenCalledWith(
        expect.objectContaining({
          order: { createdAt: 'DESC' },
        }),
      );
      expect(results[0].id).toBe('c-new');
      expect(results[1].id).toBe('c-old');
    });

    it('always includes mentionedUsers array in each response (even when empty)', async () => {
      commentsRepo.find.mockResolvedValue([makeComment()]);
      mentionsService.getMentionedUsers.mockResolvedValue([]);

      const results = await service.findByTicket('ticket-1');

      expect(Array.isArray(results[0].mentionedUsers)).toBe(true);
    });
  });
});
