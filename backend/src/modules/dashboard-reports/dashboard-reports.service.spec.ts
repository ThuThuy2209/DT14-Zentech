import { BadRequestException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import * as XLSX from 'xlsx';
import { afterEach, vi } from 'vitest';
import { DashboardReportsService } from './dashboard-reports.service.js';
import type { PrismaService } from '../../prisma/prisma.service.js';
import {
  BuyerTaxStatus,
  ContractStatus,
  LegalApplicability,
  LegalPeriodStatus,
  PurchaseDuplicateStatus,
  PurchaseOcrStatus,
  PurchasePaymentStatus,
} from '../../common/constants/status.constant.js';
import { ExportReportType } from './dto/export-report.dto.js';
import {
  addDaysToVnDate,
  formatVnDate,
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
    aiInteraction: { create: vi.fn().mockResolvedValue({ id: 1 }) },
  };
}

describe('DashboardReportsService', () => {
  let service: DashboardReportsService;
  let prismaMock: ReturnType<typeof createPrismaMock>;
  let configMock: ConfigService;

  beforeEach(() => {
    prismaMock = createPrismaMock();
    configMock = {
      get: vi.fn((key: string) =>
        key === 'ai.aiServiceUrl' || key === 'AI_SERVICE_URL'
          ? 'http://localhost:5000'
          : undefined,
      ),
    } as unknown as ConfigService;
    service = new DashboardReportsService(
      prismaMock as unknown as PrismaService,
      configMock,
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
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
          ocrStatus: PurchaseOcrStatus.COMPLETED,
          paymentStatus: PurchasePaymentStatus.PAID,
        },
        {
          id: 11,
          totalAmount: 2_000_000,
          duplicateStatus: PurchaseDuplicateStatus.DUPLICATE,
          buyerTaxStatus: BuyerTaxStatus.MISMATCHED,
          ocrStatus: PurchaseOcrStatus.COMPLETED,
          paymentStatus: PurchasePaymentStatus.REJECTED,
        },
        {
          id: 12,
          totalAmount: 1_500_000,
          duplicateStatus: PurchaseDuplicateStatus.DUPLICATE,
          buyerTaxStatus: BuyerTaxStatus.MATCHED,
          ocrStatus: PurchaseOcrStatus.COMPLETED,
          paymentStatus: PurchasePaymentStatus.UNPAID,
        },
        {
          id: 13,
          totalAmount: 6_700_000,
          duplicateStatus: PurchaseDuplicateStatus.VALID,
          buyerTaxStatus: BuyerTaxStatus.MISMATCHED,
          ocrStatus: PurchaseOcrStatus.COMPLETED,
          paymentStatus: PurchasePaymentStatus.UNPAID,
        },
        {
          id: 14,
          totalAmount: 900_000,
          duplicateStatus: PurchaseDuplicateStatus.VALID,
          buyerTaxStatus: BuyerTaxStatus.MATCHED,
          ocrStatus: PurchaseOcrStatus.FAILED,
          paymentStatus: PurchasePaymentStatus.UNPAID,
        },
        {
          id: 15,
          totalAmount: 400_000,
          duplicateStatus: PurchaseDuplicateStatus.VALID,
          buyerTaxStatus: BuyerTaxStatus.MATCHED,
          ocrStatus: PurchaseOcrStatus.PENDING,
          paymentStatus: PurchasePaymentStatus.UNPAID,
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
        totalPurchaseCost: 5_000_000, // Chỉ cộng hóa đơn VALID + MATCHED + COMPLETED + chưa REJECTED
        totalOperatingExpense: 3_000_000,
        totalExpense: 8_000_000,
        estimatedProfit: 32_000_000,
      });
      expect(result.invoices.purchaseCount).toBe(6);
      expect(result.invoices.duplicatePurchaseCount).toBe(2);
      expect(result.invoices.mismatchedBuyerTaxCount).toBe(2);
      expect(result.invoices.ocrFailedPurchaseCount).toBe(1);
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

    it('tính OVERDUE theo hạn đợt chưa thu đủ trong contract.paymentTerms (khớp receivables PR #142)', async () => {
      const today = getTodayVnDate();
      const pastInstIso = formatVnDate(addDaysToVnDate(today, -6), 'iso');
      const futureInv = addDaysToVnDate(today, 25);
      prismaMock.salesInvoice.findMany.mockResolvedValue([
        {
          id: 9,
          invoiceNumber: 'HD-009',
          customer: { id: 1, customerName: 'ABC', email: 'a@b.c', phone: '01' },
          invoiceDate: addDaysToVnDate(today, -15),
          dueDate: futureInv,
          totalAmount: 100_000_000,
          paidAmount: 0,
          outstandingAmount: 100_000_000,
          paymentStatus: 'UNPAID',
          contract: {
            id: 2,
            contractCode: 'HD-2',
            contractValue: 100_000_000,
            paymentTerms: [
              { installment: 1, percentage: 30, dueDate: pastInstIso, amount: 30_000_000 },
              { installment: 2, percentage: 70, dueDate: formatVnDate(futureInv, 'iso'), amount: 70_000_000 },
            ],
          },
          payments: [],
        },
      ]);

      const report = await service.getReceivablesReport({ status: 'OVERDUE' });
      expect(report.items).toHaveLength(1);
      expect(report.items[0].invoiceNumber).toBe('HD-009');
      expect(report.items[0].overdueDays).toBe(6);
      expect(formatVnDate(report.items[0].effectiveDueDate, 'iso')).toBe(
        pastInstIso,
      );
      expect(report.summary.totalOverdue).toBe(100_000_000);
    });

    it('trả về hasData = false khi không có hóa đơn phù hợp và không truy vấn mua vào khi lọc theo customerId', async () => {
      prismaMock.salesInvoice.findMany.mockResolvedValue([]);

      const report = await service.getInvoicesReport({ customerId: 99 });

      expect(report.hasData).toBe(false);
      expect(prismaMock.purchaseInvoice.findMany).not.toHaveBeenCalled();
    });

    it('chỉ cộng tổng tiền mua vào từ các hóa đơn hợp lệ trong getInvoicesReport', async () => {
      prismaMock.salesInvoice.findMany.mockResolvedValue([]);
      prismaMock.purchaseInvoice.findMany.mockResolvedValue([
        {
          id: 1,
          subtotal: 10_000_000,
          taxAmount: 1_000_000,
          totalAmount: 11_000_000,
          duplicateStatus: PurchaseDuplicateStatus.VALID,
          buyerTaxStatus: BuyerTaxStatus.MATCHED,
          ocrStatus: PurchaseOcrStatus.COMPLETED,
          paymentStatus: PurchasePaymentStatus.UNPAID,
        },
        {
          id: 2,
          subtotal: 6_000_000,
          taxAmount: 700_000,
          totalAmount: 6_700_000,
          duplicateStatus: PurchaseDuplicateStatus.VALID,
          buyerTaxStatus: BuyerTaxStatus.MISMATCHED,
          ocrStatus: PurchaseOcrStatus.COMPLETED,
          paymentStatus: PurchasePaymentStatus.UNPAID,
        },
        {
          id: 3,
          subtotal: 2_000_000,
          taxAmount: 200_000,
          totalAmount: 2_200_000,
          duplicateStatus: PurchaseDuplicateStatus.DUPLICATE,
          buyerTaxStatus: BuyerTaxStatus.MISMATCHED,
          ocrStatus: PurchaseOcrStatus.COMPLETED,
          paymentStatus: PurchasePaymentStatus.UNPAID,
        },
        {
          id: 4,
          subtotal: 1_000_000,
          taxAmount: 100_000,
          totalAmount: 1_100_000,
          duplicateStatus: PurchaseDuplicateStatus.VALID,
          buyerTaxStatus: BuyerTaxStatus.MATCHED,
          ocrStatus: PurchaseOcrStatus.COMPLETED,
          paymentStatus: PurchasePaymentStatus.REJECTED,
        },
        {
          id: 5,
          subtotal: 3_000_000,
          taxAmount: 300_000,
          totalAmount: 3_300_000,
          duplicateStatus: PurchaseDuplicateStatus.VALID,
          buyerTaxStatus: BuyerTaxStatus.MATCHED,
          ocrStatus: PurchaseOcrStatus.FAILED,
          paymentStatus: PurchasePaymentStatus.UNPAID,
        },
      ]);

      const report = await service.getInvoicesReport({
        invoiceType: 'PURCHASE',
      });

      expect(report.summary.purchase).toEqual({
        count: 5,
        validCount: 1,
        subtotal: 10_000_000,
        taxAmount: 1_000_000,
        totalAmount: 11_000_000,
        duplicateCount: 1,
        mismatchedTaxCount: 2,
        ocrFailedCount: 1,
      });
    });

    it('kèm hóa đơn mua vào lỗi OCR thiếu invoiceDate khi lọc theo khoảng ngày', async () => {
      prismaMock.salesInvoice.findMany.mockResolvedValue([]);
      prismaMock.purchaseInvoice.findMany.mockResolvedValue([]);

      await service.getInvoicesReport(
        {
          invoiceType: 'PURCHASE',
          fromDate: '2026-12-01',
          toDate: '2026-12-31',
        },
        1,
      );

      expect(prismaMock.purchaseInvoice.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: [
              {
                invoiceDate: {
                  gte: expect.any(Date),
                  lte: expect.any(Date),
                },
              },
              {
                invoiceDate: null,
                ocrStatus: PurchaseOcrStatus.FAILED,
                paymentStatus: { not: PurchasePaymentStatus.REJECTED },
              },
            ],
            companyId: 1,
          }),
        }),
      );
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

  describe('getWeeklySummary (BR-AI-07)', () => {
    function setupWeeklyMockData() {
      const today = getTodayVnDate();
      const overdueDate = addDaysToVnDate(today, -15);
      const upcomingDate = addDaysToVnDate(today, 3);

      prismaMock.salesInvoice.findMany.mockResolvedValue([
        {
          id: 1,
          invoiceNumber: 'HD-BAN-001',
          customer: { id: 1, customerName: 'Hoàng Gia', email: 'a@b.c', phone: '01' },
          invoiceDate: today,
          dueDate: overdueDate,
          totalAmount: 30_000_000,
          paidAmount: 12_000_000,
          outstandingAmount: 18_000_000,
          paymentStatus: 'OVERDUE',
        },
      ]);
      prismaMock.purchaseInvoice.findMany.mockResolvedValue([
        {
          id: 10,
          totalAmount: 5_000_000,
          duplicateStatus: PurchaseDuplicateStatus.VALID,
          buyerTaxStatus: BuyerTaxStatus.MATCHED,
          ocrStatus: PurchaseOcrStatus.COMPLETED,
          paymentStatus: PurchasePaymentStatus.PAID,
        },
        {
          id: 11,
          totalAmount: 6_700_000,
          duplicateStatus: PurchaseDuplicateStatus.VALID,
          buyerTaxStatus: BuyerTaxStatus.MISMATCHED,
          ocrStatus: PurchaseOcrStatus.COMPLETED,
          paymentStatus: PurchasePaymentStatus.UNPAID,
        },
      ]);
      prismaMock.expense.findMany.mockResolvedValue([
        { id: 1, amount: 2_000_000, status: 'PAID' },
      ]);
      prismaMock.contract.findMany.mockResolvedValue([]);
      prismaMock.legalObligationPeriod.findMany.mockResolvedValue([
        {
          id: 5,
          obligationId: 1,
          periodName: 'Quý 4/2026',
          startDate: today,
          dueDate: upcomingDate,
          completedDate: null,
          status: LegalPeriodStatus.PENDING,
          evidenceDocument: null,
          note: null,
          obligation: {
            obligationName: 'Kê khai thuế GTGT',
            obligationType: { typeName: 'Thuế' },
            frequencyType: 'QUARTERLY',
            applicability: LegalApplicability.APPLICABLE,
            legalBasis: 'TT80',
          },
        },
      ]);
      prismaMock.approvalRequest.count.mockResolvedValue(1);
      prismaMock.notification.count.mockResolvedValue(1);
    }

    it('gửi số liệu sang ai_service và lưu bản ghi ai_interactions khi AI hoạt động', async () => {
      setupWeeklyMockData();
      const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
        ok: true,
        json: async () => ({
          success: true,
          data: {
            period: 'Tuần (09/12/2026 - 15/12/2026)',
            executive_summary: 'Dòng tiền dương 23 triệu đồng trong tuần.',
            key_metrics: {
              total_revenue: 30_000_000,
              total_expense: 7_000_000,
              net_cashflow: 23_000_000,
              profit_margin: '76.7%',
            },
            risks_and_alerts: ['Cảnh báo nợ quá hạn Hoàng Gia'],
            action_recommendations: ['Duyệt gửi email nhắc nợ HD-BAN-001'],
            disclaimer: 'Lưu ý FR-107',
            audit_explanation: 'BR-AI-07',
          },
        }),
      } as Response);

      const result = await service.getWeeklySummary(
        { fromDate: '2026-12-09', toDate: '2026-12-15' },
        7,
      );

      expect(fetchSpy).toHaveBeenCalledWith(
        'http://localhost:5000/api/v1/ai/agent/weekly-financial-summary',
        expect.objectContaining({ method: 'POST' }),
      );
      expect(result.source).toBe('AI_SERVICE');
      expect(result.executiveSummary).toContain('Dòng tiền dương');
      expect(result.keyMetrics.overdueCount).toBe(1);
      expect(result.keyMetrics.upcomingObligationsCount).toBe(1);
      expect(prismaMock.aiInteraction.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          userId: 7,
          interactionType: 'WEEKLY_SUMMARY',
          status: 'SUCCESS',
        }),
      });
    });

    it('tự fallback sang bản tóm tắt nội bộ và lưu status FALLBACK khi ai_service lỗi', async () => {
      setupWeeklyMockData();
      vi.spyOn(globalThis, 'fetch').mockRejectedValue(
        new Error('connect ECONNREFUSED'),
      );

      const result = await service.getWeeklySummary({}, 7);

      expect(result.source).toBe('LOCAL_FALLBACK');
      expect(result.fallbackReason).toContain('ECONNREFUSED');
      expect(result.keyMetrics.totalRevenue).toBe(30_000_000);
      expect(result.keyMetrics.totalExpense).toBe(7_000_000);
      expect(result.risksAndAlerts.length).toBeGreaterThan(0);
      expect(prismaMock.aiInteraction.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          interactionType: 'WEEKLY_SUMMARY',
          status: 'FALLBACK',
        }),
      });
    });
  });
});
