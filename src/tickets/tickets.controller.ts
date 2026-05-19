import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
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
import { UserRole } from '../entities/user.entity';

@Controller('tickets')
export class TicketsController {
  constructor(private readonly ticketsService: TicketsService) {}

  @Post()
  create(@Body() dto: CreateTicketDto, @Req() req: any) {
    return this.ticketsService.create(dto, req.user.id);
  }

  @Get()
  findAll(@Query('projectId') projectId: string) {
    return this.ticketsService.findByProject(projectId);
  }

  // Static routes BEFORE /:id
  @Get('export')
  async exportCsv(
    @Query('projectId') projectId: string,
    @Res() res: Response,
  ) {
    const csv = await this.ticketsService.exportCsv(projectId);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="tickets.csv"',
    );
    res.send(csv);
  }

  @Roles(UserRole.ADMIN)
  @Get('deleted')
  findDeleted(@Query('projectId') projectId: string) {
    return this.ticketsService.findDeleted(projectId);
  }

  @Post('import')
  @UseInterceptors(FileInterceptor('file'))
  importCsv(
    @UploadedFile() file: Express.Multer.File,
    @Body('projectId') projectId: string,
  ) {
    return this.ticketsService.importCsv(file.buffer, projectId);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.ticketsService.findOne(id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateTicketDto, @Req() req: any) {
    return this.ticketsService.update(id, dto, req.user.id);
  }

  @Delete(':id')
  softDelete(@Param('id') id: string) {
    return this.ticketsService.softDelete(id);
  }

  @Roles(UserRole.ADMIN)
  @Post(':id/restore')
  restore(@Param('id') id: string) {
    return this.ticketsService.restore(id);
  }
}
