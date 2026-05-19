import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { EscalationService } from './escalation.service';
import {
  Ticket,
  TicketPriority,
  TicketStatus,
  TicketType,
} from '../entities/ticket.entity';
import { AuditLogService } from '../audit-log/audit-log.service';

const makeTicket = (overrides: Partial<Ticket> = {}): Ticket => ({
  id: 'ticket-1',
  title: 'Test',
  description: null,
  status: TicketStatus.IN_PROGRESS,
  priority: TicketPriority.LOW,
  type: TicketType.BUG,
  projectId: 'project-1',
  assigneeId: null,
  dueDate: new Date('2020-01-01'),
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

describe('EscalationService', () => {
  let service: EscalationService;
  let ticketsRepo: any;
  let auditLogService: any;

  beforeEach(async () => {
    const mockTicketsRepo = {
      find: jest.fn(),
      save: jest.fn(),
    };
    const mockAuditLog = { log: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EscalationService,
        { provide: getRepositoryToken(Ticket), useValue: mockTicketsRepo },
        { provide: AuditLogService, useValue: mockAuditLog },
      ],
    }).compile();

    service = module.get<EscalationService>(EscalationService);
    ticketsRepo = mockTicketsRepo;
    auditLogService = mockAuditLog;
  });

  it('promotes LOW â†’ MEDIUM for overdue ticket', async () => {
    const ticket = makeTicket({ priority: TicketPriority.LOW });
    ticketsRepo.find.mockResolvedValue([ticket]);
    ticketsRepo.save.mockImplementation(async (t: any) => t);

    await service.escalateOverdueTickets();

    expect(ticket.priority).toBe(TicketPriority.MEDIUM);
    expect(auditLogService.log).toHaveBeenCalledWith(
      'SYSTEM',
      'ESCALATE_PRIORITY',
      'TICKET',
      'ticket-1',
      expect.objectContaining({
        oldPriority: TicketPriority.LOW,
        newPriority: TicketPriority.MEDIUM,
      }),
    );
  });

  it('promotes MEDIUM â†’ HIGH', async () => {
    const ticket = makeTicket({ priority: TicketPriority.MEDIUM });
    ticketsRepo.find.mockResolvedValue([ticket]);
    ticketsRepo.save.mockImplementation(async (t: any) => t);

    await service.escalateOverdueTickets();
    expect(ticket.priority).toBe(TicketPriority.HIGH);
  });

  it('promotes HIGH â†’ CRITICAL and sets isOverdue', async () => {
    const ticket = makeTicket({ priority: TicketPriority.HIGH });
    ticketsRepo.find.mockResolvedValue([ticket]);
    ticketsRepo.save.mockImplementation(async (t: any) => t);

    await service.escalateOverdueTickets();
    expect(ticket.priority).toBe(TicketPriority.CRITICAL);
    expect(ticket.isOverdue).toBe(true);
  });

  it('CRITICAL ticket: only sets isOverdue, does NOT change priority', async () => {
    const ticket = makeTicket({
      priority: TicketPriority.CRITICAL,
      isOverdue: false,
    });
    ticketsRepo.find.mockResolvedValue([ticket]);
    ticketsRepo.save.mockImplementation(async (t: any) => t);

    await service.escalateOverdueTickets();
    expect(ticket.priority).toBe(TicketPriority.CRITICAL);
    expect(ticket.isOverdue).toBe(true);
  });

  it('is idempotent: CRITICAL ticket already overdue is not saved again', async () => {
    const ticket = makeTicket({
      priority: TicketPriority.CRITICAL,
      isOverdue: true,
    });
    ticketsRepo.find.mockResolvedValue([ticket]);

    await service.escalateOverdueTickets();
    expect(ticketsRepo.save).not.toHaveBeenCalled();
  });

  it('does nothing when no overdue tickets', async () => {
    ticketsRepo.find.mockResolvedValue([]);
    await service.escalateOverdueTickets();
    expect(ticketsRepo.save).not.toHaveBeenCalled();
    expect(auditLogService.log).not.toHaveBeenCalled();
  });
});
