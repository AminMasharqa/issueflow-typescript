import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { MentionsService } from './mentions.service';
import { Mention } from '../entities/mention.entity';
import { User, UserRole } from '../entities/user.entity';

// ── helpers ──────────────────────────────────────────────────────────────────
const makeUser = (id: string, username: string): User =>
  Object.assign(new User(), {
    id,
    username,
    fullName: `User ${username}`,
    email: `${username}@test.com`,
    password: 'hashed',
    role: UserRole.DEVELOPER,
    createdAt: new Date('2024-01-01'),
  });

const makeMention = (
  id: string,
  commentId: string,
  userId: string,
  user: User | null = null,
  comment: any = null,
) => ({ id, commentId, userId, user, comment });

// ── query-builder chain factory (mentionsRepo) ────────────────────────────────
const makeQB = (getManyAndCountResult: [any[], number]) => ({
  innerJoinAndSelect: jest.fn().mockReturnThis(),
  where: jest.fn().mockReturnThis(),
  orderBy: jest.fn().mockReturnThis(),
  skip: jest.fn().mockReturnThis(),
  take: jest.fn().mockReturnThis(),
  getManyAndCount: jest.fn().mockResolvedValue(getManyAndCountResult),
});

// ── query-builder chain factory (usersRepo) ────────────────────────────────
const makeUserQB = (user: User | null) => ({
  where: jest.fn().mockReturnThis(),
  getOne: jest.fn().mockResolvedValue(user),
});

// ── repo factories ───────────────────────────────────────────────────────────
const mockMentionsRepo = () => ({
  find: jest.fn(),
  create: jest.fn((dto: any) => dto),
  save: jest.fn().mockResolvedValue(undefined),
  remove: jest.fn().mockResolvedValue(undefined),
  createQueryBuilder: jest.fn(),
});

const mockUsersRepo = () => ({
  createQueryBuilder: jest.fn(),
});

describe('MentionsService', () => {
  let service: MentionsService;
  let mentionsRepo: ReturnType<typeof mockMentionsRepo>;
  let usersRepo: ReturnType<typeof mockUsersRepo>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MentionsService,
        { provide: getRepositoryToken(Mention), useFactory: mockMentionsRepo },
        { provide: getRepositoryToken(User), useFactory: mockUsersRepo },
      ],
    }).compile();

    service = module.get<MentionsService>(MentionsService);
    mentionsRepo = module.get(getRepositoryToken(Mention));
    usersRepo = module.get(getRepositoryToken(User));
  });

  // ── extractUsernames (existing baseline tests) ────────────────────────────
  describe('extractUsernames', () => {
    it('extracts @mentions from content', () => {
      const result = service.extractUsernames('Hey @alice and @Bob');
      expect(result).toContain('alice');
      expect(result).toContain('bob');
    });

    it('is case-insensitive output (lowercased)', () => {
      const result = service.extractUsernames('@ALICE @Alice @alice');
      expect(result).toEqual(['alice']);
    });

    it('handles content with no mentions', () => {
      expect(service.extractUsernames('no mentions here')).toHaveLength(0);
    });

    it('does not match email addresses (@ not at word boundary)', () => {
      const result = service.extractUsernames('send to user@example.com');
      expect(result).not.toContain('example.com');
    });

    it('handles alphanumeric usernames with dots and dashes', () => {
      const result = service.extractUsernames('@john.doe-123 @alice_smith');
      expect(result).toContain('john.doe-123');
      expect(result).toContain('alice_smith');
    });

    it('deduplicates repeated mentions', () => {
      const result = service.extractUsernames('@alice @alice @alice');
      expect(result).toEqual(['alice']);
    });
  });

  // ── U-MENT-01: @username parsed and persisted ─────────────────────────────
  describe('U-MENT-01', () => {
    it('@username in comment content is parsed and persisted', async () => {
      const alice = makeUser('u1', 'alice');
      usersRepo.createQueryBuilder.mockReturnValue(makeUserQB(alice));
      mentionsRepo.create.mockImplementation((dto: any) => dto);

      const usernames = service.extractUsernames('Fix this @alice please');
      expect(usernames).toContain('alice');

      const users = await service.resolveUsers(usernames);
      expect(users).toHaveLength(1);

      await service.createMentions('c1', users);
      expect(mentionsRepo.save).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({ commentId: 'c1', userId: 'u1' }),
        ]),
      );
    });
  });

  // ── U-MENT-02: Multiple @mentions all persisted ───────────────────────────
  describe('U-MENT-02', () => {
    it('multiple @mentions in one comment are all persisted', async () => {
      const alice = makeUser('u1', 'alice');
      const bob = makeUser('u2', 'bob');

      usersRepo.createQueryBuilder
        .mockReturnValueOnce(makeUserQB(alice))
        .mockReturnValueOnce(makeUserQB(bob));

      const usernames = service.extractUsernames(
        '@alice and @bob please review',
      );
      expect(usernames).toHaveLength(2);

      const users = await service.resolveUsers(usernames);
      expect(users).toHaveLength(2);

      await service.createMentions('c2', users);
      expect(mentionsRepo.save).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({ commentId: 'c2', userId: 'u1' }),
          expect.objectContaining({ commentId: 'c2', userId: 'u2' }),
        ]),
      );
    });
  });

  // ── U-MENT-03: Case-insensitive username matching ──────────────────────────
  describe('U-MENT-03', () => {
    it('username matching is case-insensitive (@DEVUSER resolves to lowercase)', async () => {
      const alice = makeUser('u1', 'alice');
      usersRepo.createQueryBuilder.mockReturnValue(makeUserQB(alice));

      // The regex normalises to lowercase, so @ALICE → 'alice'
      const usernames = service.extractUsernames('Hey @ALICE check this');
      expect(usernames).toEqual(['alice']);

      const users = await service.resolveUsers(usernames);
      // resolveUsers queries LOWER(username) = 'alice', stub returns alice entity
      expect(users[0].username).toBe('alice');
    });
  });

  // ── U-MENT-04: Non-existent username silently skipped ─────────────────────
  describe('U-MENT-04', () => {
    it('mentioning a non-existent username is silently skipped (not 400)', async () => {
      // Simulate no user found in DB
      usersRepo.createQueryBuilder.mockReturnValue(makeUserQB(null));

      const usernames = service.extractUsernames('Hello @ghost');
      expect(usernames).toContain('ghost');

      const users = await service.resolveUsers(usernames);
      expect(users).toHaveLength(0);

      // createMentions with empty array must not throw and must not call save
      await expect(service.createMentions('c3', [])).resolves.not.toThrow();
      expect(mentionsRepo.save).not.toHaveBeenCalled();
    });
  });

  // ── U-MENT-05: Comment update – removed mentions are deleted ──────────────
  describe('U-MENT-05', () => {
    it('on comment update, removed mentions are deleted', async () => {
      const existingMention = makeMention('m1', 'c4', 'u1');

      // Existing DB state: one mention for user u1
      mentionsRepo.find.mockResolvedValue([existingMention]);
      // New content has no @mentions → resolveUsers returns []
      usersRepo.createQueryBuilder.mockReturnValue(makeUserQB(null));

      await service.syncMentions('c4', 'No more mentions here');

      // The removed mention should be deleted
      expect(mentionsRepo.remove).toHaveBeenCalledWith([existingMention]);
    });
  });

  // ── U-MENT-06: Comment update – new mentions are added ────────────────────
  describe('U-MENT-06', () => {
    it('on comment update, new mentions are added', async () => {
      const carol = makeUser('u3', 'carol');

      // No existing mentions for this comment
      mentionsRepo.find.mockResolvedValue([]);
      usersRepo.createQueryBuilder.mockReturnValue(makeUserQB(carol));
      mentionsRepo.create.mockImplementation((dto: any) => dto);

      await service.syncMentions('c5', 'Please help @carol');

      expect(mentionsRepo.save).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({ commentId: 'c5', userId: 'u3' }),
        ]),
      );
    });
  });

  // ── U-MENT-07: getMentionsByUser returns comments newest-first ─────────────
  describe('U-MENT-07', () => {
    it('getMentionsByUser() returns comments newest-first', async () => {
      const alice = makeUser('u1', 'alice');
      const now = new Date('2024-02-01T12:00:00Z');
      const earlier = new Date('2024-02-01T10:00:00Z');

      const commentNewer = {
        id: 'cn1',
        ticketId: 't1',
        authorId: 'a1',
        content: 'newer',
        createdAt: now,
        updatedAt: now,
      };
      const commentOlder = {
        id: 'co1',
        ticketId: 't1',
        authorId: 'a1',
        content: 'older',
        createdAt: earlier,
        updatedAt: earlier,
      };

      const mentionNewer = makeMention('m1', 'cn1', 'u1', alice, commentNewer);
      const mentionOlder = makeMention('m2', 'co1', 'u1', alice, commentOlder);

      const qb = makeQB([[mentionNewer, mentionOlder], 2]);
      mentionsRepo.createQueryBuilder.mockReturnValue(qb);
      // inner find calls for populating mentionedUsers per comment
      mentionsRepo.find
        .mockResolvedValueOnce([{ ...mentionNewer, user: alice }])
        .mockResolvedValueOnce([{ ...mentionOlder, user: alice }]);

      const result = await service.getMentionsForUser('u1', 1, 20);

      expect(qb.orderBy).toHaveBeenCalledWith('c.createdAt', 'DESC');
      expect(result.data[0].id).toBe('cn1');
      expect(result.data[1].id).toBe('co1');
      expect(result.total).toBe(2);
    });
  });

  // ── U-MENT-08: getMentionsByUser paginates ────────────────────────────────
  describe('U-MENT-08', () => {
    it('getMentionsByUser() paginates with page and pageSize', async () => {
      const alice = makeUser('u1', 'alice');

      const makeComment = (id: string, date: Date) => ({
        id,
        ticketId: 't1',
        authorId: 'a1',
        content: `content-${id}`,
        createdAt: date,
        updatedAt: date,
      });

      const dates = [
        new Date('2024-02-05'),
        new Date('2024-02-04'),
        new Date('2024-02-03'),
        new Date('2024-02-02'),
        new Date('2024-02-01'),
      ];

      // Simulating page=2, pageSize=2 → items 3 & 4 (0-based index 2 & 3)
      const page2Mentions = [
        makeMention('m3', 'c3', 'u1', alice, makeComment('c3', dates[2])),
        makeMention('m4', 'c4', 'u1', alice, makeComment('c4', dates[3])),
      ];

      const qb = makeQB([page2Mentions, 5]);
      mentionsRepo.createQueryBuilder.mockReturnValue(qb);
      mentionsRepo.find
        .mockResolvedValueOnce([{ ...page2Mentions[0], user: alice }])
        .mockResolvedValueOnce([{ ...page2Mentions[1], user: alice }]);

      const result = await service.getMentionsForUser('u1', 2, 2);

      // skip = (page-1) * pageSize = (2-1)*2 = 2
      expect(qb.skip).toHaveBeenCalledWith(2);
      expect(qb.take).toHaveBeenCalledWith(2);
      expect(result.data).toHaveLength(2);
      expect(result.total).toBe(5);
      expect(result.page).toBe(2);
    });
  });
});
