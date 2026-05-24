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
import {
  ApiBearerAuth,
  ApiBody,
  ApiNotFoundResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ProjectsService } from './projects.service';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole, User } from '../entities/user.entity';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Ticket, TicketStatus } from '../entities/ticket.entity';
import { Project } from '../entities/project.entity';

@ApiTags('projects')
@ApiBearerAuth('access-token')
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
  @ApiOperation({ summary: 'Create a new project' })
  @ApiBody({ type: CreateProjectDto })
  @ApiResponse({ status: 200, description: 'Project created', type: Project })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  create(@Body() dto: CreateProjectDto, @CurrentUser() user: User) {
    return this.projectsService.create(dto, user.id);
  }

  @Get()
  @ApiOperation({ summary: 'List all projects' })
  @ApiResponse({
    status: 200,
    description: 'Array of projects',
    type: [Project],
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  findAll() {
    return this.projectsService.findAll();
  }

  // IMPORTANT: static routes must come BEFORE /:projectId
  @Roles(UserRole.ADMIN)
  @Get('deleted')
  @ApiOperation({ summary: 'List soft-deleted projects (ADMIN only)' })
  @ApiResponse({
    status: 200,
    description: 'Array of soft-deleted projects',
    type: [Project],
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden — ADMIN role required' })
  findDeleted() {
    return this.projectsService.findDeleted();
  }

  @Get(':projectId')
  @ApiOperation({ summary: 'Get a project by ID' })
  @ApiParam({ name: 'projectId', description: 'Project UUID', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Project found', type: Project })
  @ApiNotFoundResponse({ description: 'Project not found' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  findOne(@Param('projectId') projectId: string) {
    return this.projectsService.findOne(projectId);
  }

  @Patch(':projectId')
  @ApiOperation({ summary: 'Update a project' })
  @ApiParam({ name: 'projectId', description: 'Project UUID', format: 'uuid' })
  @ApiBody({ type: UpdateProjectDto })
  @ApiResponse({ status: 200, description: 'Project updated', type: Project })
  @ApiNotFoundResponse({ description: 'Project not found' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  update(
    @Param('projectId') projectId: string,
    @Body() dto: UpdateProjectDto,
    @CurrentUser() user: User,
  ) {
    return this.projectsService.update(projectId, dto, user.id);
  }

  @Delete(':projectId')
  @HttpCode(200)
  @ApiOperation({ summary: 'Soft-delete a project' })
  @ApiParam({ name: 'projectId', description: 'Project UUID', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Project soft-deleted' })
  @ApiNotFoundResponse({ description: 'Project not found' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  softDelete(@Param('projectId') projectId: string, @CurrentUser() user: User) {
    return this.projectsService.softDelete(projectId, user.id);
  }

  @Roles(UserRole.ADMIN)
  @Post(':projectId/restore')
  @HttpCode(200)
  @ApiOperation({ summary: 'Restore a soft-deleted project (ADMIN only)' })
  @ApiParam({ name: 'projectId', description: 'Project UUID', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Project restored', type: Project })
  @ApiNotFoundResponse({ description: 'Project not found' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden — ADMIN role required' })
  restore(@Param('projectId') projectId: string, @CurrentUser() user: User) {
    return this.projectsService.restore(projectId, user.id);
  }

  @Get(':projectId/workload')
  @ApiOperation({ summary: 'Get developer workload summary for a project' })
  @ApiParam({ name: 'projectId', description: 'Project UUID', format: 'uuid' })
  @ApiResponse({
    status: 200,
    description: 'Array of developers with their open ticket counts',
    schema: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          userId: { type: 'string', format: 'uuid' },
          username: { type: 'string' },
          openTicketCount: { type: 'number' },
        },
      },
    },
  })
  @ApiNotFoundResponse({ description: 'Project not found' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getWorkload(@Param('projectId') projectId: string) {
    await this.projectsService.findOne(projectId);

    const rows: Array<{
      userId: string;
      username: string;
      openTicketCount: string;
    }> = await this.ticketsRepo.query(
      `SELECT u.id as "userId", u.username,
              COUNT(CASE WHEN t.status != '${TicketStatus.DONE}' THEN 1 END)::int AS "openTicketCount"
         FROM users u
         INNER JOIN tickets t ON t.assignee_id = u.id
           AND t.project_id = $1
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
