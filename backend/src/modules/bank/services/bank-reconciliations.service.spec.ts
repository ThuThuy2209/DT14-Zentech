import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { BankReconciliationsService } from './bank-reconciliations.service.js';
import type { PrismaService } from '../../../prisma/prisma.service.js';
import {
  BankDuplicateStatus,
  ExpenseStatus,
  MatchStatus,
  PaymentRecordStatus,
  PurchaseDuplicateStatus,
  PurchaseOcrStatus,
  PurchasePaymentStatus,
  SalesInvoiceStatus,
} from '../../../common/constants/status.constant.js';

function createPrismaMock() {
  const prisma = {
    bankTransaction: {
      findFirst: vi.fn(),
      update: vi.fn().mockResolvedValue({}),
    },
    salesInvoice: {
      findFirst: vi.fn(),
      update: vi.fn().mockResolvedValue({}),
    },
    purchaseInvoice: {
      findFirst: vi.fn(),
      findMany: vi.fn().mockResolvedValue([]),
      update: vi.fn().mockResolvedValue({}),
    },
    expense: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    bankReconciliation: {
      create: vi.fn().mockResolvedValue({ id: 77 }),
    },
    payment: {
      create: vi.fn().mockResolvedValue({ id: 88 }),
    },
    activityLog: {
      create: vi.fn().mockResolvedValue({ id: 1 }),
    },
    $transaction: vi.fn((cb: (tx: unknown) => Promise<unknown>) => cb(prisma)),
  };
  return prisma;
}

describe('BankReconciliationsService', () => {
  it('getSuggestions loại hóa đơn mua vào ocrStatus FAILED (vẫn giữ null)', async () => {
    const prisma = createPrismaMock();
    prisma.bankTransaction.findFirst.mockResolvedValueOnce({
      id: 1,
      creditAmount: 0,
      debitAmount: 500_000,
      amount: 500_000,
      description: 'TT nha cung cap',
      transactionDate: new Date('2026-12-20T00:00:00.000Z'),
      reconciliations: [],
      statement: { bankAccount: { companyId: 1 } },
    });
    const service = new BankReconciliationsService(
      prisma as unknown as PrismaService,
    );

    await service.getSuggestions(1, 1);

    expect(prisma.purchaseInvoice.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          AND: [
            {
              OR: [
                { ocrStatus: null },
                { ocrStatus: { not: PurchaseOcrStatus.FAILED } },
              ],
            },
          ],
        }),
      }),
    );
  });

  it('confirm chặn hóa đơn mua vào ocrStatus FAILED', async () => {
    const prisma = createPrismaMock();
    prisma.bankTransaction.findFirst.mockResolvedValueOnce({
      id: 2,
      creditAmount: 0,
      debitAmount: 1_000_000,
      amount: 1_000_000,
      transactionDate: new Date('2026-12-20T00:00:00.000Z'),
      reconciliations: [],
      statement: { bankAccount: { companyId: 1 } },
    });
    prisma.purchaseInvoice.findFirst.mockResolvedValueOnce({
      id: 15,
      companyId: 1,
      duplicateStatus: PurchaseDuplicateStatus.VALID,
      paymentStatus: PurchasePaymentStatus.UNPAID,
      ocrStatus: PurchaseOcrStatus.FAILED,
      paidAmount: 0,
      outstandingAmount: 1_000_000,
    });
    const service = new BankReconciliationsService(
      prisma as unknown as PrismaService,
    );

    await expect(
      service.confirm(
        { transactionId: 2, purchaseInvoiceId: 15, matchedAmount: 1_000_000 },
        1,
        1,
      ),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.purchaseInvoice.update).not.toHaveBeenCalled();
  });

  it('confirm gắn tag [Đợt X] và giữ mã [REC-#id] khi gạch nợ hóa đơn bán ra', async () => {
    const prisma = createPrismaMock();
    prisma.bankTransaction.findFirst.mockResolvedValueOnce({
      id: 3,
      creditAmount: 5_000_000,
      debitAmount: 0,
      amount: 5_000_000,
      transactionDate: new Date('2026-12-20T00:00:00.000Z'),
      referenceCode: 'FT123',
      reconciliations: [],
      statement: { bankAccount: { companyId: 1 } },
    });
    prisma.salesInvoice.findFirst.mockResolvedValueOnce({
      id: 20,
      companyId: 1,
      invoiceStatus: SalesInvoiceStatus.ISSUED,
      paidAmount: 0,
      outstandingAmount: 10_000_000,
    });
    const service = new BankReconciliationsService(
      prisma as unknown as PrismaService,
    );

    await service.confirm(
      {
        transactionId: 3,
        salesInvoiceId: 20,
        matchedAmount: 5_000_000,
        installment: 2,
        notes: 'Khách CK Đợt 2',
      },
      1,
      1,
    );

    expect(prisma.payment.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          note: '[Đợt 2] Khách CK Đợt 2 [REC-77]',
        }),
      }),
    );
  });

  it('getSuggestions lấy cả expense PAID chưa đối chiếu đủ và loại expense CANCELLED', async () => {
    const prisma = createPrismaMock();
    prisma.bankTransaction.findFirst.mockResolvedValueOnce({
      id: 4,
      creditAmount: 0,
      debitAmount: 600_000,
      amount: 600_000,
      description: 'TT dich vu may chu',
      transactionDate: new Date('2026-12-20T00:00:00.000Z'),
      reconciliations: [],
      statement: { bankAccount: { companyId: 1 } },
    });
    prisma.expense.findMany.mockResolvedValueOnce([
      {
        id: 50,
        category: 'Tiện ích',
        description: 'Dich vu may chu',
        amount: 1_000_000,
        status: ExpenseStatus.PAID,
        expenseDate: new Date('2026-12-19T00:00:00.000Z'),
        bankReconciliations: [{ matchedAmount: 400_000 }],
      },
      {
        id: 51,
        category: 'Tiện ích',
        description: 'Khoan chi da khop het',
        amount: 600_000,
        status: ExpenseStatus.PAID,
        expenseDate: new Date('2026-12-19T00:00:00.000Z'),
        bankReconciliations: [{ matchedAmount: 600_000 }],
      },
    ]);
    const service = new BankReconciliationsService(
      prisma as unknown as PrismaService,
    );

    const result = await service.getSuggestions(4, 1);

    expect(prisma.expense.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: { not: ExpenseStatus.CANCELLED },
        }),
      }),
    );
    expect(result.suggestions).toHaveLength(1);
    expect(result.suggestions[0]).toMatchObject({
      type: 'EXPENSE',
      suggestedAmount: 600_000,
    });
  });

  it('confirm chốt Payment PENDING theo số tiền thực trên sao kê và rollback trả về PENDING', async () => {
    const prisma = createPrismaMock() as any;
    prisma.bankTransaction.findFirst.mockResolvedValueOnce({
      id: 10,
      creditAmount: 9_500_000,
      debitAmount: 0,
      amount: 9_500_000,
      transactionDate: new Date('2026-12-20T00:00:00.000Z'),
      referenceCode: 'FT9500',
      reconciliations: [],
      statement: { bankAccount: { companyId: 1 } },
    });
    prisma.salesInvoice.findFirst.mockResolvedValueOnce({
      id: 30,
      companyId: 1,
      invoiceStatus: SalesInvoiceStatus.ISSUED,
      totalAmount: 10_000_000,
      paidAmount: 0,
      outstandingAmount: 10_000_000,
    });
    prisma.payment.findMany = vi.fn().mockResolvedValueOnce([
      {
        id: 90,
        salesInvoiceId: 30,
        amount: 10_000_000,
        paymentStatus: PaymentRecordStatus.PENDING,
        transactionReference: null,
        note: 'Khách báo đã CK',
      },
    ]);
    prisma.payment.update = vi.fn().mockResolvedValue({});
    const service = new BankReconciliationsService(
      prisma as unknown as PrismaService,
    );

    await service.confirm(
      { transactionId: 10, salesInvoiceId: 30, matchedAmount: 9_500_000 },
      1,
      1,
    );

    expect(prisma.payment.create).not.toHaveBeenCalled();
    expect(prisma.payment.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 90 },
        data: expect.objectContaining({
          amount: 9_500_000,
          paymentStatus: PaymentRecordStatus.CONFIRMED,
          note: expect.stringContaining('[REC-PEND-77]'),
        }),
      }),
    );
    expect(prisma.salesInvoice.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          paidAmount: 9_500_000,
          outstandingAmount: 500_000,
        }),
      }),
    );

    const confirmedNote = prisma.payment.update.mock.calls[0][0].data.note;
    prisma.bankReconciliation.findFirst = vi.fn().mockResolvedValueOnce({
      id: 77,
      transactionId: 10,
      salesInvoiceId: 30,
      purchaseInvoiceId: null,
      expenseId: null,
      matchedAmount: 9_500_000,
      matchStatus: MatchStatus.CONFIRMED,
      transaction: {
        id: 10,
        creditAmount: 9_500_000,
        debitAmount: 0,
        reconciliations: [],
      },
    });
    prisma.bankReconciliation.delete = vi.fn().mockResolvedValue({});
    prisma.bankReconciliation.findMany = vi.fn().mockResolvedValueOnce([]);
    prisma.salesInvoice.findUnique = vi.fn().mockResolvedValueOnce({
      id: 30,
      totalAmount: 10_000_000,
      paidAmount: 9_500_000,
      outstandingAmount: 500_000,
      issueDate: new Date('2026-12-01T00:00:00.000Z'),
    });
    prisma.payment.findFirst = vi.fn().mockResolvedValueOnce({
      id: 90,
      amount: 9_500_000,
      note: confirmedNote,
    });
    prisma.payment.delete = vi.fn();

    await service.remove(77, 1, 1);

    expect(prisma.payment.delete).not.toHaveBeenCalled();
    expect(prisma.payment.update).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: { id: 90 },
        data: expect.objectContaining({
          paymentStatus: PaymentRecordStatus.PENDING,
          amount: 10_000_000,
          note: 'Khách báo đã CK',
        }),
      }),
    );
  });

  it('getSuggestions trả rỗng cho giao dịch DUPLICATE và getAutoMatches loại cặp đã REJECTED', async () => {
    const prisma = createPrismaMock() as any;
    prisma.bankTransaction.findFirst.mockResolvedValueOnce({
      id: 11,
      duplicateStatus: BankDuplicateStatus.DUPLICATE,
      creditAmount: 5_000_000,
      debitAmount: 0,
      reconciliations: [],
      statement: { bankAccount: { companyId: 1 } },
    });
    const service = new BankReconciliationsService(
      prisma as unknown as PrismaService,
    );

    const dupResult = await service.getSuggestions(11, 1);
    expect(dupResult.suggestions).toEqual([]);

    prisma.bankTransaction.findMany = vi.fn().mockResolvedValueOnce([
      {
        id: 12,
        duplicateStatus: BankDuplicateStatus.UNIQUE,
        creditAmount: 0,
        debitAmount: 5_000_000,
        description: 'Tam ung hoa don 000003 Noi that Phuong Nam',
        transactionDate: new Date('2026-11-07T00:00:00.000Z'),
        reconciliations: [
          {
            matchStatus: MatchStatus.REJECTED,
            salesInvoiceId: null,
            purchaseInvoiceId: null,
            expenseId: 60,
          },
        ],
        statement: { bankAccount: { companyId: 1 } },
      },
    ]);
    prisma.expense.findMany.mockResolvedValueOnce([
      {
        id: 60,
        category: 'Văn phòng',
        description: 'Tam ung hoa don 000003 Noi that Phuong Nam',
        amount: 5_000_000,
        status: ExpenseStatus.UNPAID,
        expenseDate: new Date('2026-11-07T00:00:00.000Z'),
        bankReconciliations: [],
      },
    ]);

    const autoMatches = await service.getAutoMatches(1);
    expect(prisma.bankTransaction.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: [
            { duplicateStatus: null },
            { duplicateStatus: { not: BankDuplicateStatus.DUPLICATE } },
          ],
        }),
      }),
    );
    expect(autoMatches).toEqual([]);
  });

  it('getAutoMatches hỗ trợ statementId & includeUnmatched và trả remainingAmount/matchStatus/otherMatches', async () => {
    const prisma = createPrismaMock() as any;
    prisma.bankTransaction.findMany = vi.fn().mockResolvedValueOnce([
      {
        id: 21,
        statementId: 9,
        duplicateStatus: BankDuplicateStatus.UNIQUE,
        creditAmount: 0,
        debitAmount: 5_000_000,
        description: 'TT chi phi AWS',
        transactionDate: new Date('2026-12-20T00:00:00.000Z'),
        reconciliations: [
          { matchStatus: MatchStatus.CONFIRMED, matchedAmount: 1_000_000 },
        ],
        statement: { bankAccount: { companyId: 1 } },
      },
      {
        id: 22,
        statementId: 9,
        duplicateStatus: BankDuplicateStatus.UNIQUE,
        creditAmount: 0,
        debitAmount: 350_000,
        description: 'Mua tra sua noi bo',
        transactionDate: new Date('2026-12-20T00:00:00.000Z'),
        reconciliations: [],
        statement: { bankAccount: { companyId: 1 } },
      },
      {
        id: 23,
        statementId: 9,
        duplicateStatus: BankDuplicateStatus.UNIQUE,
        creditAmount: 2_000_000,
        debitAmount: 0,
        description: 'Chuyen khoan la',
        transactionDate: new Date('2026-12-20T00:00:00.000Z'),
        reconciliations: [],
        statement: { bankAccount: { companyId: 1 } },
      },
      {
        id: 24,
        statementId: 9,
        duplicateStatus: BankDuplicateStatus.UNIQUE,
        creditAmount: 0,
        debitAmount: 500_000,
        description: 'Da match het',
        transactionDate: new Date('2026-12-20T00:00:00.000Z'),
        reconciliations: [
          { matchStatus: MatchStatus.CONFIRMED, matchedAmount: 500_000 },
        ],
        statement: { bankAccount: { companyId: 1 } },
      },
    ]);
    prisma.salesInvoice.findMany = vi.fn().mockResolvedValueOnce([]);
    prisma.purchaseInvoice.findMany = vi.fn().mockResolvedValueOnce([]);
    prisma.expense.findMany = vi.fn().mockResolvedValueOnce([
      {
        id: 70,
        category: 'Hạ tầng',
        description: 'Chi phi AWS thang 12',
        amount: 4_000_000,
        status: ExpenseStatus.UNPAID,
        expenseDate: new Date('2026-12-19T00:00:00.000Z'),
        bankReconciliations: [],
      },
      {
        id: 71,
        category: 'Khác',
        description: 'Khoan chi 4M khac',
        amount: 4_000_000,
        status: ExpenseStatus.UNPAID,
        expenseDate: new Date('2026-12-19T00:00:00.000Z'),
        bankReconciliations: [],
      },
    ]);

    const service = new BankReconciliationsService(
      prisma as unknown as PrismaService,
    );
    const res = await service.getAutoMatches(1, {
      statementId: 9,
      includeUnmatched: true,
    });

    expect(prisma.bankTransaction.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ statementId: 9 }),
      }),
    );
    expect(res).toHaveLength(3);
    expect(res[0]).toMatchObject({
      matchStatus: 'MATCHED_SUGGESTION',
      remainingAmount: 4_000_000,
      otherMatchesCount: 1,
    });
    expect(res[0].bestMatch?.document.id).toBe(70);
    expect(res[0].otherMatches).toHaveLength(1);
    expect(res[1]).toMatchObject({
      matchStatus: 'UNMATCHED_MONEY_OUT',
      remainingAmount: 350_000,
      bestMatch: null,
      otherMatchesCount: 0,
    });
    expect(res[2]).toMatchObject({
      matchStatus: 'UNMATCHED_MONEY_IN',
      remainingAmount: 2_000_000,
      bestMatch: null,
      otherMatchesCount: 0,
    });
  });

  it('getSuggestions trả remainingAmount và loại bỏ chứng từ đã REJECTED', async () => {
    const prisma = createPrismaMock() as any;
    prisma.bankTransaction.findFirst.mockResolvedValueOnce({
      id: 25,
      duplicateStatus: BankDuplicateStatus.UNIQUE,
      creditAmount: 0,
      debitAmount: 5_000_000,
      description: 'Chi phi AWS',
      transactionDate: new Date('2026-12-20T00:00:00.000Z'),
      reconciliations: [
        {
          matchStatus: MatchStatus.CONFIRMED,
          matchedAmount: 1_000_000,
          expenseId: null,
        },
        {
          matchStatus: MatchStatus.REJECTED,
          matchedAmount: 0,
          expenseId: 80,
        },
      ],
      statement: { bankAccount: { companyId: 1 } },
    });
    prisma.expense.findMany.mockResolvedValueOnce([
      {
        id: 80,
        category: 'Hạ tầng',
        description: 'Chi phi AWS',
        amount: 4_000_000,
        status: ExpenseStatus.UNPAID,
        expenseDate: new Date('2026-12-19T00:00:00.000Z'),
        bankReconciliations: [],
      },
      {
        id: 81,
        category: 'Hạ tầng',
        description: 'Chi phi AWS backup',
        amount: 4_000_000,
        status: ExpenseStatus.UNPAID,
        expenseDate: new Date('2026-12-19T00:00:00.000Z'),
        bankReconciliations: [],
      },
    ]);
    const service = new BankReconciliationsService(
      prisma as unknown as PrismaService,
    );

    const result = await service.getSuggestions(25, 1);
    expect(result.remainingAmount).toBe(4_000_000);
    expect(result.suggestions.map((s) => s.document.id)).toEqual([81]);
  });

  it('confirm đối chiếu 1 phần expense PAID đồng bộ về UNPAID', async () => {
    const prisma = createPrismaMock() as any;
    prisma.bankTransaction.findFirst.mockResolvedValueOnce({
      id: 13,
      duplicateStatus: BankDuplicateStatus.UNIQUE,
      creditAmount: 0,
      debitAmount: 5_000_000,
      transactionDate: new Date('2026-11-07T00:00:00.000Z'),
      reconciliations: [],
    });
    prisma.expense.findFirst = vi.fn().mockResolvedValueOnce({
      id: 61,
      amount: 5_000_000,
      status: ExpenseStatus.PAID,
      bankReconciliations: [{ matchedAmount: 10_000 }],
    });
    prisma.expense.update = vi.fn().mockResolvedValue({});
    const service = new BankReconciliationsService(
      prisma as unknown as PrismaService,
    );

    await service.confirm(
      { transactionId: 13, expenseId: 61, matchedAmount: 10_000 },
      1,
      1,
    );

    expect(prisma.expense.update).toHaveBeenCalledWith({
      where: { id: 61 },
      data: { status: ExpenseStatus.UNPAID },
    });
  });

  it('remove hoàn trả PENDING đọc đúng định dạng dấu phẩy, khôi phục paymentDate và xóa ref REC-#id tự sinh', async () => {
    const prisma = createPrismaMock() as any;
    const originalCreatedAt = new Date('2026-12-01T08:00:00.000Z');
    prisma.bankReconciliation.findFirst = vi.fn().mockResolvedValueOnce({
      id: 77,
      transactionId: 10,
      salesInvoiceId: 30,
      purchaseInvoiceId: null,
      expenseId: null,
      matchedAmount: 9_500_000,
      matchStatus: MatchStatus.CONFIRMED,
      transaction: {
        id: 10,
        creditAmount: 9_500_000,
        debitAmount: 0,
      },
    });
    prisma.bankReconciliation.delete = vi.fn().mockResolvedValue({});
    prisma.bankReconciliation.findMany = vi.fn().mockResolvedValueOnce([]);
    prisma.salesInvoice.findUnique = vi.fn().mockResolvedValueOnce({
      id: 30,
      totalAmount: 10_000_000,
      paidAmount: 9_500_000,
      outstandingAmount: 500_000,
      issueDate: new Date('2026-12-01T00:00:00.000Z'),
    });
    prisma.payment.findFirst = vi.fn().mockResolvedValueOnce({
      id: 91,
      amount: 9_500_000,
      transactionReference: 'REC-77',
      createdAt: originalCreatedAt,
      note: 'Khách CK (Khai báo 10,000,000 đ → Thực nhận 9,500,000 đ) [REC-PEND-77]',
    });
    prisma.payment.update = vi.fn().mockResolvedValue({});
    const service = new BankReconciliationsService(
      prisma as unknown as PrismaService,
    );

    await service.remove(77, 1, 1);

    expect(prisma.payment.update).toHaveBeenCalledWith({
      where: { id: 91 },
      data: expect.objectContaining({
        paymentStatus: PaymentRecordStatus.PENDING,
        amount: 10_000_000,
        paymentDate: new Date('2026-12-01T00:00:00.000Z'),
        transactionReference: null,
        note: 'Khách CK',
      }),
    });
  });

  it('findAll lọc lịch sử đối chiếu theo statementId và matchStatus', async () => {
    const prisma = createPrismaMock() as any;
    prisma.bankReconciliation.findMany = vi.fn().mockResolvedValueOnce([]);
    prisma.bankReconciliation.count = vi.fn().mockResolvedValueOnce(0);
    const service = new BankReconciliationsService(
      prisma as unknown as PrismaService,
    );

    await service.findAll(
      { statementId: 9, matchStatus: MatchStatus.REJECTED, page: 1, limit: 10 },
      1,
    );

    expect(prisma.bankReconciliation.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          matchStatus: MatchStatus.REJECTED,
          transaction: {
            statementId: 9,
            statement: { bankAccount: { companyId: 1 } },
          },
        },
      }),
    );
  });
});
