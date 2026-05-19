import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { ProjectsService } from './projects.service';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole, User } from '../entities/user.entity';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Ticket, TicketStatus } from '../entities/ticket.entity';

@Controller('projects')
export class ProjectsController {
  constructor(
    private readonly projectsService: ProjectsService,
    @InjectRepository(Ticket)
    private readonly ticketsRepo: Repository<Ticket>,
    @InjectRepository(User)
    private readonly usersRepo: Repository<User>,
  ) {}

  @Post()
  @HttpCode(200)
  create(@Body() dto: CreateProjectDto, @CurrentUser() user: User) {
    return this.projectsService.create(dto, user.username);
  }

  @Get()
  findAll() {
    return this.projectsService.findAll();
  }

  // IMPORTANT: static routes must come BEFORE /:id
  @Roles(UserRole.ADMIN)
  @Get('deleted')
  findDeleted() {
    return this.projectsService.findDeleted();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.projectsService.findOne(id);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateProjectDto,
    @CurrentUser() user: User,
  ) {
    return this.projectsService.update(id, dto, user.username);
  }

  @Delete(':id')
  softDelete(@Param('id') id: string, @CurrentUser() user: User) {
    return this.projectsService.softDelete(id, user.username);
  }

  @Roles(UserRole.ADMIN)
  @Post(':id/restore')
  @HttpCode(200)
  restore(@Param('id') id: string, @CurrentUser() user: User) {
    return this.projectsService.restore(id, user.username);
  }

  @Get(':projectId/workload')
  async getWorkload(@Param('projectId') projectId: string) {
    const rows: Array<{
      userId: string;
      username: string;
      openTicketCount: string;
    }> = await this.ticketsRepo.query(
      `SELECT u.id as "userId", u.username, COUNT(t.id)::int as "openTicketCount"
         FROM users u
         LEFT JOIN tickets t ON t.assignee_id = u.id
           AND t.project_id = $1
           AND t.status != '${TicketStatus.DONE}'
           AND t.deleted_at IS NULL
         WHERE u.role = 'DEVELOPER'
         GROUP BY u.id, u.username
         ORDER BY "openTicketCount" ASC`,
      [projectId],
    );
    return rows.map((r) => ({
      userId: r.userId,
      username: r.username,
      openTicketCount: Number(r.openTicketCount),
    }));
  }
}
