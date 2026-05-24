import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { FindOperator, IsNull } from 'typeorm';
import { TicketsService } from './tickets.service';
import {
  Ticket,
  TicketPriority,
  TicketStatus,
  TicketType,
} from '../entities/ticket.entity';
import { TicketDependency } from '../entities/ticket-dependency.entity';
import { Project } from '../entities/project.entity';
import { AuditLogService } from '../audit-log/audit-log.service';
import { ProjectsService } from '../projects/projects.service';
import { User } from '../entities/user.entity';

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

const makeProject = (overrides: Partial<Project> = {}): Project =>
  ({
    id: 'project-1',
    name: 'Test Project',
    description: null,
    ownerId: 'owner-1',
    deletedAt: null,
    createdAt: new Date(),
    owner: null,
    ...overrides,
  }) as Project;

// ─── TicketsService soft-delete tests ────────────────────────────────────────

describe('TicketsService – Soft Delete & Restore (Phase 10)', () => {
  let service: TicketsService;
  let ticketsRepo: any;
  let mockManager: any;

  beforeEach(async () => {
    mockManager = {
      query: jest.fn().mockResolvedValue([{ locked: true }]),
      findOne: jest.fn(),
      find: jest.fn().mockResolvedValue([]),
      save: jest.fn().mockImplementation(async (e: any) => e),
    };

    const mockTicketsRepo = {
      create: jest.fn().mockImplementation((dto) => ({ ...dto })),
      save: jest.fn().mockImplementation(async (e: any) => e),
      findOne: jest.fn(),
      find: jest.fn(),
      query: jest.fn().mockResolvedValue([]),
      createQueryBuilder: jest.fn(),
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
          useValue: { find: jest.fn() },
        },
        {
          provide: getRepositoryToken(Project),
          useValue: { findOne: jest.fn() },
        },
        { provide: AuditLogService, useValue: { log: jest.fn() } },
      ],
    }).compile();

    service = module.get<TicketsService>(TicketsService);
    ticketsRepo = mockTicketsRepo;
  });

  // ─── U-SD-01: findByProject() excludes soft-deleted tickets ──────────────

  describe('U-SD-01: Soft-deleted ticket is absent from findByProject()', () => {
    it('queries with deletedAt IsNull filter so deleted tickets are excluded', async () => {
      const activeTicket = makeTicket();
      ticketsRepo.find.mockResolvedValue([activeTicket]);

      const result = await service.findByProject('project-1');

      expect(result).toHaveLength(1);
      expect(result[0].deletedAt).toBeNull();

      // Verify TypeORM was asked to filter by IS NULL
      const [callArgs] = ticketsRepo.find.mock.calls[0];
      expect(callArgs.where.projectId).toBe('project-1');
      expect(callArgs.where.deletedAt).toBeInstanceOf(FindOperator);
    });
  });

  // ─── U-SD-03: findDeleted() returns soft-deleted records ─────────────────

  describe('U-SD-03: findDeleted() returns only soft-deleted records', () => {
    it('returns soft-deleted tickets via the query builder', async () => {
      const deletedTicket = makeTicket({ deletedAt: new Date() });
      const qb = {
        where: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([deletedTicket]),
      };
      ticketsRepo.createQueryBuilder.mockReturnValue(qb);

      const result = await service.findDeleted('project-1');

      expect(result).toHaveLength(1);
      expect(result[0].deletedAt).not.toBeNull();
      expect(qb.where).toHaveBeenCalledWith(
        expect.stringContaining('deleted_at IS NOT NULL'),
        expect.any(Object),
      );
    });
  });

  // ─── U-SD-04: restore() clears deletedAt ─────────────────────────────────

  describe('U-SD-04: restore() clears deletedAt and record reappears', () => {
    it('sets deletedAt to null and saves the ticket', async () => {
      const deletedTicket = makeTicket({ deletedAt: new Date() });
      ticketsRepo.findOne.mockResolvedValue(deletedTicket);
      ticketsRepo.save.mockImplementation(async (t: Ticket) => t);

      const result = await service.restore('ticket-1', 'actor-1');

      expect(result.deletedAt).toBeNull();
      expect(ticketsRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({ deletedAt: null }),
      );
    });
  });

  // ─── U-SD-05: Restoring active record throws BadRequestException ──────────

  describe('U-SD-05: Restoring already-active record throws BadRequestException', () => {
    it('throws BadRequestException when deletedAt is null (ticket is active)', async () => {
      const activeTicket = makeTicket({ deletedAt: null });
      ticketsRepo.findOne.mockResolvedValue(activeTicket);

      await expect(service.restore('ticket-1', 'actor-1')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('throws NotFoundException when the ticket does not exist', async () => {
      ticketsRepo.findOne.mockResolvedValue(null);

      await expect(service.restore('nonexistent', 'actor-1')).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});

// ─── ProjectsService soft-delete tests ───────────────────────────────────────

describe('ProjectsService – Soft Delete & Restore (Phase 10)', () => {
  let service: ProjectsService;
  let projectsRepo: any;

  beforeEach(async () => {
    const mockProjectsRepo = {
      find: jest.fn(),
      findOne: jest.fn(),
      save: jest.fn().mockImplementation(async (e: any) => e),
      createQueryBuilder: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProjectsService,
        { provide: getRepositoryToken(Project), useValue: mockProjectsRepo },
        { provide: getRepositoryToken(User), useValue: { findOne: jest.fn() } },
        { provide: AuditLogService, useValue: { log: jest.fn() } },
      ],
    }).compile();

    service = module.get<ProjectsService>(ProjectsService);
    projectsRepo = mockProjectsRepo;
  });

  // ─── U-SD-02: findAll() excludes soft-deleted projects ───────────────────

  describe('U-SD-02: Soft-deleted project is absent from findAll()', () => {
    it('queries with deletedAt IsNull filter so deleted projects are excluded', async () => {
      const activeProject = makeProject();
      projectsRepo.find.mockResolvedValue([activeProject]);

      const result = await service.findAll();

      expect(result).toHaveLength(1);
      expect(result[0].deletedAt).toBeNull();

      // Verify TypeORM was asked to filter by IS NULL
      const [callArgs] = projectsRepo.find.mock.calls[0];
      expect(callArgs.where.deletedAt).toBeInstanceOf(FindOperator);
    });
  });
});
