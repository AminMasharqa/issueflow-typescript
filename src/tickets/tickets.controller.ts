import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Response } from 'express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiNotFoundResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { TicketsService } from './tickets.service';
import { CreateTicketDto } from './dto/create-ticket.dto';
import { UpdateTicketDto } from './dto/update-ticket.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole, User } from '../entities/user.entity';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Ticket } from '../entities/ticket.entity';

@ApiTags('tickets')
@ApiBearerAuth('access-token')
@Controller('tickets')
export class TicketsController {
  constructor(private readonly ticketsService: TicketsService) {}

  @Post()
  @HttpCode(200)
  @ApiOperation({ summary: 'Create a new ticket' })
  @ApiBody({ type: CreateTicketDto })
  @ApiResponse({ status: 200, description: 'Ticket created', type: Ticket })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  create(@Body() dto: CreateTicketDto, @CurrentUser() user: User) {
    return this.ticketsService.create(dto, user.id);
  }

  @Get()
  @ApiOperation({ summary: 'List all tickets for a project' })
  @ApiQuery({
    name: 'projectId',
    required: true,
    description: 'Project UUID',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiResponse({ status: 200, description: 'Array of tickets', type: [Ticket] })
  @ApiResponse({
    status: 400,
    description: 'projectId query parameter is required',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  findAll(@Query('projectId') projectId: string) {
    if (!projectId) {
      throw new BadRequestException('projectId query parameter is required');
    }
    return this.ticketsService.findByProject(projectId);
  }

  // Static routes BEFORE /:ticketId
  @Get('export')
  @ApiOperation({ summary: 'Export tickets as CSV for a project' })
  @ApiQuery({
    name: 'projectId',
    required: true,
    description: 'Project UUID',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiResponse({
    status: 200,
    description: 'CSV file download',
    schema: { type: 'string', format: 'binary' },
  })
  @ApiResponse({
    status: 400,
    description: 'projectId query parameter is required',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async exportCsv(@Query('projectId') projectId: string, @Res() res: Response) {
    if (!projectId) {
      throw new BadRequestException('projectId query parameter is required');
    }
    const csv = await this.ticketsService.exportCsv(projectId);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="tickets.csv"');
    res.send(csv);
  }

  @Roles(UserRole.ADMIN)
  @Get('deleted')
  @ApiOperation({
    summary: 'List soft-deleted tickets for a project (ADMIN only)',
  })
  @ApiQuery({
    name: 'projectId',
    required: true,
    description: 'Project UUID',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiResponse({
    status: 200,
    description: 'Array of soft-deleted tickets',
    type: [Ticket],
  })
  @ApiResponse({
    status: 400,
    description: 'projectId query parameter is required',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden — ADMIN role required' })
  findDeleted(@Query('projectId') projectId: string) {
    if (!projectId) {
      throw new BadRequestException('projectId query parameter is required');
    }
    return this.ticketsService.findDeleted(projectId);
  }

  @Post('import')
  @HttpCode(200)
  @UseInterceptors(FileInterceptor('file'))
  @ApiOperation({ summary: 'Import tickets from a CSV file' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file', 'projectId'],
      properties: {
        file: {
          type: 'string',
          format: 'binary',
          description: 'CSV file to import',
        },
        projectId: {
          type: 'string',
          format: 'uuid',
          example: '550e8400-e29b-41d4-a716-446655440000',
        },
      },
    },
  })
  @ApiResponse({ status: 200, description: 'Import result summary' })
  @ApiResponse({
    status: 400,
    description: 'file or projectId missing / invalid CSV',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  importCsv(
    @UploadedFile() file: Express.Multer.File,
    @Body('projectId') projectId: string,
    @CurrentUser() user: User,
  ) {
    if (!file) {
      throw new BadRequestException('file is required');
    }
    const allowedMimeTypes = ['text/csv', 'text/plain', 'application/csv'];
    if (!allowedMimeTypes.includes(file.mimetype)) {
      throw new BadRequestException('Only CSV files are accepted (text/csv)');
    }
    if (!projectId) {
      throw new BadRequestException('projectId is required');
    }
    return this.ticketsService.importCsv(file.buffer, projectId, user.id);
  }

  @Get(':ticketId')
  @ApiOperation({ summary: 'Get a ticket by ID' })
  @ApiParam({ name: 'ticketId', description: 'Ticket UUID', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Ticket found', type: Ticket })
  @ApiNotFoundResponse({ description: 'Ticket not found' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  findOne(@Param('ticketId') ticketId: string) {
    return this.ticketsService.findOne(ticketId);
  }

  @Patch(':ticketId')
  @ApiOperation({ summary: 'Update a ticket' })
  @ApiParam({ name: 'ticketId', description: 'Ticket UUID', format: 'uuid' })
  @ApiBody({ type: UpdateTicketDto })
  @ApiResponse({ status: 200, description: 'Ticket updated', type: Ticket })
  @ApiNotFoundResponse({ description: 'Ticket not found' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  update(
    @Param('ticketId') ticketId: string,
    @Body() dto: UpdateTicketDto,
    @CurrentUser() user: User,
  ) {
    return this.ticketsService.update(ticketId, dto, user.id);
  }

  @Delete(':ticketId')
  @HttpCode(200)
  @ApiOperation({ summary: 'Soft-delete a ticket' })
  @ApiParam({ name: 'ticketId', description: 'Ticket UUID', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Ticket soft-deleted' })
  @ApiNotFoundResponse({ description: 'Ticket not found' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  softDelete(@Param('ticketId') ticketId: string, @CurrentUser() user: User) {
    return this.ticketsService.softDelete(ticketId, user.id);
  }

  @Roles(UserRole.ADMIN)
  @Post(':ticketId/restore')
  @HttpCode(200)
  @ApiOperation({ summary: 'Restore a soft-deleted ticket (ADMIN only)' })
  @ApiParam({ name: 'ticketId', description: 'Ticket UUID', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Ticket restored', type: Ticket })
  @ApiNotFoundResponse({ description: 'Ticket not found' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden — ADMIN role required' })
  restore(@Param('ticketId') ticketId: string, @CurrentUser() user: User) {
    return this.ticketsService.restore(ticketId, user.id);
  }
}
