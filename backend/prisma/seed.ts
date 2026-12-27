import 'dotenv/config';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import { seedUsersAndCompany } from './seeds/01-users-company.seed.js';
import { seedServices } from './seeds/02-services.seed.js';
import { seedBankAccounts } from './seeds/03-bank-accounts.seed.js';
import { seedCustomers } from './seeds/04-customers.seed.js';
import { seedQuotesAndContracts } from './seeds/05-quotes-contracts.seed.js';
import { seedInvoices } from './seeds/06-invoices.seed.js';
import { seedExpenses } from './seeds/07-expenses.seed.js';
import { seedLegalObligations } from './seeds/08-legal-obligations.seed.js';

const connectionString = process.env.DATABASE_URL;

const pool = new Pool({
  connectionString,
  options: '-c timezone=UTC',
});
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('Bat dau qua trinh nap du lieu mau (DT14 - OPC SmartOffice)');
  await seedUsersAndCompany(prisma);

  const defaultCompany = await prisma.company.findUnique({
    where: { taxCode: '0319002001' },
  });
  const defaultCompanyId = defaultCompany?.id;

  await seedServices(prisma, defaultCompanyId);
  await seedBankAccounts(prisma, defaultCompanyId);
  await seedCustomers(prisma, defaultCompanyId);
  await seedQuotesAndContracts(prisma, defaultCompanyId);
  await seedInvoices(prisma, defaultCompanyId);
  await seedExpenses(prisma, defaultCompanyId);
  await seedLegalObligations(prisma, defaultCompanyId);

  // Gan companyId cho toan bo du lieu mau goc cua Minh Software neu con ban ghi chua gan tenant
  if (defaultCompany) {
    await prisma.user.updateMany({
      where: { companyId: null, role: { not: 'SUPER_ADMIN' } },
      data: { companyId: defaultCompany.id },
    });

    const tenantModels: Array<{
      updateMany: (args: {
        where: { companyId: null };
        data: { companyId: number };
      }) => Promise<unknown>;
    }> = [
      prisma.customer,
      prisma.service,
      prisma.emailAccount,
      prisma.emailLog,
      prisma.document,
      prisma.purchaseInvoice,
      prisma.quotation,
      prisma.contractTemplate,
      prisma.contract,
      prisma.acceptanceRecord,
      prisma.salesInvoice,
      prisma.bankAccount,
      prisma.expense,
      prisma.legalObligation,
      prisma.approvalRequest,
      prisma.notification,
      prisma.activityLog,
      prisma.aiInteraction,
    ];
    for (const modelDelegate of tenantModels) {
      await modelDelegate.updateMany({
        where: { companyId: null },
        data: { companyId: defaultCompany.id },
      });
    }
  }

  console.log('Hoan thanh nap du lieu mau cho toan bo cac chuc nang!');
}

main()
  .catch((e) => {
    console.error('Loi trong qua trinh Seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
