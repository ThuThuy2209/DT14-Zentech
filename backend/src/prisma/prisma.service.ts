import {
  Injectable,
  OnModuleInit,
  OnModuleDestroy,
  Logger,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaClient } from '../generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import type { AppConfig } from '../config/configuration.js';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(PrismaService.name);
  private readonly pool: Pool;

  constructor(@Optional() configService?: ConfigService<AppConfig>) {
    const databaseUrl =
      configService?.get('database.databaseUrl', { infer: true }) ||
      process.env.DATABASE_URL;
    const isDevelopment =
      configService?.get('app.isDevelopment', { infer: true }) ??
      process.env.NODE_ENV === 'development';

    // Ép posgresql tính toán, lưu trữ thời gian theo UTC+0
    const pool = new Pool({
      connectionString: databaseUrl,
      options: '-c timezone=UTC',
    });
    const adapter = new PrismaPg(pool);

    // khởi tạo prisma
    super({
      adapter,
      log: isDevelopment ? ['query', 'error', 'warn'] : ['error'],
    });

    this.pool = pool;
  }

  // Tự động kết nối DB khi Module khởi động
  async onModuleInit() {
    await this.$connect();
    this.logger.log('Đã kết nối cơ sở dữ liệu PostgreSQL thành công!');
  }

  // Tự động ngắt kết nối an toàn, giải phóng RAM
  async onModuleDestroy() {
    await this.$disconnect();
    await this.pool.end();
    this.logger.log('Đã ngắt kết nối cơ sở dữ liệu an toàn!');
  }
}
