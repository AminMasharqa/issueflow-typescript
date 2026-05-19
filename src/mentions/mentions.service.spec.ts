import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { MentionsService } from './mentions.service';
import { Mention } from '../entities/mention.entity';
import { User } from '../entities/user.entity';

const mockMentionsRepo = () => ({
  find: jest.fn(),
  create: jest.fn(),
  save: jest.fn(),
  remove: jest.fn(),
});

const mockUsersRepo = () => ({
  createQueryBuilder: jest.fn(),
});

describe('MentionsService', () => {
  let service: MentionsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MentionsService,
        { provide: getRepositoryToken(Mention), useFactory: mockMentionsRepo },
        { provide: getRepositoryToken(User), useFactory: mockUsersRepo },
      ],
    }).compile();

    service = module.get<MentionsService>(MentionsService);
  });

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
});
