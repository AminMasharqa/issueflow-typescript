import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { User, UserRole } from '../entities/user.entity';
import { AuditLogService } from '../audit-log/audit-log.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
    private readonly auditLogService: AuditLogService,
  ) {}

  async create(
    dto: CreateUserDto,
    actorId: string | null = null,
  ): Promise<User> {
    const existing = await this.usersRepository.findOne({
      where: [{ username: dto.username }, { email: dto.email }],
    });
    if (existing) {
      throw new ConflictException(
        'A user with that username or email already exists',
      );
    }
    const hashed = await bcrypt.hash(dto.password, 10);
    const user = this.usersRepository.create({
      username: dto.username,
      email: dto.email,
      fullName: dto.fullName,
      password: hashed,
      role: dto.role,
    });
    const saved = await this.usersRepository.save(user);
    await this.auditLogService.log(actorId, 'CREATE_USER', 'USER', saved.id, {
      username: saved.username,
      role: saved.role,
    });
    return saved;
  }

  findAll(): Promise<User[]> {
    return this.usersRepository.find();
  }

  async findOne(id: string): Promise<User> {
    const user = await this.usersRepository.findOne({ where: { id } });
    if (!user) throw new NotFoundException(`User ${id} not found`);
    return user;
  }

  async findByUsername(username: string): Promise<User | null> {
    return this.usersRepository.findOne({ where: { username } });
  }

  async update(id: string, dto: UpdateUserDto, actor: User): Promise<User> {
    const isAdmin = actor.role === UserRole.ADMIN;

    if (!isAdmin && actor.id !== id) {
      throw new ForbiddenException('You can only update your own profile');
    }

    if (!isAdmin && dto.role !== undefined) {
      throw new ForbiddenException('Only an ADMIN can change a user role');
    }

    const user = await this.findOne(id);
    if (dto.fullName !== undefined) user.fullName = dto.fullName;
    if (isAdmin && dto.role !== undefined) user.role = dto.role;
    const saved = await this.usersRepository.save(user);
    await this.auditLogService.log(
      actor.id,
      'UPDATE_USER',
      'USER',
      id,
      dto as object,
    );
    return saved;
  }

  async remove(id: string, actor: User): Promise<void> {
    const isAdmin = actor.role === UserRole.ADMIN;

    if (!isAdmin && actor.id !== id) {
      throw new ForbiddenException('You can only delete your own profile');
    }

    const user = await this.findOne(id);
    await this.auditLogService.log(actor.id, 'DELETE_USER', 'USER', id, {
      username: user.username,
    });
    await this.usersRepository.remove(user);
  }
}
