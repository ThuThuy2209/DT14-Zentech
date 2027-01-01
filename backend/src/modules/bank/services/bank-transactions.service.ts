import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service.js';
import { getVnDayRange } from '../../../common/utils/date-vn.util.js';
import { FilterTransactionDto } from '../dto/filter-transaction.dto.js';
import { TransactionType } from '../constants/bank.constant.js';
import { attachInstallmentsToReconciliations } from '../utils/reconciliation-matcher.util.js';

@Injectable()
export class BankTransactionsService {
  constructor(private readonly prisma: PrismaService) {}

  // 1. Lấy danh sách giao dịch ngân hàng (hỗ trợ lọc thu/chi, trạng thái, tìm kiếm, ngày tháng)
  async findAll(query: FilterTransactionDto, companyId?: number) {
    const page = Math.max(Number(query.page) || 1, 1);
    const limit = Math.max(Number(query.limit) || 20, 1);
    const where: any = {};

    if (query.statementId) where.statementId = Number(query.statementId);
    if (query.accountId) {
      where.statement = { accountId: Number(query.accountId) };
    }
    if (companyId) {
      where.statement = {
        ...where.statement,
        bankAccount: { companyId },
      };
    }
    if (query.reconciliationStatus) {
      where.reconciliationStatus = query.reconciliationStatus;
    }
    if (query.type === TransactionType.IN) where.creditAmount = { gt: 0 };
    else if (query.type === TransactionType.OUT) where.debitAmount = { gt: 0 };

    if (query.search) {
      const kw = query.search.trim();
      where.OR = [
        { description: { contains: kw, mode: 'insensitive' } },
        { referenceCode: { contains: kw, mode: 'insensitive' } },
        { externalTransactionId: { contains: kw, mode: 'insensitive' } },
      ];
    }

    const transactionDateRange = getVnDayRange(query.fromDate, query.toDate);
    if (transactionDateRange) {
      where.transactionDate = transactionDateRange;
    }

    const [items, total] = await Promise.all([
      this.prisma.bankTransaction.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { transactionDate: 'desc' },
        include: {
          statement: {
            include: {
              bankAccount: {
                select: { id: true, bankName: true, accountNumber: true },
              },
            },
          },
          reconciliations: {
            orderBy: { confirmedAt: 'desc' },
            include: {
              salesInvoice: { select: { id: true, invoiceNumber: true } },
              purchaseInvoice: {
                select: { id: true, invoiceNumber: true, supplierName: true },
              },
              expense: {
                select: {
                  id: true,
                  category: true,
                  description: true,
                  amount: true,
                },
              },
            },
          },
        },
      }),
      this.prisma.bankTransaction.count({ where }),
    ]);

    const allRecs = items.flatMap((item) => item.reconciliations || []);
    const enrichedRecs = await attachInstallmentsToReconciliations(
      this.prisma.payment,
      allRecs,
    );
    const installmentById = new Map(
      enrichedRecs.map((rec) => [rec.id, rec.installment]),
    );
    const enrichedItems = items.map((item) => ({
      ...item,
      reconciliations: (item.reconciliations || []).map((rec) => ({
        ...rec,
        installment: installmentById.get(rec.id) ?? null,
      })),
    }));

    return {
      items: enrichedItems,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  // 2. Lấy chi tiết 1 giao dịch ngân hàng
  async findOne(id: number, companyId?: number) {
    const item = await this.prisma.bankTransaction.findFirst({
      where: {
        id,
        ...(companyId ? { statement: { bankAccount: { companyId } } } : {}),
      },
      include: {
        statement: {
          include: {
            bankAccount: true,
          },
        },
        reconciliations: {
          orderBy: { confirmedAt: 'desc' },
          include: {
            salesInvoice: { select: { id: true, invoiceNumber: true } },
            purchaseInvoice: {
              select: { id: true, invoiceNumber: true, supplierName: true },
            },
            expense: {
              select: {
                id: true,
                category: true,
                description: true,
                amount: true,
              },
            },
          },
        },
      },
    });

    if (!item) {
      throw new NotFoundException(`Không tìm thấy giao dịch ID #${id}`);
    }

    const enrichedRecs = await attachInstallmentsToReconciliations(
      this.prisma.payment,
      item.reconciliations || [],
    );

    return {
      ...item,
      reconciliations: enrichedRecs,
    };
  }
}
