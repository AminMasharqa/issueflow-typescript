import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';

export enum AuditActor {
  USER = 'USER',
  SYSTEM = 'SYSTEM',
}

@Entity('audit_logs')
export class AuditLog {
  @ApiProperty({
    description: 'Auto-generated UUID',
    example: '550e8400-e29b-41d4-a716-446655440000',
    format: 'uuid',
  })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /** "USER" or "SYSTEM" — identifies the type of actor. */
  @ApiProperty({
    description: 'Type of actor that triggered the event',
    enum: AuditActor,
    enumName: 'AuditActor',
    example: AuditActor.USER,
  })
  @Column({ type: 'enum', enum: AuditActor, default: AuditActor.USER })
  actor: AuditActor;

  /** UUID of the user who triggered the action; null for SYSTEM-initiated events. */
  @ApiPropertyOptional({
    description:
      'UUID of the user who triggered the action; null for SYSTEM events',
    example: '550e8400-e29b-41d4-a716-446655440001',
    format: 'uuid',
    nullable: true,
  })
  @Column({ name: 'performed_by', nullable: true })
  performedBy: string | null;

  @ApiProperty({
    description: 'Action identifier string',
    example: 'ticket.created',
  })
  @Column()
  action: string;

  @ApiProperty({ description: 'Type of entity affected', example: 'Ticket' })
  @Column({ name: 'entity_type' })
  entityType: string;

  @ApiProperty({
    description: 'UUID of the entity affected',
    example: '550e8400-e29b-41d4-a716-446655440002',
    format: 'uuid',
  })
  @Column({ name: 'entity_id' })
  entityId: string;

  @ApiPropertyOptional({
    description: 'Additional event payload (JSONB)',
    example: { title: 'Fix login crash', status: 'TODO' },
  })
  @Column({ type: 'jsonb', nullable: true })
  payload: object;

  @ApiProperty({
    description: 'Event creation timestamp',
    example: '2024-01-15T10:30:00.000Z',
  })
  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
