import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, IsNull, Repository } from 'typeorm';
import { Comment } from '../entities/comment.entity';
import { Ticket } from '../entities/ticket.entity';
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
    @InjectRepository(Ticket)
    private readonly ticketsRepo: Repository<Ticket>,
    private readonly dataSource: DataSource,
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
    actorId: string | null = null,
  ): Promise<CommentResponse> {
    const ticket = await this.ticketsRepo.findOne({
      where: { id: ticketId, deletedAt: IsNull() },
    });
    if (!ticket) throw new NotFoundException(`Ticket ${ticketId} not found`);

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
      actorId,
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
      order: { createdAt: 'DESC' },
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
    actorId: string | null = null,
  ): Promise<CommentResponse> {
    const saved = await this.dataSource.transaction(async (manager) => {
      const [{ locked }] = await manager.query(
        `SELECT pg_try_advisory_xact_lock(hashtext($1)) AS locked`,
        [id],
      );
      if (!locked) {
        throw new ConflictException(
          'Comment is currently being updated by another request',
        );
      }

      const comment = await manager.findOne(Comment, { where: { id } });
      if (!comment) throw new NotFoundException(`Comment ${id} not found`);

      comment.content = dto.content;
      return manager.save(comment);
    });

    const users = await this.mentionsService.syncMentions(
      saved.id,
      dto.content,
    );

    await this.auditLogService.log(
      actorId,
      'UPDATE_COMMENT',
      'COMMENT',
      saved.id,
      { content: dto.content },
    );

    return this.toResponse(saved, users);
  }

  async remove(id: string, actorId: string | null = null): Promise<void> {
    const comment = await this.commentsRepo.findOne({ where: { id } });
    if (!comment) throw new NotFoundException(`Comment ${id} not found`);

    await this.auditLogService.log(actorId, 'DELETE_COMMENT', 'COMMENT', id, {
      ticketId: comment.ticketId,
    });

    await this.commentsRepo.remove(comment);
  }
}
