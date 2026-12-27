import { describe, expect, it } from 'vitest';
import {
  computeInstallmentSnapshots,
  formatInstallmentPaymentNote,
  parseInstallmentFromBankMemo,
} from '../../receivables/receivable-aging.js';
import { ReconciliationMatcherUtil } from './reconciliation-matcher.util.js';
import { PaymentRecordStatus } from '../../../common/constants/status.constant.js';

describe('installment helpers & ReconciliationMatcherUtil', () => {
  it('parseInstallmentFromBankMemo nhận [Đợt X]/dot X và bỏ qua "lan X"', () => {
    expect(parseInstallmentFromBankMemo('[Đợt 2] Thu tiền')).toBe(2);
    expect(parseInstallmentFromBankMemo('HOANG GIA TAM UNG DOT 1')).toBe(1);
    expect(parseInstallmentFromBankMemo('CK dot2 hoa don')).toBe(2);
    expect(parseInstallmentFromBankMemo('Gui lai lan 2')).toBeUndefined();
    expect(parseInstallmentFromBankMemo('TT DOT 0')).toBeUndefined();
  });

  it('formatInstallmentPaymentNote chuẩn hóa thẻ [Đợt X] không bị nhân đôi', () => {
    expect(formatInstallmentPaymentNote('Khách CK', 2)).toBe('[Đợt 2] Khách CK');
    expect(formatInstallmentPaymentNote('[Đợt 2] Khách CK', 2)).toBe(
      '[Đợt 2] Khách CK',
    );
    expect(formatInstallmentPaymentNote('[Đợt 1] Khách CK', 2)).toBe(
      '[Đợt 2] Khách CK',
    );
  });

  it('computeInstallmentSnapshots chỉ tính CONFIRMED và dồn phần dư vào FIFO', () => {
    const snapshots = computeInstallmentSnapshots(
      {
        contractValue: 30_000_000,
        paymentTerms: [
          { installment: 1, percentage: 40, dueDate: '2026-12-15' },
          { installment: 2, percentage: 60, dueDate: '2026-12-30' },
        ],
      },
      [
        {
          amount: 18_000_000,
          paymentStatus: PaymentRecordStatus.PENDING,
          note: '[Đợt 2] Chờ sao kê',
        },
        {
          amount: 15_000_000,
          paymentStatus: PaymentRecordStatus.CONFIRMED,
          note: '[Đợt 1] Trả dư 3tr',
        },
      ],
      15_000_000,
    );

    expect(snapshots[0]).toMatchObject({
      installment: 1,
      expectedAmount: 12_000_000,
      paidAmount: 12_000_000,
      remainingAmount: 0,
      status: 'PAID',
    });
    expect(snapshots[1]).toMatchObject({
      installment: 2,
      expectedAmount: 18_000_000,
      paidAmount: 3_000_000,
      remainingAmount: 15_000_000,
      status: 'PARTIAL',
    });
  });

  it('CK trực tiếp 12tr "HOANG GIA TAM UNG DOT 1" khớp HIGH Đợt 1 của HĐ 30tr (12tr + 18tr)', () => {
    const result = ReconciliationMatcherUtil.match(
      {
        id: 1,
        creditAmount: 12_000_000,
        debitAmount: 0,
        description: 'HOANG GIA TAM UNG DOT 1',
        transactionDate: new Date('2026-12-20T00:00:00.000Z'),
        reconciliations: [],
      },
      [
        {
          id: 10,
          invoiceNumber: 'HD-BAN-2026-001',
          totalAmount: 30_000_000,
          paidAmount: 0,
          outstandingAmount: 30_000_000,
          invoiceDate: new Date('2026-12-01T00:00:00.000Z'),
          dueDate: new Date('2026-12-30T00:00:00.000Z'),
          customer: { customerName: 'Công ty TNHH Hoàng Gia' },
          contract: {
            contractValue: 30_000_000,
            paymentTerms: [
              { installment: 1, percentage: 40, dueDate: '2026-12-15' },
              { installment: 2, percentage: 60, dueDate: '2026-12-30' },
            ],
          },
          payments: [],
        },
      ],
    );

    expect(result.suggestions).toHaveLength(1);
    expect(result.suggestions[0]).toMatchObject({
      type: 'SALES_INVOICE',
      confidence: 'HIGH',
      suggestedAmount: 12_000_000,
      document: expect.objectContaining({
        id: 10,
        suggestedInstallment: 1,
        suggestedInstallmentLabel: 'Đợt 1',
      }),
    });
  });

  it('chọn đúng PENDING Đợt 2 khi có 2 khoản PENDING bằng tiền nhau (15tr)', () => {
    const result = ReconciliationMatcherUtil.match(
      {
        id: 2,
        creditAmount: 15_000_000,
        debitAmount: 0,
        description: 'CTY HOANG GIA TT DOT 2',
        transactionDate: new Date('2026-12-20T00:00:00.000Z'),
        reconciliations: [],
      },
      [
        {
          id: 11,
          invoiceNumber: 'HD-BAN-2026-002',
          totalAmount: 30_000_000,
          paidAmount: 0,
          outstandingAmount: 30_000_000,
          invoiceDate: new Date('2026-12-01T00:00:00.000Z'),
          customer: { customerName: 'Công ty TNHH Hoàng Gia' },
          contract: {
            contractValue: 30_000_000,
            paymentTerms: [
              { installment: 1, percentage: 50, dueDate: '2026-12-15' },
              { installment: 2, percentage: 50, dueDate: '2026-12-30' },
            ],
          },
          payments: [
            {
              id: 201,
              amount: 15_000_000,
              paymentStatus: PaymentRecordStatus.PENDING,
              note: '[Đợt 1] Thu tiền Đợt 1',
            },
            {
              id: 202,
              amount: 15_000_000,
              paymentStatus: PaymentRecordStatus.PENDING,
              note: '[Đợt 2] Thu tiền Đợt 2',
            },
          ],
        },
      ],
    );

    expect(result.suggestions[0]).toMatchObject({
      confidence: 'HIGH',
      suggestedAmount: 15_000_000,
      document: expect.objectContaining({
        pendingPaymentId: 202,
        pendingPaymentInstallment: 2,
        suggestedInstallment: 2,
      }),
    });
  });

  it('không cướp nhầm PENDING Đợt 2 (18tr) khi CK 12tr khớp Đợt 1 (dù thiếu chữ DOT 1)', () => {
    const result = ReconciliationMatcherUtil.match(
      {
        id: 3,
        creditAmount: 12_000_000,
        debitAmount: 0,
        description: 'HOANG GIA CHUYEN KHOAN',
        transactionDate: new Date('2026-12-20T00:00:00.000Z'),
        reconciliations: [],
      },
      [
        {
          id: 12,
          invoiceNumber: 'HD-BAN-2026-003',
          totalAmount: 30_000_000,
          paidAmount: 0,
          outstandingAmount: 30_000_000,
          invoiceDate: new Date('2026-12-01T00:00:00.000Z'),
          customer: { customerName: 'Công ty TNHH Hoàng Gia' },
          contract: {
            contractValue: 30_000_000,
            paymentTerms: [
              { installment: 1, percentage: 40, dueDate: '2026-12-15' },
              { installment: 2, percentage: 60, dueDate: '2026-12-30' },
            ],
          },
          payments: [
            {
              id: 302,
              amount: 18_000_000,
              paymentStatus: PaymentRecordStatus.PENDING,
              note: '[Đợt 2] Thu tiền Đợt 2',
            },
          ],
        },
      ],
    );

    expect(result.suggestions[0].document.pendingPaymentId).toBeUndefined();
    expect(result.suggestions[0].document.suggestedInstallment).toBe(1);
    expect(result.suggestions[0].suggestedAmount).toBe(12_000_000);
  });

  it('CK 25tr có "DOT 1" giới hạn suggestedAmount ở mức 12tr còn lại của Đợt 1', () => {
    const result = ReconciliationMatcherUtil.match(
      {
        id: 4,
        creditAmount: 25_000_000,
        debitAmount: 0,
        description: 'HOANG GIA DOT 1',
        transactionDate: new Date('2026-12-20T00:00:00.000Z'),
        reconciliations: [],
      },
      [
        {
          id: 13,
          invoiceNumber: 'HD-BAN-2026-004',
          totalAmount: 30_000_000,
          paidAmount: 0,
          outstandingAmount: 30_000_000,
          invoiceDate: new Date('2026-12-01T00:00:00.000Z'),
          customer: { customerName: 'Công ty TNHH Hoàng Gia' },
          contract: {
            contractValue: 30_000_000,
            paymentTerms: [
              { installment: 1, percentage: 40, dueDate: '2026-12-15' },
              { installment: 2, percentage: 60, dueDate: '2026-12-30' },
            ],
          },
          payments: [],
        },
      ],
    );

    expect(result.suggestions[0]).toMatchObject({
      suggestedAmount: 12_000_000,
      document: expect.objectContaining({
        suggestedInstallment: 1,
      }),
    });
  });

  it('nhiều đợt mở cùng số tiền (15tr) và không ghi "DOT X" sẽ cảnh báo kiểm tra đợt', () => {
    const result = ReconciliationMatcherUtil.match(
      {
        id: 5,
        creditAmount: 15_000_000,
        debitAmount: 0,
        description: 'HOANG GIA CHUYEN KHOAN',
        transactionDate: new Date('2026-12-20T00:00:00.000Z'),
        reconciliations: [],
      },
      [
        {
          id: 14,
          invoiceNumber: 'HD-BAN-2026-005',
          totalAmount: 30_000_000,
          paidAmount: 0,
          outstandingAmount: 30_000_000,
          invoiceDate: new Date('2026-12-01T00:00:00.000Z'),
          customer: { customerName: 'Công ty TNHH Hoàng Gia' },
          contract: {
            contractValue: 30_000_000,
            paymentTerms: [
              { installment: 1, percentage: 50, dueDate: '2026-12-15' },
              { installment: 2, percentage: 50, dueDate: '2026-12-30' },
            ],
          },
          payments: [],
        },
      ],
    );

    expect(result.suggestions[0].document.suggestedInstallment).toBe(1);
    expect(result.suggestions[0].reasons.join(' ')).toContain(
      'có 2 đợt cùng số tiền còn lại',
    );
  });
});
