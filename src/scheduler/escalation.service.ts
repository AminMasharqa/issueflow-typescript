import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  Ticket,
  TicketPriority,
  TicketStatus,
} from '../entities/ticket.entity';
import { AuditLogService } from '../audit-log/audit-log.service';

const PRIORITY_UP: Record<string, TicketPriority> = {
  [TicketPriority.LOW]: TicketPriority.MEDIUM,
  [TicketPriority.MEDIUM]: TicketPriority.HIGH,
  [TicketPriority.HIGH]: TicketPriority.CRITICAL,
};

@Injectable()
export class EscalationService {
  private readonly logger = new Logger(EscalationService.name);

  constructor(
    @InjectRepository(Ticket)
    private readonly ticketsRepo: Repository<Ticket>,
    private readonly auditLogService: AuditLogService,
  ) {}

  @Cron(process.env.ESCALATION_CRON ?? '* * * * *')
  async escalateOverdueTickets(): Promise<void> {
    const now = new Date();
    const overdueTickets = await this.ticketsRepo
      .createQueryBuilder('t')
      .where('t.due_date IS NOT NULL')
      .andWhere('t.due_date < :now', { now })
      .andWhere('t.status != :done', { done: TicketStatus.DONE })
      .andWhere('t.deleted_at IS NULL')
      .getMany();

    for (const ticket of overdueTickets) {
      const oldPriority = ticket.priority;

      if (ticket.priority === TicketPriority.CRITICAL) {
        if (!ticket.isOverdue) {
          ticket.isOverdue = true;
          await this.ticketsRepo.save(ticket);
          await this.auditLogService.log(
            null,
            'ESCALATE_PRIORITY',
            'TICKET',
            ticket.id,
            { oldPriority, newPriority: ticket.priority, isOverdue: true },
          );
        }
      } else {
        const newPriority = PRIORITY_UP[ticket.priority];
        ticket.priority = newPriority;
        if (newPriority === TicketPriority.CRITICAL) {
          ticket.isOverdue = true;
        }
        await this.ticketsRepo.save(ticket);
        await this.auditLogService.log(
          null,
          'ESCALATE_PRIORITY',
          'TICKET',
          ticket.id,
          { oldPriority, newPriority },
        );
      }
    }

    if (overdueTickets.length > 0) {
      this.logger.log(`Escalated ${overdueTickets.length} overdue ticket(s)`);
    }
  }
}
