import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { Project } from '../entities/project.entity';
import { AuditLogService } from '../audit-log/audit-log.service';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';

@Injectable()
export class ProjectsService {
  constructor(
    @InjectRepository(Project)
    private readonly projectsRepository: Repository<Project>,
    private readonly auditLogService: AuditLogService,
  ) {}

  async create(
    dto: CreateProjectDto,
    actorUsername = 'SYSTEM',
  ): Promise<Project> {
    const project = this.projectsRepository.create({
      name: dto.name,
      description: dto.description,
      ownerId: dto.ownerId,
    });
    const saved = await this.projectsRepository.save(project);
    await this.auditLogService.log(
      actorUsername,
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
    actorUsername = 'SYSTEM',
  ): Promise<Project> {
    const project = await this.findOne(id);
    if (dto.name !== undefined) project.name = dto.name;
    if (dto.description !== undefined) project.description = dto.description;
    const saved = await this.projectsRepository.save(project);
    await this.auditLogService.log(
      actorUsername,
      'UPDATE_PROJECT',
      'PROJECT',
      id,
      dto as object,
    );
    return saved;
  }

  async softDelete(id: string, actorUsername = 'SYSTEM'): Promise<void> {
    const project = await this.findOne(id);
    project.deletedAt = new Date();
    await this.projectsRepository.save(project);
    await this.auditLogService.log(
      actorUsername,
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

  async restore(id: string, actorUsername = 'SYSTEM'): Promise<Project> {
    const project = await this.projectsRepository
      .createQueryBuilder('p')
      .where('p.id = :id AND p.deleted_at IS NOT NULL', { id })
      .getOne();
    if (!project)
      throw new NotFoundException(`Deleted project ${id} not found`);
    project.deletedAt = null;
    const saved = await this.projectsRepository.save(project);
    await this.auditLogService.log(
      actorUsername,
      'RESTORE_PROJECT',
      'PROJECT',
      id,
      {},
    );
    return saved;
  }
}
