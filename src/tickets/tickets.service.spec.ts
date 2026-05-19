import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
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

describe('TicketsService', () => {
  let service: TicketsService;
  let ticketsRepo: any;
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
    auditLogService = mockAuditLog;
  });

  // ─── create ────────────────────────────────────────────────────────────────

  describe('create', () => {
    it('creates a ticket, auto-assigns, and logs audit', async () => {
      const dto = {
        title: 'T1',
        priority: TicketPriority.HIGH,
        type: TicketType.BUG,
        projectId: 'p1',
      };
      const ticket = makeTicket({ id: 'new-id', assigneeId: 'dev-1' });
      ticketsRepo.create.mockReturnValue(ticket);
      ticketsRepo.save.mockResolvedValue({ ...ticket, id: 'new-id' });
      ticketsRepo.query.mockResolvedValue([{ id: 'dev-1' }]);

      const result = await service.create(dto as any, 'admin');

      expect(result.id).toBe('new-id');
      expect(auditLogService.log).toHaveBeenCalledWith(
        'SYSTEM',
        'AUTO_ASSIGN',
        'TICKET',
        'new-id',
        expect.any(Object),
      );
      expect(auditLogService.log).toHaveBeenCalledWith(
        'admin',
        'CREATE_TICKET',
        'TICKET',
        'new-id',
        expect.any(Object),
      );
    });

    it('assigns null when no developers exist', async () => {
      const dto = {
        title: 'T1',
        priority: TicketPriority.HIGH,
        type: TicketType.BUG,
        projectId: 'p1',
      };
      const ticket = makeTicket({ assigneeId: null });
      ticketsRepo.create.mockReturnValue(ticket);
      ticketsRepo.save.mockResolvedValue({ ...ticket, id: 'new-id' });
      ticketsRepo.query.mockResolvedValue([]);

      const result = await service.create(dto as any, 'admin');
      expect(result.assigneeId).toBeNull();
    });
  });

  // ─── update — advisory lock ────────────────────────────────────────────────

  describe('update — advisory lock', () => {
    it('throws 409 immediately when pg_try_advisory_xact_lock returns false', async () => {
      mockManager.query.mockResolvedValue([{ locked: false }]);

      await expect(
        service.update('ticket-1', { title: 'X' }, 'admin'),
      ).rejects.toThrow(ConflictException);
    });
  });

  // ─── update — status lifecycle ─────────────────────────────────────────────

  describe('update — status lifecycle', () => {
    it('allows forward status transitions', async () => {
      const ticket = makeTicket({ status: TicketStatus.TODO });
      mockManager.findOne.mockResolvedValue(ticket);

      const result = await service.update(
        'ticket-1',
        { status: TicketStatus.IN_PROGRESS },
        'admin',
      );
      expect(result.status).toBe(TicketStatus.IN_PROGRESS);
    });

    it('rejects backward status transitions with 400', async () => {
      const ticket = makeTicket({ status: TicketStatus.IN_REVIEW });
      mockManager.findOne.mockResolvedValue(ticket);

      await expect(
        service.update('ticket-1', { status: TicketStatus.TODO }, 'admin'),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects update on a DONE ticket with 400', async () => {
      const ticket = makeTicket({ status: TicketStatus.DONE });
      mockManager.findOne.mockResolvedValue(ticket);

      await expect(
        service.update('ticket-1', { title: 'New' }, 'admin'),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ─── update — DONE blocked by dependencies ─────────────────────────────────

  describe('update — DONE blocked by dependencies', () => {
    it('throws 400 when transitioning to DONE with unresolved blockers', async () => {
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

    it('allows DONE transition when all blockers are resolved', async () => {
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

  // ─── update — isOverdue reset ──────────────────────────────────────────────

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

  // ─── findOne ───────────────────────────────────────────────────────────────

  describe('findOne', () => {
    it('throws 404 when ticket not found', async () => {
      ticketsRepo.findOne.mockResolvedValue(null);
      await expect(service.findOne('nonexistent')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ─── softDelete ────────────────────────────────────────────────────────────

  describe('softDelete', () => {
    it('sets deletedAt and logs DELETE_TICKET', async () => {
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
  });
});
