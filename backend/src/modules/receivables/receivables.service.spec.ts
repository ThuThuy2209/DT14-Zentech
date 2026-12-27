import {
  BadGatewayException,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ReceivablesService } from './receivables.service.js';
import { ApprovalsService } from '../approvals/approvals.service.js';
import { EmailDispatchService } from '../mailer/email-dispatch.service.js';
import type { PrismaService } from '../../prisma/prisma.service.js';
import type { SmtpMailerService } from '../mailer/smtp-mailer.service.js';
import {
  EmailAccountNotConnectedException,
  type OutboundSmtpResolverService,
} from '../mailer/outbound-smtp.resolver.service.js';
import {
  ApprovalStatus,
  EmailSendStatus,
  PaymentRecordStatus,
  SalesInvoiceStatus,
} from '../../common/constants/status.constant.js';

function createMockPrisma() {
  const prisma = {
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
        representative: 'Nguyễn Văn Minh',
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
      findFirst: vi.fn(),
      update: vi.fn().mockResolvedValue({ id: 99, status: ApprovalStatus.APPROVED }),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    emailLog: {
      update: vi.fn().mockImplementation(({ where, data }) =>
        Promise.resolve({ id: where.id, ...data }),
      ),
      create: vi.fn().mockImplementation(({ data }) =>
        Promise.resolve({ id: 201, ...data }),
      ),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    activityLog: {
      create: vi.fn().mockResolvedValue({ id: 500 }),
    },
    $transaction: vi.fn((arg: unknown) =>
      typeof arg === 'function'
        ? (arg as (tx: unknown) => Promise<unknown>)(prisma)
        : Promise.all(arg as Promise<unknown>[]),
    ),
  };
  return prisma;
}

describe('ReceivablesService (AI Reminder Email Integration)', () => {
  let service: ReceivablesService;
  let prismaMock: ReturnType<typeof createMockPrisma>;
  let smtpMailerMock: { sendMail: ReturnType<typeof vi.fn> };
  let outboundSmtpResolverMock: {
    resolveOutboundSmtp: ReturnType<typeof vi.fn>;
  };
  const originalAiUrl = process.env.AI_SERVICE_URL;

  beforeEach(() => {
    prismaMock = createMockPrisma();
    smtpMailerMock = {
      sendMail: vi.fn().mockResolvedValue({ messageId: '<msg-rec@mail>' }),
    };
    outboundSmtpResolverMock = {
      resolveOutboundSmtp: vi.fn().mockResolvedValue({
        host: 'smtp.gmail.com',
        port: 587,
        secure: false,
        user: 'ketoan@minhsoftware.example',
        pass: 'app-pass',
        from: 'ketoan@minhsoftware.example',
      }),
    };
    const approvalsService = new ApprovalsService(
      prismaMock as unknown as PrismaService,
    );
    const emailDispatchService = new EmailDispatchService(
      prismaMock as unknown as PrismaService,
      smtpMailerMock as unknown as SmtpMailerService,
      outboundSmtpResolverMock as unknown as OutboundSmtpResolverService,
    );
    service = new ReceivablesService(
      prismaMock as unknown as PrismaService,
      approvalsService,
      emailDispatchService,
    );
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
      company_phone: '02835122001',
      company_email: 'ketoan@minhsoftware.example',
      company_name: 'Công ty TNHH Một thành viên Minh Software',
      representative: 'Nguyễn Văn Minh',
      bank_account_holder: 'CONG TY MINH SOFTWARE',
      bank_account_number: '102099888999',
      bank_name: 'Vietcombank',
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

  it('approveReminder gửi email thật qua MailerModule và cập nhật trạng thái đã duyệt', async () => {
    prismaMock.approvalRequest.findUnique.mockResolvedValue({
      id: 99,
      companyId: 1,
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
    prismaMock.approvalRequest.findFirst.mockResolvedValue({
      id: 99,
      companyId: 1,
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
    expect(result.messageId).toBe('<msg-rec@mail>');
    expect(outboundSmtpResolverMock.resolveOutboundSmtp).toHaveBeenCalledWith(1);
    expect(smtpMailerMock.sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'ketoan@daiviet.vn',
        subject: 'Tiêu đề đã sửa',
        text: 'Nội dung đã sửa',
        companyName: 'Công ty TNHH Một thành viên Minh Software',
      }),
    );
    expect(prismaMock.emailLog.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 101 },
        data: expect.objectContaining({
          subject: 'Tiêu đề đã sửa',
          content: 'Nội dung đã sửa',
          recipient: 'ketoan@daiviet.vn',
          sendStatus: EmailSendStatus.SENT,
        }),
      }),
    );
    expect(prismaMock.approvalRequest.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 99, status: ApprovalStatus.PENDING, companyId: 1 },
        data: expect.objectContaining({
          status: ApprovalStatus.APPROVED,
          content: 'Nội dung đã sửa',
        }),
      }),
    );
  });

  it('approveReminder chặn (400) khi doanh nghiệp chưa kết nối tài khoản email', async () => {
    prismaMock.approvalRequest.findUnique.mockResolvedValue({
      id: 100,
      companyId: 1,
      approvalType: 'DEBT_REMINDER',
      title: 'Nhắc nợ',
      content: 'Nội dung mẫu',
      status: ApprovalStatus.PENDING,
      emailLogs: [
        {
          id: 102,
          recipient: 'ketoan@daiviet.vn',
          subject: 'Nhắc thanh toán',
          content: 'Nội dung mẫu',
          sendStatus: EmailSendStatus.PENDING,
        },
      ],
    });
    outboundSmtpResolverMock.resolveOutboundSmtp.mockRejectedValueOnce(
      new EmailAccountNotConnectedException(),
    );

    await expect(service.approveReminder(100, {}, 7)).rejects.toThrow(
      EmailAccountNotConnectedException,
    );
    expect(smtpMailerMock.sendMail).not.toHaveBeenCalled();
    expect(prismaMock.approvalRequest.updateMany).not.toHaveBeenCalled();
    expect(prismaMock.emailLog.update).not.toHaveBeenCalled();
  });

  it('approveReminder ghi EmailLog FAILED và giữ PENDING khi gửi SMTP thất bại', async () => {
    prismaMock.approvalRequest.findUnique.mockResolvedValue({
      id: 101,
      companyId: 1,
      approvalType: 'DEBT_REMINDER',
      title: 'Nhắc nợ',
      content: 'Nội dung mẫu',
      status: ApprovalStatus.PENDING,
      emailLogs: [
        {
          id: 103,
          recipient: 'ketoan@daiviet.vn',
          subject: 'Nhắc thanh toán',
          content: 'Nội dung mẫu',
          sendStatus: EmailSendStatus.PENDING,
        },
      ],
    });
    smtpMailerMock.sendMail.mockRejectedValueOnce(
      new Error('SMTP authentication failed'),
    );

    await expect(service.approveReminder(101, {}, 7)).rejects.toThrow(
      BadGatewayException,
    );
    expect(prismaMock.approvalRequest.updateMany).not.toHaveBeenCalled();
    expect(prismaMock.emailLog.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 103 },
        data: expect.objectContaining({
          sendStatus: EmailSendStatus.FAILED,
          errorMessage: 'SMTP authentication failed',
        }),
      }),
    );
  });

  it('không ghi cứng số tài khoản 102099000001 khi doanh nghiệp chưa cấu hình tài khoản ngân hàng', async () => {
    prismaMock.bankAccount.findFirst.mockResolvedValueOnce(null);
    prismaMock.company.findFirst.mockResolvedValueOnce({
      id: 2,
      companyName: 'Công ty TNHH MTV Lan Creative Studio',
      taxCode: '0319002002',
      address: '142 Điện Biên Phủ, Quận 3, TP.HCM',
      email: 'lan.studio@opc-demo.example',
      phone: '02835122002',
      representative: 'Nguyễn Thị Lan',
    });
    (prismaMock.salesInvoice as any).findFirst = vi.fn().mockResolvedValue({
      id: 30,
      companyId: 2,
      invoiceNumber: 'HD-2026-030',
      invoiceDate: new Date('2026-01-01T00:00:00.000Z'),
      dueDate: new Date('2026-01-10T00:00:00.000Z'),
      outstandingAmount: 9000000,
      invoiceStatus: SalesInvoiceStatus.ISSUED,
      customer: {
        id: 11,
        customerName: 'Công ty B',
        email: 'acc@companyb.vn',
      },
    });
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('ECONNREFUSED'));

    const approval = await service.createReminderDraft(
      30,
      { salesInvoiceId: 30 },
      2,
      2,
    );

    expect(approval.emailLogs[0].content).toContain('Lan Creative Studio');
    expect(approval.emailLogs[0].content).toContain('02835122002');
    expect(approval.emailLogs[0].content).not.toContain('102099000001');
  });

  it('findAll trả về latestReminder mới nhất cho từng hóa đơn trong phạm vi công ty', async () => {
    const sentAt = new Date('2026-12-18T10:00:00.000Z');
    const reviewedAt = new Date('2026-12-18T10:00:00.000Z');
    (prismaMock.salesInvoice as any).findMany = vi.fn().mockResolvedValue([
      {
        id: 101,
        companyId: 2,
        invoiceNumber: 'HD-BAN-2026-001',
        invoiceDate: new Date('2026-10-01T00:00:00.000Z'),
        dueDate: new Date('2026-10-13T00:00:00.000Z'),
        outstandingAmount: 18_000_000,
        customer: { id: 1, customerName: 'Hoàng Gia' },
        contract: null,
        payments: [],
      },
      {
        id: 102,
        companyId: 2,
        invoiceNumber: 'HD-BAN-2026-002',
        invoiceDate: new Date('2026-11-01T00:00:00.000Z'),
        dueDate: new Date('2026-11-15T00:00:00.000Z'),
        outstandingAmount: 5_000_000,
        customer: { id: 2, customerName: 'Sao Mai' },
        contract: null,
        payments: [],
      },
    ]);
    (prismaMock.salesInvoice as any).count = vi.fn().mockResolvedValue(2);
    (prismaMock.approvalRequest as any).findMany = vi.fn().mockResolvedValue([
      {
        id: 12,
        referenceId: 101,
        status: ApprovalStatus.APPROVED,
        reviewedAt,
        emailLogs: [{ sendStatus: EmailSendStatus.SENT, sentAt }],
      },
      {
        id: 8,
        referenceId: 101,
        status: ApprovalStatus.REJECTED,
        reviewedAt: null,
        emailLogs: [{ sendStatus: EmailSendStatus.PENDING, sentAt: null }],
      },
    ]);

    const result = await service.findAll({ page: 1, limit: 10 }, 2);

    expect((prismaMock.approvalRequest as any).findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          approvalType: 'DEBT_REMINDER',
          referenceId: { in: [101, 102] },
          companyId: 2,
        },
        orderBy: { id: 'desc' },
      }),
    );
    expect(result.items[0].latestReminder).toEqual({
      approvalId: 12,
      status: ApprovalStatus.APPROVED,
      sendStatus: EmailSendStatus.SENT,
      sentAt,
      reviewedAt,
    });
    expect(result.items[1].latestReminder).toBeNull();
  });

  it('findAll lọc status=OVERDUE bao gồm hóa đơn chưa đến hạn tổng nhưng có đợt thanh toán quá hạn', async () => {
    const overdueInstDate = '2020-01-10';
    const futureInvoiceDue = new Date('2099-01-25T00:00:00.000Z');
    (prismaMock.salesInvoice as any).findMany = vi.fn().mockResolvedValue([
      {
        id: 201,
        companyId: 2,
        invoiceNumber: 'HD-202612-0006',
        invoiceDate: new Date('2026-12-26T00:00:00.000Z'),
        dueDate: futureInvoiceDue,
        paidAmount: 0,
        outstandingAmount: 5_000_000,
        customer: { id: 1, customerName: 'ABC' },
        contract: {
          id: 11,
          contractCode: 'HD-202612-0001',
          contractName: 'HĐ mẫu',
          contractValue: 5_000_000,
          paymentTerms: [
            {
              installment: 1,
              percentage: 30,
              description: 'Tạm ứng',
              dueDate: overdueInstDate,
            },
            {
              installment: 2,
              percentage: 70,
              description: 'Nghiệm thu',
              dueDate: '2099-01-12',
            },
          ],
        },
        payments: [],
      },
      {
        id: 202,
        companyId: 2,
        invoiceNumber: 'HD-202612-0008',
        invoiceDate: new Date('2026-12-26T00:00:00.000Z'),
        dueDate: futureInvoiceDue,
        paidAmount: 0,
        outstandingAmount: 3_000_000,
        customer: { id: 1, customerName: 'ABC' },
        contract: null,
        payments: [],
      },
    ]);
    (prismaMock.approvalRequest as any).findMany = vi.fn().mockResolvedValue([]);

    const result = await service.findAll(
      { page: 1, limit: 10, status: 'OVERDUE' },
      2,
    );

    expect(result.total).toBe(1);
    expect(result.items).toHaveLength(1);
    expect(result.items[0].invoiceNumber).toBe('HD-202612-0006');
    expect(result.items[0].agingStatus).toBe('OVERDUE');
    expect(result.items[0].effectiveDueDate).toBe(overdueInstDate);
    expect(result.items[0].overdueDays).toBeGreaterThan(0);
    expect(result.items[0].installmentProgress[0].isOverdue).toBe(true);
    expect(result.items[0].installmentProgress[1].isOverdue).toBe(false);
  });

  it('recordPayment BANK_TRANSFER tạo Payment PENDING và chưa trừ nợ hóa đơn', async () => {
    const updateMock = vi.fn();
    const createPaymentMock = vi.fn().mockResolvedValue({
      id: 301,
      amount: 10_000_000,
      paymentMethod: 'BANK_TRANSFER',
      paymentStatus: PaymentRecordStatus.PENDING,
    });
    (prismaMock.salesInvoice as any).findFirst = vi.fn().mockResolvedValue({
      id: 20,
      companyId: 1,
      invoiceNumber: 'HD-BAN-020',
      invoiceStatus: SalesInvoiceStatus.ISSUED,
      totalAmount: 20_000_000,
      paidAmount: 0,
      outstandingAmount: 20_000_000,
      customer: { customerName: 'Khách A' },
    });
    (prismaMock.salesInvoice as any).update = updateMock;
    (prismaMock as any).payment = { create: createPaymentMock };

    const res = await service.recordPayment(
      {
        salesInvoiceId: 20,
        amount: 10_000_000,
        paymentMethod: 'BANK_TRANSFER',
      },
      1,
      1,
    );

    expect(createPaymentMock).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          paymentStatus: PaymentRecordStatus.PENDING,
          paymentMethod: 'BANK_TRANSFER',
        }),
      }),
    );
    expect(updateMock).not.toHaveBeenCalled();
    expect(res.payment.paymentStatus).toBe(PaymentRecordStatus.PENDING);
  });

  it('recordPayment CASH tạo Payment CONFIRMED và cập nhật công nợ ngay', async () => {
    const updateMock = vi.fn().mockResolvedValue({
      id: 21,
      paidAmount: 5_000_000,
      outstandingAmount: 15_000_000,
    });
    const createPaymentMock = vi.fn().mockResolvedValue({
      id: 302,
      amount: 5_000_000,
      paymentMethod: 'CASH',
      paymentStatus: PaymentRecordStatus.CONFIRMED,
    });
    (prismaMock.salesInvoice as any).findFirst = vi.fn().mockResolvedValue({
      id: 21,
      companyId: 1,
      invoiceNumber: 'HD-BAN-021',
      invoiceStatus: SalesInvoiceStatus.ISSUED,
      totalAmount: 20_000_000,
      paidAmount: 0,
      outstandingAmount: 20_000_000,
      customer: { customerName: 'Khách B' },
    });
    (prismaMock.salesInvoice as any).update = updateMock;
    (prismaMock as any).payment = { create: createPaymentMock };

    const res = await service.recordPayment(
      {
        salesInvoiceId: 21,
        amount: 5_000_000,
        paymentMethod: 'CASH',
      },
      1,
      1,
    );

    expect(createPaymentMock).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          paymentStatus: PaymentRecordStatus.CONFIRMED,
          paymentMethod: 'CASH',
        }),
      }),
    );
    expect(updateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          paidAmount: 5_000_000,
          outstandingAmount: 15_000_000,
        }),
      }),
    );
    expect(res.payment.paymentStatus).toBe(PaymentRecordStatus.CONFIRMED);
  });

  it('deletePendingPayment chỉ cho phép hủy Payment PENDING', async () => {
    const deleteMock = vi.fn().mockResolvedValue({});
    (prismaMock as any).payment = {
      findFirst: vi
        .fn()
        .mockResolvedValueOnce({
          id: 400,
          salesInvoiceId: 20,
          amount: 5_000_000,
          paymentStatus: PaymentRecordStatus.CONFIRMED,
          salesInvoice: { companyId: 1, invoiceNumber: 'HD-BAN-020' },
        })
        .mockResolvedValueOnce({
          id: 401,
          salesInvoiceId: 20,
          amount: 5_000_000,
          paymentStatus: PaymentRecordStatus.PENDING,
          salesInvoice: { companyId: 1, invoiceNumber: 'HD-BAN-020' },
        }),
      delete: deleteMock,
    };

    await expect(service.deletePendingPayment(400, 1, 1)).rejects.toThrow(
      BadRequestException,
    );
    expect(deleteMock).not.toHaveBeenCalled();

    await service.deletePendingPayment(401, 1, 1);
    expect(deleteMock).toHaveBeenCalledWith({ where: { id: 401 } });
  });
});
