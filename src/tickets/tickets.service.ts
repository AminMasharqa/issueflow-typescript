import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { stringify } from 'csv-stringify/sync';
import { parse } from 'csv-parse/sync';
import { Ticket, TicketStatus } from '../entities/ticket.entity';
import { TicketDependency } from '../entities/ticket-dependency.entity';
import { Project } from '../entities/project.entity';
import { AuditLogService } from '../audit-log/audit-log.service';
import { CreateTicketDto } from './dto/create-ticket.dto';
import { UpdateTicketDto } from './dto/update-ticket.dto';

const STATUS_ORDER: Record<TicketStatus, number> = {
  [TicketStatus.TODO]: 0,
  [TicketStatus.IN_PROGRESS]: 1,
  [TicketStatus.IN_REVIEW]: 2,
  [TicketStatus.DONE]: 3,
};

@Injectable()
export class TicketsService {
  constructor(
    @InjectRepository(Ticket)
    private readonly ticketsRepo: Repository<Ticket>,
    @InjectRepository(TicketDependency)
    private readonly depsRepo: Repository<TicketDependency>,
    @InjectRepository(Project)
    private readonly projectsRepo: Repository<Project>,
    private readonly auditLogService: AuditLogService,
  ) {}

  async create(
    dto: CreateTicketDto,
    actorUsername = 'SYSTEM',
  ): Promise<Ticket> {
    const ticket = this.ticketsRepo.create({
      title: dto.title,
      description: dto.description,
      status: dto.status ?? TicketStatus.TODO,
      priority: dto.priority,
      type: dto.type,
      projectId: dto.projectId,
      assigneeId: dto.assigneeId ?? null,
      dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
    });

    if (!ticket.assigneeId) {
      const assigneeId = await this.autoAssign(dto.projectId);
      ticket.assigneeId = assigneeId ?? null;
      if (assigneeId) {
        // Log auto-assign after ticket is saved (done below)
      }
    }

    const saved = await this.ticketsRepo.save(ticket);

    if (saved.assigneeId && !dto.assigneeId) {
      await this.auditLogService.log(
        'SYSTEM',
        'AUTO_ASSIGN',
        'TICKET',
        saved.id,
        { assigneeId: saved.assigneeId },
      );
    }

    await this.auditLogService.log(
      actorUsername,
      'CREATE_TICKET',
      'TICKET',
      saved.id,
      { title: saved.title, projectId: saved.projectId },
    );

    return saved;
  }

  findByProject(projectId: string): Promise<Ticket[]> {
    return this.ticketsRepo.find({
      where: { projectId, deletedAt: IsNull() },
    });
  }

  async findOne(id: string): Promise<Ticket> {
    const ticket = await this.ticketsRepo.findOne({
      where: { id, deletedAt: IsNull() },
    });
    if (!ticket) throw new NotFoundException(`Ticket ${id} not found`);
    return ticket;
  }

  async findOneAny(id: string): Promise<Ticket> {
    const ticket = await this.ticketsRepo.findOne({ where: { id } });
    if (!ticket) throw new NotFoundException(`Ticket ${id} not found`);
    return ticket;
  }

  async update(
    id: string,
    dto: UpdateTicketDto,
    actorUsername = 'SYSTEM',
  ): Promise<Ticket> {
    const saved = await this.ticketsRepo.manager.transaction(
      async (manager) => {
        // Atomically acquire a session-level advisory lock scoped to this ticket id.
        // pg_try_advisory_xact_lock returns false immediately if another transaction
        // holds the lock — no waiting, no race window.
        const [{ locked }] = await manager.query(
          `SELECT pg_try_advisory_xact_lock(hashtext($1)) AS locked`,
          [id],
        );
        if (!locked) {
          throw new ConflictException(
            'Ticket is currently being updated by another request',
          );
        }

        const ticket = await manager.findOne(Ticket, {
          where: { id, deletedAt: IsNull() },
        });
        if (!ticket) throw new NotFoundException(`Ticket ${id} not found`);

        if (ticket.status === TicketStatus.DONE) {
          throw new BadRequestException(
            'Cannot update a ticket with status DONE',
          );
        }

        if (dto.status !== undefined) {
          if (STATUS_ORDER[dto.status] < STATUS_ORDER[ticket.status]) {
            throw new BadRequestException(
              `Cannot move status backward from ${ticket.status} to ${dto.status}`,
            );
          }
          if (dto.status === TicketStatus.DONE) {
            const blockers = await manager.find(TicketDependency, {
              where: { ticketId: id },
              relations: ['blockedBy'],
            });
            const unresolved = blockers.filter(
              (b) => b.blockedBy.status !== TicketStatus.DONE,
            );
            if (unresolved.length > 0) {
              throw new BadRequestException(
                `Ticket is blocked by unresolved tickets: ${unresolved.map((b) => b.blockedById).join(', ')}`,
              );
            }
          }
          ticket.status = dto.status;
        }

        if (dto.title !== undefined) ticket.title = dto.title;
        if (dto.description !== undefined) ticket.description = dto.description;
        if (dto.assigneeId !== undefined) ticket.assigneeId = dto.assigneeId;
        if (dto.dueDate !== undefined)
          ticket.dueDate = dto.dueDate ? new Date(dto.dueDate) : null;

        if (dto.priority !== undefined) {
          ticket.priority = dto.priority;
          ticket.isOverdue = false;
        }

        return manager.save(ticket);
        // Advisory lock is released automatically when the transaction commits.
      },
    );

    await this.auditLogService.log(
      actorUsername,
      'UPDATE_TICKET',
      'TICKET',
      id,
      dto as object,
    );
    return saved;
  }

  async softDelete(id: string, actorUsername = 'SYSTEM'): Promise<void> {
    const ticket = await this.findOne(id);
    ticket.deletedAt = new Date();
    await this.ticketsRepo.save(ticket);
    await this.auditLogService.log(
      actorUsername,
      'DELETE_TICKET',
      'TICKET',
      id,
      {},
    );
  }

  findDeleted(projectId: string): Promise<Ticket[]> {
    return this.ticketsRepo
      .createQueryBuilder('t')
      .where('t.project_id = :projectId AND t.deleted_at IS NOT NULL', {
        projectId,
      })
      .getMany();
  }

  async restore(id: string, actorUsername = 'SYSTEM'): Promise<Ticket> {
    const ticket = await this.ticketsRepo
      .createQueryBuilder('t')
      .where('t.id = :id AND t.deleted_at IS NOT NULL', { id })
      .getOne();
    if (!ticket) throw new NotFoundException(`Deleted ticket ${id} not found`);
    ticket.deletedAt = null;
    const saved = await this.ticketsRepo.save(ticket);
    await this.auditLogService.log(
      actorUsername,
      'RESTORE_TICKET',
      'TICKET',
      id,
      {},
    );
    return saved;
  }

  async exportCsv(projectId: string): Promise<string> {
    const tickets = await this.findByProject(projectId);
    return stringify(
      tickets.map((t) => ({
        id: t.id,
        title: t.title,
        description: t.description ?? '',
        status: t.status,
        priority: t.priority,
        type: t.type,
        assigneeId: t.assigneeId ?? '',
      })),
      { header: true, quoted: true },
    );
  }

  async importCsv(
    buffer: Buffer,
    projectId: string,
    actorUsername = 'SYSTEM',
  ): Promise<{ created: number; failed: number; errors: string[] }> {
    const project = await this.projectsRepo.findOne({
      where: { id: projectId, deletedAt: IsNull() },
    });
    if (!project) {
      throw new NotFoundException(`Project ${projectId} not found`);
    }

    const rows: any[] = parse(buffer, {
      columns: true,
      skip_empty_lines: true,
      relax_quotes: true,
    });

    let created = 0;
    let failed = 0;
    const errors: string[] = [];

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      try {
        await this.create(
          {
            title: row.title,
            description: row.description || undefined,
            status: row.status || undefined,
            priority: row.priority,
            type: row.type,
            projectId,
            assigneeId: row.assigneeId || undefined,
            dueDate: row.dueDate || undefined,
          },
          actorUsername,
        );
        created++;
      } catch (e) {
        failed++;
        errors.push(`row ${i + 2}: ${e.message}`);
      }
    }
    return { created, failed, errors };
  }

  // Auto-assign: least-loaded DEVELOPER in the project
  async autoAssign(projectId: string): Promise<string | null> {
    const result = await this.ticketsRepo.query(
      `SELECT u.id, COUNT(t.id) as open_count
       FROM users u
       LEFT JOIN tickets t ON t.assignee_id = u.id
         AND t.project_id = $1
         AND t.status != 'DONE'
         AND t.deleted_at IS NULL
       WHERE u.role = 'DEVELOPER'
       GROUP BY u.id, u.created_at
       ORDER BY open_count ASC, u.created_at ASC
       LIMIT 1`,
      [projectId],
    );
    return result.length > 0 ? result[0].id : null;
  }
}
