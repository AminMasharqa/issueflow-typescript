import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Comment } from '../entities/comment.entity';
import { User } from '../entities/user.entity';
import { AuditLogService } from '../audit-log/audit-log.service';
import { MentionsService } from '../mentions/mentions.service';
import { CreateCommentDto } from './dto/create-comment.dto';
import { UpdateCommentDto } from './dto/update-comment.dto';

export interface CommentResponse {
  id: string;
  content: string;
  authorId: string;
  ticketId: string;
  createdAt: Date;
  updatedAt: Date;
  mentionedUsers: { id: string; username: string; fullName: string }[];
}

@Injectable()
export class CommentsService {
  constructor(
    @InjectRepository(Comment)
    private readonly commentsRepo: Repository<Comment>,
    private readonly mentionsService: MentionsService,
    private readonly auditLogService: AuditLogService,
  ) {}

  private toResponse(
    comment: Comment,
    mentionedUsers: User[],
  ): CommentResponse {
    return {
      id: comment.id,
      content: comment.content,
      authorId: comment.authorId,
      ticketId: comment.ticketId,
      createdAt: comment.createdAt,
      updatedAt: comment.updatedAt,
      mentionedUsers: mentionedUsers.map((u) => ({
        id: u.id,
        username: u.username,
        fullName: u.fullName,
      })),
    };
  }

  async create(
    ticketId: string,
    dto: CreateCommentDto,
    actorUsername = 'SYSTEM',
  ): Promise<CommentResponse> {
    const comment = this.commentsRepo.create({
      ticketId,
      authorId: dto.authorId,
      content: dto.content,
    });
    const saved = await this.commentsRepo.save(comment);

    const usernames = this.mentionsService.extractUsernames(dto.content);
    const users = await this.mentionsService.resolveUsers(usernames);
    await this.mentionsService.createMentions(saved.id, users);

    await this.auditLogService.log(
      actorUsername,
      'CREATE_COMMENT',
      'COMMENT',
      saved.id,
      { ticketId, authorId: dto.authorId },
    );

    return this.toResponse(saved, users);
  }

  async findByTicket(ticketId: string): Promise<CommentResponse[]> {
    const comments = await this.commentsRepo.find({
      where: { ticketId },
      order: { createdAt: 'ASC' },
    });
    return Promise.all(
      comments.map(async (c) => {
        const users = await this.mentionsService.getMentionedUsers(c.id);
        return this.toResponse(c, users);
      }),
    );
  }

  async update(
    id: string,
    dto: UpdateCommentDto,
    actorId: string,
    actorUsername = 'SYSTEM',
  ): Promise<CommentResponse> {
    const comment = await this.commentsRepo.findOne({ where: { id } });
    if (!comment) throw new NotFoundException(`Comment ${id} not found`);

    if (
      comment.lockedBy !== null &&
      comment.lockedBy !== undefined &&
      comment.lockExpiresAt &&
      comment.lockExpiresAt > new Date() &&
      comment.lockedBy !== actorId
    ) {
      throw new ConflictException(
        'Comment is currently locked by another user',
      );
    }

    comment.lockedBy = actorId;
    comment.lockExpiresAt = new Date(Date.now() + 30_000);
    await this.commentsRepo.save(comment);

    try {
      comment.content = dto.content;
      const saved = await this.commentsRepo.save(comment);
      const users = await this.mentionsService.syncMentions(
        saved.id,
        dto.content,
      );

      await this.auditLogService.log(
        actorUsername,
        'UPDATE_COMMENT',
        'COMMENT',
        saved.id,
        { content: dto.content },
      );

      return this.toResponse(saved, users);
    } finally {
      comment.lockedBy = null;
      comment.lockExpiresAt = null;
      await this.commentsRepo.save(comment);
    }
  }

  async remove(id: string, actorUsername = 'SYSTEM'): Promise<void> {
    const comment = await this.commentsRepo.findOne({ where: { id } });
    if (!comment) throw new NotFoundException(`Comment ${id} not found`);

    await this.auditLogService.log(
      actorUsername,
      'DELETE_COMMENT',
      'COMMENT',
      id,
      { ticketId: comment.ticketId },
    );

    await this.commentsRepo.remove(comment);
  }
}
