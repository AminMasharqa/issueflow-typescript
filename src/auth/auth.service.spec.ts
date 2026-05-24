import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';
import { UsersService } from '../users/users.service';
import { JwtDenyListService, REDIS_CLIENT } from './jwt-deny-list.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { JwtStrategy } from './jwt.strategy';
import { User, UserRole } from '../entities/user.entity';

const makeUser = (overrides: Partial<User> = {}): User =>
  ({
    id: 'user-uuid-1',
    username: 'testuser',
    email: 'test@example.com',
    fullName: 'Test User',
    password: 'hashed_password',
    role: UserRole.DEVELOPER,
    createdAt: new Date(),
    ...overrides,
  }) as User;

// ── AuthService unit tests ──────────────────────────────────────────────────

describe('AuthService', () => {
  let authService: AuthService;
  let usersService: jest.Mocked<
    Pick<UsersService, 'findByUsername' | 'findOne'>
  >;
  let jwtService: jest.Mocked<Pick<JwtService, 'sign' | 'decode'>>;
  let denyList: jest.Mocked<Pick<JwtDenyListService, 'deny' | 'isDenied'>>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: UsersService,
          useValue: {
            findByUsername: jest.fn(),
            findOne: jest.fn(),
          },
        },
        {
          provide: JwtService,
          useValue: {
            sign: jest.fn().mockReturnValue('signed.jwt.token'),
            decode: jest.fn(),
          },
        },
        {
          provide: JwtDenyListService,
          useValue: {
            deny: jest.fn().mockResolvedValue(undefined),
            isDenied: jest.fn().mockResolvedValue(false),
          },
        },
        {
          provide: AuditLogService,
          useValue: { log: jest.fn().mockResolvedValue(undefined) },
        },
      ],
    }).compile();

    authService = module.get<AuthService>(AuthService);
    usersService = module.get(UsersService);
    jwtService = module.get(JwtService);
    denyList = module.get(JwtDenyListService);
  });

  // U-AUTH-01
  it('U-AUTH-01: login() returns signed JWT for valid credentials', async () => {
    const plainPassword = 'correctpassword';
    const hashed = await bcrypt.hash(plainPassword, 10);
    const user = makeUser({ password: hashed });
    (usersService.findByUsername as jest.Mock).mockResolvedValue(user);

    const result = await authService.login({
      username: 'testuser',
      password: plainPassword,
    });

    expect(result.accessToken).toBe('signed.jwt.token');
    expect(result.tokenType).toBe('Bearer');
    expect(result.expiresIn).toBe(3600);
    expect(jwtService.sign).toHaveBeenCalledWith(
      expect.objectContaining({ sub: user.id, role: user.role }),
    );
  });

  // U-AUTH-02
  it('U-AUTH-02: login() throws for wrong password', async () => {
    const hashed = await bcrypt.hash('correctpassword', 10);
    const user = makeUser({ password: hashed });
    (usersService.findByUsername as jest.Mock).mockResolvedValue(user);

    await expect(
      authService.login({ username: 'testuser', password: 'wrongpassword' }),
    ).rejects.toThrow();
  });

  // U-AUTH-03
  it('U-AUTH-03: login() throws for unknown username', async () => {
    (usersService.findByUsername as jest.Mock).mockResolvedValue(null);

    await expect(
      authService.login({ username: 'nobody', password: 'anypass' }),
    ).rejects.toThrow();
  });

  // U-AUTH-04
  it('U-AUTH-04: logout() adds token jti to deny-list', async () => {
    const now = Math.floor(Date.now() / 1000);
    const exp = now + 3600;
    const jti = 'test-jti-uuid';
    (jwtService.decode as jest.Mock).mockReturnValue({ jti, exp });

    await authService.logout('some.valid.token');

    expect(denyList.deny).toHaveBeenCalledWith(jti, expect.any(Number));
    const [[calledJti, calledTtl]] = (denyList.deny as jest.Mock).mock.calls;
    expect(calledJti).toBe(jti);
    expect(calledTtl).toBeGreaterThan(0);
  });
});

// ── JwtDenyListService – U-AUTH-05 ──────────────────────────────────────────

describe('JwtDenyListService (isTokenRevoked)', () => {
  let denyListService: JwtDenyListService;
  let mockRedis: { set: jest.Mock; get: jest.Mock; disconnect: jest.Mock };

  beforeEach(async () => {
    mockRedis = {
      set: jest.fn().mockResolvedValue('OK'),
      get: jest.fn(),
      disconnect: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        JwtDenyListService,
        { provide: REDIS_CLIENT, useValue: mockRedis },
      ],
    }).compile();

    denyListService = module.get<JwtDenyListService>(JwtDenyListService);
  });

  // U-AUTH-05
  it('U-AUTH-05: isDenied() returns true for a deny-listed jti', async () => {
    mockRedis.get.mockResolvedValue('1');

    const result = await denyListService.isDenied('revoked-jti');

    expect(result).toBe(true);
    expect(mockRedis.get).toHaveBeenCalledWith('deny:revoked-jti');
  });

  it('isDenied() returns false for a jti not in deny-list', async () => {
    mockRedis.get.mockResolvedValue(null);

    const result = await denyListService.isDenied('valid-jti');

    expect(result).toBe(false);
  });
});

// ── JwtStrategy – U-AUTH-06 ─────────────────────────────────────────────────

describe('JwtStrategy (getMe)', () => {
  let jwtStrategy: JwtStrategy;
  let usersService: jest.Mocked<Pick<UsersService, 'findOne'>>;
  let denyList: jest.Mocked<Pick<JwtDenyListService, 'isDenied'>>;

  const mockUser = makeUser();

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        JwtStrategy,
        {
          provide: ConfigService,
          useValue: {
            get: jest
              .fn()
              .mockImplementation(
                (_key: string, def: unknown) => def ?? 'secret',
              ),
          },
        },
        {
          provide: UsersService,
          useValue: { findOne: jest.fn() },
        },
        {
          provide: JwtDenyListService,
          useValue: { isDenied: jest.fn().mockResolvedValue(false) },
        },
      ],
    }).compile();

    jwtStrategy = module.get<JwtStrategy>(JwtStrategy);
    usersService = module.get(UsersService);
    denyList = module.get(JwtDenyListService);
  });

  // U-AUTH-06
  it('U-AUTH-06: validate() returns user profile from JWT sub', async () => {
    (usersService.findOne as jest.Mock).mockResolvedValue(mockUser);
    (denyList.isDenied as jest.Mock).mockResolvedValue(false);

    const result = await jwtStrategy.validate({
      sub: mockUser.id,
      jti: 'active-jti',
    });

    expect(result).toEqual(mockUser);
    expect(usersService.findOne).toHaveBeenCalledWith(mockUser.id);
  });

  it('validate() throws UnauthorizedException when jti is revoked', async () => {
    (denyList.isDenied as jest.Mock).mockResolvedValue(true);

    await expect(
      jwtStrategy.validate({ sub: mockUser.id, jti: 'revoked-jti' }),
    ).rejects.toThrow(UnauthorizedException);
  });
});
