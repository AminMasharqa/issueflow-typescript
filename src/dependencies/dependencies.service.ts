import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TicketDependency } from '../entities/ticket-dependency.entity';
import { Ticket, TicketStatus } from '../entities/ticket.entity';
import { AuditLogService } from '../audit-log/audit-log.service';
import { AddDependencyDto } from './dto/add-dependency.dto';

export interface BlockerInfo {
  id: string;
  title: string;
  status: TicketStatus;
}

@Injectable()
export class DependenciesService {
  constructor(
    @InjectRepository(TicketDependency)
    private readonly depsRepo: Repository<TicketDependency>,
    @InjectRepository(Ticket)
    private readonly ticketsRepo: Repository<Ticket>,
    private readonly auditLogService: AuditLogService,
  ) {}

  async addDependency(
    ticketId: string,
    dto: AddDependencyDto,
    actorUsername = 'SYSTEM',
  ): Promise<TicketDependency> {
    if (ticketId === dto.blockedBy) {
      throw new BadRequestException('A ticket cannot block itself');
    }

    const ticket = await this.ticketsRepo.findOne({ where: { id: ticketId } });
    if (!ticket) throw new NotFoundException(`Ticket ${ticketId} not found`);

    const blocker = await this.ticketsRepo.findOne({
      where: { id: dto.blockedBy },
    });
    if (!blocker)
      throw new NotFoundException(`Ticket ${dto.blockedBy} not found`);

    if (ticket.projectId !== blocker.projectId) {
      throw new BadRequestException(
        'Both tickets must belong to the same project',
      );
    }

    const existing = await this.depsRepo.findOne({
      where: { ticketId, blockedById: dto.blockedBy },
    });
    if (existing) {
      throw new ConflictException('This dependency already exists');
    }

    const dep = this.depsRepo.create({ ticketId, blockedById: dto.blockedBy });
    const saved = await this.depsRepo.save(dep);

    await this.auditLogService.log(
      actorUsername,
      'ADD_DEPENDENCY',
      'TICKET',
      ticketId,
      { blockedBy: dto.blockedBy },
    );

    return saved;
  }

  async getDependencies(ticketId: string): Promise<BlockerInfo[]> {
    const deps = await this.depsRepo.find({
      where: { ticketId },
      relations: ['blockedBy'],
    });
    return deps.map((d) => ({
      id: d.blockedBy.id,
      title: d.blockedBy.title,
      status: d.blockedBy.status,
    }));
  }

  async removeDependency(
    ticketId: string,
    blockerId: string,
    actorUsername = 'SYSTEM',
  ): Promise<void> {
    const dep = await this.depsRepo.findOne({
      where: { ticketId, blockedById: blockerId },
    });
    if (!dep) {
      throw new NotFoundException('Dependency not found');
    }
    await this.depsRepo.remove(dep);
    await this.auditLogService.log(
      actorUsername,
      'REMOVE_DEPENDENCY',
      'TICKET',
      ticketId,
      { blockedBy: blockerId },
    );
  }
}
