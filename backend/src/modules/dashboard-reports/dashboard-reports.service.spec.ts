import { BadRequestException } from '@nestjs/common';
import * as XLSX from 'xlsx';
import { vi } from 'vitest';
import { DashboardReportsService } from './dashboard-reports.service.js';
import type { PrismaService } from '../../prisma/prisma.service.js';
import {
  BuyerTaxStatus,
  ContractStatus,
  LegalApplicability,
  LegalPeriodStatus,
  PurchaseDuplicateStatus,
  PurchasePaymentStatus,
} from '../../common/constants/status.constant.js';
import { ExportReportType } from './dto/export-report.dto.js';
import {
  addDaysToVnDate,
  getTodayVnDate,
} from '../../common/utils/date-vn.util.js';

function createPrismaMock() {
  return {
    salesInvoice: { findMany: vi.fn() },
    purchaseInvoice: { findMany: vi.fn() },
    expense: { findMany: vi.fn() },
    contract: { findMany: vi.fn() },
    legalObligationPeriod: { findMany: vi.fn() },
    approvalRequest: { count: vi.fn() },
    notification: { count: vi.fn() },
    company: {
      findFirst: vi.fn().mockResolvedValue({
        companyName: 'Công ty TNHH Minh Software',
      }),
    },
    activityLog: { create: vi.fn() },
  };
}

describe('DashboardReportsService', () => {
  let service: DashboardReportsService;
  let prismaMock: ReturnType<typeof createPrismaMock>;

  beforeEach(() => {
    prismaMock = createPrismaMock();
    service = new DashboardReportsService(
      prismaMock as unknown as PrismaService,
    );
  });

  describe('getOverview (FR-114, AC-43)', () => {
    it('tổng hợp đúng tài chính, công nợ, hóa đơn lỗi, hợp đồng và nghĩa vụ pháp lý', async () => {
      const today = getTodayVnDate();
      const overdueDate = addDaysToVnDate(today, -15);
      const upcomingDate = addDaysToVnDate(today, 3);

      prismaMock.salesInvoice.findMany.mockResolvedValue([
        {
          id: 1,
          invoiceDate: overdueDate,
          dueDate: overdueDate,
          totalAmount: 30_000_000,
          paidAmount: 12_000_000,
          outstandingAmount: 18_000_000,
        },
        {
          id: 2,
          invoiceDate: today,
          dueDate: upcomingDate,
          totalAmount: 10_000_000,
          paidAmount: 10_000_000,
          outstandingAmount: 0,
        },
      ]);

      prismaMock.purchaseInvoice.findMany.mockResolvedValue([
        {
          id: 10,
          totalAmount: 5_000_000,
          duplicateStatus: PurchaseDuplicateStatus.VALID,
          buyerTaxStatus: BuyerTaxStatus.MATCHED,
          paymentStatus: PurchasePaymentStatus.PAID,
        },
        {
          id: 11,
          totalAmount: 2_000_000,
          duplicateStatus: PurchaseDuplicateStatus.DUPLICATE,
          buyerTaxStatus: BuyerTaxStatus.MISMATCHED,
          paymentStatus: PurchasePaymentStatus.REJECTED,
        },
      ]);

      prismaMock.expense.findMany.mockResolvedValue([
        { id: 1, amount: 3_000_000, status: 'PAID' },
      ]);

      prismaMock.contract.findMany.mockResolvedValue([
        { id: 1, contractValue: 50_000_000, status: ContractStatus.SIGNED },
        { id: 2, contractValue: 20_000_000, status: ContractStatus.DRAFT },
      ]);

      prismaMock.legalObligationPeriod.findMany.mockResolvedValue([
        {
          id: 1,
          dueDate: overdueDate,
          status: LegalPeriodStatus.PENDING,
          obligation: { applicability: LegalApplicability.APPLICABLE },
        },
        {
          id: 2,
          dueDate: overdueDate,
          status: LegalPeriodStatus.PENDING,
          obligation: { applicability: LegalApplicability.NEEDS_VERIFICATION },
        },
        {
          id: 3,
          dueDate: upcomingDate,
          status: LegalPeriodStatus.PENDING,
          obligation: { applicability: LegalApplicability.APPLICABLE },
        },
      ]);

      prismaMock.approvalRequest.count.mockResolvedValue(4);
      prismaMock.notification.count.mockResolvedValue(2);

      const result = await service.getOverview({}, 1);

      expect(result.financial).toEqual({
        totalRevenue: 40_000_000,
        totalCollected: 22_000_000,
        totalPurchaseCost: 5_000_000, // Loại bỏ hóa đơn REJECTED
        totalOperatingExpense: 3_000_000,
        totalExpense: 8_000_000,
        estimatedProfit: 32_000_000,
      });
      expect(result.invoices.duplicatePurchaseCount).toBe(1);
      expect(result.invoices.mismatchedBuyerTaxCount).toBe(1);
      expect(result.receivables.totalOverdue).toBe(18_000_000);
      expect(result.receivables.overdueCount).toBe(1);
      expect(result.receivables.paidCount).toBe(1);
      expect(result.contracts.totalValue).toBe(70_000_000);
      expect(result.legalObligations.overdueCount).toBe(1);
      expect(result.legalObligations.needsVerificationCount).toBe(1);
      expect(result.legalObligations.upcomingCount).toBe(1);
      expect(result.system).toEqual({
        pendingApprovals: 4,
        unreadNotifications: 2,
      });
    });
  });

  describe('getReceivablesReport & getInvoicesReport (FR-115, FR-116, FR-119)', () => {
    it('lọc đúng công nợ OVERDUE và từ chối status không hợp lệ', async () => {
      const today = getTodayVnDate();
      prismaMock.salesInvoice.findMany.mockResolvedValue([
        {
          id: 1,
          invoiceNumber: 'HD-001',
          customer: { id: 1, customerName: 'ABC', email: 'a@b.c', phone: '01' },
          invoiceDate: addDaysToVnDate(today, -40),
          dueDate: addDaysToVnDate(today, -30),
          totalAmount: 30_000_000,
          paidAmount: 12_000_000,
          outstandingAmount: 18_000_000,
          paymentStatus: 'PARTIALLY_PAID',
        },
        {
          id: 2,
          invoiceNumber: 'HD-002',
          customer: { id: 2, customerName: 'XYZ', email: 'x@y.z', phone: '02' },
          invoiceDate: today,
          dueDate: addDaysToVnDate(today, 15),
          totalAmount: 10_000_000,
          paidAmount: 0,
          outstandingAmount: 10_000_000,
          paymentStatus: 'UNPAID',
        },
      ]);

      const report = await service.getReceivablesReport({ status: 'OVERDUE' });
      expect(report.hasData).toBe(true);
      expect(report.items).toHaveLength(1);
      expect(report.items[0].invoiceNumber).toBe('HD-001');
      expect(report.items[0].overdueDays).toBe(30);
      expect(report.summary.totalOverdue).toBe(18_000_000);

      await expect(
        service.getReceivablesReport({ status: 'INVALID_STATUS' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('trả về hasData = false khi không có hóa đơn phù hợp và không truy vấn mua vào khi lọc theo customerId', async () => {
      prismaMock.salesInvoice.findMany.mockResolvedValue([]);

      const report = await service.getInvoicesReport({ customerId: 99 });

      expect(report.hasData).toBe(false);
      expect(prismaMock.purchaseInvoice.findMany).not.toHaveBeenCalled();
    });
  });

  describe('exportExcel (FR-120, AC-44)', () => {
    it('xuất báo cáo OVERVIEW gồm đủ 7 sheet chi tiết và ghi ActivityLog EXPORT_REPORT', async () => {
      prismaMock.salesInvoice.findMany.mockResolvedValue([]);
      prismaMock.purchaseInvoice.findMany.mockResolvedValue([]);
      prismaMock.expense.findMany.mockResolvedValue([]);
      prismaMock.contract.findMany.mockResolvedValue([]);
      prismaMock.legalObligationPeriod.findMany.mockResolvedValue([]);
      prismaMock.approvalRequest.count.mockResolvedValue(0);
      prismaMock.notification.count.mockResolvedValue(0);

      const { buffer, filename } = await service.exportExcel(
        { reportType: ExportReportType.OVERVIEW },
        7,
      );

      expect(Buffer.isBuffer(buffer)).toBe(true);
      expect(buffer.subarray(0, 2).toString('utf-8')).toBe('PK');
      expect(filename).toMatch(/^BaoCao_OVERVIEW_\d{8}\.xlsx$/);

      const workbook = XLSX.read(buffer, { type: 'buffer' });
      expect(workbook.SheetNames).toEqual([
        'TongQuan',
        'HoaDonBanRa',
        'HoaDonMuaVao',
        'ChiPhiVanHanh',
        'CongNoPhaiThu',
        'HopDong',
        'NghiaVuPhapLy',
      ]);

      expect(prismaMock.activityLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          userId: 7,
          action: 'EXPORT_REPORT',
          entityType: 'REPORT',
        }),
      });
    });
  });
});
