import { NotFoundException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppConfig } from '../../config/configuration.js';
import type { PrismaService } from '../../prisma/prisma.service.js';
import {
  LegalApplicability,
  LegalPeriodStatus,
} from '../../common/constants/status.constant.js';
import {
  addDaysToVnDate,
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
    },
    purchaseInvoice: {
      aggregate: vi
        .fn()
        .mockResolvedValue({ _sum: { totalAmount: 8_500_000 } }),
      count: vi.fn().mockResolvedValue(2),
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
});
