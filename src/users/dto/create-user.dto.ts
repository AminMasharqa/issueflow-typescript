import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsEnum, IsString, MinLength } from 'class-validator';
import { UserRole } from '../../entities/user.entity';

export class CreateUserDto {
  @ApiProperty({ description: 'Unique username', example: 'john_doe' })
  @IsString()
  username: string;

  @ApiProperty({
    description: 'User email address',
    example: 'john@example.com',
  })
  @IsEmail()
  email: string;

  @ApiProperty({ description: 'Full display name', example: 'John Doe' })
  @IsString()
  fullName: string;

  @ApiProperty({
    description: 'Password — minimum 6 characters',
    example: 'S3cur3P@ss!',
  })
  @IsString()
  @MinLength(6)
  password: string;

  @ApiProperty({
    description: 'User role',
    enum: UserRole,
    enumName: 'UserRole',
    example: UserRole.DEVELOPER,
  })
  @IsEnum(UserRole, { message: 'Invalid role' })
  role: UserRole;
}
