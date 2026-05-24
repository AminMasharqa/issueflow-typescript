import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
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

// ─── Helpers ─────────────────────────────────────────────────────────────────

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

const BASE_DTO = {
  title: 'Test Ticket',
  description: 'Description',
  status: TicketStatus.TODO,
  priority: TicketPriority.MEDIUM,
  type: TicketType.BUG,
  projectId: 'project-1',
};

// ─── Suite ───────────────────────────────────────────────────────────────────

describe('Auto-Assignment Unit Tests – Phase 13', () => {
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

  // ─── U-AA-01 ─────────────────────────────────────────────────────────────
  describe('U-AA-01: Ticket without assigneeId triggers auto-assignment', () => {
    it('calls the auto-assign query when no assigneeId is provided', async () => {
      projectsRepo.findOne.mockResolvedValue(makeProject());
      ticketsRepo.create.mockReturnValue(makeTicket({ assigneeId: null }));
      ticketsRepo.save.mockResolvedValue(
        makeTicket({ id: 'new-id', assigneeId: 'dev-1' }),
      );
      ticketsRepo.query.mockResolvedValue([{ id: 'dev-1' }]);

      await service.create(BASE_DTO as any, 'actor-1');

      expect(ticketsRepo.query).toHaveBeenCalled();
    });
  });

  // ─── U-AA-02 ─────────────────────────────────────────────────────────────
  describe('U-AA-02: SQL filters by DEVELOPER role and scopes ticket count to project_id', () => {
    it('the auto-assign SQL contains DEVELOPER role filter', async () => {
      projectsRepo.findOne.mockResolvedValue(makeProject());
      ticketsRepo.create.mockReturnValue(makeTicket({ assigneeId: null }));
      ticketsRepo.save.mockResolvedValue(
        makeTicket({ id: 'new-id', assigneeId: null }),
      );
      ticketsRepo.query.mockResolvedValue([]);

      await service.create(BASE_DTO as any, 'actor-1');

      const sql: string = ticketsRepo.query.mock.calls[0][0];
      expect(sql).toContain('DEVELOPER');
    });

    it('the auto-assign SQL scopes ticket count to the given project_id via parameter', async () => {
      projectsRepo.findOne.mockResolvedValue(makeProject());
      ticketsRepo.create.mockReturnValue(makeTicket({ assigneeId: null }));
      ticketsRepo.save.mockResolvedValue(
        makeTicket({ id: 'new-id', assigneeId: null }),
      );
      ticketsRepo.query.mockResolvedValue([]);

      await service.create(BASE_DTO as any, 'actor-1');

      const params: any[] = ticketsRepo.query.mock.calls[0][1];
      expect(params).toContain('project-1');
    });
  });

  // ─── U-AA-03 ─────────────────────────────────────────────────────────────
  describe('U-AA-03: User with fewest non-DONE tickets in the project is selected', () => {
    it('assigns the developer returned first by the query (least open tickets)', async () => {
      const leastLoaded = { id: 'dev-light' };
      projectsRepo.findOne.mockResolvedValue(makeProject());
      ticketsRepo.create.mockReturnValue(makeTicket({ assigneeId: null }));
      ticketsRepo.save.mockImplementation(async (t: Ticket) => ({
        ...t,
        id: 'new-id',
        assigneeId: t.assigneeId,
      }));
      ticketsRepo.query.mockResolvedValue([leastLoaded]);

      const result = await service.create(BASE_DTO as any, 'actor-1');

      expect(result.assigneeId).toBe('dev-light');
    });
  });

  // ─── U-AA-04 ─────────────────────────────────────────────────────────────
  describe('U-AA-04: Tie-broken by earliest createdAt (oldest registration)', () => {
    it('assigns the first developer returned by the query when open counts are equal', async () => {
      const oldestDev = { id: 'dev-oldest' };
      projectsRepo.findOne.mockResolvedValue(makeProject());
      ticketsRepo.create.mockReturnValue(makeTicket({ assigneeId: null }));
      ticketsRepo.save.mockImplementation(async (t: Ticket) => ({
        ...t,
        id: 'new-id',
        assigneeId: t.assigneeId,
      }));
      ticketsRepo.query.mockResolvedValue([oldestDev]);

      const result = await service.create(BASE_DTO as any, 'actor-1');

      expect(result.assigneeId).toBe('dev-oldest');
    });

    it('SQL orders by open_count ASC then created_at ASC for tie-breaking', async () => {
      projectsRepo.findOne.mockResolvedValue(makeProject());
      ticketsRepo.create.mockReturnValue(makeTicket({ assigneeId: null }));
      ticketsRepo.save.mockResolvedValue(
        makeTicket({ id: 'new-id', assigneeId: null }),
      );
      ticketsRepo.query.mockResolvedValue([]);

      await service.create(BASE_DTO as any, 'actor-1');

      const sql: string = ticketsRepo.query.mock.calls[0][0];
      expect(sql).toContain('open_count ASC');
      expect(sql).toContain('created_at ASC');
    });
  });

  // ─── U-AA-05 ─────────────────────────────────────────────────────────────
  describe('U-AA-05: If no DEVELOPER exists in system, assigneeId remains null', () => {
    it('leaves assigneeId as null when the query returns no results', async () => {
      const ticket = makeTicket({ assigneeId: null });
      projectsRepo.findOne.mockResolvedValue(makeProject());
      ticketsRepo.create.mockReturnValue(ticket);
      ticketsRepo.save.mockResolvedValue({ ...ticket, id: 'new-id' });
      ticketsRepo.query.mockResolvedValue([]);

      const result = await service.create(BASE_DTO as any, 'actor-1');

      expect(result.assigneeId).toBeNull();
    });

    it('does not throw when no DEVELOPER users exist', async () => {
      const ticket = makeTicket({ assigneeId: null });
      projectsRepo.findOne.mockResolvedValue(makeProject());
      ticketsRepo.create.mockReturnValue(ticket);
      ticketsRepo.save.mockResolvedValue({ ...ticket, id: 'new-id' });
      ticketsRepo.query.mockResolvedValue([]);

      await expect(
        service.create(BASE_DTO as any, 'actor-1'),
      ).resolves.not.toThrow();
    });
  });

  // ─── U-AA-06 ─────────────────────────────────────────────────────────────
  describe('U-AA-06: Ticket with explicit assigneeId bypasses auto-assign', () => {
    it('does not call the auto-assign query when assigneeId is supplied', async () => {
      const dto = { ...BASE_DTO, assigneeId: 'explicit-dev' };
      const ticket = makeTicket({ assigneeId: 'explicit-dev' });
      projectsRepo.findOne.mockResolvedValue(makeProject());
      ticketsRepo.create.mockReturnValue(ticket);
      ticketsRepo.save.mockResolvedValue({ ...ticket, id: 'new-id' });

      await service.create(dto as any, 'actor-1');

      expect(ticketsRepo.query).not.toHaveBeenCalled();
    });

    it('preserves the explicit assigneeId in the saved ticket', async () => {
      const dto = { ...BASE_DTO, assigneeId: 'explicit-dev' };
      const ticket = makeTicket({ assigneeId: 'explicit-dev' });
      projectsRepo.findOne.mockResolvedValue(makeProject());
      ticketsRepo.create.mockReturnValue(ticket);
      ticketsRepo.save.mockResolvedValue({
        ...ticket,
        id: 'new-id',
        assigneeId: 'explicit-dev',
      });

      const result = await service.create(dto as any, 'actor-1');

      expect(result.assigneeId).toBe('explicit-dev');
    });
  });

  // ─── U-AA-07 ─────────────────────────────────────────────────────────────
  describe('U-AA-07: Auto-assignment is not triggered on ticket PATCH', () => {
    it('update() never calls the auto-assign query when updating title', async () => {
      const ticket = makeTicket({
        assigneeId: null,
        status: TicketStatus.TODO,
      });
      mockManager.findOne.mockResolvedValue(ticket);

      await service.update('ticket-1', { title: 'Updated Title' }, 'actor-1');

      expect(ticketsRepo.query).not.toHaveBeenCalled();
    });

    it('update() never calls the auto-assign query when updating status', async () => {
      const ticket = makeTicket({
        assigneeId: null,
        status: TicketStatus.TODO,
      });
      mockManager.findOne.mockResolvedValue(ticket);

      await service.update(
        'ticket-1',
        { status: TicketStatus.IN_PROGRESS },
        'actor-1',
      );

      expect(ticketsRepo.query).not.toHaveBeenCalled();
    });
  });

  // ─── U-AA-08 ─────────────────────────────────────────────────────────────
  describe('U-AA-08: Audit log entry created with actor=SYSTEM and action=AUTO_ASSIGN', () => {
    it('calls auditLogService.log with null actorId and AUTO_ASSIGN when auto-assigned', async () => {
      const savedTicket = makeTicket({ id: 'saved-id', assigneeId: 'dev-1' });
      projectsRepo.findOne.mockResolvedValue(makeProject());
      ticketsRepo.create.mockReturnValue(makeTicket({ assigneeId: null }));
      ticketsRepo.save.mockResolvedValue(savedTicket);
      ticketsRepo.query.mockResolvedValue([{ id: 'dev-1' }]);

      await service.create(BASE_DTO as any, 'actor-1');

      expect(auditLogService.log).toHaveBeenCalledWith(
        null,
        'AUTO_ASSIGN',
        'TICKET',
        'saved-id',
        expect.objectContaining({ assigneeId: 'dev-1' }),
      );
    });

    it('does not create an AUTO_ASSIGN audit log when assigneeId was explicitly provided', async () => {
      const dto = { ...BASE_DTO, assigneeId: 'explicit-dev' };
      const ticket = makeTicket({ assigneeId: 'explicit-dev' });
      projectsRepo.findOne.mockResolvedValue(makeProject());
      ticketsRepo.create.mockReturnValue(ticket);
      ticketsRepo.save.mockResolvedValue({ ...ticket, id: 'new-id' });

      await service.create(dto as any, 'actor-1');

      const autoAssignCall = (auditLogService.log.mock.calls as any[][]).find(
        (args) => args[1] === 'AUTO_ASSIGN',
      );
      expect(autoAssignCall).toBeUndefined();
    });

    it('does not create an AUTO_ASSIGN audit log when no developer is available', async () => {
      const ticket = makeTicket({ assigneeId: null });
      projectsRepo.findOne.mockResolvedValue(makeProject());
      ticketsRepo.create.mockReturnValue(ticket);
      ticketsRepo.save.mockResolvedValue({ ...ticket, id: 'new-id' });
      ticketsRepo.query.mockResolvedValue([]);

      await service.create(BASE_DTO as any, 'actor-1');

      const autoAssignCall = (auditLogService.log.mock.calls as any[][]).find(
        (args) => args[1] === 'AUTO_ASSIGN',
      );
      expect(autoAssignCall).toBeUndefined();
    });
  });
});
