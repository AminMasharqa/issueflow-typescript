import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Comment } from '../entities/comment.entity';
import { Mention } from '../entities/mention.entity';
import { Ticket } from '../entities/ticket.entity';
import { User } from '../entities/user.entity';
import { CommentsController } from './comments.controller';
import { CommentsService } from './comments.service';
import { MentionsService } from '../mentions/mentions.service';
import { MentionsController } from '../mentions/mentions.controller';
import { AuditLogModule } from '../audit-log/audit-log.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Comment, Mention, Ticket, User]),
    AuditLogModule,
  ],
  controllers: [CommentsController, MentionsController],
  providers: [CommentsService, MentionsService],
  exports: [CommentsService, MentionsService],
})
export class CommentsModule {}
