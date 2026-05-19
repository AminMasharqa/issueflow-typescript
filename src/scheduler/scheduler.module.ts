import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Ticket } from '../entities/ticket.entity';
import { EscalationService } from './escalation.service';
import { AuditLogModule } from '../audit-log/audit-log.module';

@Module({
  imports: [TypeOrmModule.forFeature([Ticket]), AuditLogModule],
  providers: [EscalationService],
  exports: [EscalationService],
})
export class SchedulerModule {}
