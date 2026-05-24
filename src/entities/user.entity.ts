import { ApiProperty } from '@nestjs/swagger';
import { Exclude } from 'class-transformer';
import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';

export enum UserRole {
  ADMIN = 'ADMIN',
  DEVELOPER = 'DEVELOPER',
}

@Entity('users')
export class User {
  @ApiProperty({
    description: 'Auto-generated UUID',
    example: '550e8400-e29b-41d4-a716-446655440000',
    format: 'uuid',
  })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({ description: 'Unique username', example: 'john_doe' })
  @Column({ unique: true })
  username: string;

  @ApiProperty({
    description: 'User email address',
    example: 'john@example.com',
  })
  @Column({ unique: true })
  email: string;

  @ApiProperty({ description: 'Full display name', example: 'John Doe' })
  @Column({ name: 'full_name' })
  fullName: string;

  @Exclude()
  @Column()
  password: string;

  @ApiProperty({
    description: 'User role',
    enum: UserRole,
    enumName: 'UserRole',
    example: UserRole.DEVELOPER,
  })
  @Column({ type: 'enum', enum: UserRole })
  role: UserRole;

  @Exclude()
  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
