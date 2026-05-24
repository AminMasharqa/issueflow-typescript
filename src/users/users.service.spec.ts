import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import * as bcrypt from 'bcrypt';
import { UsersService } from './users.service';
import { User, UserRole } from '../entities/user.entity';
import { AuditLogService } from '../audit-log/audit-log.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';

const makeUser = (overrides: Partial<User> = {}): User =>
  ({
    id: 'user-uuid-1',
    username: 'testuser',
    email: 'test@example.com',
    fullName: 'Test User',
    password: 'hashed_password',
    role: UserRole.DEVELOPER,
    createdAt: new Date(),
    ...overrides,
  }) as User;

const makeAdminUser = (overrides: Partial<User> = {}): User =>
  makeUser({ id: 'admin-uuid-1', role: UserRole.ADMIN, ...overrides });

describe('UsersService', () => {
  let service: UsersService;
  let repo: {
    findOne: jest.Mock;
    create: jest.Mock;
    save: jest.Mock;
    find: jest.Mock;
    remove: jest.Mock;
  };
  let auditLog: { log: jest.Mock };

  beforeEach(async () => {
    repo = {
      findOne: jest.fn(),
      create: jest.fn(),
      save: jest.fn(),
      find: jest.fn(),
      remove: jest.fn(),
    };
    auditLog = { log: jest.fn().mockResolvedValue(undefined) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: getRepositoryToken(User), useValue: repo },
        { provide: AuditLogService, useValue: auditLog },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  // U-USER-01
  it('U-USER-01: create() persists user with hashed password', async () => {
    repo.findOne.mockResolvedValue(null); // no duplicate
    const plainPassword = 'pass123';
    const createdUser = makeUser();
    repo.create.mockReturnValue(createdUser);
    repo.save.mockResolvedValue(createdUser);

    const dto: CreateUserDto = {
      username: 'testuser',
      email: 'test@example.com',
      fullName: 'Test User',
      password: plainPassword,
      role: UserRole.DEVELOPER,
    };

    const result = await service.create(dto);

    expect(result).toEqual(createdUser);
    // Verify the password stored is a bcrypt hash, not plaintext
    const savedArgs = repo.create.mock.calls[0][0];
    expect(savedArgs.password).not.toBe(plainPassword);
    const isHashed = await bcrypt.compare(plainPassword, savedArgs.password);
    expect(isHashed).toBe(true);
  });

  // U-USER-02
  it('U-USER-02: create() throws ConflictException for duplicate username', async () => {
    repo.findOne.mockResolvedValue(makeUser()); // existing user with same username

    await expect(
      service.create({
        username: 'testuser',
        email: 'other@example.com',
        fullName: 'Other',
        password: 'pass123',
        role: UserRole.DEVELOPER,
      }),
    ).rejects.toThrow(ConflictException);
  });

  // U-USER-03
  it('U-USER-03: create() throws ConflictException for duplicate email', async () => {
    repo.findOne.mockResolvedValue(makeUser({ username: 'different' })); // same email match

    await expect(
      service.create({
        username: 'newuser',
        email: 'test@example.com', // duplicate email
        fullName: 'New User',
        password: 'pass123',
        role: UserRole.DEVELOPER,
      }),
    ).rejects.toThrow(ConflictException);
  });

  // U-USER-04
  it('U-USER-04: create() rejects invalid role via DTO validation', async () => {
    const dto = plainToInstance(CreateUserDto, {
      username: 'testuser',
      email: 'test@example.com',
      fullName: 'Test User',
      password: 'pass123',
      role: 'SUPERUSER', // invalid
    });

    const errors = await validate(dto);
    const roleError = errors.find((e) => e.property === 'role');
    expect(roleError).toBeDefined();
    expect(roleError!.constraints).toHaveProperty('isEnum');
  });

  // U-USER-05
  it('U-USER-05: findOne() throws NotFoundException for missing id', async () => {
    repo.findOne.mockResolvedValue(null);

    await expect(service.findOne('non-existent-uuid')).rejects.toThrow(
      NotFoundException,
    );
  });

  // U-USER-06
  it('U-USER-06: update() patches only provided fields', async () => {
    const admin = makeAdminUser();
    const existingUser = makeUser({
      fullName: 'Old Name',
      role: UserRole.DEVELOPER,
    });
    repo.findOne.mockResolvedValue(existingUser);
    repo.save.mockImplementation(async (u: User) => u);

    const dto: UpdateUserDto = { fullName: 'New Name' }; // role not provided
    const result = await service.update(existingUser.id, dto, admin);

    expect(result.fullName).toBe('New Name');
    expect(result.role).toBe(UserRole.DEVELOPER); // unchanged
  });

  // U-USER-07
  it('U-USER-07: remove() hard deletes the user record', async () => {
    const admin = makeAdminUser();
    const targetUser = makeUser({ id: 'target-uuid' });
    repo.findOne
      .mockResolvedValueOnce(targetUser) // first findOne in remove() → found
      .mockResolvedValueOnce(null); // follow-up findOne → gone
    repo.remove.mockResolvedValue(undefined);

    await service.remove(targetUser.id, admin);

    expect(repo.remove).toHaveBeenCalledWith(targetUser);

    // Follow-up findOne should now throw NotFoundException
    await expect(service.findOne(targetUser.id)).rejects.toThrow(
      NotFoundException,
    );
  });
});
