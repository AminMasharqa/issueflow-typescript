import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class UpdateCommentDto {
  @ApiProperty({
    description: 'Updated comment text content',
    example: 'Updated: confirmed on Firefox 125 as well.',
  })
  @IsString()
  @IsNotEmpty()
  content: string;
}
