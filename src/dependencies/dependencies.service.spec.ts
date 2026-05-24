import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { DependenciesService } from './dependencies.service';
import { TicketDependency } from '../entities/ticket-dependency.entity';
import {
  Ticket,
  TicketPriority,
  TicketStatus,
  TicketType,
} from '../entities/ticket.entity';
import { Project } from '../entities/project.entity';
import { AuditLogService } from '../audit-log/audit-log.service';
import { TicketsService } from '../tickets/tickets.service';

const makeTicket = (overrides: Partial<Ticket> = {}): Ticket =>
  ({
    id: 'ticket-blocked',
    title: 'Blocked ticket',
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

describe('DependenciesService – Phase 07', () => {
  let service: DependenciesService;
  let depsRepo: {
    create: jest.Mock;
    save: jest.Mock;
    findOne: jest.Mock;
    find: jest.Mock;
    remove: jest.Mock;
  };
  let ticketsRepo: { findOne: jest.Mock };
  let auditLog: { log: jest.Mock };

  beforeEach(async () => {
    depsRepo = {
      create: jest.fn(),
      save: jest.fn(),
      findOne: jest.fn(),
      find: jest.fn(),
      remove: jest.fn(),
    };
    ticketsRepo = { findOne: jest.fn() };
    auditLog = { log: jest.fn().mockResolvedValue(undefined) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DependenciesService,
        { provide: getRepositoryToken(TicketDependency), useValue: depsRepo },
        { provide: getRepositoryToken(Ticket), useValue: ticketsRepo },
        { provide: AuditLogService, useValue: auditLog },
      ],
    }).compile();

    service = module.get<DependenciesService>(DependenciesService);
  });

  // U-DEP-01
  it('U-DEP-01: addDependency() creates blocker relation between two valid tickets', async () => {
    const blocked = makeTicket({ id: 'ticket-blocked' });
    const blocker = makeTicket({ id: 'ticket-blocker', title: 'Blocker' });
    const dep = {
      ticketId: blocked.id,
      blockedById: blocker.id,
    } as TicketDependency;

    ticketsRepo.findOne
      .mockResolvedValueOnce(blocked)
      .mockResolvedValueOnce(blocker);
    depsRepo.findOne.mockResolvedValue(null);
    depsRepo.create.mockReturnValue(dep);
    depsRepo.save.mockResolvedValue(dep);

    const result = await service.addDependency(
      blocked.id,
      { blockedBy: blocker.id },
      'admin-1',
    );

    expect(result.ticketId).toBe(blocked.id);
    expect(result.blockedById).toBe(blocker.id);
    expect(depsRepo.save).toHaveBeenCalledWith(dep);
    expect(auditLog.log).toHaveBeenCalledWith(
      'admin-1',
      'ADD_DEPENDENCY',
      'TICKET',
      blocked.id,
      { blockedBy: blocker.id },
    );
  });

  // U-DEP-02
  it('U-DEP-02: addDependency() throws if either ticketId does not exist', async () => {
    ticketsRepo.findOne.mockResolvedValueOnce(null);

    await expect(
      service.addDependency('missing-ticket', { blockedBy: 'blocker-1' }),
    ).rejects.toThrow(NotFoundException);

    const blocked = makeTicket();
    ticketsRepo.findOne
      .mockResolvedValueOnce(blocked)
      .mockResolvedValueOnce(null);

    await expect(
      service.addDependency(blocked.id, { blockedBy: 'missing-blocker' }),
    ).rejects.toThrow(NotFoundException);
  });

  // U-DEP-03
  it('U-DEP-03: addDependency() throws if tickets belong to different projects', async () => {
    const blocked = makeTicket({ projectId: 'project-1' });
    const blocker = makeTicket({ id: 'blocker-1', projectId: 'project-2' });

    ticketsRepo.findOne
      .mockResolvedValueOnce(blocked)
      .mockResolvedValueOnce(blocker);

    await expect(
      service.addDependency(blocked.id, { blockedBy: blocker.id }),
    ).rejects.toThrow(BadRequestException);
  });

  // U-DEP-04
  it('U-DEP-04: addDependency() throws if ticket tries to block itself', async () => {
    await expect(
      service.addDependency('ticket-1', { blockedBy: 'ticket-1' }),
    ).rejects.toThrow(BadRequestException);

    expect(ticketsRepo.findOne).not.toHaveBeenCalled();
  });

  // U-DEP-07
  it('U-DEP-07: removeDependency() deletes the blocker relation', async () => {
    const dep = {
      ticketId: 'ticket-blocked',
      blockedById: 'ticket-blocker',
    } as TicketDependency;
    depsRepo.findOne.mockResolvedValue(dep);
    depsRepo.remove.mockResolvedValue(dep);

    await service.removeDependency(
      'ticket-blocked',
      'ticket-blocker',
      'admin-1',
    );

    expect(depsRepo.remove).toHaveBeenCalledWith(dep);
    expect(auditLog.log).toHaveBeenCalledWith(
      'admin-1',
      'REMOVE_DEPENDENCY',
      'TICKET',
      'ticket-blocked',
      { blockedBy: 'ticket-blocker' },
    );
  });

  // U-DEP-08
  it('U-DEP-08: getDependencies() returns all blockers for a ticket', async () => {
    depsRepo.find.mockResolvedValue([
      {
        ticketId: 'ticket-blocked',
        blockedById: 'blocker-1',
        blockedBy: {
          id: 'blocker-1',
          title: 'Blocker A',
          status: TicketStatus.IN_PROGRESS,
        },
      },
      {
        ticketId: 'ticket-blocked',
        blockedById: 'blocker-2',
        blockedBy: {
          id: 'blocker-2',
          title: 'Blocker B',
          status: TicketStatus.DONE,
        },
      },
    ]);

    const result = await service.getDependencies('ticket-blocked');

    expect(depsRepo.find).toHaveBeenCalledWith({
      where: { ticketId: 'ticket-blocked' },
      relations: ['blockedBy'],
    });
    expect(result).toHaveLength(2);
    expect(result[0]).toEqual({
      id: 'blocker-1',
      title: 'Blocker A',
      status: TicketStatus.IN_PROGRESS,
    });
    expect(result[1]).toEqual({
      id: 'blocker-2',
      title: 'Blocker B',
      status: TicketStatus.DONE,
    });
  });
});

describe('TicketsService – dependency blockers (U-DEP-05/06)', () => {
  let service: TicketsService;
  let mockManager: {
    query: jest.Mock;
    findOne: jest.Mock;
    find: jest.Mock;
    save: jest.Mock;
  };

  beforeEach(async () => {
    mockManager = {
      query: jest.fn().mockResolvedValue([{ locked: true }]),
      findOne: jest.fn(),
      find: jest.fn().mockResolvedValue([]),
      save: jest.fn().mockImplementation(async (entity: Ticket) => entity),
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
          .mockImplementation(async (cb: (m: typeof mockManager) => unknown) =>
            cb(mockManager),
          ),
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
  });

  // U-DEP-05
  it('U-DEP-05: ticket with open blockers cannot transition to DONE', async () => {
    const ticket = makeTicket({
      id: 'ticket-1',
      status: TicketStatus.IN_REVIEW,
    });
    mockManager.findOne.mockResolvedValue(ticket);
    mockManager.find.mockResolvedValue([
      {
        blockedById: 'blocker-1',
        blockedBy: { status: TicketStatus.IN_PROGRESS },
      },
    ]);

    await expect(
      service.update('ticket-1', { status: TicketStatus.DONE }, 'admin-1'),
    ).rejects.toThrow(BadRequestException);
  });

  // U-DEP-06
  it('U-DEP-06: ticket with all blockers DONE can transition to DONE', async () => {
    const ticket = makeTicket({
      id: 'ticket-1',
      status: TicketStatus.IN_REVIEW,
    });
    mockManager.findOne.mockResolvedValue(ticket);
    mockManager.find.mockResolvedValue([
      {
        blockedById: 'blocker-1',
        blockedBy: { status: TicketStatus.DONE },
      },
    ]);

    const result = await service.update(
      'ticket-1',
      { status: TicketStatus.DONE },
      'admin-1',
    );

    expect(result.status).toBe(TicketStatus.DONE);
  });
});
