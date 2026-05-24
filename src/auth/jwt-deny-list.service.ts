import { Inject, Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import Redis from 'ioredis';

export const REDIS_CLIENT = 'REDIS_CLIENT';

@Injectable()
export class JwtDenyListService implements OnModuleDestroy {
  private readonly logger = new Logger(JwtDenyListService.name);

  constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis) {}

  /**
   * Deny a token identified by its jti claim.
   * TTL matches the token's remaining lifetime so Redis auto-evicts
   * the key exactly when the token would have expired anyway.
   */
  async deny(jti: string, ttlSeconds: number): Promise<void> {
    if (ttlSeconds <= 0) return;
    await this.redis.set(`deny:${jti}`, '1', 'EX', ttlSeconds);
    this.logger.debug(
      `Token jti=${jti} added to deny-list (TTL ${ttlSeconds}s)`,
    );
  }

  async isDenied(jti: string): Promise<boolean> {
    try {
      const value = await this.redis.get(`deny:${jti}`);
      return value !== null;
    } catch (err) {
      this.logger.warn(
        `Redis read failure for jti=${jti}; treating as not denied. ${err?.message}`,
      );
      return false;
    }
  }

  onModuleDestroy(): void {
    this.redis.disconnect();
  }
}
