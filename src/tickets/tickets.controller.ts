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
import { TicketsService } from './tickets.service';
import { CreateTicketDto } from './dto/create-ticket.dto';
import { UpdateTicketDto } from './dto/update-ticket.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole, User } from '../entities/user.entity';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@Controller('tickets')
export class TicketsController {
  constructor(private readonly ticketsService: TicketsService) {}

  @Post()
  @HttpCode(200)
  create(@Body() dto: CreateTicketDto, @CurrentUser() user: User) {
    return this.ticketsService.create(dto, user.id);
  }

  @Get()
  findAll(@Query('projectId') projectId: string) {
    if (!projectId) {
      throw new BadRequestException('projectId query parameter is required');
    }
    return this.ticketsService.findByProject(projectId);
  }

  // Static routes BEFORE /:ticketId
  @Get('export')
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
  findDeleted(@Query('projectId') projectId: string) {
    if (!projectId) {
      throw new BadRequestException('projectId query parameter is required');
    }
    return this.ticketsService.findDeleted(projectId);
  }

  @Post('import')
  @HttpCode(200)
  @UseInterceptors(FileInterceptor('file'))
  importCsv(
    @UploadedFile() file: Express.Multer.File,
    @Body('projectId') projectId: string,
    @CurrentUser() user: User,
  ) {
    if (!file) {
      throw new BadRequestException('file is required');
    }
    if (!projectId) {
      throw new BadRequestException('projectId is required');
    }
    return this.ticketsService.importCsv(file.buffer, projectId, user.id);
  }

  @Get(':ticketId')
  findOne(@Param('ticketId') ticketId: string) {
    return this.ticketsService.findOne(ticketId);
  }

  @Patch(':ticketId')
  update(
    @Param('ticketId') ticketId: string,
    @Body() dto: UpdateTicketDto,
    @CurrentUser() user: User,
  ) {
    return this.ticketsService.update(ticketId, dto, user.id);
  }

  @Delete(':ticketId')
  @HttpCode(200)
  softDelete(@Param('ticketId') ticketId: string, @CurrentUser() user: User) {
    return this.ticketsService.softDelete(ticketId, user.id);
  }

  @Roles(UserRole.ADMIN)
  @Post(':ticketId/restore')
  @HttpCode(200)
  restore(@Param('ticketId') ticketId: string, @CurrentUser() user: User) {
    return this.ticketsService.restore(ticketId, user.id);
  }
}
