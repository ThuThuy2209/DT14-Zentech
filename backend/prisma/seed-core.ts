import 'dotenv/config';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import { seedUsersAndCompany } from './seeds/01-users-company.seed.js';
import { seedLegalObligationTypes } from './seeds/08-legal-obligations.seed.js';

const connectionString = process.env.DATABASE_URL;

const pool = new Pool({
  connectionString,
  options: '-c timezone=UTC',
});
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

/**
 * Seed dữ liệu cốt lõi tối thiểu (không nạp chứng từ/hóa đơn/khách hàng mẫu):
 * - 20 doanh nghiệp + 20 tài khoản COMPANY_ADMIN + 1 tài khoản SUPER_ADMIN
 * - 3 danh mục loại nghĩa vụ pháp lý dùng chung toàn hệ thống
 */
async function main() {
  console.log('Bat dau nap du lieu');
  await seedUsersAndCompany(prisma);
  await seedLegalObligationTypes(prisma);
  console.log('Hoan thanh nap du lieu cot loi!');
}

main()
  .catch((e) => {
    console.error('Loi trong qua trinh Seeding cot loi:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
