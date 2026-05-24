import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID } from 'class-validator';

export class CreateProjectDto {
  @ApiProperty({ description: 'Project name', example: 'IssueFlow Backend' })
  @IsString()
  name: string;

  @ApiPropertyOptional({
    description: 'Project description',
    example: 'Backend API for the IssueFlow ticket management platform.',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({
    description: 'UUID of the project owner (must be an ADMIN user)',
    example: '550e8400-e29b-41d4-a716-446655440000',
    format: 'uuid',
  })
  @IsUUID()
  ownerId: string;
}
