import { describe, expect, it, vi } from 'vitest';
import { NotificationsService } from './notifications.service.js';
import type { PrismaService } from '../../prisma/prisma.service.js';
import {
  BuyerTaxStatus,
  PaymentRecordStatus,
  PurchaseDuplicateStatus,
  PurchaseOcrStatus,
  PurchasePaymentStatus,
  SalesInvoiceStatus,
} from '../../common/constants/status.constant.js';
import {
  addDaysToVnDate,
  formatVnDate,
  getTodayVnDate,
} from '../../common/utils/date-vn.util.js';

describe('NotificationsService.syncAlerts', () => {
  it('tạo cảnh báo INVOICE_WARNING cho hóa đơn mua vào lỗi OCR kể cả khi thiếu supplierName', async () => {
    const prisma = {
      user: { findFirst: vi.fn() },
      notification: {
        findMany: vi.fn().mockResolvedValue([]),
        createMany: vi.fn().mockResolvedValue({ count: 2 }),
        update: vi.fn(),
      },
      legalObligationPeriod: { findMany: vi.fn().mockResolvedValue([]) },
      salesInvoice: { findMany: vi.fn().mockResolvedValue([]) },
      purchaseInvoice: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: 21,
            invoiceNumber: null,
            supplierName: null,
            duplicateStatus: PurchaseDuplicateStatus.VALID,
            buyerTaxStatus: BuyerTaxStatus.MATCHED,
            ocrStatus: PurchaseOcrStatus.FAILED,
          },
          {
            id: 22,
            invoiceNumber: 'HD-MUA-022',
            supplierName: 'Công ty B',
            duplicateStatus: PurchaseDuplicateStatus.DUPLICATE,
            buyerTaxStatus: BuyerTaxStatus.MISMATCHED,
            ocrStatus: PurchaseOcrStatus.FAILED,
          },
        ]),
      },
    };

    const service = new NotificationsService(prisma as unknown as PrismaService);
    const result = await service.syncAlerts(7, 1);

    expect(prisma.purchaseInvoice.findMany).toHaveBeenCalledWith({
      where: {
        paymentStatus: { not: PurchasePaymentStatus.REJECTED },
        OR: [
          { duplicateStatus: PurchaseDuplicateStatus.DUPLICATE },
          { buyerTaxStatus: { in: ['INVALID', BuyerTaxStatus.MISMATCHED] } },
          { ocrStatus: PurchaseOcrStatus.FAILED },
        ],
        companyId: 1,
      },
    });
    expect(result.createdCount).toBe(2);
    expect(prisma.notification.createMany).toHaveBeenCalledWith({
      data: [
        {
          companyId: 1,
          userId: 7,
          notificationType: 'INVOICE_WARNING',
          referenceId: 21,
          title: 'Cảnh báo hóa đơn đầu vào: #21',
          content:
            'Hóa đơn của chưa rõ nhà cung cấp bị cảnh báo: trích xuất OCR thất bại.',
        },
        {
          companyId: 1,
          userId: 7,
          notificationType: 'INVOICE_WARNING',
          referenceId: 22,
          title: 'Cảnh báo hóa đơn đầu vào: HD-MUA-022',
          content:
            'Hóa đơn của Công ty B bị cảnh báo: trùng hóa đơn, sai mã số thuế người mua, trích xuất OCR thất bại.',
        },
      ],
    });
  });

  it('tạo cảnh báo OVERDUE_RECEIVABLE khi đợt chưa thu trong contract.paymentTerms đã quá hạn dù invoice.dueDate chưa tới', async () => {
    const today = getTodayVnDate();
    const pastInstDate = formatVnDate(addDaysToVnDate(today, -5), 'iso');
    const futureInvDate = addDaysToVnDate(today, 20);

    const prisma = {
      user: { findFirst: vi.fn() },
      notification: {
        findMany: vi.fn().mockResolvedValue([]),
        createMany: vi.fn().mockResolvedValue({ count: 1 }),
        update: vi.fn(),
      },
      legalObligationPeriod: { findMany: vi.fn().mockResolvedValue([]) },
      salesInvoice: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: 501,
            invoiceNumber: 'HD-BAN-501',
            invoiceDate: addDaysToVnDate(today, -15),
            dueDate: futureInvDate,
            paidAmount: 0,
            outstandingAmount: 100_000_000,
            customer: { customerName: 'Khách hàng Alpha' },
            contract: {
              contractValue: 100_000_000,
              paymentTerms: [
                { installment: 1, percentage: 30, dueDate: pastInstDate, amount: 30_000_000 },
                { installment: 2, percentage: 70, dueDate: formatVnDate(futureInvDate, 'iso'), amount: 70_000_000 },
              ],
            },
            payments: [],
          },
          {
            id: 502,
            invoiceNumber: 'HD-BAN-502',
            invoiceDate: addDaysToVnDate(today, -15),
            dueDate: futureInvDate,
            paidAmount: 30_000_000,
            outstandingAmount: 70_000_000,
            customer: { customerName: 'Khách hàng Beta' },
            contract: {
              contractValue: 100_000_000,
              paymentTerms: [
                { installment: 1, percentage: 30, dueDate: pastInstDate, amount: 30_000_000 },
                { installment: 2, percentage: 70, dueDate: formatVnDate(futureInvDate, 'iso'), amount: 70_000_000 },
              ],
            },
            payments: [{ amount: 30_000_000, note: '[Đợt 1] Thu đợt 1' }],
          },
        ]),
      },
      purchaseInvoice: { findMany: vi.fn().mockResolvedValue([]) },
    };

    const service = new NotificationsService(prisma as unknown as PrismaService);
    const result = await service.syncAlerts(7, 1);

    expect(prisma.salesInvoice.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          outstandingAmount: { gt: 0 },
          invoiceStatus: {
            notIn: [SalesInvoiceStatus.DRAFT, SalesInvoiceStatus.CANCELLED],
          },
          companyId: 1,
        },
        include: expect.objectContaining({
          payments: expect.objectContaining({
            where: { paymentStatus: PaymentRecordStatus.CONFIRMED },
          }),
        }),
      }),
    );
    expect(result.createdCount).toBe(1);
    expect(prisma.notification.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          notificationType: 'OVERDUE_RECEIVABLE',
          referenceId: 501,
          title: 'Công nợ quá hạn: HD-BAN-501',
          content: expect.stringContaining(
            `(hạn ${formatVnDate(addDaysToVnDate(today, -5), 'vn')}, quá hạn 5 ngày)`,
          ),
        }),
      ],
    });
  });
});
