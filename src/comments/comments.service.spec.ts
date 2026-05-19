import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { CommentsService } from './comments.service';
import { Comment } from '../entities/comment.entity';
import { AuditLogService } from '../audit-log/audit-log.service';
import { MentionsService } from '../mentions/mentions.service';

const makeComment = (overrides: Partial<Comment> = {}): Comment =>
  ({
    id: 'comment-1',
    ticketId: 'ticket-1',
    authorId: 'user-1',
    content: 'Hello @alice',
    createdAt: new Date(),
    updatedAt: new Date(),
    ticket: null,
    author: null,
    ...overrides,
  }) as Comment;

describe('CommentsService', () => {
  let service: CommentsService;
  let commentsRepo: any;
  let mentionsService: any;
  let auditLogService: any;
  let mockManager: any;

  beforeEach(async () => {
    mockManager = {
      query: jest.fn().mockResolvedValue([{ locked: true }]),
      findOne: jest.fn(),
      save: jest.fn().mockImplementation(async (e: any) => e),
    };

    const mockRepo = {
      create: jest.fn(),
      save: jest.fn(),
      findOne: jest.fn(),
      find: jest.fn(),
      remove: jest.fn(),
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
        { provide: getRepositoryToken(Comment), useValue: mockRepo },
        { provide: DataSource, useValue: mockDataSource },
        { provide: MentionsService, useValue: mockMentions },
        { provide: AuditLogService, useValue: mockAudit },
      ],
    }).compile();

    service = module.get<CommentsService>(CommentsService);
    commentsRepo = mockRepo;
    mentionsService = mockMentions;
    auditLogService = mockAudit;
  });

  // ─── create ────────────────────────────────────────────────────────────────

  describe('create', () => {
    it('creates comment and parses mentions', async () => {
      const saved = makeComment({ id: 'new-c' });
      commentsRepo.create.mockReturnValue(saved);
      commentsRepo.save.mockResolvedValue(saved);
      mentionsService.extractUsernames.mockReturnValue(['alice']);
      mentionsService.resolveUsers.mockResolvedValue([
        { id: 'u1', username: 'alice', fullName: 'Alice' },
      ]);

      const result = await service.create(
        'ticket-1',
        { content: 'Hey @alice', authorId: 'user-1' },
        'admin',
      );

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

  // ─── update — advisory lock ────────────────────────────────────────────────

  describe('update — advisory lock', () => {
    it('throws 409 immediately when pg_try_advisory_xact_lock returns false', async () => {
      mockManager.query.mockResolvedValue([{ locked: false }]);

      await expect(
        service.update('comment-1', { content: 'X' }, 'admin'),
      ).rejects.toThrow(ConflictException);
    });

    it('throws 404 when comment is not found after acquiring lock', async () => {
      mockManager.findOne.mockResolvedValue(null);

      await expect(
        service.update('nonexistent', { content: 'X' }, 'admin'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ─── update — content and mentions ────────────────────────────────────────

  describe('update — content and mentions', () => {
    it('updates content and logs audit', async () => {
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

    it('re-evaluates mentions on update (syncMentions is called)', async () => {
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

  // ─── remove ────────────────────────────────────────────────────────────────

  describe('remove', () => {
    it('throws 404 when comment not found', async () => {
      commentsRepo.findOne.mockResolvedValue(null);
      await expect(service.remove('nonexistent', 'admin')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('removes comment and logs audit', async () => {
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
  });
});
