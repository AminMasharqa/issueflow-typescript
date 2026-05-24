import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { Project } from '../entities/project.entity';
import { User } from '../entities/user.entity';
import { AuditLogService } from '../audit-log/audit-log.service';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';

@Injectable()
export class ProjectsService {
  constructor(
    @InjectRepository(Project)
    private readonly projectsRepository: Repository<Project>,
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
    private readonly auditLogService: AuditLogService,
  ) {}

  async create(
    dto: CreateProjectDto,
    actorId: string | null = null,
  ): Promise<Project> {
    const owner = await this.usersRepository.findOne({
      where: { id: dto.ownerId },
    });
    if (!owner) throw new NotFoundException(`User ${dto.ownerId} not found`);

    const project = this.projectsRepository.create({
      name: dto.name,
      description: dto.description,
      ownerId: dto.ownerId,
    });
    const saved = await this.projectsRepository.save(project);
    await this.auditLogService.log(
      actorId,
      'CREATE_PROJECT',
      'PROJECT',
      saved.id,
      { name: saved.name },
    );
    return saved;
  }

  findAll(): Promise<Project[]> {
    return this.projectsRepository.find({ where: { deletedAt: IsNull() } });
  }

  async findOne(id: string): Promise<Project> {
    const project = await this.projectsRepository.findOne({
      where: { id, deletedAt: IsNull() },
    });
    if (!project) throw new NotFoundException(`Project ${id} not found`);
    return project;
  }

  async update(
    id: string,
    dto: UpdateProjectDto,
    actorId: string | null = null,
  ): Promise<Project> {
    const project = await this.findOne(id);
    if (dto.name !== undefined) project.name = dto.name;
    if (dto.description !== undefined) project.description = dto.description;
    const saved = await this.projectsRepository.save(project);
    await this.auditLogService.log(
      actorId,
      'UPDATE_PROJECT',
      'PROJECT',
      id,
      dto as object,
    );
    return saved;
  }

  async softDelete(id: string, actorId: string | null = null): Promise<void> {
    const project = await this.findOne(id);
    project.deletedAt = new Date();
    await this.projectsRepository.save(project);
    await this.auditLogService.log(
      actorId,
      'DELETE_PROJECT',
      'PROJECT',
      id,
      {},
    );
  }

  findDeleted(): Promise<Project[]> {
    return this.projectsRepository
      .createQueryBuilder('p')
      .where('p.deleted_at IS NOT NULL')
      .getMany();
  }

  async restore(id: string, actorId: string | null = null): Promise<Project> {
    const project = await this.projectsRepository.findOne({ where: { id } });
    if (!project) throw new NotFoundException(`Project ${id} not found`);
    if (!project.deletedAt)
      throw new BadRequestException(`Project ${id} is not deleted`);
    project.deletedAt = null;
    const saved = await this.projectsRepository.save(project);
    await this.auditLogService.log(
      actorId,
      'RESTORE_PROJECT',
      'PROJECT',
      id,
      {},
    );
    return saved;
  }
}
