import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { Project } from '../entities/project.entity';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';

@Injectable()
export class ProjectsService {
  constructor(
    @InjectRepository(Project)
    private readonly projectsRepository: Repository<Project>,
  ) {}

  async create(dto: CreateProjectDto): Promise<Project> {
    const project = this.projectsRepository.create({
      name: dto.name,
      description: dto.description,
      ownerId: dto.ownerId,
    });
    return this.projectsRepository.save(project);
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

  async update(id: string, dto: UpdateProjectDto): Promise<Project> {
    const project = await this.findOne(id);
    if (dto.name !== undefined) project.name = dto.name;
    if (dto.description !== undefined) project.description = dto.description;
    return this.projectsRepository.save(project);
  }

  async softDelete(id: string): Promise<void> {
    const project = await this.findOne(id);
    project.deletedAt = new Date();
    await this.projectsRepository.save(project);
  }

  findDeleted(): Promise<Project[]> {
    return this.projectsRepository
      .createQueryBuilder('p')
      .where('p.deleted_at IS NOT NULL')
      .getMany();
  }

  async restore(id: string): Promise<Project> {
    const project = await this.projectsRepository
      .createQueryBuilder('p')
      .where('p.id = :id AND p.deleted_at IS NOT NULL', { id })
      .getOne();
    if (!project) throw new NotFoundException(`Deleted project ${id} not found`);
    project.deletedAt = null;
    return this.projectsRepository.save(project);
  }
}
