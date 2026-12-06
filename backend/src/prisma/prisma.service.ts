import {
  Injectable,
  OnModuleInit,
  OnModuleDestroy,
  Logger,
} from '@nestjs/common';
import { PrismaClient } from '../generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(PrismaService.name);
  private readonly pool: Pool;

  constructor() {
    const connectionString = process.env.DATABASE_URL;
    // Ép posgresql tính toán, lưu trữ thời gian theo UTC+0
    const pool = new Pool({
      connectionString,
      options: '-c timezone=UTC',
    });
    const adapter = new PrismaPg(pool);

    // khởi tạo prisma
    super({
      adapter,
      log:
        process.env.NODE_ENV === 'development'
          ? ['query', 'error', 'warn']
          : ['error'],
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
