import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ConflictException } from '@nestjs/common';
import { DataSource } from 'typeorm';

import { TicketsService } from './tickets.service';
import { CommentsService } from '../comments/comments.service';
import {
  Ticket,
  TicketStatus,
  TicketPriority,
  TicketType,
} from '../entities/ticket.entity';
import { TicketDependency } from '../entities/ticket-dependency.entity';
import { Project } from '../entities/project.entity';
import { Comment } from '../entities/comment.entity';
import { AuditLogService } from '../audit-log/audit-log.service';
import { MentionsService } from '../mentions/mentions.service';

const makeTicket = (overrides: Partial<Ticket> = {}): Ticket =>
  ({
    id: 'ticket-1',
    title: 'Test Ticket',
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
  }) as Ticket;

const makeComment = (overrides: Partial<Comment> = {}): Comment =>
  ({
    id: 'comment-1',
    ticketId: 'ticket-1',
    authorId: 'user-1',
    content: 'Original content',
    createdAt: new Date(),
    updatedAt: new Date(),
    ticket: null,
    author: null,
    ...overrides,
  }) as Comment;

// ─── Ticket locking ──────────────────────────────────────────────────────────

describe('Concurrency Guards – TicketsService (Unit)', () => {
  let service: TicketsService;
  let mockManager: any;
  let mockTicketsRepo: any;

  beforeEach(async () => {
    mockManager = {
      query: jest.fn().mockResolvedValue([{ locked: true }]),
      findOne: jest.fn().mockResolvedValue(makeTicket()),
      find: jest.fn().mockResolvedValue([]),
      save: jest.fn().mockImplementation(async (e: any) => e),
    };

    mockTicketsRepo = {
      create: jest.fn(),
      save: jest.fn(),
      findOne: jest.fn(),
      find: jest.fn(),
      query: jest.fn(),
      manager: {
        transaction: jest
          .fn()
          .mockImplementation(async (cb: (m: any) => any) => cb(mockManager)),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TicketsService,
        { provide: getRepositoryToken(Ticket), useValue: mockTicketsRepo },
        {
          provide: getRepositoryToken(TicketDependency),
          useValue: { find: jest.fn().mockResolvedValue([]) },
        },
        {
          provide: getRepositoryToken(Project),
          useValue: { findOne: jest.fn() },
        },
        { provide: AuditLogService, useValue: { log: jest.fn() } },
      ],
    }).compile();

    service = module.get(TicketsService);
  });

  // U-CONC-01 ──────────────────────────────────────────────────────────────────
  it('U-CONC-01: ticket update acquires a lock before mutation', async () => {
    mockManager.query.mockResolvedValue([{ locked: true }]);

    await service.update('ticket-1', { title: 'Updated' }, 'user-1');

    expect(mockManager.query).toHaveBeenCalledWith(
      expect.stringContaining('pg_try_advisory_xact_lock'),
      ['ticket-1'],
    );
  });

  // U-CONC-02 ──────────────────────────────────────────────────────────────────
  it('U-CONC-02: second concurrent ticket update request receives 409 Conflict while lock is held', async () => {
    mockManager.query.mockResolvedValue([{ locked: false }]);

    await expect(
      service.update('ticket-1', { title: 'Conflicting update' }, 'user-1'),
    ).rejects.toThrow(ConflictException);
  });

  // U-CONC-05 ──────────────────────────────────────────────────────────────────
  it('U-CONC-05: lock is released after update completes (subsequent update succeeds)', async () => {
    // First request: acquires lock → succeeds
    mockManager.query.mockResolvedValueOnce([{ locked: true }]);
    await expect(
      service.update('ticket-1', { title: 'First update' }, 'user-1'),
    ).resolves.toBeDefined();

    // Second request (after first tx committed and lock released): acquires lock again → succeeds
    mockManager.query.mockResolvedValueOnce([{ locked: true }]);
    await expect(
      service.update('ticket-1', { title: 'Second update' }, 'user-1'),
    ).resolves.toBeDefined();
  });
});

// ─── Comment locking ─────────────────────────────────────────────────────────

describe('Concurrency Guards – CommentsService (Unit)', () => {
  let service: CommentsService;
  let mockManager: any;
  let mockDataSource: any;

  beforeEach(async () => {
    mockManager = {
      query: jest.fn().mockResolvedValue([{ locked: true }]),
      findOne: jest.fn().mockResolvedValue(makeComment()),
      save: jest.fn().mockImplementation(async (e: any) => e),
    };

    mockDataSource = {
      transaction: jest
        .fn()
        .mockImplementation(async (cb: (m: any) => any) => cb(mockManager)),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CommentsService,
        {
          provide: getRepositoryToken(Comment),
          useValue: {
            create: jest.fn(),
            save: jest.fn(),
            findOne: jest.fn(),
            find: jest.fn(),
            remove: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(Ticket),
          useValue: { findOne: jest.fn() },
        },
        { provide: DataSource, useValue: mockDataSource },
        {
          provide: MentionsService,
          useValue: {
            extractUsernames: jest.fn().mockReturnValue([]),
            resolveUsers: jest.fn().mockResolvedValue([]),
            createMentions: jest.fn().mockResolvedValue(undefined),
            getMentionedUsers: jest.fn().mockResolvedValue([]),
            syncMentions: jest.fn().mockResolvedValue([]),
          },
        },
        { provide: AuditLogService, useValue: { log: jest.fn() } },
      ],
    }).compile();

    service = module.get(CommentsService);
  });

  // U-CONC-03 ──────────────────────────────────────────────────────────────────
  it('U-CONC-03: comment update acquires a lock before mutation', async () => {
    mockManager.query.mockResolvedValue([{ locked: true }]);

    await service.update('comment-1', { content: 'Updated content' }, 'user-1');

    expect(mockManager.query).toHaveBeenCalledWith(
      expect.stringContaining('pg_try_advisory_xact_lock'),
      ['comment-1'],
    );
  });

  // U-CONC-04 ──────────────────────────────────────────────────────────────────
  it('U-CONC-04: second concurrent comment update request receives 409 Conflict while lock is held', async () => {
    mockManager.query.mockResolvedValue([{ locked: false }]);

    await expect(
      service.update('comment-1', { content: 'Conflicting update' }, 'user-1'),
    ).rejects.toThrow(ConflictException);
  });
});
