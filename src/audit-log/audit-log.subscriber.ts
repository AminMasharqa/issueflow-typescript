import {
  DataSource,
  EntitySubscriberInterface,
  EventSubscriber,
} from 'typeorm';
import { AuditLog } from '../entities/audit-log.entity';

@EventSubscriber()
export class AuditLogSubscriber implements EntitySubscriberInterface<AuditLog> {
  constructor(dataSource: DataSource) {
    dataSource.subscribers.push(this);
  }

  listenTo() {
    return AuditLog;
  }

  beforeUpdate(): void {
    throw new Error('AuditLog records are immutable and cannot be updated');
  }

  beforeRemove(): void {
    throw new Error('AuditLog records are immutable and cannot be deleted');
  }
}
