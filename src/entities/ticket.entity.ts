import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Exclude } from 'class-transformer';
import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from './user.entity';
import { Project } from './project.entity';

export enum TicketStatus {
  TODO = 'TODO',
  IN_PROGRESS = 'IN_PROGRESS',
  IN_REVIEW = 'IN_REVIEW',
  DONE = 'DONE',
}

export enum TicketPriority {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  CRITICAL = 'CRITICAL',
}

export enum TicketType {
  BUG = 'BUG',
  FEATURE = 'FEATURE',
  TECHNICAL = 'TECHNICAL',
}

@Entity('tickets')
export class Ticket {
  @ApiProperty({
    description: 'Auto-generated UUID',
    example: '550e8400-e29b-41d4-a716-446655440000',
    format: 'uuid',
  })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({ description: 'Ticket title', example: 'Fix login page crash' })
  @Column()
  title: string;

  @ApiProperty({
    description: 'Detailed description',
    example: 'The login page crashes on empty credentials.',
  })
  @Column({ nullable: true })
  description: string;

  @ApiProperty({
    description: 'Ticket status',
    enum: TicketStatus,
    enumName: 'TicketStatus',
    example: TicketStatus.TODO,
  })
  @Column({ type: 'enum', enum: TicketStatus, default: TicketStatus.TODO })
  status: TicketStatus;

  @ApiProperty({
    description: 'Ticket priority',
    enum: TicketPriority,
    enumName: 'TicketPriority',
    example: TicketPriority.MEDIUM,
  })
  @Column({ type: 'enum', enum: TicketPriority })
  priority: TicketPriority;

  @ApiProperty({
    description: 'Ticket type',
    enum: TicketType,
    enumName: 'TicketType',
    example: TicketType.BUG,
  })
  @Column({ type: 'enum', enum: TicketType })
  type: TicketType;

  @ApiProperty({
    description: 'Project UUID this ticket belongs to',
    example: '550e8400-e29b-41d4-a716-446655440000',
    format: 'uuid',
  })
  @Column({ name: 'project_id' })
  projectId: string;

  @ManyToOne(() => Project)
  @JoinColumn({ name: 'project_id' })
  project: Project;

  @ApiPropertyOptional({
    description: 'Assignee user UUID',
    example: '550e8400-e29b-41d4-a716-446655440001',
    format: 'uuid',
  })
  @Column({ name: 'assignee_id', nullable: true })
  assigneeId: string;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'assignee_id' })
  assignee: User;

  @ApiPropertyOptional({
    description: 'Due date',
    example: '2024-06-30T23:59:59.000Z',
  })
  @Column({ name: 'due_date', type: 'timestamptz', nullable: true })
  dueDate: Date;

  @ApiProperty({
    description: 'Whether the ticket is past its due date',
    example: false,
  })
  @Column({ name: 'is_overdue', default: false })
  isOverdue: boolean;

  @Exclude()
  @Column({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date;

  @Exclude()
  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
