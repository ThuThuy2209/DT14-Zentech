import { NotFoundException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppConfig } from '../../config/configuration.js';
import type { PrismaService } from '../../prisma/prisma.service.js';
import {
  BuyerTaxStatus,
  LegalApplicability,
  LegalPeriodStatus,
  PurchaseDuplicateStatus,
  RecordStatus,
} from '../../common/constants/status.constant.js';
import {
  addDaysToVnDate,
  formatVnDate,
  getTodayVnDate,
} from '../../common/utils/date-vn.util.js';
import type { ReceivablesService } from '../receivables/receivables.service.js';
import { AiAssistantService } from './ai-assistant.service.js';
import { AiChatContextType } from './dto/chat-assistant.dto.js';

function createPrismaMock() {
  const today = getTodayVnDate();
  return {
    company: {
      findFirst: vi.fn().mockResolvedValue({
        id: 1,
        companyName: 'Công ty TNHH MTV Minh Software',
        taxCode: '0319002001',
        representative: 'Anh Minh',
      }),
    },
    salesInvoice: {
      findMany: vi.fn().mockResolvedValue([
        {
          id: 101,
          invoiceNumber: 'HD-202611-0001',
          invoiceDate: addDaysToVnDate(today, -40),
          dueDate: addDaysToVnDate(today, -30),
          totalAmount: 30_000_000,
          paidAmount: 12_000_000,
          outstandingAmount: 18_000_000,
          customer: { customerName: 'Công ty TNHH Thương mại Hoàng Gia' },
        },
      ]),
    },
    approvalRequest: {
      findMany: vi.fn().mockResolvedValue([]),
      findFirst: vi.fn().mockResolvedValue(null),
    },
    purchaseInvoice: {
      aggregate: vi
        .fn()
        .mockResolvedValue({ _sum: { totalAmount: 8_500_000 } }),
      count: vi.fn().mockResolvedValue(2),
      findMany: vi.fn().mockResolvedValue([]),
    },
    bankAccount: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    bankTransaction: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    expense: {
      aggregate: vi.fn().mockResolvedValue({ _sum: { amount: 3_200_000 } }),
    },
    legalObligationPeriod: {
      findMany: vi.fn().mockResolvedValue([
        {
          periodName: 'Quý 4/2026',
          dueDate: addDaysToVnDate(today, 4),
          status: LegalPeriodStatus.PENDING,
          obligation: {
            obligationName: 'Kê khai thuế GTGT',
            applicability: LegalApplicability.APPLICABLE,
            legalBasis: 'Điều 44 Luật Quản lý thuế 38/2019/QH14',
          },
        },
      ]),
    },
    aiInteraction: {
      create: vi.fn().mockImplementation(async ({ data }) => ({
        id: 42,
        ...data,
        createdAt: new Date('2026-12-17T03:00:00.000Z'),
      })),
      findMany: vi.fn().mockResolvedValue([]),
      count: vi.fn().mockResolvedValue(0),
      findFirst: vi.fn(),
      delete: vi.fn(),
      deleteMany: vi.fn().mockResolvedValue({ count: 3 }),
    },
  };
}

describe('AiAssistantService (FR-102 -> FR-107, AC-42)', () => {
  let service: AiAssistantService;
  let prismaMock: ReturnType<typeof createPrismaMock>;
  let configMock: ConfigService<AppConfig>;
  let receivablesMock: { createReminderDraft: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    prismaMock = createPrismaMock();
    configMock = {
      get: vi.fn((key: string) =>
        key === 'ai.aiServiceUrl' || key === 'AI_SERVICE_URL'
          ? 'http://localhost:5000'
          : undefined,
      ),
    } as unknown as ConfigService<AppConfig>;
    receivablesMock = {
      createReminderDraft: vi.fn().mockResolvedValue({ id: 777 }),
    };

    service = new AiAssistantService(
      prismaMock as unknown as PrismaService,
      configMock,
      receivablesMock as unknown as ReceivablesService,
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('gửi câu hỏi kèm business_context thực tế sang ai_service và lưu ai_interactions (SUCCESS)', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        success: true,
        data: {
          reply:
            'Hiện có Công ty TNHH Thương mại Hoàng Gia đang quá hạn 30 ngày số tiền 18.000.000 VNĐ.',
          source_reference:
            'Sổ theo dõi công nợ phải thu & Điều 53 Thông tư 133/2016/TT-BTC.',
          disclaimer:
            'Lưu ý (FR-107): Thông tin mang tính tham khảo, cần duyệt trước khi gửi nhắc nợ.',
          interaction_type: 'DEBT_REMINDER_ADVISORY',
        },
      }),
    } as Response);

    const result = await service.chat(
      {
        message: 'Kiểm tra giúp tôi khách hàng nào đang nợ quá hạn?',
        contextType: AiChatContextType.DEBT,
        history: [{ role: 'user', content: 'Xin chào trợ lý' }],
      },
      1,
    );

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [calledUrl, calledInit] = fetchSpy.mock.calls[0];
    expect(calledUrl).toBe('http://localhost:5000/api/v1/ai/agent/chat');

    const parsedBody = JSON.parse(calledInit?.body as string);
    expect(parsedBody.context_type).toBe('DEBT');
    expect(parsedBody.business_context.overdue_invoices).toEqual([
      expect.objectContaining({
        customer_name: 'Công ty TNHH Thương mại Hoàng Gia',
        invoice_no: 'HD-202611-0001',
        amount: 18_000_000,
        overdue_days: 30,
      }),
    ]);
    expect(parsedBody.business_context.upcoming_obligations).toHaveLength(1);

    expect(result.source).toBe('AI_SERVICE');
    expect(result.interactionId).toBe(42);
    expect(result.interactionType).toBe('DEBT_REMINDER_ADVISORY');
    expect(result.sourceReference).toContain('Thông tư 133');
    expect(result.disclaimer).toContain('FR-107');
    expect(prismaMock.aiInteraction.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 1,
        interactionType: 'DEBT_REMINDER_ADVISORY',
        status: 'SUCCESS',
      }),
    });
  });

  it('tự động fallback từ dữ liệu DB thật và lưu status FALLBACK khi ai_service ngoại tuyến', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(
      new Error('connect ECONNREFUSED 127.0.0.1:5000'),
    );

    const result = await service.chat(
      {
        message: 'Cho tôi xem tình hình công nợ quá hạn hiện tại',
      },
      1,
    );

    expect(result.source).toBe('LOCAL_FALLBACK');
    expect(result.fallbackReason).toContain('ECONNREFUSED');
    expect(result.reply).toContain('Công ty TNHH Thương mại Hoàng Gia');
    expect(result.reply).toContain('HD-202611-0001');
    expect(result.disclaimer).toContain('FR-107');
    expect(prismaMock.aiInteraction.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 1,
        status: 'FALLBACK',
      }),
    });
  });

  it('ném NotFoundException khi xóa bản ghi lịch sử không tồn tại và giữ lại WEEKLY_SUMMARY khi dọn chat', async () => {
    prismaMock.aiInteraction.findFirst.mockResolvedValue(null);

    await expect(service.removeInteraction(999, 1)).rejects.toThrow(
      NotFoundException,
    );

    const cleared = await service.clearChatHistory(1);
    expect(cleared.deletedCount).toBe(3);
    expect(prismaMock.aiInteraction.deleteMany).toHaveBeenCalledWith({
      where: {
        userId: 1,
        OR: [
          { interactionType: null },
          { interactionType: { not: 'WEEKLY_SUMMARY' } },
        ],
      },
    });
  });

  it('gửi debt_reminder_approvals vào business_context và tự gọi createReminderDraft khi AI đề xuất CREATE_DEBT_REMINDER_DRAFT mà chưa có PENDING', async () => {
    prismaMock.approvalRequest.findMany.mockResolvedValueOnce([
      { referenceId: 101, status: 'REJECTED' },
    ]);

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        success: true,
        data: {
          reply:
            'Em đã khởi tạo bản nháp email nhắc nợ cho hóa đơn HD-202611-0001 tại mục Công nợ & Nhắc nợ.',
          interaction_type: 'DEBT_REMINDER_ADVISORY',
          suggested_action: 'CREATE_DEBT_REMINDER_DRAFT',
          target_invoice_no: '#HD-202611-0001',
        },
      }),
    } as Response);

    const result = await service.chat(
      { message: 'Soạn giúp tôi email nhắc nợ hóa đơn HD-202611-0001' },
      5,
    );

    const parsedBody = JSON.parse(fetchSpy.mock.calls[0][1]?.body as string);
    expect(parsedBody.business_context.debt_reminder_approvals).toEqual([
      { invoice_no: 'HD-202611-0001', status: 'REJECTED' },
    ]);
    expect(receivablesMock.createReminderDraft).toHaveBeenCalledWith(
      101,
      { salesInvoiceId: 101 },
      5,
      undefined,
    );
    expect(result.suggestedAction).toBe('CREATE_DEBT_REMINDER_DRAFT');
    expect(result.targetInvoiceNo).toBe('#HD-202611-0001');
    expect(result.createdDraftApprovalId).toBe(777);
  });

  it('không gọi lại createReminderDraft nếu hóa đơn đã có bản nháp DEBT_REMINDER đang ở trạng thái PENDING', async () => {
    prismaMock.approvalRequest.findMany.mockResolvedValueOnce([
      { referenceId: 101, status: 'PENDING' },
    ]);

    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        success: true,
        data: {
          reply: 'Email nhắc nợ cho hóa đơn HD-202611-0001 đã được soạn sẵn.',
          interaction_type: 'DEBT_REMINDER_ADVISORY',
          suggested_action: 'CREATE_DEBT_REMINDER_DRAFT',
          target_invoice_no: 'HD-202611-0001',
        },
      }),
    } as Response);

    const result = await service.chat(
      { message: 'Tạo email nhắc nợ hóa đơn HD-202611-0001' },
      5,
    );

    expect(receivablesMock.createReminderDraft).not.toHaveBeenCalled();
    expect(result.createdDraftApprovalId).toBeUndefined();
  });

  it('bổ sung 4 trường tùy chọn needs_review_invoices, installments, bank_summary (đã che STK) và latest_tax_declaration đúng tenant', async () => {
    const today = getTodayVnDate();
    const due1 = formatVnDate(addDaysToVnDate(today, -20), 'iso');
    const due2 = formatVnDate(addDaysToVnDate(today, -10), 'iso');
    const due3 = formatVnDate(addDaysToVnDate(today, 15), 'iso');

    prismaMock.salesInvoice.findMany.mockResolvedValueOnce([
      {
        id: 201,
        invoiceNumber: 'HD-202612-0006',
        invoiceDate: addDaysToVnDate(today, -35),
        dueDate: addDaysToVnDate(today, 15),
        totalAmount: 10_000_000,
        paidAmount: 2_000_000,
        outstandingAmount: 8_000_000,
        customer: { customerName: 'Công ty ABC' },
        contract: {
          contractValue: 10_000_000,
          paymentTerms: [
            {
              installment: 1,
              percentage: 50,
              description: 'Đợt 1 - Tạm ứng',
              dueDate: due1,
            },
            {
              installment: 2,
              percentage: 30,
              description: 'Nghiệm thu',
              dueDate: due2,
            },
            {
              installment: 3,
              percentage: 20,
              description: 'Đợt 3 - Quyết toán',
              dueDate: due3,
            },
          ],
        },
        payments: [
          {
            amount: 2_000_000,
            paymentStatus: 'CONFIRMED',
            note: '[Đợt 1] Khách tạm ứng một phần',
          },
        ],
      },
    ]);

    prismaMock.purchaseInvoice.findMany.mockResolvedValueOnce([
      {
        invoiceNumber: '000012',
        supplierName: 'Công ty NCC ABC',
        totalAmount: 11_000_000,
        duplicateStatus: PurchaseDuplicateStatus.VALID,
        buyerTaxStatus: BuyerTaxStatus.MISMATCHED,
      },
      {
        invoiceNumber: null,
        supplierName: 'Công ty NCC XYZ',
        totalAmount: 5_500_000,
        duplicateStatus: PurchaseDuplicateStatus.DUPLICATE,
        buyerTaxStatus: BuyerTaxStatus.MISMATCHED,
      },
    ]);

    prismaMock.bankAccount.findMany.mockResolvedValueOnce([
      { id: 11, bankName: 'MB Bank', accountNumber: '0123456782002' },
      { id: 12, bankName: 'Vietcombank', accountNumber: '9876543210999' },
      { id: 13, bankName: 'ACB', accountNumber: '1234' },
    ]);
    prismaMock.bankTransaction.findMany.mockResolvedValueOnce([
      {
        debitAmount: 20_000_000,
        creditAmount: 0,
        balanceAfter: null,
        statement: { accountId: 11 },
      },
      {
        debitAmount: 0,
        creditAmount: 5_000_000,
        balanceAfter: 120_000_000,
        statement: { accountId: 11 },
      },
      {
        debitAmount: 2_000_000,
        creditAmount: 10_000_000,
        balanceAfter: null,
        statement: { accountId: 12 },
      },
    ]);

    prismaMock.approvalRequest.findFirst.mockResolvedValueOnce({
      title: 'Bản nháp Tờ khai thuế GTGT Quý 4/2026 (Mẫu 01/GTGT)',
      status: 'PENDING',
      content: JSON.stringify({
        periodName: 'Quý 4/2026',
        indicators: {
          item40_taxPayable: 1_000_000,
          item43_taxCarriedForward: 0,
        },
      }),
    });

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        success: true,
        data: {
          reply: 'Đã tổng hợp đầy đủ dữ liệu.',
        },
      }),
    } as Response);

    await service.chat({ message: 'Tóm tắt tình hình hiện tại' }, 9, 2);

    const parsedBody = JSON.parse(fetchSpy.mock.calls[0][1]?.body as string);
    const ctx = parsedBody.business_context;

    expect(ctx.needs_review_invoices).toEqual([
      {
        invoice_no: '000012',
        supplier_name: 'Công ty NCC ABC',
        total_amount: 11_000_000,
        reason: 'Sai MST người mua',
      },
      {
        invoice_no: 'Chưa có số HĐ',
        supplier_name: 'Công ty NCC XYZ',
        total_amount: 5_500_000,
        reason: 'Hóa đơn trùng lặp, Sai MST người mua',
      },
    ]);

    expect(ctx.overdue_invoices).toEqual([
      {
        customer_name: 'Công ty ABC',
        invoice_no: 'HD-202612-0006',
        amount: 8_000_000,
        overdue_days: 20,
        due_date: due1,
        installments: [
          {
            label: 'Đợt 1 - Tạm ứng',
            due_date: due1,
            remaining_amount: 3_000_000,
            overdue_days: 20,
          },
          {
            label: 'Đợt 2 - Nghiệm thu',
            due_date: due2,
            remaining_amount: 3_000_000,
            overdue_days: 10,
          },
        ],
      },
    ]);

    expect(ctx.bank_summary).toEqual({
      total_balance: 108_000_000,
      accounts: [
        {
          bank_name: 'MB Bank',
          account_number_masked: '****2002',
          balance: 100_000_000,
        },
        {
          bank_name: 'Vietcombank',
          account_number_masked: '****0999',
          balance: 8_000_000,
        },
        {
          bank_name: 'ACB',
          account_number_masked: '****',
          balance: 0,
        },
      ],
    });
    expect(JSON.stringify(ctx.bank_summary)).not.toContain('0123456782002');
    expect(JSON.stringify(ctx.bank_summary)).not.toContain('9876543210999');
    expect(JSON.stringify(ctx.bank_summary)).not.toContain('1234');

    expect(ctx.latest_tax_declaration).toEqual({
      period_name: 'Quý 4/2026',
      status: 'PENDING',
      item40_tax_payable: 1_000_000,
      item43_tax_carried_forward: 0,
    });

    expect(prismaMock.bankAccount.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { status: RecordStatus.ACTIVE, companyId: 2 },
      }),
    );
    expect(prismaMock.purchaseInvoice.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ companyId: 2 }),
        take: 10,
      }),
    );
    expect(prismaMock.approvalRequest.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          approvalType: 'TAX_DECLARATION',
          companyId: 2,
        }),
      }),
    );
  });

  it('bỏ qua bank_summary và latest_tax_declaration khi doanh nghiệp chưa có dữ liệu, JSON lỗi hoặc thiếu indicators', async () => {
    prismaMock.bankAccount.findMany.mockResolvedValueOnce([]);
    prismaMock.approvalRequest.findFirst.mockResolvedValueOnce({
      title: 'Bản nháp thiếu indicators',
      status: 'PENDING',
      content: JSON.stringify({ periodName: 'Quý 4/2026' }),
    });

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        success: true,
        data: { reply: 'OK' },
      }),
    } as Response);

    await service.chat({ message: 'Kiểm tra số dư và tờ khai' }, 1, 2);

    const parsedBody = JSON.parse(fetchSpy.mock.calls[0][1]?.body as string);
    expect(parsedBody.business_context.bank_summary).toBeUndefined();
    expect(parsedBody.business_context.latest_tax_declaration).toBeUndefined();
    expect(parsedBody.business_context.needs_review_invoices).toEqual([]);
  });
});
