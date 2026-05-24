import {
  HttpException,
  HttpStatus,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'crypto';
import * as bcrypt from 'bcrypt';
import { UsersService } from '../users/users.service';
import { JwtDenyListService } from './jwt-deny-list.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService {
  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
    private denyList: JwtDenyListService,
    private auditLogService: AuditLogService,
  ) {}

  async login(
    dto: LoginDto,
  ): Promise<{ accessToken: string; tokenType: string; expiresIn: number }> {
    const user = await this.usersService.findByUsername(dto.username);
    const valid =
      user !== null && (await bcrypt.compare(dto.password, user.password));
    if (!user || !valid) {
      throw new HttpException(
        {
          error: 'invalid_credentials',
          message: 'Invalid email or password.',
          status: HttpStatus.UNAUTHORIZED,
        },
        HttpStatus.UNAUTHORIZED,
      );
    }

    const jti = randomUUID();
    const payload = {
      sub: user.id,
      username: user.username,
      role: user.role,
      jti,
    };

    return {
      accessToken: this.jwtService.sign(payload),
      tokenType: 'Bearer',
      expiresIn: 3600,
    };
  }

  async logout(token: string): Promise<void> {
    let decoded: { jti?: string; exp?: number; sub?: string } | null = null;
    try {
      decoded = this.jwtService.decode(token) as {
        jti?: string;
        exp?: number;
        sub?: string;
      } | null;
    } catch {
      // Malformed token — already invalid, nothing to deny
      return;
    }

    if (decoded?.jti && decoded?.exp) {
      const now = Math.floor(Date.now() / 1000);
      const ttl = decoded.exp - now;

      let redisError: unknown = null;
      try {
        await this.denyList.deny(decoded.jti, ttl);
      } catch (err) {
        redisError = err;
      }

      // Audit log always fires — even when Redis failed
      await this.auditLogService.log(
        decoded.sub ?? null,
        'LOGOUT',
        'USER',
        decoded.sub ?? '',
        {},
      );

      if (redisError) {
        throw new ServiceUnavailableException(
          'Token deny-list service is unavailable',
        );
      }
    }
  }
}
