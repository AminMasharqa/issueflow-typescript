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
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /** "USER" or "SYSTEM" — identifies the type of actor. */
  @Column({ type: 'enum', enum: AuditActor, default: AuditActor.USER })
  actor: AuditActor;

  /** UUID of the user who triggered the action; null for SYSTEM-initiated events. */
  @Column({ name: 'performed_by', nullable: true })
  performedBy: string | null;

  @Column()
  action: string;

  @Column({ name: 'entity_type' })
  entityType: string;

  @Column({ name: 'entity_id' })
  entityId: string;

  @Column({ type: 'jsonb', nullable: true })
  payload: object;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
