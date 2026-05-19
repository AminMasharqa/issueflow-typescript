import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditLog } from '../entities/audit-log.entity';

export interface AuditLogFilters {
  actor?: string;
  action?: string;
  entityType?: string;
  entityId?: string;
  from?: string;
  to?: string;
}

export interface AuditLogResponse {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  actor: string;
  performedBy: string | null;
  timestamp: Date;
  payload: object;
}

@Injectable()
export class AuditLogService {
  constructor(
    @InjectRepository(AuditLog)
    private readonly auditRepo: Repository<AuditLog>,
  ) {}

  async log(
    actor: string,
    action: string,
    entityType: string,
    entityId: string,
    payload: object = {},
  ): Promise<void> {
    const entry = this.auditRepo.create({
      actor,
      action,
      entityType,
      entityId,
      payload,
    });
    await this.auditRepo.save(entry);
  }

  private toResponse(log: AuditLog): AuditLogResponse {
    return {
      id: log.id,
      action: log.action,
      entityType: log.entityType,
      entityId: log.entityId,
      actor: log.actor,
      performedBy: log.actor !== 'SYSTEM' ? log.actor : null,
      timestamp: log.createdAt,
      payload: log.payload,
    };
  }

  async findAll(filters: AuditLogFilters): Promise<AuditLogResponse[]> {
    const qb = this.auditRepo
      .createQueryBuilder('a')
      .orderBy('a.created_at', 'DESC');

    if (filters.actor)
      qb.andWhere('a.actor = :actor', { actor: filters.actor });
    if (filters.action)
      qb.andWhere('a.action = :action', { action: filters.action });
    if (filters.entityType)
      qb.andWhere('a.entity_type = :entityType', {
        entityType: filters.entityType,
      });
    if (filters.entityId)
      qb.andWhere('a.entity_id = :entityId', { entityId: filters.entityId });
    if (filters.from)
      qb.andWhere('a.created_at >= :from', { from: new Date(filters.from) });
    if (filters.to)
      qb.andWhere('a.created_at <= :to', { to: new Date(filters.to) });

    const results = await qb.getMany();
    return results.map((r) => this.toResponse(r));
  }
}
