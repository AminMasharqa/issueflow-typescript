import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';
import { TicketPriority, TicketStatus } from '../../entities/ticket.entity';

export class UpdateTicketDto {
  @ApiPropertyOptional({
    description: 'Ticket title',
    example: 'Fix login page crash',
  })
  @IsOptional()
  @IsString()
  title?: string;

  @ApiPropertyOptional({
    description: 'Detailed description',
    example: 'Updated description after investigation.',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    description: 'Ticket status',
    enum: TicketStatus,
    enumName: 'TicketStatus',
    example: TicketStatus.IN_PROGRESS,
  })
  @IsOptional()
  @IsEnum(TicketStatus)
  status?: TicketStatus;

  @ApiPropertyOptional({
    description: 'Ticket priority',
    enum: TicketPriority,
    enumName: 'TicketPriority',
    example: TicketPriority.HIGH,
  })
  @IsOptional()
  @IsEnum(TicketPriority)
  priority?: TicketPriority;

  @ApiPropertyOptional({
    description: 'Assignee user UUID',
    example: '550e8400-e29b-41d4-a716-446655440001',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  assigneeId?: string;

  @ApiPropertyOptional({
    description: 'Due date (ISO-8601)',
    example: '2024-06-30T23:59:59.000Z',
  })
  @IsOptional()
  @IsDateString()
  dueDate?: string;
}
