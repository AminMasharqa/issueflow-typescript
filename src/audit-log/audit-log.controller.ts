import { Controller, Get, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { AuditLogService } from './audit-log.service';
import { AuditLog } from '../entities/audit-log.entity';

@ApiTags('audit-logs')
@ApiBearerAuth('access-token')
@Controller('audit-logs')
export class AuditLogController {
  constructor(private readonly auditLogService: AuditLogService) {}

  @Get()
  @ApiOperation({ summary: 'List audit log entries with optional filters' })
  @ApiQuery({
    name: 'actor',
    required: false,
    description: 'Filter by actor type (USER or SYSTEM)',
    example: 'USER',
  })
  @ApiQuery({
    name: 'action',
    required: false,
    description: 'Filter by action string',
    example: 'ticket.created',
  })
  @ApiQuery({
    name: 'entityType',
    required: false,
    description: 'Filter by entity type',
    example: 'Ticket',
  })
  @ApiQuery({
    name: 'entityId',
    required: false,
    description: 'Filter by entity UUID',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiQuery({
    name: 'from',
    required: false,
    description: 'Start of date range (ISO-8601)',
    example: '2024-01-01T00:00:00.000Z',
  })
  @ApiQuery({
    name: 'to',
    required: false,
    description: 'End of date range (ISO-8601)',
    example: '2024-12-31T23:59:59.000Z',
  })
  @ApiResponse({
    status: 200,
    description: 'Array of audit log entries',
    type: [AuditLog],
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  findAll(
    @Query('actor') actor?: string,
    @Query('action') action?: string,
    @Query('entityType') entityType?: string,
    @Query('entityId') entityId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.auditLogService.findAll({
      actor,
      action,
      entityType,
      entityId,
      from,
      to,
    });
  }
}
