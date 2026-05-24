import { Test, TestingModule } from '@nestjs/testing';
import { JwtDenyListService, REDIS_CLIENT } from './jwt-deny-list.service';

describe('JwtDenyListService – Unit Tests (Phase 17)', () => {
  let service: JwtDenyListService;
  let mockRedis: any;

  beforeEach(async () => {
    mockRedis = {
      set: jest.fn().mockResolvedValue('OK'),
      get: jest.fn().mockResolvedValue(null),
      disconnect: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        JwtDenyListService,
        { provide: REDIS_CLIENT, useValue: mockRedis },
      ],
    }).compile();

    service = module.get(JwtDenyListService);
  });

  // U-REDIS-01 ────────────────────────────────────────────────────────────────
  it('U-REDIS-01: deny() calls SET with correct key format and TTL', async () => {
    await service.deny('abc-jti-123', 3600);

    expect(mockRedis.set).toHaveBeenCalledWith(
      'deny:abc-jti-123',
      '1',
      'EX',
      3600,
    );
  });

  // U-REDIS-02 ────────────────────────────────────────────────────────────────
  it('U-REDIS-02: isDenied() calls GET and returns true when key exists', async () => {
    mockRedis.get.mockResolvedValue('1');

    const result = await service.isDenied('abc-jti-123');

    expect(mockRedis.get).toHaveBeenCalledWith('deny:abc-jti-123');
    expect(result).toBe(true);
  });

  // U-REDIS-03 ────────────────────────────────────────────────────────────────
  it('U-REDIS-03: isDenied() returns false when key is absent', async () => {
    mockRedis.get.mockResolvedValue(null);

    const result = await service.isDenied('nonexistent-jti');

    expect(result).toBe(false);
  });

  // U-REDIS-04 ────────────────────────────────────────────────────────────────
  it('U-REDIS-04: TTL passed to deny() is dynamic, not a hardcoded constant', async () => {
    const ttl1 = 3600;
    const ttl2 = 120;

    await service.deny('jti-a', ttl1);
    await service.deny('jti-b', ttl2);

    const calls = mockRedis.set.mock.calls;
    expect(calls[0][3]).toBe(ttl1);
    expect(calls[1][3]).toBe(ttl2);
    expect(calls[0][3]).not.toBe(calls[1][3]);
  });
});
