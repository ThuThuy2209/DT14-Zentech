import { BadRequestException, NotFoundException } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ReceivablesService } from './receivables.service.js';
import type { PrismaService } from '../../prisma/prisma.service.js';
import {
  ApprovalStatus,
  EmailSendStatus,
  SalesInvoiceStatus,
} from '../../common/constants/status.constant.js';

function createMockPrisma() {
  return {
    salesInvoice: {
      findUnique: vi.fn(),
    },
    company: {
      findFirst: vi.fn().mockResolvedValue({
        companyName: 'Công ty TNHH Một thành viên Minh Software',
        taxCode: '0319002001',
        address: 'Số 2 Võ Oanh, TP.HCM',
        email: 'ketoan@minhsoftware.example',
        phone: '02835122001',
        representative: 'Nguyễn Minh Tuấn',
      }),
    },
    bankAccount: {
      findFirst: vi.fn().mockResolvedValue({
        accountHolder: 'CONG TY MINH SOFTWARE',
        accountNumber: '102099888999',
        bankName: 'Vietcombank',
      }),
    },
    approvalRequest: {
      create: vi.fn().mockImplementation(({ data }) =>
        Promise.resolve({
          id: 99,
          ...data,
          emailLogs: [
            {
              id: 101,
              ...data.emailLogs.create,
            },
          ],
        }),
      ),
      findUnique: vi.fn(),
      update: vi.fn().mockResolvedValue({ id: 99, status: ApprovalStatus.APPROVED }),
    },
    emailLog: {
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    activityLog: {
      create: vi.fn().mockResolvedValue({ id: 500 }),
    },
    $transaction: vi.fn((ops: Promise<unknown>[]) => Promise.all(ops)),
  };
}

describe('ReceivablesService (AI Reminder Email Integration)', () => {
  let service: ReceivablesService;
  let prismaMock: ReturnType<typeof createMockPrisma>;
  const originalAiUrl = process.env.AI_SERVICE_URL;

  beforeEach(() => {
    prismaMock = createMockPrisma();
    service = new ReceivablesService(prismaMock as unknown as PrismaService);
    delete process.env.AI_SERVICE_URL;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalAiUrl === undefined) {
      delete process.env.AI_SERVICE_URL;
    } else {
      process.env.AI_SERVICE_URL = originalAiUrl;
    }
  });

  it('gọi AI Service soạn email cho hóa đơn quá hạn và bổ sung thông tin chuyển khoản', async () => {
    process.env.AI_SERVICE_URL = 'http://ai-host:5000/api/v1/ai/invoices/extract-ocr';

    prismaMock.salesInvoice.findUnique.mockResolvedValue({
      id: 12,
      invoiceNumber: 'HD-2026-012',
      invoiceDate: new Date('2026-01-01T00:00:00.000Z'),
      dueDate: new Date('2026-01-15T00:00:00.000Z'),
      outstandingAmount: 16500000,
      invoiceStatus: SalesInvoiceStatus.ISSUED,
      customer: {
        id: 5,
        customerName: 'Công ty CP Đại Việt',
        email: 'ketoan@daiviet.vn',
      },
    });

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          data: {
            email_subject: '[AI] Nhắc thanh toán hóa đơn HD-2026-012',
            email_body: 'Kính gửi Công ty CP Đại Việt, vui lòng thanh toán hóa đơn quá hạn.',
            audit_explanation: 'Công nợ quá hạn vượt ngưỡng quy định.',
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const approval = await service.createReminderDraft(
      12,
      { salesInvoiceId: 12, customPrompt: 'Giọng văn lịch sự' },
      7,
    );

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [calledUrl, init] = fetchSpy.mock.calls[0];
    expect(calledUrl).toBe('http://ai-host:5000/api/v1/ai/agent/draft-reminder-email');
    expect(typeof init?.body).toBe('string');
    const parsedBody = JSON.parse(init?.body as string) as Record<string, unknown>;
    expect(parsedBody).toMatchObject({
      customer_name: 'Công ty CP Đại Việt',
      invoice_no: 'HD-2026-012',
      amount: 16500000,
      recipient_email: 'ketoan@daiviet.vn',
      due_date: '2026-01-15',
      custom_prompt: 'Giọng văn lịch sự',
    });
    expect(Number(parsedBody.overdue_days)).toBeGreaterThan(0);

    expect(approval.emailLogs[0].subject).toBe('[AI] Nhắc thanh toán hóa đơn HD-2026-012');
    expect(approval.emailLogs[0].content).toContain('Kính gửi Công ty CP Đại Việt');
    expect(approval.emailLogs[0].content).toContain('102099888999');
    expect(approval.emailLogs[0].content).toContain('TT HD-2026-012');
    expect(prismaMock.activityLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'AI_DRAFT_DEBT_REMINDER',
          description: expect.stringContaining('AI Service soạn nháp'),
        }),
      }),
    );
  });

  it('tự động dùng mẫu dự phòng khi AI Service lỗi hoặc không kết nối được', async () => {
    prismaMock.salesInvoice.findUnique.mockResolvedValue({
      id: 15,
      invoiceNumber: 'HD-2026-015',
      invoiceDate: new Date('2026-01-01T00:00:00.000Z'),
      dueDate: new Date('2026-01-10T00:00:00.000Z'),
      outstandingAmount: 5000000,
      invoiceStatus: SalesInvoiceStatus.ISSUED,
      customer: {
        id: 6,
        customerName: 'Công ty TNHH Á Châu',
        email: 'billing@achau.vn',
      },
    });

    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('ECONNREFUSED'));

    const approval = await service.createReminderDraft(
      15,
      { salesInvoiceId: 15 },
      7,
    );

    expect(approval.status).toBe(ApprovalStatus.PENDING);
    expect(approval.emailLogs[0].subject).toContain('HD-2026-015');
    expect(approval.emailLogs[0].content).toContain('102099888999');
    expect(approval.emailLogs[0].content).toContain('5.000.000 VND');
    expect(prismaMock.activityLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          description: expect.stringContaining('mẫu chuẩn'),
        }),
      }),
    );
  });

  it('không gọi AI nhắc nợ quá hạn khi hóa đơn chưa tới hạn thanh toán', async () => {
    const futureDate = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);
    prismaMock.salesInvoice.findUnique.mockResolvedValue({
      id: 18,
      invoiceNumber: 'HD-2026-018',
      invoiceDate: new Date(),
      dueDate: futureDate,
      outstandingAmount: 8000000,
      invoiceStatus: SalesInvoiceStatus.ISSUED,
      customer: {
        id: 8,
        customerName: 'Công ty Sao Mai',
        email: 'finance@saomai.vn',
      },
    });

    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    const approval = await service.createReminderDraft(
      18,
      { salesInvoiceId: 18 },
      7,
    );

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(approval.emailLogs[0].content).toContain('Sắp đến hạn thanh toán');
  });

  it('từ chối tạo nháp nếu hóa đơn ở trạng thái DRAFT hoặc CANCELLED', async () => {
    prismaMock.salesInvoice.findUnique.mockResolvedValue({
      id: 20,
      invoiceNumber: 'HD-2026-020',
      invoiceDate: new Date('2026-01-01T00:00:00.000Z'),
      dueDate: new Date('2026-01-10T00:00:00.000Z'),
      outstandingAmount: 2000000,
      invoiceStatus: SalesInvoiceStatus.DRAFT,
      customer: {
        id: 9,
        customerName: 'Công ty Test',
        email: 'test@example.com',
      },
    });

    await expect(
      service.createReminderDraft(20, { salesInvoiceId: 20 }),
    ).rejects.toThrow(BadRequestException);
  });

  it('báo NotFoundException nếu không tìm thấy hóa đơn', async () => {
    prismaMock.salesInvoice.findUnique.mockResolvedValue(null);

    await expect(
      service.createReminderDraft(999, { salesInvoiceId: 999 }),
    ).rejects.toThrow(NotFoundException);
  });

  it('approveReminder kiểm tra người nhận và cập nhật trạng thái đã duyệt', async () => {
    prismaMock.approvalRequest.findUnique.mockResolvedValue({
      id: 99,
      approvalType: 'DEBT_REMINDER',
      title: 'Nhắc nợ',
      content: 'Nội dung mẫu',
      status: ApprovalStatus.PENDING,
      emailLogs: [
        {
          id: 101,
          recipient: 'ketoan@daiviet.vn',
          subject: 'Nhắc thanh toán',
          content: 'Nội dung mẫu',
          sendStatus: EmailSendStatus.PENDING,
        },
      ],
    });

    const result = await service.approveReminder(
      99,
      { subject: 'Tiêu đề đã sửa', content: 'Nội dung đã sửa' },
      7,
    );

    expect(result.success).toBe(true);
    expect(prismaMock.emailLog.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { approvalId: 99 },
        data: expect.objectContaining({
          subject: 'Tiêu đề đã sửa',
          content: 'Nội dung đã sửa',
          recipient: 'ketoan@daiviet.vn',
          sendStatus: EmailSendStatus.SENT,
        }),
      }),
    );
  });
});
