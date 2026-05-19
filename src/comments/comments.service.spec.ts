import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { CommentsService } from './comments.service';
import { Comment } from '../entities/comment.entity';
import { AuditLogService } from '../audit-log/audit-log.service';
import { MentionsService } from '../mentions/mentions.service';

const makeComment = (overrides: Partial<Comment> = {}): Comment => ({
  id: 'comment-1',
  ticketId: 'ticket-1',
  authorId: 'user-1',
  content: 'Hello @alice',
  createdAt: new Date(),
  updatedAt: new Date(),
  lockedBy: null,
  lockExpiresAt: null,
  ticket: null,
  author: null,
  locker: null,
  ...overrides,
});

describe('CommentsService', () => {
  let service: CommentsService;
  let commentsRepo: any;
  let mentionsService: any;
  let auditLogService: any;

  beforeEach(async () => {
    const mockRepo = {
      create: jest.fn(),
      save: jest.fn(),
      findOne: jest.fn(),
      find: jest.fn(),
      remove: jest.fn(),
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
        { provide: MentionsService, useValue: mockMentions },
        { provide: AuditLogService, useValue: mockAudit },
      ],
    }).compile();

    service = module.get<CommentsService>(CommentsService);
    commentsRepo = mockRepo;
    mentionsService = mockMentions;
    auditLogService = mockAudit;
  });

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

  describe('update - concurrent lock', () => {
    it('throws 409 when comment locked by another user', async () => {
      const comment = makeComment({
        lockedBy: 'other-user',
        lockExpiresAt: new Date(Date.now() + 10_000),
      });
      commentsRepo.findOne.mockResolvedValue(comment);

      await expect(
        service.update(
          'comment-1',
          { content: 'Updated' },
          'current-user',
          'admin',
        ),
      ).rejects.toThrow(ConflictException);
    });

    it('allows update when locked by same user', async () => {
      const comment = makeComment({
        lockedBy: 'user-1',
        lockExpiresAt: new Date(Date.now() + 10_000),
      });
      commentsRepo.findOne.mockResolvedValue(comment);
      commentsRepo.save.mockImplementation(async (c: any) => c);

      const result = await service.update(
        'comment-1',
        { content: 'New content' },
        'user-1',
        'admin',
      );
      expect(result.content).toBe('New content');
    });

    it('re-evaluates mentions on update', async () => {
      const comment = makeComment({ lockedBy: null });
      commentsRepo.findOne.mockResolvedValue(comment);
      commentsRepo.save.mockImplementation(async (c: any) => c);

      await service.update(
        'comment-1',
        { content: '@bob new mention' },
        'user-1',
        'admin',
      );

      expect(mentionsService.syncMentions).toHaveBeenCalledWith(
        'comment-1',
        '@bob new mention',
      );
    });
  });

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
