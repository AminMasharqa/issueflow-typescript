import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModuleOptions, TypeOrmOptionsFactory } from '@nestjs/typeorm';
import { join } from 'path';

@Injectable()
export class TypeOrmConfigService implements TypeOrmOptionsFactory {
  constructor(private readonly configService: ConfigService) {}

  createTypeOrmOptions(): TypeOrmModuleOptions {
    return {
      type: 'postgres',
      host: this.configService.get<string>('DB_HOST', 'localhost'),
      port: this.configService.get<number>('DB_PORT', 5432),
      username: this.configService.get<string>('DB_USER', 'issueflow'),
      password: this.configService.get<string>('DB_PASSWORD', 'issueflow'),
      database: this.configService.get<string>('DB_NAME', 'issueflow'),
      entities: [join(__dirname, '../entities/*.entity{.ts,.js}')],
      synchronize: this.configService.get<string>('NODE_ENV') !== 'production',
      ssl: false,
      logging: false,
    };
  }
}
