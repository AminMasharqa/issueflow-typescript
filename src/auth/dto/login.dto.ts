import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class LoginDto {
  @ApiProperty({ description: 'Account username', example: 'john_doe' })
  @IsString()
  @IsNotEmpty({ message: 'username is required' })
  username: string;

  @ApiProperty({ description: 'Account password', example: 'S3cur3P@ss!' })
  @IsString()
  @IsNotEmpty({ message: 'password is required' })
  password: string;
}
