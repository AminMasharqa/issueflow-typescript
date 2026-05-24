import { ApiProperty } from '@nestjs/swagger';
import { Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { Ticket } from './ticket.entity';

@Entity('ticket_dependencies')
export class TicketDependency {
  @ApiProperty({
    description: 'UUID of the ticket that is blocked',
    example: '550e8400-e29b-41d4-a716-446655440000',
    format: 'uuid',
  })
  @PrimaryColumn({ name: 'ticket_id' })
  ticketId: string;

  @ManyToOne(() => Ticket)
  @JoinColumn({ name: 'ticket_id' })
  ticket: Ticket;

  @ApiProperty({
    description: 'UUID of the ticket that blocks the target',
    example: '550e8400-e29b-41d4-a716-446655440001',
    format: 'uuid',
  })
  @PrimaryColumn({ name: 'blocked_by_id' })
  blockedById: string;

  @ManyToOne(() => Ticket)
  @JoinColumn({ name: 'blocked_by_id' })
  blockedBy: Ticket;
}
