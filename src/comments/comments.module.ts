import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Comment } from '../entities/comment.entity';
import { Mention } from '../entities/mention.entity';
import { User } from '../entities/user.entity';
import { CommentsController } from './comments.controller';
import { CommentsService } from './comments.service';
import { MentionsService } from '../mentions/mentions.service';
import { AuditLogModule } from '../audit-log/audit-log.module';

@Module({
  imports: [TypeOrmModule.forFeature([Comment, Mention, User]), AuditLogModule],
  controllers: [CommentsController],
  providers: [CommentsService, MentionsService],
  exports: [CommentsService, MentionsService],
})
export class CommentsModule {}
