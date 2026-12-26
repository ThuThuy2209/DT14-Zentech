import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { ExpensesService } from './expenses.service.js';
import type { PrismaService } from '../../prisma/prisma.service.js';
import {
  ExpenseStatus,
  MatchStatus,
  PaymentRecordStatus,
} from '../../common/constants/status.constant.js';

describe('ExpensesService.getCashflowLedger', () => {
  it('gộp HĐ bán, HĐ mua đã trả, Khoản chi, loại PENDING/UNPAID khỏi KPI và phân trang đúng', async () => {
    const prisma = {
      salesInvoice: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: 1,
            invoiceNumber: 'HD-BAN-001',
            invoiceDate: new Date('2026-12-01T00:00:00.000Z'),
            paidAmount: 10_000_000,
            customer: { customerName: 'Khách A' },
            contract: { contractCode: 'HD-001' },
            payments: [
              {
                id: 11,
                amount: 10_000_000,
                paymentDate: new Date('2026-12-10T00:00:00.000Z'),
                paymentMethod: 'BANK_TRANSFER',
                paymentStatus: PaymentRecordStatus.CONFIRMED,
                note: 'Đã khớp [REC-5]',
              },
              {
                id: 12,
                amount: 5_000_000,
                paymentDate: new Date('2026-12-12T00:00:00.000Z'),
                paymentMethod: 'BANK_TRANSFER',
                paymentStatus: PaymentRecordStatus.PENDING,
                note: 'Chờ sao kê',
              },
              {
                id: 13,
                amount: 2_000_000,
                paymentDate: new Date('2026-12-11T00:00:00.000Z'),
                paymentMethod: 'CASH',
                paymentStatus: PaymentRecordStatus.CONFIRMED,
                note: null,
              },
            ],
            bankReconciliations: [{ id: 5 }],
          },
        ]),
      },
      purchaseInvoice: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: 20,
            invoiceNumber: 'NCC-001',
            invoiceDate: new Date('2026-12-09T00:00:00.000Z'),
            supplierName: 'Nhà cung cấp X',
            paidAmount: 3_000_000,
            bankReconciliations: [{ id: 8 }],
          },
        ]),
      },
      expense: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: 30,
            category: 'Tiện ích',
            description: 'Tiền điện',
            amount: 1_000_000,
            expenseDate: new Date('2026-12-08T00:00:00.000Z'),
            status: ExpenseStatus.PAID,
            documentId: 7,
            bankReconciliations: [],
          },
          {
            id: 31,
            category: 'Văn phòng',
            description: 'Chưa trả tiền thuê',
            amount: 8_000_000,
            expenseDate: new Date('2026-12-13T00:00:00.000Z'),
            status: ExpenseStatus.UNPAID,
            documentId: null,
            bankReconciliations: [],
          },
        ]),
      },
    };

    const service = new ExpensesService(prisma as unknown as PrismaService);

    const page1 = await service.getCashflowLedger({ page: 1, limit: 2, filter: 'all' }, 1);
    expect(page1.total).toBe(6);
    expect(page1.totalPages).toBe(3);
    expect(page1.items).toHaveLength(2);
    // KPI chỉ tính CONFIRMED (10M + 2M = 12M) và PAID/HĐ mua đã trả (3M + 1M = 4M)
    expect(page1.summary).toEqual({
      totalIn: 12_000_000,
      totalOut: 4_000_000,
      netCashflow: 8_000_000,
      bankNet: 6_000_000,
      cashNet: 2_000_000,
    });
    expect(page1.items[0].key).toBe('EXP-31');
    expect(page1.items[1].key).toBe('REC-1-PAY-12');

    const pendingOnly = await service.getCashflowLedger({ page: 1, limit: 10, filter: 'pending' }, 1);
    expect(pendingOnly.total).toBe(2);
    expect(pendingOnly.items.map((i) => i.key)).toEqual(['EXP-31', 'REC-1-PAY-12']);

    const cashOnly = await service.getCashflowLedger({ page: 1, limit: 10, filter: 'cash' }, 1);
    expect(cashOnly.total).toBe(1);
    expect(cashOnly.items[0].key).toBe('REC-1-PAY-13');
  });

  it('gắn reconcileStatus PARTIAL cho khoản khớp 1 phần và vẫn cộng phần đã thực nhận vào KPI', async () => {
    const prisma = {
      salesInvoice: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: 2,
            invoiceNumber: 'HD-BAN-002',
            invoiceDate: new Date('2026-12-01T00:00:00.000Z'),
            paidAmount: 6_000_000,
            customer: { customerName: 'Khách B' },
            contract: null,
            payments: [
              {
                id: 21,
                amount: 6_000_000,
                paymentDate: new Date('2026-12-15T00:00:00.000Z'),
                paymentMethod: 'BANK_TRANSFER',
                paymentStatus: PaymentRecordStatus.CONFIRMED,
                note: 'Khách báo CK (Khai báo 12.000.000 đ → Thực nhận 6.000.000 đ) [REC-PEND-9]',
              },
            ],
            bankReconciliations: [
              {
                id: 9,
                matchedAmount: 6_000_000,
                transaction: { reconciliationStatus: 'PARTIALLY_RECONCILED' },
              },
            ],
          },
        ]),
      },
      purchaseInvoice: { findMany: vi.fn().mockResolvedValue([]) },
      expense: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: 40,
            category: 'Văn phòng',
            description: 'Chi 10M mới khớp 4M',
            amount: 10_000_000,
            expenseDate: new Date('2026-12-14T00:00:00.000Z'),
            status: ExpenseStatus.PAID,
            documentId: null,
            bankReconciliations: [
              {
                id: 10,
                matchedAmount: 4_000_000,
                transaction: { reconciliationStatus: 'RECONCILED' },
              },
            ],
          },
        ]),
      },
    };

    const service = new ExpensesService(prisma as unknown as PrismaService);
    const res = await service.getCashflowLedger({ page: 1, limit: 10, filter: 'all' }, 1);
    const recRow = res.items.find((i) => i.key === 'REC-2-PAY-21');
    const expRow = res.items.find((i) => i.key === 'EXP-40');

    expect(recRow?.reconcileStatus).toBe('PARTIAL');
    expect(expRow?.reconcileStatus).toBe('PARTIAL');
    expect(expRow?.matchedAmount).toBe(4_000_000);
    expect(res.summary.totalIn).toBe(6_000_000);
    expect(res.summary.totalOut).toBe(4_000_000);

    const pendingTab = await service.getCashflowLedger(
      { page: 1, limit: 10, filter: 'pending' },
      1,
    );
    expect(pendingTab.total).toBe(2);
  });
});

describe('ExpensesService.update & remove with reconciliations', () => {
  it('chặn ép PAID trên khoản chi mới đối chiếu 1 phần, chặn UNPAID khi đã khớp đủ và đồng bộ khi tăng số tiền', async () => {
    const prisma = {
      expense: {
        findFirst: vi.fn(),
        update: vi.fn().mockImplementation(({ data }: { data: Record<string, unknown> }) =>
          Promise.resolve({ id: 5, category: 'Văn phòng', amount: 5_000_000, ...data }),
        ),
      },
      activityLog: { create: vi.fn().mockResolvedValue({ id: 1 }) },
      $transaction: vi.fn((cb: (tx: unknown) => Promise<unknown>) => cb(prisma)),
    };
    const service = new ExpensesService(prisma as unknown as PrismaService);

    // 10k / 5M -> chặn ép PAID
    prisma.expense.findFirst.mockResolvedValueOnce({
      id: 5,
      amount: 5_000_000,
      expenseDate: new Date('2026-11-07T00:00:00.000Z'),
      dueDate: null,
      status: ExpenseStatus.UNPAID,
      bankReconciliations: [{ matchStatus: MatchStatus.CONFIRMED, matchedAmount: 10_000 }],
    });
    await expect(
      service.update(5, { status: ExpenseStatus.PAID }, 1, 1),
    ).rejects.toThrow(BadRequestException);

    // 5M / 5M -> chặn ép UNPAID
    prisma.expense.findFirst.mockResolvedValueOnce({
      id: 5,
      amount: 5_000_000,
      expenseDate: new Date('2026-11-07T00:00:00.000Z'),
      dueDate: null,
      status: ExpenseStatus.PAID,
      bankReconciliations: [{ matchStatus: MatchStatus.CONFIRMED, matchedAmount: 5_000_000 }],
    });
    await expect(
      service.update(5, { status: ExpenseStatus.UNPAID }, 1, 1),
    ).rejects.toThrow(BadRequestException);

    // Tăng amount từ 10k lên 5M trên khoản đã PAID (không truyền status) -> tự về UNPAID
    prisma.expense.findFirst.mockResolvedValueOnce({
      id: 5,
      amount: 10_000,
      expenseDate: new Date('2026-11-07T00:00:00.000Z'),
      dueDate: null,
      status: ExpenseStatus.PAID,
      bankReconciliations: [{ matchStatus: MatchStatus.CONFIRMED, matchedAmount: 10_000 }],
    });
    await service.update(5, { amount: 5_000_000 }, 1, 1);
    expect(prisma.expense.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          amount: 5_000_000,
          status: ExpenseStatus.UNPAID,
        }),
      }),
    );

    // Tăng amount từ 10k lên 5M kèm status PAID -> chặn
    prisma.expense.findFirst.mockResolvedValueOnce({
      id: 5,
      amount: 10_000,
      expenseDate: new Date('2026-11-07T00:00:00.000Z'),
      dueDate: null,
      status: ExpenseStatus.PAID,
      bankReconciliations: [{ matchStatus: MatchStatus.CONFIRMED, matchedAmount: 10_000 }],
    });
    await expect(
      service.update(5, { amount: 5_000_000, status: ExpenseStatus.PAID }, 1, 1),
    ).rejects.toThrow(BadRequestException);
  });

  it('chỉ chặn xóa khi có bản ghi CONFIRMED và cho phép xóa nếu chỉ có REJECTED', async () => {
    const prisma = {
      expense: {
        findFirst: vi.fn().mockResolvedValue({
          id: 9,
          category: 'Văn phòng',
          amount: 1_000_000,
          bankReconciliations: [],
        }),
        delete: vi.fn().mockResolvedValue({ id: 9 }),
      },
      bankReconciliation: {
        count: vi.fn(),
        deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      activityLog: { create: vi.fn().mockResolvedValue({ id: 1 }) },
      $transaction: vi.fn((cb: (tx: unknown) => Promise<unknown>) => cb(prisma)),
    };
    const service = new ExpensesService(prisma as unknown as PrismaService);

    prisma.bankReconciliation.count.mockResolvedValueOnce(1);
    await expect(service.remove(9, 1, 1)).rejects.toThrow(BadRequestException);
    expect(prisma.expense.delete).not.toHaveBeenCalled();

    prisma.bankReconciliation.count.mockResolvedValueOnce(0);
    await service.remove(9, 1, 1);
    expect(prisma.bankReconciliation.deleteMany).toHaveBeenCalledWith({
      where: { expenseId: 9, matchStatus: { not: MatchStatus.CONFIRMED } },
    });
    expect(prisma.expense.delete).toHaveBeenCalledWith({ where: { id: 9 } });
  });
});
