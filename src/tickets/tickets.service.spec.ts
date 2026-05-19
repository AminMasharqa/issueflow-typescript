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
import { AuditLogService } from '../audit-log/audit-log.service';

const makeTicket = (overrides: Partial<Ticket> = {}): Ticket => ({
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
  lockedBy: null,
  lockExpiresAt: null,
  project: null,
  assignee: null,
  locker: null,
  ...overrides,
});

describe('TicketsService', () => {
  let service: TicketsService;
  let ticketsRepo: any;
  let depsRepo: any;
  let auditLogService: any;

  beforeEach(async () => {
    const mockTicketsRepo = {
      create: jest.fn(),
      save: jest.fn(),
      findOne: jest.fn(),
      find: jest.fn(),
      query: jest.fn(),
    };
    const mockDepsRepo = {
      find: jest.fn(),
    };
    const mockAuditLog = { log: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TicketsService,
        { provide: getRepositoryToken(Ticket), useValue: mockTicketsRepo },
        {
          provide: getRepositoryToken(TicketDependency),
          useValue: mockDepsRepo,
        },
        { provide: AuditLogService, useValue: mockAuditLog },
      ],
    }).compile();

    service = module.get<TicketsService>(TicketsService);
    ticketsRepo = mockTicketsRepo;
    depsRepo = mockDepsRepo;
    auditLogService = mockAuditLog;
  });

  describe('create', () => {
    it('creates a ticket and logs audit', async () => {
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

  describe('update - status lifecycle', () => {
    it('allows forward status transitions', async () => {
      const ticket = makeTicket({ status: TicketStatus.TODO, lockedBy: null });
      ticketsRepo.findOne.mockResolvedValue(ticket);
      ticketsRepo.save.mockImplementation(async (t: any) => t);
      depsRepo.find.mockResolvedValue([]);

      const result = await service.update(
        'ticket-1',
        { status: TicketStatus.IN_PROGRESS },
        'user-1',
        'admin',
      );
      expect(result.status).toBe(TicketStatus.IN_PROGRESS);
    });

    it('rejects backward status transitions with 400', async () => {
      const ticket = makeTicket({
        status: TicketStatus.IN_REVIEW,
        lockedBy: null,
      });
      ticketsRepo.findOne.mockResolvedValue(ticket);
      ticketsRepo.save.mockImplementation(async (t: any) => t);

      await expect(
        service.update(
          'ticket-1',
          { status: TicketStatus.TODO },
          'user-1',
          'admin',
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects update on DONE ticket with 409', async () => {
      const ticket = makeTicket({ status: TicketStatus.DONE });
      ticketsRepo.findOne.mockResolvedValue(ticket);

      await expect(
        service.update('ticket-1', { title: 'New Title' }, 'user-1', 'admin'),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('update - concurrent lock', () => {
    it('throws 409 when ticket is locked by another user', async () => {
      const ticket = makeTicket({
        lockedBy: 'other-user',
        lockExpiresAt: new Date(Date.now() + 10_000),
      });
      ticketsRepo.findOne.mockResolvedValue(ticket);

      await expect(
        service.update(
          'ticket-1',
          { title: 'Update' },
          'current-user',
          'admin',
        ),
      ).rejects.toThrow(ConflictException);
    });

    it('allows update when locked by the same user', async () => {
      const ticket = makeTicket({
        lockedBy: 'user-1',
        lockExpiresAt: new Date(Date.now() + 10_000),
      });
      ticketsRepo.findOne.mockResolvedValue(ticket);
      ticketsRepo.save.mockImplementation(async (t: any) => t);
      depsRepo.find.mockResolvedValue([]);

      const result = await service.update(
        'ticket-1',
        { title: 'Updated' },
        'user-1',
        'admin',
      );
      expect(result.title).toBe('Updated');
    });

    it('allows update when lock is expired', async () => {
      const ticket = makeTicket({
        lockedBy: 'other-user',
        lockExpiresAt: new Date(Date.now() - 1_000), // expired
      });
      ticketsRepo.findOne.mockResolvedValue(ticket);
      ticketsRepo.save.mockImplementation(async (t: any) => t);
      depsRepo.find.mockResolvedValue([]);

      const result = await service.update(
        'ticket-1',
        { title: 'OK' },
        'user-1',
        'admin',
      );
      expect(result.title).toBe('OK');
    });
  });

  describe('update - DONE blocked by unresolved dependency', () => {
    it('throws 400 when transitioning to DONE with unresolved blockers', async () => {
      const ticket = makeTicket({
        status: TicketStatus.IN_REVIEW,
        lockedBy: null,
      });
      ticketsRepo.findOne.mockResolvedValue(ticket);
      ticketsRepo.save.mockImplementation(async (t: any) => t);
      depsRepo.find.mockResolvedValue([
        {
          blockedById: 'blocker-1',
          blockedBy: { status: TicketStatus.IN_PROGRESS },
        },
      ]);

      await expect(
        service.update(
          'ticket-1',
          { status: TicketStatus.DONE },
          'user-1',
          'admin',
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('allows DONE transition when all blockers are resolved', async () => {
      const ticket = makeTicket({
        status: TicketStatus.IN_REVIEW,
        lockedBy: null,
      });
      ticketsRepo.findOne.mockResolvedValue(ticket);
      ticketsRepo.save.mockImplementation(async (t: any) => t);
      depsRepo.find.mockResolvedValue([
        { blockedById: 'blocker-1', blockedBy: { status: TicketStatus.DONE } },
      ]);

      const result = await service.update(
        'ticket-1',
        { status: TicketStatus.DONE },
        'user-1',
        'admin',
      );
      expect(result.status).toBe(TicketStatus.DONE);
    });
  });

  describe('update - manual priority resets isOverdue', () => {
    it('resets isOverdue when priority is manually changed', async () => {
      const ticket = makeTicket({ isOverdue: true, lockedBy: null });
      ticketsRepo.findOne.mockResolvedValue(ticket);
      ticketsRepo.save.mockImplementation(async (t: any) => t);
      depsRepo.find.mockResolvedValue([]);

      const result = await service.update(
        'ticket-1',
        { priority: TicketPriority.LOW },
        'user-1',
        'admin',
      );
      expect(result.isOverdue).toBe(false);
    });
  });

  describe('findOne', () => {
    it('throws 404 when ticket not found', async () => {
      ticketsRepo.findOne.mockResolvedValue(null);
      await expect(service.findOne('nonexistent')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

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
