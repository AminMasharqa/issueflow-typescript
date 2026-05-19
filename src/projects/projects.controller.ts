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
    return this.projectsService.create(dto, user.id);
  }

  @Get()
  findAll() {
    return this.projectsService.findAll();
  }

  // IMPORTANT: static routes must come BEFORE /:projectId
  @Roles(UserRole.ADMIN)
  @Get('deleted')
  findDeleted() {
    return this.projectsService.findDeleted();
  }

  @Get(':projectId')
  findOne(@Param('projectId') projectId: string) {
    return this.projectsService.findOne(projectId);
  }

  @Patch(':projectId')
  update(
    @Param('projectId') projectId: string,
    @Body() dto: UpdateProjectDto,
    @CurrentUser() user: User,
  ) {
    return this.projectsService.update(projectId, dto, user.id);
  }

  @Delete(':projectId')
  @HttpCode(200)
  softDelete(@Param('projectId') projectId: string, @CurrentUser() user: User) {
    return this.projectsService.softDelete(projectId, user.id);
  }

  @Roles(UserRole.ADMIN)
  @Post(':projectId/restore')
  @HttpCode(200)
  restore(@Param('projectId') projectId: string, @CurrentUser() user: User) {
    return this.projectsService.restore(projectId, user.id);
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
