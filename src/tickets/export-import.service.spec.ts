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

const makeTicket = (overrides: Partial<Ticket> = {}): Ticket =>
  ({
    id: 'ticket-uuid-1',
    title: 'Test Ticket',
    description: 'A description',
    status: TicketStatus.TODO,
    priority: TicketPriority.MEDIUM,
    type: TicketType.BUG,
    projectId: 'project-1',
    assigneeId: 'user-1',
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

describe('TicketsService – Export & Import (Phase 09)', () => {
  let service: TicketsService;
  let ticketsRepo: any;
  let projectsRepo: any;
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
      save: jest
        .fn()
        .mockImplementation(async (e: any) => ({ id: 'new-id', ...e })),
      findOne: jest.fn(),
      find: jest.fn(),
      query: jest.fn().mockResolvedValue([]),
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
  });

  // ─── U-EXP-01: exportCsv() returns all tickets as valid CSV ──────────────

  describe('U-EXP-01: exportCsv() returns all tickets for a project as valid CSV', () => {
    it('returns a CSV string with one data row per ticket', async () => {
      const tickets = [
        makeTicket({ id: 't1', title: 'First Ticket' }),
        makeTicket({ id: 't2', title: 'Second Ticket' }),
      ];
      ticketsRepo.find.mockResolvedValue(tickets);

      const csv = await service.exportCsv('project-1');

      expect(typeof csv).toBe('string');
      expect(csv.length).toBeGreaterThan(0);
      const lines = csv.trim().split('\n');
      expect(lines.length).toBe(3); // header + 2 data rows
    });
  });

  // ─── U-EXP-02: CSV header includes all required fields ───────────────────

  describe('U-EXP-02: CSV fields: id, title, description, status, priority, type, assigneeId', () => {
    it('header row contains all seven required fields', async () => {
      ticketsRepo.find.mockResolvedValue([makeTicket()]);

      const csv = await service.exportCsv('project-1');
      const headerRow = csv.split('\n')[0];

      expect(headerRow).toContain('id');
      expect(headerRow).toContain('title');
      expect(headerRow).toContain('description');
      expect(headerRow).toContain('status');
      expect(headerRow).toContain('priority');
      expect(headerRow).toContain('type');
      expect(headerRow).toContain('assigneeId');
    });
  });

  // ─── U-EXP-03: CSV escapes commas ────────────────────────────────────────

  describe('U-EXP-03: CSV correctly escapes commas inside field values', () => {
    it('wraps a title containing a comma in double-quotes', async () => {
      ticketsRepo.find.mockResolvedValue([
        makeTicket({ title: 'Hello, World' }),
      ]);

      const csv = await service.exportCsv('project-1');
      const dataRow = csv.split('\n')[1];

      expect(dataRow).toContain('"Hello, World"');
    });
  });

  // ─── U-EXP-04: CSV escapes double-quotes ─────────────────────────────────

  describe('U-EXP-04: CSV correctly escapes double-quotes inside field values', () => {
    it('doubles internal double-quotes per RFC 4180', async () => {
      ticketsRepo.find.mockResolvedValue([
        makeTicket({ title: 'Say "hello" now' }),
      ]);

      const csv = await service.exportCsv('project-1');
      const dataRow = csv.split('\n')[1];

      // RFC 4180: internal " is escaped as ""
      expect(dataRow).toContain('"Say ""hello"" now"');
    });
  });

  // ─── U-IMP-01: importCsv() creates valid rows ────────────────────────────

  describe('U-IMP-01: importCsv() creates all valid rows and returns { created, failed, errors }', () => {
    it('creates two valid rows and returns correct summary', async () => {
      projectsRepo.findOne.mockResolvedValue(makeProject());
      jest.spyOn(service, 'create').mockResolvedValue(makeTicket());

      const csv = Buffer.from(
        'title,description,status,priority,type,assigneeId\n' +
          'Ticket One,Desc one,TODO,MEDIUM,BUG,\n' +
          'Ticket Two,Desc two,TODO,HIGH,FEATURE,\n',
      );

      const result = await service.importCsv(csv, 'project-1', 'actor-1');

      expect(result.created).toBe(2);
      expect(result.failed).toBe(0);
      expect(result.errors).toHaveLength(0);
    });
  });

  // ─── U-IMP-02: Row missing title is counted in failed ────────────────────

  describe('U-IMP-02: Row missing required title is counted in failed', () => {
    it('counts a row with empty title in failed', async () => {
      projectsRepo.findOne.mockResolvedValue(makeProject());
      jest.spyOn(service, 'create').mockImplementation(async (dto) => {
        if (!dto.title) throw new Error('title should not be empty');
        return makeTicket({ title: dto.title });
      });

      const csv = Buffer.from(
        'title,description,status,priority,type,assigneeId\n' +
          ',Missing title row,TODO,MEDIUM,BUG,\n',
      );

      const result = await service.importCsv(csv, 'project-1', 'actor-1');

      expect(result.created).toBe(0);
      expect(result.failed).toBe(1);
    });
  });

  // ─── U-IMP-03: Row with invalid status enum counted in failed ─────────────

  describe('U-IMP-03: Row with invalid status enum is counted in failed', () => {
    it('counts a row with INVALID_STATUS as failed', async () => {
      projectsRepo.findOne.mockResolvedValue(makeProject());
      jest.spyOn(service, 'create').mockImplementation(async (dto) => {
        const validStatuses = Object.values(TicketStatus) as string[];
        if (dto.status && !validStatuses.includes(dto.status)) {
          throw new Error(
            `invalid input value for enum ticketstatus: "${dto.status}"`,
          );
        }
        return makeTicket();
      });

      const csv = Buffer.from(
        'title,description,status,priority,type,assigneeId\n' +
          'My Ticket,Desc,INVALID_STATUS,MEDIUM,BUG,\n',
      );

      const result = await service.importCsv(csv, 'project-1', 'actor-1');

      expect(result.created).toBe(0);
      expect(result.failed).toBe(1);
    });
  });

  // ─── U-IMP-04: Row with invalid priority enum counted in failed ───────────

  describe('U-IMP-04: Row with invalid priority enum is counted in failed', () => {
    it('counts a row with SUPER_HIGH priority as failed', async () => {
      projectsRepo.findOne.mockResolvedValue(makeProject());
      jest.spyOn(service, 'create').mockImplementation(async (dto) => {
        const validPriorities = Object.values(TicketPriority) as string[];
        if (dto.priority && !validPriorities.includes(dto.priority)) {
          throw new Error(
            `invalid input value for enum ticketpriority: "${dto.priority}"`,
          );
        }
        return makeTicket();
      });

      const csv = Buffer.from(
        'title,description,status,priority,type,assigneeId\n' +
          'My Ticket,Desc,TODO,SUPER_HIGH,BUG,\n',
      );

      const result = await service.importCsv(csv, 'project-1', 'actor-1');

      expect(result.created).toBe(0);
      expect(result.failed).toBe(1);
    });
  });

  // ─── U-IMP-05: Valid rows in a partially invalid file are still created ───

  describe('U-IMP-05: Valid rows in a partially invalid file are still created', () => {
    it('creates 2 valid rows and counts 1 invalid row separately', async () => {
      projectsRepo.findOne.mockResolvedValue(makeProject());
      jest.spyOn(service, 'create').mockImplementation(async (dto) => {
        if (!dto.title) throw new Error('title should not be empty');
        return makeTicket({ title: dto.title });
      });

      const csv = Buffer.from(
        'title,description,status,priority,type,assigneeId\n' +
          'Valid One,Desc,TODO,MEDIUM,BUG,\n' +
          ',Bad row,TODO,MEDIUM,BUG,\n' +
          'Valid Two,Desc,TODO,HIGH,FEATURE,\n',
      );

      const result = await service.importCsv(csv, 'project-1', 'actor-1');

      expect(result.created).toBe(2);
      expect(result.failed).toBe(1);
    });
  });

  // ─── U-IMP-06: errors array contains row number and reason ───────────────

  describe('U-IMP-06: errors array contains row number and reason for each failure', () => {
    it('error entry includes 1-indexed row number (excluding header) and reason', async () => {
      projectsRepo.findOne.mockResolvedValue(makeProject());
      jest.spyOn(service, 'create').mockImplementation(async (dto) => {
        if (!dto.title) throw new Error('title should not be empty');
        return makeTicket();
      });

      // Row 1 (i=0): valid — skipped by create spy
      // Row 2 (i=1): invalid title → errors.push(`row ${1+2}: ...`) → "row 3"
      const csv = Buffer.from(
        'title,description,status,priority,type,assigneeId\n' +
          'Valid Ticket,Desc,TODO,MEDIUM,BUG,\n' +
          ',Bad row,TODO,MEDIUM,BUG,\n',
      );

      const result = await service.importCsv(csv, 'project-1', 'actor-1');

      expect(result.errors).toHaveLength(1);
      expect(result.errors[0]).toMatch(/^row \d+:/);
      expect(result.errors[0]).toContain('title should not be empty');
    });
  });
});
