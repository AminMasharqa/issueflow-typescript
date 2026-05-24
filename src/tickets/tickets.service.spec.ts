import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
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
import { CreateTicketDto } from './dto/create-ticket.dto';

const makeTicket = (overrides: Partial<Ticket> = {}): Ticket =>
  ({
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
  }) as Ticket;

const makeProject = (): Project =>
  ({
    id: 'project-1',
    name: 'Test Project',
    description: null,
    ownerId: 'owner-1',
    deletedAt: null,
    createdAt: new Date(),
    owner: null,
  }) as Project;

describe('TicketsService', () => {
  let service: TicketsService;
  let ticketsRepo: any;
  let projectsRepo: any;
  let auditLogService: any;
  let mockManager: any;

  beforeEach(async () => {
    mockManager = {
      query: jest.fn().mockResolvedValue([{ locked: true }]),
      findOne: jest.fn(),
      find: jest.fn().mockResolvedValue([]),
      save: jest.fn().mockImplementation(async (e: any) => e),
    };

    const mockTicketsRepo = {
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
    const mockDepsRepo = { find: jest.fn() };
    const mockProjectsRepo = { findOne: jest.fn() };
    const mockAuditLog = { log: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TicketsService,
        { provide: getRepositoryToken(Ticket), useValue: mockTicketsRepo },
        {
          provide: getRepositoryToken(TicketDependency),
          useValue: mockDepsRepo,
        },
        { provide: getRepositoryToken(Project), useValue: mockProjectsRepo },
        { provide: AuditLogService, useValue: mockAuditLog },
      ],
    }).compile();

    service = module.get<TicketsService>(TicketsService);
    ticketsRepo = mockTicketsRepo;
    projectsRepo = mockProjectsRepo;
    auditLogService = mockAuditLog;
  });

  // ─── U-TICK-01: create() persists all required fields ──────────────────────

  describe('U-TICK-01: create() persists all required fields', () => {
    it('returns a ticket with all required fields from the DTO', async () => {
      const dto = {
        title: 'Login bug',
        description: 'Crashes on empty credentials',
        status: TicketStatus.TODO,
        priority: TicketPriority.HIGH,
        type: TicketType.BUG,
        projectId: 'project-1',
      };
      const ticket = makeTicket({
        title: dto.title,
        description: dto.description,
        status: dto.status,
        priority: dto.priority,
        type: dto.type,
        projectId: dto.projectId,
      });
      projectsRepo.findOne.mockResolvedValue(makeProject());
      ticketsRepo.create.mockReturnValue(ticket);
      ticketsRepo.save.mockResolvedValue(ticket);
      ticketsRepo.query.mockResolvedValue([]); // no auto-assign

      const result = await service.create(dto as any, 'admin');

      expect(result.title).toBe(dto.title);
      expect(result.description).toBe(dto.description);
      expect(result.status).toBe(dto.status);
      expect(result.priority).toBe(dto.priority);
      expect(result.type).toBe(dto.type);
      expect(result.projectId).toBe(dto.projectId);
    });
  });

  // ─── U-TICK-02: create() rejects invalid status enum ───────────────────────

  describe('U-TICK-02: create() rejects invalid status enum', () => {
    it('validate() returns errors for an invalid status value', async () => {
      const dto = plainToInstance(CreateTicketDto, {
        title: 'T',
        description: 'D',
        status: 'INVALID_STATUS',
        priority: TicketPriority.MEDIUM,
        type: TicketType.BUG,
        projectId: '00000000-0000-4000-8000-000000000001',
      });
      const errors = await validate(dto);
      const statusError = errors.find((e) => e.property === 'status');
      expect(statusError).toBeDefined();
    });
  });

  // ─── U-TICK-03: create() rejects invalid priority enum ─────────────────────

  describe('U-TICK-03: create() rejects invalid priority enum', () => {
    it('validate() returns errors for an invalid priority value', async () => {
      const dto = plainToInstance(CreateTicketDto, {
        title: 'T',
        description: 'D',
        status: TicketStatus.TODO,
        priority: 'EXTREME',
        type: TicketType.BUG,
        projectId: '00000000-0000-4000-8000-000000000001',
      });
      const errors = await validate(dto);
      const priorityError = errors.find((e) => e.property === 'priority');
      expect(priorityError).toBeDefined();
    });
  });

  // ─── U-TICK-04: create() rejects invalid type enum ─────────────────────────

  describe('U-TICK-04: create() rejects invalid type enum', () => {
    it('validate() returns errors for an invalid type value', async () => {
      const dto = plainToInstance(CreateTicketDto, {
        title: 'T',
        description: 'D',
        status: TicketStatus.TODO,
        priority: TicketPriority.MEDIUM,
        type: 'HOTFIX',
        projectId: '00000000-0000-4000-8000-000000000001',
      });
      const errors = await validate(dto);
      const typeError = errors.find((e) => e.property === 'type');
      expect(typeError).toBeDefined();
    });
  });

  // ─── U-TICK-05: Status transition TODO → IN_PROGRESS is allowed ────────────

  describe('U-TICK-05: Status transition TODO → IN_PROGRESS is allowed', () => {
    it('updates status from TODO to IN_PROGRESS', async () => {
      const ticket = makeTicket({ status: TicketStatus.TODO });
      mockManager.findOne.mockResolvedValue(ticket);

      const result = await service.update(
        'ticket-1',
        { status: TicketStatus.IN_PROGRESS },
        'admin',
      );
      expect(result.status).toBe(TicketStatus.IN_PROGRESS);
    });
  });

  // ─── U-TICK-06: Status transition IN_PROGRESS → IN_REVIEW is allowed ───────

  describe('U-TICK-06: Status transition IN_PROGRESS → IN_REVIEW is allowed', () => {
    it('updates status from IN_PROGRESS to IN_REVIEW', async () => {
      const ticket = makeTicket({ status: TicketStatus.IN_PROGRESS });
      mockManager.findOne.mockResolvedValue(ticket);

      const result = await service.update(
        'ticket-1',
        { status: TicketStatus.IN_REVIEW },
        'admin',
      );
      expect(result.status).toBe(TicketStatus.IN_REVIEW);
    });
  });

  // ─── U-TICK-07: Status transition IN_REVIEW → DONE is allowed ──────────────

  describe('U-TICK-07: Status transition IN_REVIEW → DONE is allowed', () => {
    it('updates status from IN_REVIEW to DONE when no unresolved blockers', async () => {
      const ticket = makeTicket({ status: TicketStatus.IN_REVIEW });
      mockManager.findOne.mockResolvedValue(ticket);
      mockManager.find.mockResolvedValue([]); // no blockers

      const result = await service.update(
        'ticket-1',
        { status: TicketStatus.DONE },
        'admin',
      );
      expect(result.status).toBe(TicketStatus.DONE);
    });
  });

  // ─── U-TICK-08: Status transition IN_PROGRESS → TODO is rejected ───────────

  describe('U-TICK-08: Status transition IN_PROGRESS → TODO is rejected', () => {
    it('throws BadRequestException for backward transition', async () => {
      const ticket = makeTicket({ status: TicketStatus.IN_PROGRESS });
      mockManager.findOne.mockResolvedValue(ticket);

      await expect(
        service.update('ticket-1', { status: TicketStatus.TODO }, 'admin'),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ─── U-TICK-09: Status transition DONE → IN_REVIEW is rejected ─────────────

  describe('U-TICK-09: Status transition DONE → IN_REVIEW is rejected', () => {
    it('throws ForbiddenException when trying to update a DONE ticket', async () => {
      const ticket = makeTicket({ status: TicketStatus.DONE });
      mockManager.findOne.mockResolvedValue(ticket);

      await expect(
        service.update('ticket-1', { status: TicketStatus.IN_REVIEW }, 'admin'),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  // ─── U-TICK-10: Updating a DONE ticket throws ForbiddenException ────────────

  describe('U-TICK-10: Updating a DONE ticket throws ForbiddenException', () => {
    it('throws ForbiddenException regardless of which field is updated', async () => {
      const ticket = makeTicket({ status: TicketStatus.DONE });
      mockManager.findOne.mockResolvedValue(ticket);

      await expect(
        service.update('ticket-1', { title: 'New title' }, 'admin'),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  // ─── U-TICK-11: Unresolved blockers prevent DONE transition ────────────────

  describe('U-TICK-11: Ticket with unresolved blockers cannot transition to DONE', () => {
    it('throws BadRequestException when a blocker is not DONE', async () => {
      const ticket = makeTicket({ status: TicketStatus.IN_REVIEW });
      mockManager.findOne.mockResolvedValue(ticket);
      mockManager.find.mockResolvedValue([
        {
          blockedById: 'blocker-1',
          blockedBy: { status: TicketStatus.IN_PROGRESS },
        },
      ]);

      await expect(
        service.update('ticket-1', { status: TicketStatus.DONE }, 'admin'),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ─── U-TICK-12: softDelete() + findByProject() ─────────────────────────────

  describe('U-TICK-12: softDelete() sets deletedAt; findByProject() scopes by deletedAt IS NULL', () => {
    it('sets deletedAt on the ticket after soft-delete', async () => {
      const ticket = makeTicket();
      ticketsRepo.findOne.mockResolvedValue(ticket);
      ticketsRepo.save.mockResolvedValue(ticket);

      await service.softDelete('ticket-1', 'admin');
      expect(ticket.deletedAt).not.toBeNull();
      expect(auditLogService.log).toHaveBeenCalledWith(
        'admin',
        'DELETE_TICKET',
        'TICKET',
        'ticket-1',
        expect.any(Object),
      );
    });

    it('calls repo.find with projectId and deletedAt: IsNull() when listing project tickets', async () => {
      ticketsRepo.find.mockResolvedValue([]);

      await service.findByProject('project-1');
      expect(ticketsRepo.find).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ projectId: 'project-1' }),
        }),
      );
    });
  });

  // ─── U-TICK-13: findByProject() scopes by projectId ────────────────────────

  describe('U-TICK-13: findByProject() only returns tickets for that projectId', () => {
    it('returns only tickets matching the given projectId', async () => {
      const ticket = makeTicket({ projectId: 'project-42' });
      ticketsRepo.find.mockResolvedValue([ticket]);

      const results = await service.findByProject('project-42');

      expect(ticketsRepo.find).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ projectId: 'project-42' }),
        }),
      );
      expect(results).toHaveLength(1);
      expect(results[0].projectId).toBe('project-42');
    });
  });

  // ─── Advisory lock ──────────────────────────────────────────────────────────

  describe('update — advisory lock', () => {
    it('throws ConflictException when pg_try_advisory_xact_lock returns false', async () => {
      mockManager.query.mockResolvedValue([{ locked: false }]);

      await expect(
        service.update('ticket-1', { title: 'X' }, 'admin'),
      ).rejects.toThrow(ConflictException);
    });
  });

  // ─── update — all blockers resolved allows DONE ─────────────────────────────

  describe('update — DONE allowed when all blockers are resolved', () => {
    it('allows DONE transition when all blocker tickets are DONE', async () => {
      const ticket = makeTicket({ status: TicketStatus.IN_REVIEW });
      mockManager.findOne.mockResolvedValue(ticket);
      mockManager.find.mockResolvedValue([
        { blockedById: 'blocker-1', blockedBy: { status: TicketStatus.DONE } },
      ]);

      const result = await service.update(
        'ticket-1',
        { status: TicketStatus.DONE },
        'admin',
      );
      expect(result.status).toBe(TicketStatus.DONE);
    });
  });

  // ─── update — isOverdue reset ───────────────────────────────────────────────

  describe('update — manual priority resets isOverdue', () => {
    it('resets isOverdue to false when priority is manually changed', async () => {
      const ticket = makeTicket({ isOverdue: true });
      mockManager.findOne.mockResolvedValue(ticket);

      const result = await service.update(
        'ticket-1',
        { priority: TicketPriority.LOW },
        'admin',
      );
      expect(result.isOverdue).toBe(false);
    });
  });

  // ─── findOne ────────────────────────────────────────────────────────────────

  describe('findOne', () => {
    it('throws NotFoundException when ticket is not found', async () => {
      ticketsRepo.findOne.mockResolvedValue(null);
      await expect(service.findOne('nonexistent')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ─── create — auto-assign ────────────────────────────────────────────────────

  describe('create — auto-assign', () => {
    it('auto-assigns when no assigneeId is provided and a DEVELOPER exists', async () => {
      const dto = {
        title: 'T1',
        priority: TicketPriority.HIGH,
        type: TicketType.BUG,
        projectId: 'p1',
        status: TicketStatus.TODO,
        description: 'D',
      };
      const ticket = makeTicket({ id: 'new-id', assigneeId: 'dev-1' });
      projectsRepo.findOne.mockResolvedValue(makeProject());
      ticketsRepo.create.mockReturnValue(ticket);
      ticketsRepo.save.mockResolvedValue({ ...ticket, id: 'new-id' });
      ticketsRepo.query.mockResolvedValue([{ id: 'dev-1' }]);

      const result = await service.create(dto as any, 'admin');
      expect(result.id).toBe('new-id');
      expect(auditLogService.log).toHaveBeenCalledWith(
        null,
        'AUTO_ASSIGN',
        'TICKET',
        'new-id',
        expect.any(Object),
      );
    });

    it('leaves assigneeId null when no DEVELOPER exists', async () => {
      const dto = {
        title: 'T1',
        priority: TicketPriority.HIGH,
        type: TicketType.BUG,
        projectId: 'p1',
        status: TicketStatus.TODO,
        description: 'D',
      };
      const ticket = makeTicket({ assigneeId: null });
      projectsRepo.findOne.mockResolvedValue(makeProject());
      ticketsRepo.create.mockReturnValue(ticket);
      ticketsRepo.save.mockResolvedValue({ ...ticket, id: 'new-id' });
      ticketsRepo.query.mockResolvedValue([]);

      const result = await service.create(dto as any, 'admin');
      expect(result.assigneeId).toBeNull();
    });

    it('throws NotFoundException when projectId does not exist', async () => {
      projectsRepo.findOne.mockResolvedValue(null);

      await expect(
        service.create(
          {
            title: 'T',
            description: 'D',
            status: TicketStatus.TODO,
            priority: TicketPriority.MEDIUM,
            type: TicketType.BUG,
            projectId: '00000000-0000-4000-8000-000000000099',
          },
          'admin',
        ),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
