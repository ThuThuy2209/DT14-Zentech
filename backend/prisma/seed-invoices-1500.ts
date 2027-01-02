import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';

interface BenchmarkInvoiceRow {
  companyTaxCode: string;
  supplierName: string;
  sellerTaxCode: string;
  buyerTaxCode: string;
  invoiceNumber: string;
  invoiceDate: string;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  flags: string[];
}

const connectionString = process.env.DATABASE_URL;

const pool = new Pool({
  connectionString,
  options: '-c timezone=UTC',
});
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

/**
 * Nạp 1.500 hóa đơn mua vào (20 công ty x 75 hóa đơn x 12 tháng) trích xuất từ
 * ai_service/eval/benchmark_1500.json
 * (đã qua trích xuất bỏ trường thừa của eval như file_path)
 */
async function main() {
  const dataUrl = new URL('./data/invoices-1500.json', import.meta.url);
  const rows = JSON.parse(
    readFileSync(dataUrl, 'utf8'),
  ) as BenchmarkInvoiceRow[];

  console.log(
    `Bat dau nap bo 1.500 hoa don mua vao tu AI benchmark (${rows.length} ban ghi)...`,
  );

  const companies = await prisma.company.findMany({
    select: { id: true, taxCode: true },
  });
  const companyIdByTax = new Map(companies.map((c) => [c.taxCode, c.id]));

  // Gom dữ liệu theo từng công ty để kiểm tra thiếu & chống nạp trùng rõ ràng
  const groupedByTax = new Map<string, BenchmarkInvoiceRow[]>();
  for (const row of rows) {
    const list = groupedByTax.get(row.companyTaxCode) ?? [];
    list.push(row);
    groupedByTax.set(row.companyTaxCode, list);
  }

  let totalInserted = 0;
  let skippedExisting = 0;
  const missingTaxCodes: string[] = [];

  for (const [taxCode, companyRows] of groupedByTax) {
    const companyId = companyIdByTax.get(taxCode);
    if (!companyId) {
      missingTaxCodes.push(taxCode);
      continue;
    }

    const existingCount = await prisma.purchaseInvoice.count({
      where: { companyId },
    });
    if (existingCount > 0) {
      skippedExisting += 1;
      console.log(
        `   [BO QUA] MST ${taxCode}: da co ${existingCount} hoa don mua vao.`,
      );
      continue;
    }

    const payload = companyRows.map((item) => {
      const total = Number(item.totalAmount || 0);
      const flags = item.flags || [];
      return {
        companyId,
        supplierName: item.supplierName || 'Không rõ NCC',
        invoiceNumber: item.invoiceNumber || null,
        sellerTaxCode: item.sellerTaxCode || null,
        buyerTaxCode: item.buyerTaxCode || null,
        invoiceDate: item.invoiceDate ? new Date(item.invoiceDate) : null,
        dueDate: null,
        subtotal: item.subtotal ?? null,
        taxAmount: item.taxAmount ?? null,
        totalAmount: total,
        paidAmount: 0,
        outstandingAmount: total,
        duplicateStatus: flags.includes('WARNING_DUPLICATE')
          ? 'DUPLICATE'
          : 'VALID',
        buyerTaxStatus: flags.includes('ERROR_WRONG_TAX_ID')
          ? 'MISMATCHED'
          : 'MATCHED',
        ocrStatus: 'COMPLETED',
        paymentStatus: 'UNPAID',
      };
    });

    await prisma.purchaseInvoice.createMany({ data: payload });
    totalInserted += payload.length;
    console.log(`   [OK] MST ${taxCode}: +${payload.length} hoa don.`);
  }

  if (missingTaxCodes.length > 0) {
    console.warn(
      `[CANH BAO] Thieu ${missingTaxCodes.length} cong ty trong DB (${missingTaxCodes.join(', ')}). Hay chay "npm run db:seed:core" truoc!`,
    );
    if (totalInserted === 0 && skippedExisting === 0) {
      process.exitCode = 1;
    }
  }

  console.log(
    `Hoan thanh: +${totalInserted} hoa don moi, bo qua ${skippedExisting} cong ty da co du lieu, thieu ${missingTaxCodes.length} cong ty.`,
  );
}

main()
  .catch((e) => {
    console.error('Loi trong qua trinh nap 1.500 hoa don:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
