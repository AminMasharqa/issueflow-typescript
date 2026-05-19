import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Mention } from '../entities/mention.entity';
import { User } from '../entities/user.entity';
import { Comment } from '../entities/comment.entity';

@Injectable()
export class MentionsService {
  private readonly MENTION_REGEX = /\B@([a-z0-9_.-]+)/gi;

  constructor(
    @InjectRepository(Mention)
    private readonly mentionsRepo: Repository<Mention>,
    @InjectRepository(User)
    private readonly usersRepo: Repository<User>,
  ) {}

  extractUsernames(content: string): string[] {
    const matches: string[] = [];
    let match: RegExpExecArray | null;
    const regex = new RegExp(this.MENTION_REGEX.source, 'gi');
    while ((match = regex.exec(content)) !== null) {
      matches.push(match[1].toLowerCase());
    }
    return [...new Set(matches)];
  }

  async resolveUsers(usernames: string[]): Promise<User[]> {
    if (usernames.length === 0) return [];
    const users: User[] = [];
    for (const name of usernames) {
      const user = await this.usersRepo
        .createQueryBuilder('u')
        .where('LOWER(u.username) = :name', { name })
        .getOne();
      if (user) users.push(user);
    }
    return users;
  }

  async createMentions(commentId: string, users: User[]): Promise<void> {
    if (users.length === 0) return;
    const mentions = users.map((u) =>
      this.mentionsRepo.create({ commentId, userId: u.id }),
    );
    await this.mentionsRepo.save(mentions);
  }

  async syncMentions(commentId: string, newContent: string): Promise<User[]> {
    const usernames = this.extractUsernames(newContent);
    const resolvedUsers = await this.resolveUsers(usernames);
    const newUserIds = new Set(resolvedUsers.map((u) => u.id));

    const existing = await this.mentionsRepo.find({ where: { commentId } });
    const existingUserIds = new Set(existing.map((m) => m.userId));

    const toDelete = existing.filter((m) => !newUserIds.has(m.userId));
    const toAdd = resolvedUsers.filter((u) => !existingUserIds.has(u.id));

    if (toDelete.length > 0) {
      await this.mentionsRepo.remove(toDelete);
    }
    if (toAdd.length > 0) {
      await this.createMentions(commentId, toAdd);
    }

    return resolvedUsers;
  }

  async getMentionedUsers(commentId: string): Promise<User[]> {
    const mentions = await this.mentionsRepo.find({
      where: { commentId },
      relations: ['user'],
    });
    return mentions.map((m) => m.user);
  }

  async getMentionsForUser(
    userId: string,
    page: number,
    pageSize: number,
  ): Promise<{ data: Comment[]; total: number; page: number }> {
    const offset = (page - 1) * pageSize;
    const [mentions, total] = await this.mentionsRepo
      .createQueryBuilder('m')
      .innerJoinAndSelect('m.comment', 'c')
      .where('m.userId = :userId', { userId })
      .orderBy('c.createdAt', 'DESC')
      .skip(offset)
      .take(pageSize)
      .getManyAndCount();
    return { data: mentions.map((m) => m.comment), total, page };
  }
}
