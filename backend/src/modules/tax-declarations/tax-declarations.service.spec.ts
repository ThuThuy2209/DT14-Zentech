import { BadRequestException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import type { AppConfig } from '../../config/configuration.js';
import { TaxDeclarationsService } from './tax-declarations.service.js';
import type { PrismaService } from '../../prisma/prisma.service.js';
import type { ApprovalsService } from '../approvals/approvals.service.js';
import { TaxPeriodType } from './dto/generate-tax-declaration.dto.js';
import * as XLSX from 'xlsx';
import { TaxExcelUtil } from './utils/tax-excel.util.js';
import { matchesTaxPeriodName } from './utils/tax-period-match.util.js';
import {
  ApprovalStatus,
  ApprovalType,
  BuyerTaxStatus,
  PurchaseDuplicateStatus,
  PurchaseOcrStatus,
  PurchasePaymentStatus,
  SalesInvoiceStatus,
} from '../../common/constants/status.constant.js';

function createMocks() {
  const prisma = {
    company: {
      findFirst: vi.fn().mockResolvedValue({
        companyName: 'Công ty TNHH MTV Minh Software',
        taxCode: '0319002001',
        address: 'Số 2 Võ Oanh, TP.HCM',
        representative: 'Nguyễn Văn Minh',
      }),
    },
    salesInvoice: {
      findMany: vi.fn().mockResolvedValue([
        {
          id: 1,
          invoiceNumber: 'HD-BAN-2026-001',
          invoiceDate: new Date('2026-08-15T00:00:00.000Z'),
          invoiceStatus: SalesInvoiceStatus.ISSUED,
          subtotal: 20_000_000,
          taxAmount: 1_600_000,
          totalAmount: 21_600_000,
          customer: { customerName: 'Công ty TNHH Hoàng Gia' },
        },
      ]),
    },
    purchaseInvoice: {
      findMany: vi.fn().mockResolvedValue([
        {
          id: 10,
          invoiceNumber: 'HD-MUA-001',
          supplierName: 'Công ty TNHH Thiết bị A',
          sellerTaxCode: '0101234567',
          buyerTaxCode: '0319002001',
          invoiceDate: new Date('2026-08-10T00:00:00.000Z'),
          subtotal: 10_000_000,
          taxAmount: 1_000_000,
          totalAmount: 11_000_000,
          duplicateStatus: PurchaseDuplicateStatus.VALID,
          buyerTaxStatus: BuyerTaxStatus.MATCHED,
          paymentStatus: PurchasePaymentStatus.PAID,
          ocrStatus: PurchaseOcrStatus.COMPLETED,
        },
      ]),
    },
    approvalRequest: {
      findFirst: vi.fn(),
      findMany: vi.fn().mockResolvedValue([]),
    },
    legalObligationPeriod: {
      findFirst: vi.fn().mockResolvedValue({ id: 55 }),
      findMany: vi.fn().mockResolvedValue([]),
    },
  };

  const approvalsService = {
    createDraft: vi.fn().mockImplementation(async (input) => ({
      id: 77,
      title: input.title,
      status: ApprovalStatus.PENDING,
      content: input.buildContent ? input.buildContent(901) : input.content,
    })),
    updatePendingDraft: vi.fn(),
    approve: vi.fn(),
    reject: vi.fn(),
  };

  return { prisma, approvalsService };
}

describe('TaxDeclarationsService (AI Agent Integration)', () => {
  let service: TaxDeclarationsService;
  let prismaMock: ReturnType<typeof createMocks>['prisma'];
  let approvalsMock: ReturnType<typeof createMocks>['approvalsService'];
  let configMock: { get: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    const mocks = createMocks();
    prismaMock = mocks.prisma;
    approvalsMock = mocks.approvalsService;
    configMock = {
      get: vi.fn().mockReturnValue(undefined),
    };
    service = new TaxDeclarationsService(
      prismaMock as unknown as PrismaService,
      approvalsMock as unknown as ApprovalsService,
      configMock as unknown as ConfigService<AppConfig>,
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('gửi đủ JSON hóa đơn + chỉ tiêu [22] kỳ trước sang AI Agent và dùng kết quả trả về', async () => {
    configMock.get.mockReturnValue('http://ai-host:5000');
    prismaMock.approvalRequest.findFirst
      // Lần 1: tìm tờ khai Quý 2/2026 đã APPROVED để kế thừa chỉ tiêu [43]
      .mockResolvedValueOnce({
        id: 12,
        approvalType: ApprovalType.TAX_DECLARATION,
        status: ApprovalStatus.APPROVED,
        content: JSON.stringify({
          indicators: { item43_taxCarriedForward: 250_000 },
        }),
      })
      // Lần 2: kiểm tra bản nháp hiện có của Quý 3/2026
      .mockResolvedValueOnce(null);

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          success: true,
          data: {
            indicators: {
              item21_noTransactions: false,
              item22_previousVatDeduction: 250_000,
              item23_inputPreTaxAmount: 10_000_000,
              item23a_importPreTaxAmount: 0,
              item24_inputTaxAmount: 1_000_000,
              item24a_importTaxAmount: 0,
              item25_deductibleInputTax: 1_000_000,
              item26_nonTaxableRevenue: 0,
              item27_taxableRevenue: 20_000_000,
              item28_taxableOutputTax: 1_600_000,
              item29_zeroTaxRevenue: 0,
              item30_fivePercentRevenue: 0,
              item31_fivePercentTax: 0,
              item32_tenPercentRevenue: 20_000_000,
              item33_tenPercentTax: 1_600_000,
              item32a_notCalculatedTaxRevenue: 0,
              item34_totalRevenue: 20_000_000,
              item35_totalOutputTax: 1_600_000,
              item36_taxDifference: 600_000,
              item37_decreaseAdjustment: 0,
              item38_increaseAdjustment: 0,
              item39a_transferredDeductibleTax: 0,
              item40a_businessTaxPayable: 350_000,
              item40b_investmentOffsetTax: 0,
              item40_taxPayable: 350_000,
              item41_undeductedTax: 0,
              item42_refundRequestedTax: 0,
              item43_taxCarriedForward: 0,
            },
            input_invoices_summary: {
              total_invoices_count: 1,
              valid_invoices_count: 1,
              invalid_invoices_count: 0,
              valid_invoices: [{ id: 10, invoiceNumber: 'HD-MUA-001' }],
              invalid_invoices: [],
            },
            output_invoices_summary: {
              total_invoices_count: 1,
              total_amount: 21_600_000,
              sales_invoices: [{ id: 1, invoiceNumber: 'HD-BAN-2026-001' }],
            },
            executive_explanation: 'Kỳ Quý 3/2026 phát sinh thuế phải nộp 350.000 đ.',
            warnings: ['Hạn nộp tờ khai Quý 3/2026 là 31/10/2026.'],
            disclaimer: 'Bản nháp chờ chủ doanh nghiệp duyệt.',
            audit_explanation: 'AI Agent đã kiểm tra đủ 1 HĐ bán ra và 1 HĐ mua vào.',
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const res = await service.generate(
      { periodType: TaxPeriodType.QUARTER, periodValue: 3, year: 2026 },
      7,
      1,
    );

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0];
    expect(url).toBe('http://ai-host:5000/api/v1/ai/agent/tax-declaration-draft');
    const sentBody = JSON.parse(init?.body as string);
    expect(sentBody).toMatchObject({
      period_name: 'Quý 3/2026',
      start_date: '2026-07-01',
      end_date: '2026-09-30',
      item22_previous_deduction: 250_000,
      company: {
        name: 'Công ty TNHH MTV Minh Software',
        tax_code: '0319002001',
      },
      sales_invoices: [
        expect.objectContaining({
          id: 1,
          invoice_number: 'HD-BAN-2026-001',
          invoice_status: 'ISSUED',
          subtotal: 20_000_000,
          tax_amount: 1_600_000,
        }),
      ],
      purchase_invoices: [
        expect.objectContaining({
          id: 10,
          invoice_number: 'HD-MUA-001',
          subtotal: 10_000_000,
          tax_amount: 1_000_000,
          duplicate_status: 'VALID',
          buyer_tax_status: 'MATCHED',
          payment_status: 'PAID',
          ocr_status: 'COMPLETED',
        }),
      ],
    });

    expect(res.calculation.indicators.item40_taxPayable).toBe(350_000);
    expect(res.aiInteractionId).toBe(901);
    expect(res.calculation.aiInteractionId).toBe(901);
    expect(res.calculation.aiSummary?.source).toBe('AI_AGENT');
    expect(res.calculation.aiSummary?.aiInteractionId).toBe(901);
    expect(res.calculation.aiSummary?.executiveExplanation).toContain('350.000 đ');
    expect(approvalsMock.createDraft).toHaveBeenCalledWith(
      expect.objectContaining({
        approvalType: ApprovalType.TAX_DECLARATION,
        referenceId: 55,
        aiInteractionLog: expect.objectContaining({
          interactionType: 'TAX_DECLARATION_DRAFT',
          status: 'SUCCESS',
        }),
        activityLog: expect.objectContaining({
          description: expect.stringContaining('AI Agent'),
        }),
      }),
    );
  });

  it('fallback sang TaxCalculatorUtil khi AI Service vẫn trả về schema rút gọn cũ', async () => {
    prismaMock.approvalRequest.findFirst.mockResolvedValue(null);
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          success: true,
          data: {
            indicators: { code_22: 0, code_25: 1_000_000, code_40: 600_000 },
            executive_explanation: 'Schema cũ',
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const res = await service.generate(
      { periodType: TaxPeriodType.QUARTER, periodValue: 3, year: 2026 },
      7,
      1,
    );

    expect(res.calculation.indicators.item40_taxPayable).toBe(600_000);
    expect(res.calculation.aiSummary).toBeUndefined();
    expect(approvalsMock.createDraft).toHaveBeenCalledWith(
      expect.objectContaining({
        activityLog: expect.objectContaining({
          description: expect.stringContaining('dự phòng BE'),
        }),
      }),
    );
  });

  it('fallback sang TaxCalculatorUtil khi AI Service không kết nối được', async () => {
    prismaMock.approvalRequest.findFirst.mockResolvedValue(null);
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('ECONNREFUSED'));

    const res = await service.generate(
      { periodType: TaxPeriodType.QUARTER, periodValue: 3, year: 2026 },
      7,
      1,
    );

    expect(res.calculation.indicators.item35_totalOutputTax).toBe(1_600_000);
    expect(res.calculation.indicators.item25_deductibleInputTax).toBe(1_000_000);
    expect(res.calculation.indicators.item40_taxPayable).toBe(600_000);
    expect(res.calculation.aiSummary).toBeUndefined();
  });

  it('không gọi AI Service khi kỳ tính thuế đã APPROVED', async () => {
    prismaMock.approvalRequest.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: 99,
        status: ApprovalStatus.APPROVED,
      });
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    await expect(
      service.generate(
        { periodType: TaxPeriodType.QUARTER, periodValue: 3, year: 2026 },
        7,
        1,
      ),
    ).rejects.toThrow(BadRequestException);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('lấy kèm hóa đơn mua vào lỗi OCR thiếu invoiceDate và đưa vào cảnh báo invalidInvoices', async () => {
    prismaMock.approvalRequest.findFirst.mockResolvedValue(null);
    prismaMock.purchaseInvoice.findMany.mockResolvedValueOnce([
      {
        id: 10,
        invoiceNumber: 'HD-MUA-001',
        supplierName: 'Công ty TNHH Thiết bị A',
        sellerTaxCode: '0101234567',
        buyerTaxCode: '0319002001',
        invoiceDate: new Date('2026-08-10T00:00:00.000Z'),
        subtotal: 10_000_000,
        taxAmount: 1_000_000,
        totalAmount: 11_000_000,
        duplicateStatus: PurchaseDuplicateStatus.VALID,
        buyerTaxStatus: BuyerTaxStatus.MATCHED,
        paymentStatus: PurchasePaymentStatus.PAID,
        ocrStatus: PurchaseOcrStatus.COMPLETED,
      },
      {
        id: 11,
        invoiceNumber: null,
        supplierName: 'Nhà cung cấp chưa rõ',
        sellerTaxCode: '',
        buyerTaxCode: '',
        invoiceDate: null,
        subtotal: null,
        taxAmount: null,
        totalAmount: 0,
        duplicateStatus: PurchaseDuplicateStatus.VALID,
        buyerTaxStatus: BuyerTaxStatus.MATCHED,
        paymentStatus: PurchasePaymentStatus.UNPAID,
        ocrStatus: PurchaseOcrStatus.FAILED,
      },
    ]);

    const res = await service.calculate(
      { periodType: TaxPeriodType.QUARTER, periodValue: 3, year: 2026 },
      1,
    );

    expect(prismaMock.purchaseInvoice.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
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
        },
      }),
    );
    expect(res.inputInvoicesSummary.validInvoicesCount).toBe(1);
    expect(res.inputInvoicesSummary.invalidInvoicesCount).toBe(1);
    expect(res.inputInvoicesSummary.invalidInvoices[0]).toMatchObject({
      id: 11,
      invoiceDate: null,
      warnings: expect.arrayContaining([expect.stringContaining('FAILED')]),
    });
  });

  it('khớp tên kỳ linh hoạt (Q4/2026, Quý 4 năm 2026, T04/2026) và không khớp nhầm Tháng 1/2026 với Tháng 11/2026', async () => {
    expect(matchesTaxPeriodName('Q4/2026', 'Quý 4/2026')).toBe(true);
    expect(matchesTaxPeriodName('Quý 4 năm 2026', 'Quý 4/2026')).toBe(true);
    expect(matchesTaxPeriodName('T04/2026', 'Tháng 4/2026')).toBe(true);
    expect(matchesTaxPeriodName('Tháng 11/2026', 'Tháng 1/2026')).toBe(false);
    expect(matchesTaxPeriodName('Q1/2027', 'Quý 4/2026')).toBe(false);

    prismaMock.approvalRequest.findFirst.mockResolvedValue(null);
    prismaMock.legalObligationPeriod.findFirst.mockResolvedValueOnce(null);
    prismaMock.legalObligationPeriod.findMany.mockResolvedValueOnce([
      { id: 88, periodName: 'Q3/2026' },
    ]);
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('offline'));

    await service.generate(
      { periodType: TaxPeriodType.QUARTER, periodValue: 3, year: 2026 },
      7,
      1,
    );

    expect(approvalsMock.createDraft).toHaveBeenCalledWith(
      expect.objectContaining({
        referenceId: 88,
        aiInteractionLog: expect.objectContaining({
          interactionType: 'TAX_DECLARATION_DRAFT',
          status: 'FALLBACK',
        }),
      }),
    );
  });

  it('giữ nguyên [22] = 0 khi người dùng nhập tay và xuất được tờ khai Excel đủ 4 sheet (có BangKe_BanRa)', async () => {
    prismaMock.approvalRequest.findFirst.mockResolvedValueOnce({
      id: 12,
      status: ApprovalStatus.APPROVED,
      content: JSON.stringify({
        periodName: 'Quý 2/2026',
        indicators: { item43_taxCarriedForward: 999_000 },
      }),
    });

    const calc = await service.calculate(
      {
        periodType: TaxPeriodType.QUARTER,
        periodValue: 3,
        year: 2026,
        item22PreviousDeduction: 0,
      },
      1,
    );
    expect(calc.indicators.item22_previousVatDeduction).toBe(0);

    const buf = TaxExcelUtil.exportToBuffer(calc);
    const wb = XLSX.read(buf, { type: 'buffer' });
    expect(wb.SheetNames).toEqual([
      'ToKhai_01_GTGT',
      'BangKe_MuaVao_HopLe',
      'HoaDon_BiLoaiTru',
      'BangKe_BanRa',
    ]);
  });

  it('fallback tìm kỳ trước [22] theo content.periodName khi tiêu đề bản duyệt đã bị đổi', async () => {
    prismaMock.approvalRequest.findFirst.mockResolvedValueOnce(null);
    prismaMock.approvalRequest.findMany.mockResolvedValueOnce([
      {
        id: 15,
        title: 'Tiêu đề đã sửa tay',
        status: ApprovalStatus.APPROVED,
        content: JSON.stringify({
          periodName: 'Quý 2/2026',
          indicators: { item43_taxCarriedForward: 420_000 },
        }),
      },
    ]);

    const calc = await service.calculate(
      { periodType: TaxPeriodType.QUARTER, periodValue: 3, year: 2026 },
      1,
    );
    expect(calc.indicators.item22_previousVatDeduction).toBe(420_000);
  });
});
