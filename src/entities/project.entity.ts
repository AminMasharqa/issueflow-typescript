import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Exclude } from 'class-transformer';
import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from './user.entity';

@Entity('projects')
export class Project {
  @ApiProperty({
    description: 'Auto-generated UUID',
    example: '550e8400-e29b-41d4-a716-446655440000',
    format: 'uuid',
  })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({ description: 'Project name', example: 'IssueFlow Backend' })
  @Column()
  name: string;

  @ApiPropertyOptional({
    description: 'Project description',
    example: 'Backend API for the IssueFlow platform.',
  })
  @Column({ nullable: true })
  description: string;

  @ApiProperty({
    description: 'UUID of the project owner',
    example: '550e8400-e29b-41d4-a716-446655440000',
    format: 'uuid',
  })
  @Column({ name: 'owner_id' })
  ownerId: string;

  @Exclude()
  @ManyToOne(() => User)
  @JoinColumn({ name: 'owner_id' })
  owner: User;

  @Exclude()
  @Column({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date;

  @Exclude()
  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
