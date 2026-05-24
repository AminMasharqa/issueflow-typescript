import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { AuditLogService } from './audit-log.service';
import { AuditLog, AuditActor } from '../entities/audit-log.entity';

describe('AuditLogService – Phase 06', () => {
  let service: AuditLogService;
  let auditRepo: {
    create: jest.Mock;
    save: jest.Mock;
    createQueryBuilder: jest.Mock;
  };

  function makeQbMock(rows: Partial<AuditLog>[] = []) {
    const qb = {
      orderBy: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue(rows),
    };
    auditRepo.createQueryBuilder.mockReturnValue(qb);
    return qb;
  }

  function makeLogRow(overrides: Partial<AuditLog> = {}): AuditLog {
    return {
      id: 'log-1',
      action: 'CREATE_TICKET',
      entityType: 'TICKET',
      entityId: 'ticket-1',
      actor: AuditActor.USER,
      performedBy: 'user-1',
      payload: {},
      createdAt: new Date('2024-06-01T10:00:00Z'),
      ...overrides,
    } as AuditLog;
  }

  beforeEach(async () => {
    const mockRepo = {
      create: jest.fn(),
      save: jest.fn(),
      createQueryBuilder: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuditLogService,
        { provide: getRepositoryToken(AuditLog), useValue: mockRepo },
      ],
    }).compile();

    service = module.get<AuditLogService>(AuditLogService);
    auditRepo = mockRepo;
  });

  // ─────────────────────────────────────────────────────────────
  // U-AUDIT-01 – log() persists entry with correct actor, action, entity, entityId
  // ─────────────────────────────────────────────────────────────
  describe('U-AUDIT-01', () => {
    it('persists entry with actor=USER, correct action, entityType and entityId', async () => {
      const entry = makeLogRow();
      auditRepo.create.mockReturnValue(entry);
      auditRepo.save.mockResolvedValue(entry);

      await service.log('user-1', 'CREATE_TICKET', 'TICKET', 'ticket-1', {
        title: 'Fix bug',
      });

      expect(auditRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          actor: AuditActor.USER,
          performedBy: 'user-1',
          action: 'CREATE_TICKET',
          entityType: 'TICKET',
          entityId: 'ticket-1',
        }),
      );
      expect(auditRepo.save).toHaveBeenCalledWith(entry);
    });
  });

  // ─────────────────────────────────────────────────────────────
  // U-AUDIT-02 – Auto-assignment creates entry with actor = SYSTEM
  // ─────────────────────────────────────────────────────────────
  describe('U-AUDIT-02', () => {
    it('sets actor=SYSTEM and performedBy=null when actorId is null', async () => {
      const entry = makeLogRow({
        actor: AuditActor.SYSTEM,
        performedBy: null,
      });
      auditRepo.create.mockReturnValue(entry);
      auditRepo.save.mockResolvedValue(entry);

      await service.log(null, 'AUTO_ASSIGN', 'TICKET', 'ticket-1', {
        assigneeId: 'dev-1',
      });

      expect(auditRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          actor: AuditActor.SYSTEM,
          performedBy: null,
          action: 'AUTO_ASSIGN',
        }),
      );
      expect(auditRepo.save).toHaveBeenCalledWith(entry);
    });
  });

  // ─────────────────────────────────────────────────────────────
  // U-AUDIT-03 – findAll() returns logs ordered descending by timestamp
  // ─────────────────────────────────────────────────────────────
  describe('U-AUDIT-03', () => {
    it('calls orderBy with created_at DESC', async () => {
      const newerRow = makeLogRow({
        id: 'log-2',
        createdAt: new Date('2024-06-02T12:00:00Z'),
      });
      const olderRow = makeLogRow({
        id: 'log-1',
        createdAt: new Date('2024-06-01T10:00:00Z'),
      });
      const qb = makeQbMock([newerRow, olderRow]);

      const results = await service.findAll({});

      expect(qb.orderBy).toHaveBeenCalledWith('a.created_at', 'DESC');
      // First result is the newer entry (as the mock returns them in DESC order)
      expect(results[0].timestamp).toEqual(newerRow.createdAt);
      expect(results[1].timestamp).toEqual(olderRow.createdAt);
      expect(results[0].timestamp > results[1].timestamp).toBe(true);
    });
  });

  // ─────────────────────────────────────────────────────────────
  // U-AUDIT-04 – findAll({ action }) filters correctly
  // ─────────────────────────────────────────────────────────────
  describe('U-AUDIT-04', () => {
    it('applies action filter via andWhere', async () => {
      const row = makeLogRow({ action: 'CREATE_TICKET' });
      const qb = makeQbMock([row]);

      const results = await service.findAll({ action: 'CREATE_TICKET' });

      expect(qb.andWhere).toHaveBeenCalledWith('a.action = :action', {
        action: 'CREATE_TICKET',
      });
      expect(results).toHaveLength(1);
      expect(results[0].action).toBe('CREATE_TICKET');
    });
  });

  // ─────────────────────────────────────────────────────────────
  // U-AUDIT-05 – findAll({ entityType }) filters correctly
  // ─────────────────────────────────────────────────────────────
  describe('U-AUDIT-05', () => {
    it('applies entityType filter via andWhere', async () => {
      const row = makeLogRow({ entityType: 'PROJECT' });
      const qb = makeQbMock([row]);

      const results = await service.findAll({ entityType: 'PROJECT' });

      expect(qb.andWhere).toHaveBeenCalledWith(
        'a.entity_type = :entityType',
        { entityType: 'PROJECT' },
      );
      expect(results).toHaveLength(1);
      expect(results[0].entityType).toBe('PROJECT');
    });
  });

  // ─────────────────────────────────────────────────────────────
  // U-AUDIT-06 – findAll({ entityId }) filters correctly
  // ─────────────────────────────────────────────────────────────
  describe('U-AUDIT-06', () => {
    it('applies entityId filter via andWhere', async () => {
      const row = makeLogRow({ entityId: 'project-abc' });
      const qb = makeQbMock([row]);

      const results = await service.findAll({ entityId: 'project-abc' });

      expect(qb.andWhere).toHaveBeenCalledWith(
        'a.entity_id = :entityId',
        { entityId: 'project-abc' },
      );
      expect(results).toHaveLength(1);
      expect(results[0].entityId).toBe('project-abc');
    });
  });

  // ─────────────────────────────────────────────────────────────
  // U-AUDIT-07 – Log is NOT created for read-only operations (GET)
  // ─────────────────────────────────────────────────────────────
  describe('U-AUDIT-07', () => {
    it('does NOT call save when findAll is invoked (read-only)', async () => {
      makeQbMock([]);

      await service.findAll({});

      expect(auditRepo.save).not.toHaveBeenCalled();
    });

    it('AuditLogService has no update or delete methods (append-only)', () => {
      expect((service as any).update).toBeUndefined();
      expect((service as any).delete).toBeUndefined();
      expect((service as any).remove).toBeUndefined();
    });
  });
});
