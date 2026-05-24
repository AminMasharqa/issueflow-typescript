import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';
import {
  TicketPriority,
  TicketStatus,
  TicketType,
} from '../../entities/ticket.entity';

export class CreateTicketDto {
  @ApiProperty({ description: 'Ticket title', example: 'Fix login page crash' })
  @IsString({ message: 'title must be a string' })
  @IsNotEmpty({ message: 'title is required and cannot be empty' })
  title: string;

  @ApiProperty({
    description: 'Detailed description of the ticket',
    example: 'The login page crashes when the user submits empty credentials.',
  })
  @IsString({ message: 'description must be a string' })
  @IsNotEmpty({ message: 'description is required and cannot be empty' })
  description: string;

  @ApiProperty({
    description: 'Ticket status',
    enum: TicketStatus,
    enumName: 'TicketStatus',
    example: TicketStatus.TODO,
  })
  @IsEnum(TicketStatus, {
    message: 'status must be one of: TODO, IN_PROGRESS, IN_REVIEW, DONE',
  })
  @IsNotEmpty({ message: 'status is required' })
  status: TicketStatus;

  @ApiProperty({
    description: 'Ticket priority',
    enum: TicketPriority,
    enumName: 'TicketPriority',
    example: TicketPriority.MEDIUM,
  })
  @IsEnum(TicketPriority, {
    message: 'priority must be one of: LOW, MEDIUM, HIGH, CRITICAL',
  })
  @IsNotEmpty({ message: 'priority is required' })
  priority: TicketPriority;

  @ApiProperty({
    description: 'Ticket type',
    enum: TicketType,
    enumName: 'TicketType',
    example: TicketType.BUG,
  })
  @IsEnum(TicketType, {
    message: 'type must be one of: BUG, FEATURE, TECHNICAL',
  })
  @IsNotEmpty({ message: 'type is required' })
  type: TicketType;

  @ApiProperty({
    description: 'Project UUID this ticket belongs to',
    example: '550e8400-e29b-41d4-a716-446655440000',
    format: 'uuid',
  })
  @IsUUID('4', { message: 'projectId must be a valid UUID' })
  @IsNotEmpty({ message: 'projectId is required' })
  projectId: string;

  @ApiPropertyOptional({
    description: 'Assignee user UUID',
    example: '550e8400-e29b-41d4-a716-446655440001',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID('4', { message: 'assigneeId must be a valid UUID' })
  assigneeId?: string;

  @ApiPropertyOptional({
    description: 'Due date (ISO-8601)',
    example: '2024-06-30T23:59:59.000Z',
  })
  @IsOptional()
  @IsDateString({}, { message: 'dueDate must be a valid ISO-8601 date string' })
  dueDate?: string;
}
