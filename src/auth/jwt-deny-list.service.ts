import { Injectable } from '@nestjs/common';

@Injectable()
export class JwtDenyListService {
  private readonly denied = new Set<string>();

  deny(token: string): void {
    this.denied.add(token);
  }

  isDenied(token: string): boolean {
    return this.denied.has(token);
  }
}
