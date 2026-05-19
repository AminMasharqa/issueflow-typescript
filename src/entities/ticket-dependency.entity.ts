import { Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { Ticket } from './ticket.entity';

@Entity('ticket_dependencies')
export class TicketDependency {
  @PrimaryColumn({ name: 'ticket_id' })
  ticketId: string;

  @ManyToOne(() => Ticket)
  @JoinColumn({ name: 'ticket_id' })
  ticket: Ticket;

  @PrimaryColumn({ name: 'blocked_by_id' })
  blockedById: string;

  @ManyToOne(() => Ticket)
  @JoinColumn({ name: 'blocked_by_id' })
  blockedBy: Ticket;
}
