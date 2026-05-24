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
import { Ticket } from './ticket.entity';

@Entity('attachments')
export class Attachment {
  @ApiProperty({
    description: 'Auto-generated UUID',
    example: '550e8400-e29b-41d4-a716-446655440000',
    format: 'uuid',
  })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({
    description: 'UUID of the ticket this attachment belongs to',
    example: '550e8400-e29b-41d4-a716-446655440001',
    format: 'uuid',
  })
  @Column({ name: 'ticket_id' })
  ticketId: string;

  @ManyToOne(() => Ticket)
  @JoinColumn({ name: 'ticket_id' })
  ticket: Ticket;

  @ApiProperty({ description: 'Original file name', example: 'screenshot.png' })
  @Column()
  filename: string;

  @ApiProperty({
    description: 'MIME type of the uploaded file',
    example: 'image/png',
  })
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
  @ApiPropertyOptional({
    description:
      'Pre-signed download URL (expires after PRESIGN_EXPIRES_SECONDS seconds)',
    example: 'https://s3.example.com/bucket/key?X-Amz-Expires=900',
  })
  downloadUrl?: string;
}
