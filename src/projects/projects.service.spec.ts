import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotFoundException } from '@nestjs/common';
import { IsNull } from 'typeorm';
import { ProjectsService } from './projects.service';
import { Project } from '../entities/project.entity';
import { User, UserRole } from '../entities/user.entity';
import { AuditLogService } from '../audit-log/audit-log.service';

const makeUser = (overrides: Partial<User> = {}): User =>
  ({
    id: 'owner-uuid-1',
    username: 'owner',
    email: 'owner@test.com',
    fullName: 'Owner',
    password: 'hashed',
    role: UserRole.ADMIN,
    createdAt: new Date(),
    ...overrides,
  }) as User;

const makeProject = (overrides: Partial<Project> = {}): Project =>
  ({
    id: 'proj-uuid-1',
    name: 'Test Project',
    description: 'A project',
    ownerId: 'owner-uuid-1',
    owner: null,
    deletedAt: null,
    createdAt: new Date(),
    ...overrides,
  }) as unknown as Project;

describe('ProjectsService', () => {
  let service: ProjectsService;
  let projectRepo: {
    create: jest.Mock;
    save: jest.Mock;
    find: jest.Mock;
    findOne: jest.Mock;
    createQueryBuilder: jest.Mock;
  };
  let userRepo: { findOne: jest.Mock };
  let auditLog: { log: jest.Mock };

  beforeEach(async () => {
    projectRepo = {
      create: jest.fn(),
      save: jest.fn(),
      find: jest.fn(),
      findOne: jest.fn(),
      createQueryBuilder: jest.fn(),
    };
    userRepo = { findOne: jest.fn() };
    auditLog = { log: jest.fn().mockResolvedValue(undefined) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProjectsService,
        { provide: getRepositoryToken(Project), useValue: projectRepo },
        { provide: getRepositoryToken(User), useValue: userRepo },
        { provide: AuditLogService, useValue: auditLog },
      ],
    }).compile();

    service = module.get<ProjectsService>(ProjectsService);
  });

  // U-PROJ-01
  it('U-PROJ-01: create() stores name, description, and ownerId', async () => {
    const owner = makeUser();
    const project = makeProject();
    userRepo.findOne.mockResolvedValue(owner);
    projectRepo.create.mockReturnValue(project);
    projectRepo.save.mockResolvedValue(project);

    const result = await service.create(
      { name: 'Test Project', description: 'A project', ownerId: owner.id },
      owner.id,
    );

    expect(result.name).toBe('Test Project');
    expect(result.description).toBe('A project');
    expect(result.ownerId).toBe(owner.id);
    expect(projectRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Test Project', ownerId: owner.id }),
    );
  });

  // U-PROJ-02
  it('U-PROJ-02: create() throws NotFoundException if ownerId does not exist', async () => {
    userRepo.findOne.mockResolvedValue(null);

    await expect(
      service.create({ name: 'Project', ownerId: 'non-existent-uuid' }),
    ).rejects.toThrow(NotFoundException);
  });

  // U-PROJ-03
  it('U-PROJ-03: findOne() throws NotFoundException for missing project', async () => {
    projectRepo.findOne.mockResolvedValue(null);

    await expect(service.findOne('missing-uuid')).rejects.toThrow(
      NotFoundException,
    );
    expect(projectRepo.findOne).toHaveBeenCalledWith({
      where: { id: 'missing-uuid', deletedAt: IsNull() },
    });
  });

  // U-PROJ-04
  it('U-PROJ-04: update() only patches provided fields', async () => {
    const existing = makeProject({ name: 'Original', description: 'Old desc' });
    projectRepo.findOne.mockResolvedValue(existing);
    projectRepo.save.mockImplementation(async (p: Project) => p);

    const result = await service.update('proj-uuid-1', { name: 'New Name' });

    expect(result.name).toBe('New Name');
    expect(result.description).toBe('Old desc'); // unchanged
  });

  // U-PROJ-05
  it('U-PROJ-05: softDelete() sets deletedAt and hides project from findAll()', async () => {
    const project = makeProject({ deletedAt: null });
    projectRepo.findOne.mockResolvedValue(project);
    projectRepo.save.mockImplementation(async (p: Project) => p);

    await service.softDelete('proj-uuid-1', 'actor-uuid');

    expect(project.deletedAt).toBeInstanceOf(Date);

    // After soft delete, findAll() filters it out via deletedAt IS NULL
    projectRepo.find.mockResolvedValue([]); // repo returns nothing for this project
    const all = await service.findAll();
    expect(projectRepo.find).toHaveBeenCalledWith({
      where: { deletedAt: IsNull() },
    });
    expect(all).toHaveLength(0);
  });
});
