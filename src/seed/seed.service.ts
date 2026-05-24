import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { User, UserRole } from '../entities/user.entity';

@Injectable()
export class SeedService implements OnApplicationBootstrap {
  private readonly logger = new Logger(SeedService.name);

  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    const existing = await this.usersRepository.findOne({
      where: { username: 'admin' },
    });
    if (existing) return;

    const hashed = await bcrypt.hash('admin123', 10);
    await this.usersRepository.save(
      this.usersRepository.create({
        username: 'admin',
        email: 'admin@issueflow.local',
        fullName: 'System Administrator',
        password: hashed,
        role: UserRole.ADMIN,
      }),
    );
    this.logger.log(
      'Seed admin created — username: admin | password: admin123',
    );
  }
}
