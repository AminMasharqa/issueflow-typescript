import { Exclude } from 'class-transformer';
import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Ticket } from './ticket.entity';

@Entity('attachments')
export class Attachment {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'ticket_id' })
  ticketId: string;

  @ManyToOne(() => Ticket)
  @JoinColumn({ name: 'ticket_id' })
  ticket: Ticket;

  @Column()
  filename: string;

  @Column({ name: 'mime_type' })
  contentType: string;

  @Exclude()
  @Column({ name: 'size_bytes', type: 'bigint' })
  sizeBytes: number;

  @Exclude()
  @Column({ name: 's3_key' })
  s3Key: string;

  @Exclude()
  @CreateDateColumn({ name: 'uploaded_at' })
  uploadedAt: Date;

  /** Virtual property: populated at runtime with a presigned download URL. */
  downloadUrl?: string;
}
