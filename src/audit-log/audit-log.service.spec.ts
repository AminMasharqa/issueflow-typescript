import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { AuditLogService } from './audit-log.service';
import { AuditLog } from '../entities/audit-log.entity';

describe('AuditLogService', () => {
  let service: AuditLogService;
  let auditRepo: any;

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

  describe('log', () => {
    it('creates and saves an audit log entry', async () => {
      const entry = { id: 'log-1', actor: 'admin', action: 'CREATE_USER' };
      auditRepo.create.mockReturnValue(entry);
      auditRepo.save.mockResolvedValue(entry);

      await service.log('admin', 'CREATE_USER', 'USER', 'user-1', {
        username: 'admin',
      });

      expect(auditRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          actor: 'admin',
          action: 'CREATE_USER',
          entityType: 'USER',
          entityId: 'user-1',
        }),
      );
      expect(auditRepo.save).toHaveBeenCalledWith(entry);
    });

    it('logs SYSTEM actor for auto-assign', async () => {
      const entry = { id: 'log-2' };
      auditRepo.create.mockReturnValue(entry);
      auditRepo.save.mockResolvedValue(entry);

      await service.log('SYSTEM', 'AUTO_ASSIGN', 'TICKET', 'ticket-1', {
        assigneeId: 'dev-1',
      });

      expect(auditRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ actor: 'SYSTEM', action: 'AUTO_ASSIGN' }),
      );
    });

    it('service has NO update or delete methods (append-only)', () => {
      expect((service as any).update).toBeUndefined();
      expect((service as any).delete).toBeUndefined();
      expect((service as any).remove).toBeUndefined();
    });
  });

  describe('findAll', () => {
    it('applies actor filter', async () => {
      const andWhereMock = jest.fn().mockReturnThis();
      const getManyMock = jest.fn().mockResolvedValue([]);
      auditRepo.createQueryBuilder.mockReturnValue({
        orderBy: jest.fn().mockReturnThis(),
        andWhere: andWhereMock,
        getMany: getManyMock,
      });

      await service.findAll({ actor: 'admin' });

      expect(andWhereMock).toHaveBeenCalledWith('a.actor = :actor', {
        actor: 'admin',
      });
    });

    it('returns all when no filters given', async () => {
      const getManyMock = jest
        .fn()
        .mockResolvedValue([{ id: '1' }, { id: '2' }]);
      auditRepo.createQueryBuilder.mockReturnValue({
        orderBy: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getMany: getManyMock,
      });

      const result = await service.findAll({});
      expect(result).toHaveLength(2);
    });
  });
});
