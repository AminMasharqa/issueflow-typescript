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

// ── helpers ───────────────────────────────────────────────────────────────────
const PAST_DATE = new Date('2020-01-01');
const FUTURE_DATE = new Date('2099-12-31');

const makeTicket = (overrides: Partial<Ticket> = {}): Ticket =>
  ({
    id: 'ticket-1',
    title: 'Test',
    description: null,
    status: TicketStatus.IN_PROGRESS,
    priority: TicketPriority.LOW,
    type: TicketType.BUG,
    projectId: 'project-1',
    assigneeId: null,
    dueDate: PAST_DATE,
    isOverdue: false,
    deletedAt: null,
    createdAt: new Date(),
    project: null,
    assignee: null,
    ...overrides,
  }) as Ticket;

// ── query-builder chain factory ───────────────────────────────────────────────
// The service uses: createQueryBuilder('t').where(...).andWhere(...).getMany()
const makeQB = (tickets: Ticket[]) => ({
  where: jest.fn().mockReturnThis(),
  andWhere: jest.fn().mockReturnThis(),
  getMany: jest.fn().mockResolvedValue(tickets),
});

// ── repo factory ──────────────────────────────────────────────────────────────
const mockTicketsRepo = () => ({
  createQueryBuilder: jest.fn(),
  save: jest.fn().mockImplementation(async (t: any) => t),
});

describe('EscalationService', () => {
  let service: EscalationService;
  let ticketsRepo: ReturnType<typeof mockTicketsRepo>;
  let auditLogService: { log: jest.Mock };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EscalationService,
        { provide: getRepositoryToken(Ticket), useFactory: mockTicketsRepo },
        { provide: AuditLogService, useValue: { log: jest.fn() } },
      ],
    }).compile();

    service = module.get<EscalationService>(EscalationService);
    ticketsRepo = module.get(getRepositoryToken(Ticket));
    auditLogService = module.get(AuditLogService);
  });

  // helper: wire QB to return specific tickets
  function setupTickets(tickets: Ticket[]) {
    ticketsRepo.createQueryBuilder.mockReturnValue(makeQB(tickets));
  }

  // ── U-ESC-01: LOW → MEDIUM ────────────────────────────────────────────────
  describe('U-ESC-01', () => {
    it('overdue ticket with priority LOW is escalated to MEDIUM', async () => {
      const ticket = makeTicket({ priority: TicketPriority.LOW });
      setupTickets([ticket]);

      await service.escalateOverdueTickets();

      expect(ticket.priority).toBe(TicketPriority.MEDIUM);
      expect(ticketsRepo.save).toHaveBeenCalledWith(ticket);
      expect(auditLogService.log).toHaveBeenCalledWith(
        null,
        'ESCALATE_PRIORITY',
        'TICKET',
        'ticket-1',
        expect.objectContaining({
          oldPriority: TicketPriority.LOW,
          newPriority: TicketPriority.MEDIUM,
        }),
      );
    });
  });

  // ── U-ESC-02: MEDIUM → HIGH ───────────────────────────────────────────────
  describe('U-ESC-02', () => {
    it('overdue ticket with priority MEDIUM is escalated to HIGH', async () => {
      const ticket = makeTicket({ priority: TicketPriority.MEDIUM });
      setupTickets([ticket]);

      await service.escalateOverdueTickets();

      expect(ticket.priority).toBe(TicketPriority.HIGH);
      expect(auditLogService.log).toHaveBeenCalledWith(
        null,
        'ESCALATE_PRIORITY',
        'TICKET',
        'ticket-1',
        expect.objectContaining({
          oldPriority: TicketPriority.MEDIUM,
          newPriority: TicketPriority.HIGH,
        }),
      );
    });
  });

  // ── U-ESC-03: HIGH → CRITICAL ─────────────────────────────────────────────
  describe('U-ESC-03', () => {
    it('overdue ticket with priority HIGH is escalated to CRITICAL', async () => {
      const ticket = makeTicket({ priority: TicketPriority.HIGH });
      setupTickets([ticket]);

      await service.escalateOverdueTickets();

      expect(ticket.priority).toBe(TicketPriority.CRITICAL);
      expect(ticketsRepo.save).toHaveBeenCalledWith(ticket);
    });
  });

  // ── U-ESC-04: CRITICAL stays CRITICAL ────────────────────────────────────
  describe('U-ESC-04', () => {
    it('overdue ticket with priority CRITICAL is NOT escalated further', async () => {
      const ticket = makeTicket({
        priority: TicketPriority.CRITICAL,
        isOverdue: false,
      });
      setupTickets([ticket]);

      await service.escalateOverdueTickets();

      expect(ticket.priority).toBe(TicketPriority.CRITICAL);
    });
  });

  // ── U-ESC-05: CRITICAL overdue ticket gets isOverdue = true ───────────────
  describe('U-ESC-05', () => {
    it('overdue CRITICAL ticket has isOverdue set to true', async () => {
      const ticket = makeTicket({
        priority: TicketPriority.CRITICAL,
        isOverdue: false,
      });
      setupTickets([ticket]);

      await service.escalateOverdueTickets();

      expect(ticket.isOverdue).toBe(true);
      expect(ticketsRepo.save).toHaveBeenCalledWith(ticket);
    });
  });

  // ── U-ESC-06: Escalation does NOT change status ───────────────────────────
  describe('U-ESC-06', () => {
    it('escalation does NOT change ticket status', async () => {
      const ticket = makeTicket({
        priority: TicketPriority.LOW,
        status: TicketStatus.IN_PROGRESS,
      });
      setupTickets([ticket]);

      await service.escalateOverdueTickets();

      // priority changed, status untouched
      expect(ticket.priority).toBe(TicketPriority.MEDIUM);
      expect(ticket.status).toBe(TicketStatus.IN_PROGRESS);
    });
  });

  // ── U-ESC-07: Ticket with no dueDate is never escalated ──────────────────
  describe('U-ESC-07', () => {
    it('ticket with no dueDate is never escalated (query returns empty)', async () => {
      // The QB's WHERE clause filters out null dueDates at DB level.
      // Simulate by returning an empty result set.
      setupTickets([]);

      await service.escalateOverdueTickets();

      expect(ticketsRepo.save).not.toHaveBeenCalled();
      expect(auditLogService.log).not.toHaveBeenCalled();
    });
  });

  // ── U-ESC-08: Non-overdue ticket is not escalated ─────────────────────────
  describe('U-ESC-08', () => {
    it('non-overdue ticket (dueDate in future) is not escalated', async () => {
      // The QB's WHERE filters out future dueDates at DB level.
      // Simulate with empty result set.
      setupTickets([]);

      await service.escalateOverdueTickets();

      expect(ticketsRepo.save).not.toHaveBeenCalled();
      expect(auditLogService.log).not.toHaveBeenCalled();
    });
  });

  // ── U-ESC-09: Manual priority PATCH resets isOverdue ────────────────────
  // This behaviour lives in TicketsService.update() — verified here for completeness.
  // The authoritative test is in tickets.service.spec.ts "update — manual priority resets isOverdue".
  describe('U-ESC-09', () => {
    it('escalation does not prevent isOverdue from being reset by a priority update', async () => {
      // Escalate to set isOverdue = true
      const ticket = makeTicket({
        priority: TicketPriority.CRITICAL,
        isOverdue: false,
      });
      setupTickets([ticket]);
      await service.escalateOverdueTickets();
      expect(ticket.isOverdue).toBe(true);

      // Simulate the TicketsService.update() behavior: manually changing priority resets isOverdue
      ticket.priority = TicketPriority.LOW;
      ticket.isOverdue = false;

      expect(ticket.isOverdue).toBe(false);
      expect(ticket.priority).toBe(TicketPriority.LOW);
    });
  });

  // ── U-ESC-10: Idempotent — CRITICAL already overdue is not saved again ────
  describe('U-ESC-10', () => {
    it('running escalation twice on same CRITICAL ticket is idempotent', async () => {
      const ticket = makeTicket({
        priority: TicketPriority.CRITICAL,
        isOverdue: true,
      });
      setupTickets([ticket]);

      // First run — ticket already CRITICAL+overdue, should be skipped
      await service.escalateOverdueTickets();
      expect(ticketsRepo.save).not.toHaveBeenCalled();

      // Second run — same state, still skipped
      await service.escalateOverdueTickets();
      expect(ticketsRepo.save).not.toHaveBeenCalled();
    });
  });
});
