import { IsUUID } from 'class-validator';

export class AddDependencyDto {
  @IsUUID()
  blockedBy: string;
}
