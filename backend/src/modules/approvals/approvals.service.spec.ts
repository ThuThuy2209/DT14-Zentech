import {
  BadGatewayException,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { vi } from 'vitest';
import { ApprovalsService } from './approvals.service.js';
import type { PrismaService } from '../../prisma/prisma.service.js';
import type { SmtpMailerService } from '../mailer/smtp-mailer.service.js';
import { EmailCryptoUtil } from '../mailer/email-crypto.util.js';
import { EmailDispatchService } from '../mailer/email-dispatch.service.js';
import {
  EmailAccountNotConnectedException,
  OutboundSmtpResolverService,
} from '../mailer/outbound-smtp.resolver.service.js';
import type { SendApprovalEmailDto } from './dto/send-approval-email.dto.js';
import {
  ApprovalStatus,
  EmailSendStatus,
  LegalPeriodStatus,
} from '../../common/constants/status.constant.js';

function createPrismaMock() {
  const tx = {
    approvalRequest: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    emailLog: {
      update: vi.fn(),
      create: vi.fn(),
    },
    legalObligationPeriod: {
      findFirst: vi.fn().mockResolvedValue(null),
      findMany: vi.fn().mockResolvedValue([]),
      updateMany: vi.fn(),
    },
    aiInteraction: {
      create: vi.fn().mockResolvedValue({ id: 501 }),
    },
    activityLog: {
      create: vi.fn(),
    },
  };

  const prisma = {
    approvalRequest: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      count: vi.fn(),
    },
    emailLog: {
      findMany: vi.fn(),
      count: vi.fn(),
    },
    emailAccount: {
      findFirst: vi.fn().mockResolvedValue(null),
    },
    company: {
      findFirst: vi.fn().mockResolvedValue({
        companyName: 'Công ty TNHH Minh Software',
      }),
    },
    $transaction: vi.fn((callback: (client: typeof tx) => Promise<unknown>) =>
      callback(tx),
    ),
  };

  return { prisma, tx };
}

describe('ApprovalsService', () => {
  let service: ApprovalsService;
  let emailDispatchService: EmailDispatchService;
  let prismaMock: ReturnType<typeof createPrismaMock>['prisma'];
  let txMock: ReturnType<typeof createPrismaMock>['tx'];
  let smtpMailerMock: { sendMail: ReturnType<typeof vi.fn> };
  let emailCrypto: EmailCryptoUtil;

  const dispatchApprovedEmail = async (
    id: number,
    dto: SendApprovalEmailDto,
    userId?: number,
    companyId?: number,
  ) => {
    const emailPayload = await service.prepareApprovedEmail(id, dto, companyId);
    return emailDispatchService.sendApprovalEmail({
      ...emailPayload,
      userId,
      sentAction: 'SEND_APPROVED_EMAIL',
      sentDescription: `Gửi email thành công tới ${emailPayload.recipient} cho yêu cầu phê duyệt #${id} (Tiêu đề: ${emailPayload.subject})`,
      failedDescription: `Gửi email thất bại tới ${emailPayload.recipient} cho yêu cầu phê duyệt #${id}`,
    });
  };

  beforeEach(() => {
    const mocks = createPrismaMock();
    prismaMock = mocks.prisma;
    txMock = mocks.tx;
    smtpMailerMock = {
      sendMail: vi.fn(),
    };

    const configMock = {
      get: vi.fn(
        (key: string) =>
          key === 'EMAIL_ENCRYPTION_KEY' ? 'approvals-test-secret' : undefined,
      ),
    } as unknown as ConfigService;
    emailCrypto = new EmailCryptoUtil(configMock);

    service = new ApprovalsService(prismaMock as unknown as PrismaService);
    emailDispatchService = new EmailDispatchService(
      prismaMock as unknown as PrismaService,
      smtpMailerMock as unknown as SmtpMailerService,
      new OutboundSmtpResolverService(
        prismaMock as unknown as PrismaService,
        emailCrypto,
      ),
    );
  });

  describe('update (FR-111 / UC 9.18 Luồng thay thế 2)', () => {
    it('chuyển yêu cầu đã APPROVED về PENDING khi nội dung thay đổi', async () => {
      prismaMock.approvalRequest.findUnique.mockResolvedValue({
        id: 10,
        approvalType: 'DEBT_REMINDER',
        title: 'Nhắc nợ HĐ-001',
        content: 'Nội dung cũ',
        status: ApprovalStatus.APPROVED,
        reviewedBy: 1,
        reviewedAt: new Date('2026-12-01T00:00:00Z'),
        emailLogs: [
          {
            id: 5,
            recipient: 'khach@example.com',
            subject: 'Nhắc thanh toán HĐ-001',
            content: 'Nội dung cũ',
            sendStatus: EmailSendStatus.PENDING,
          },
        ],
      });

      txMock.approvalRequest.findUnique.mockResolvedValue({
        id: 10,
        status: ApprovalStatus.PENDING,
        reviewedBy: null,
        reviewedAt: null,
        content: 'Nội dung đã chỉnh sửa',
      });

      const result = await service.update(
        10,
        { content: 'Nội dung đã chỉnh sửa' },
        2,
      );

      expect(result.approvalRevoked).toBe(true);
      expect(txMock.approvalRequest.update).toHaveBeenCalledWith({
        where: { id: 10 },
        data: {
          content: 'Nội dung đã chỉnh sửa',
          status: ApprovalStatus.PENDING,
          reviewedBy: null,
          reviewedAt: null,
          rejectionReason: null,
        },
      });
      expect(txMock.emailLog.update).toHaveBeenCalledWith({
        where: { id: 5 },
        data: {
          content: 'Nội dung đã chỉnh sửa',
        },
      });
      expect(txMock.activityLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: 'REVOKE_APPROVAL_ON_EDIT',
          entityType: 'APPROVAL_REQUEST',
          entityId: 10,
          userId: 2,
        }),
      });
    });

    it('thu hồi duyệt TAX_DECLARATION khi chỉnh sửa -> hoàn tác kỳ nghĩa vụ pháp lý COMPLETED về PENDING', async () => {
      prismaMock.approvalRequest.findFirst.mockResolvedValueOnce({
        id: 15,
        companyId: 1,
        approvalType: 'TAX_DECLARATION',
        referenceId: 7,
        title: 'Bản nháp Tờ khai thuế GTGT Quý 4/2026 (Mẫu 01/GTGT)',
        content: JSON.stringify({ periodName: 'Quý 4/2026', note: 'cũ' }),
        status: ApprovalStatus.APPROVED,
        reviewedBy: 1,
        reviewedAt: new Date('2026-12-01T00:00:00Z'),
        emailLogs: [],
      });
      txMock.approvalRequest.findUnique.mockResolvedValueOnce({
        id: 15,
        status: ApprovalStatus.PENDING,
        emailLogs: [],
      });

      const result = await service.update(
        15,
        { content: JSON.stringify({ periodName: 'Quý 4/2026', note: 'mới' }) },
        2,
        1,
      );

      expect(result.approvalRevoked).toBe(true);
      expect(txMock.legalObligationPeriod.updateMany).toHaveBeenCalledWith({
        where: {
          id: 7,
          status: LegalPeriodStatus.COMPLETED,
          obligation: { companyId: 1 },
        },
        data: expect.objectContaining({
          status: LegalPeriodStatus.PENDING,
          completedDate: null,
        }),
      });
    });

    it('chặn chỉnh sửa yêu cầu đã bị từ chối (REJECTED)', async () => {
      prismaMock.approvalRequest.findUnique.mockResolvedValue({
        id: 11,
        approvalType: 'DEBT_REMINDER',
        title: 'Nhắc nợ',
        content: 'Nội dung',
        status: ApprovalStatus.REJECTED,
        emailLogs: [],
      });

      await expect(
        service.update(11, { content: 'Sửa lại' }, 1),
      ).rejects.toThrow(BadRequestException);
    });

    it('chặn chỉnh sửa yêu cầu đã gửi email thành công (SENT)', async () => {
      prismaMock.approvalRequest.findUnique.mockResolvedValue({
        id: 12,
        approvalType: 'DEBT_REMINDER',
        title: 'Nhắc nợ',
        content: 'Nội dung',
        status: ApprovalStatus.APPROVED,
        emailLogs: [
          {
            id: 9,
            recipient: 'a@example.com',
            subject: 'Sub',
            sendStatus: EmailSendStatus.SENT,
          },
        ],
      });

      await expect(
        service.update(12, { content: 'Sửa lại sau khi đã gửi' }, 1),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('approve & reject (FR-109, FR-110, RULE10, RULE11)', () => {
    it('phê duyệt bản nháp TAX_DECLARATION và đồng bộ kỳ nghĩa vụ pháp lý', async () => {
      txMock.approvalRequest.findFirst = vi.fn().mockResolvedValueOnce({
        id: 20,
        companyId: 1,
        approvalType: 'TAX_DECLARATION',
        referenceId: 7,
        title: 'Bản nháp Tờ khai thuế GTGT Quý 4/2026',
        status: ApprovalStatus.PENDING,
      });
      txMock.approvalRequest.findUnique.mockResolvedValueOnce({
        id: 20,
        companyId: 1,
        status: ApprovalStatus.APPROVED,
      });
      txMock.approvalRequest.updateMany.mockResolvedValue({ count: 1 });

      const result = await service.approve(20, 3, 1);

      expect(result?.status).toBe(ApprovalStatus.APPROVED);
      expect(txMock.legalObligationPeriod.updateMany).toHaveBeenCalledWith({
        where: { id: 7, obligation: { companyId: 1 } },
        data: expect.objectContaining({
          status: LegalPeriodStatus.COMPLETED,
        }),
      });
      expect(txMock.activityLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: 'APPROVE_REQUEST',
          entityId: 20,
          userId: 3,
        }),
      });
    });

    it('phê duyệt TAX_DECLARATION chưa có referenceId -> tự dò kỳ nghĩa vụ GTGT theo content.periodName và gắn liên kết', async () => {
      txMock.approvalRequest.findFirst = vi.fn().mockResolvedValueOnce({
        id: 25,
        companyId: 1,
        approvalType: 'TAX_DECLARATION',
        referenceId: null,
        title: 'Tờ khai Quý 4/2026',
        content: JSON.stringify({ periodName: 'Quý 4/2026' }),
        status: ApprovalStatus.PENDING,
      });
      txMock.approvalRequest.findUnique.mockResolvedValueOnce({
        id: 25,
        companyId: 1,
        referenceId: 44,
        status: ApprovalStatus.APPROVED,
      });
      txMock.approvalRequest.updateMany.mockResolvedValue({ count: 1 });
      txMock.legalObligationPeriod.findMany.mockResolvedValueOnce([
        { id: 44, periodName: 'Q4/2026' },
      ]);

      const result = await service.approve(25, 3, 1);

      expect(result?.status).toBe(ApprovalStatus.APPROVED);
      expect(txMock.approvalRequest.updateMany).toHaveBeenCalledWith({
        where: { id: 25, companyId: 1 },
        data: { referenceId: 44 },
      });
      expect(txMock.legalObligationPeriod.updateMany).toHaveBeenCalledWith({
        where: { id: 44, obligation: { companyId: 1 } },
        data: expect.objectContaining({
          status: LegalPeriodStatus.COMPLETED,
        }),
      });
    });

    it('chặn phê duyệt lại yêu cầu đã APPROVED', async () => {
      txMock.approvalRequest.findUnique.mockResolvedValue({
        id: 21,
        approvalType: 'DEBT_REMINDER',
        title: 'Nhắc nợ',
        status: ApprovalStatus.APPROVED,
      });

      await expect(service.approve(21, 1)).rejects.toThrow(BadRequestException);
    });

    it('từ chối yêu cầu PENDING với lý do bắt buộc', async () => {
      txMock.approvalRequest.findUnique
        .mockResolvedValueOnce({
          id: 22,
          approvalType: 'DEBT_REMINDER',
          title: 'Nhắc nợ HĐ-002',
          status: ApprovalStatus.PENDING,
        })
        .mockResolvedValueOnce({
          id: 22,
          status: ApprovalStatus.REJECTED,
          rejectionReason: 'Sai số tiền công nợ',
        });
      txMock.approvalRequest.updateMany.mockResolvedValue({ count: 1 });

      const result = await service.reject(
        22,
        { rejectionReason: '  Sai số tiền công nợ  ' },
        4,
      );

      expect(result?.status).toBe(ApprovalStatus.REJECTED);
      expect(txMock.approvalRequest.updateMany).toHaveBeenCalledWith({
        where: { id: 22, status: ApprovalStatus.PENDING },
        data: expect.objectContaining({
          status: ApprovalStatus.REJECTED,
          rejectionReason: 'Sai số tiền công nợ',
          reviewedBy: 4,
        }),
      });
      expect(txMock.activityLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: 'REJECT_REQUEST',
          entityId: 22,
        }),
      });
    });

    it('chặn từ chối khi lý do chỉ toàn khoảng trắng', async () => {
      await expect(
        service.reject(22, { rejectionReason: '    ' }, 1),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('sendApprovedEmail (FR-112, FR-113, FR-126, BR-21, BR-22, BR-30)', () => {
    it('chặn gửi email đối với yêu cầu không phải nhắc công nợ (vd: TAX_DECLARATION)', async () => {
      prismaMock.approvalRequest.findUnique.mockResolvedValue({
        id: 29,
        approvalType: 'TAX_DECLARATION',
        title: 'Bản nháp Tờ khai thuế GTGT Quý 4/2026 (Mẫu 01/GTGT)',
        content: '{}',
        status: ApprovalStatus.APPROVED,
        emailLogs: [],
      });

      await expect(
        dispatchApprovedEmail(29, { recipient: 'ketoan@example.com' }, 1),
      ).rejects.toThrow(BadRequestException);
      expect(smtpMailerMock.sendMail).not.toHaveBeenCalled();
    });

    it('chặn gửi email khi yêu cầu chưa được phê duyệt (PENDING)', async () => {
      prismaMock.approvalRequest.findUnique.mockResolvedValue({
        id: 30,
        approvalType: 'DEBT_REMINDER',
        title: 'Nhắc nợ',
        content: 'Xin thanh toán',
        status: ApprovalStatus.PENDING,
        emailLogs: [],
      });

      await expect(
        dispatchApprovedEmail(30, {}, 1),
      ).rejects.toThrow(BadRequestException);
      expect(smtpMailerMock.sendMail).not.toHaveBeenCalled();
    });

    it('chặn thay đổi người nhận khi gửi email của yêu cầu đã duyệt', async () => {
      prismaMock.approvalRequest.findUnique.mockResolvedValue({
        id: 31,
        approvalType: 'DEBT_REMINDER',
        title: 'Nhắc nợ',
        content: 'Nội dung đã duyệt',
        status: ApprovalStatus.APPROVED,
        emailLogs: [
          {
            id: 15,
            recipient: 'approved@example.com',
            subject: 'Tiêu đề đã duyệt',
            content: 'Nội dung đã duyệt',
            sendStatus: EmailSendStatus.PENDING,
          },
        ],
      });

      await expect(
        dispatchApprovedEmail(31, { recipient: 'other@example.com' }, 1),
      ).rejects.toThrow(BadRequestException);
      expect(smtpMailerMock.sendMail).not.toHaveBeenCalled();
    });

    it('gửi SMTP thành công -> lưu EmailLog SENT và ghi ActivityLog', async () => {
      const encryptedPassword = emailCrypto.encryptPassword('company1-app-pass');
      prismaMock.approvalRequest.findUnique.mockResolvedValue({
        id: 32,
        companyId: 1,
        approvalType: 'DEBT_REMINDER',
        title: 'Nhắc nợ HĐ-005',
        content: 'Nội dung nhắc nợ',
        status: ApprovalStatus.APPROVED,
        emailLogs: [
          {
            id: 18,
            recipient: 'customer@example.com',
            subject: '[Nhắc thanh toán] HĐ-005',
            content: 'Nội dung nhắc nợ',
            sendStatus: EmailSendStatus.PENDING,
          },
        ],
      });
      prismaMock.emailAccount.findFirst.mockResolvedValueOnce({
        id: 8,
        emailAddress: 'ketoan@minhsoftware.vn',
        smtpHost: 'smtp.gmail.com',
        smtpPort: 587,
        smtpSecure: false,
        encryptedPassword,
      });

      smtpMailerMock.sendMail.mockResolvedValue({ messageId: '<msg-123@smtp>' });
      txMock.emailLog.update.mockResolvedValue({
        id: 18,
        recipient: 'customer@example.com',
        sendStatus: EmailSendStatus.SENT,
      });

      const result = await dispatchApprovedEmail(32, {}, 5);

      expect(smtpMailerMock.sendMail).toHaveBeenCalledWith({
        to: 'customer@example.com',
        subject: '[Nhắc thanh toán] HĐ-005',
        text: 'Nội dung nhắc nợ',
        companyName: 'Công ty TNHH Minh Software',
        smtp: {
          host: 'smtp.gmail.com',
          port: 587,
          secure: false,
          user: 'ketoan@minhsoftware.vn',
          pass: 'company1-app-pass',
          from: 'ketoan@minhsoftware.vn',
        },
      });
      expect(txMock.emailLog.update).toHaveBeenCalledWith({
        where: { id: 18 },
        data: expect.objectContaining({
          sendStatus: EmailSendStatus.SENT,
          errorMessage: null,
        }),
      });
      expect(txMock.activityLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: 'SEND_APPROVED_EMAIL',
          entityType: 'EMAIL_LOG',
          entityId: 18,
          userId: 5,
        }),
      });
      expect(result.messageId).toBe('<msg-123@smtp>');
    });

    it('chặn gửi email (400 BadRequest) khi doanh nghiệp chưa kết nối tài khoản email', async () => {
      prismaMock.approvalRequest.findUnique.mockResolvedValue({
        id: 34,
        companyId: 1,
        approvalType: 'DEBT_REMINDER',
        title: 'Nhắc nợ HĐ-007',
        content: 'Nội dung nhắc nợ',
        status: ApprovalStatus.APPROVED,
        emailLogs: [
          {
            id: 20,
            recipient: 'customer@example.com',
            subject: '[Nhắc thanh toán] HĐ-007',
            content: 'Nội dung nhắc nợ',
            sendStatus: EmailSendStatus.PENDING,
          },
        ],
      });
      prismaMock.emailAccount.findFirst.mockResolvedValueOnce(null);

      await expect(dispatchApprovedEmail(34, {}, 5)).rejects.toThrow(
        EmailAccountNotConnectedException,
      );
      expect(smtpMailerMock.sendMail).not.toHaveBeenCalled();
      expect(txMock.emailLog.update).not.toHaveBeenCalled();
    });

    it('khi SMTP thất bại -> lưu EmailLog FAILED + errorMessage, ghi ActivityLog lỗi và ném BadGatewayException', async () => {
      const encryptedPassword = emailCrypto.encryptPassword('company1-app-pass');
      prismaMock.approvalRequest.findUnique.mockResolvedValue({
        id: 33,
        companyId: 1,
        approvalType: 'DEBT_REMINDER',
        title: 'Nhắc nợ HĐ-006',
        content: 'Nội dung nhắc nợ',
        status: ApprovalStatus.APPROVED,
        emailLogs: [
          {
            id: 19,
            recipient: 'customer@example.com',
            subject: '[Nhắc thanh toán] HĐ-006',
            content: 'Nội dung nhắc nợ',
            sendStatus: EmailSendStatus.PENDING,
          },
        ],
      });
      prismaMock.emailAccount.findFirst.mockResolvedValueOnce({
        id: 8,
        emailAddress: 'ketoan@minhsoftware.vn',
        smtpHost: 'smtp.gmail.com',
        smtpPort: 587,
        smtpSecure: false,
        encryptedPassword,
      });

      smtpMailerMock.sendMail.mockRejectedValue(
        new Error('SMTP authentication failed'),
      );
      txMock.emailLog.update.mockResolvedValue({
        id: 19,
        sendStatus: EmailSendStatus.FAILED,
        errorMessage: 'SMTP authentication failed',
      });

      await expect(dispatchApprovedEmail(33, {}, 5)).rejects.toThrow(
        BadGatewayException,
      );

      expect(txMock.emailLog.update).toHaveBeenCalledWith({
        where: { id: 19 },
        data: expect.objectContaining({
          sendStatus: EmailSendStatus.FAILED,
          errorMessage: 'SMTP authentication failed',
        }),
      });
      expect(txMock.activityLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: 'SEND_EMAIL_FAILED',
          entityType: 'EMAIL_LOG',
          entityId: 19,
          userId: 5,
        }),
      });
    });
  });

  describe('cô lập dữ liệu multi-tenant theo companyId', () => {
    it('findAll và findEmailLogs lọc đúng theo companyId', async () => {
      prismaMock.approvalRequest.findMany.mockResolvedValue([]);
      prismaMock.approvalRequest.count.mockResolvedValue(0);
      prismaMock.emailLog.findMany.mockResolvedValue([]);
      prismaMock.emailLog.count.mockResolvedValue(0);

      await service.findAll({ status: ApprovalStatus.PENDING }, 2);
      expect(prismaMock.approvalRequest.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { companyId: 2, status: ApprovalStatus.PENDING },
        }),
      );
      expect(prismaMock.approvalRequest.count).toHaveBeenLastCalledWith({
        where: { status: ApprovalStatus.PENDING, companyId: 2 },
      });

      await service.findEmailLogs({ sendStatus: EmailSendStatus.SENT }, 2);
      expect(prismaMock.emailLog.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            AND: [
              {
                OR: [
                  { companyId: 2 },
                  { companyId: null, approvalRequest: { companyId: 2 } },
                ],
              },
            ],
            sendStatus: EmailSendStatus.SENT,
          },
        }),
      );

      await service.findEmailLogs(
        { sendStatus: EmailSendStatus.SENT, search: 'partner' },
        2,
      );
      expect(prismaMock.emailLog.findMany).toHaveBeenLastCalledWith(
        expect.objectContaining({
          where: {
            AND: [
              {
                OR: [
                  { companyId: 2 },
                  { companyId: null, approvalRequest: { companyId: 2 } },
                ],
              },
              {
                OR: [
                  { recipient: { contains: 'partner', mode: 'insensitive' } },
                  { subject: { contains: 'partner', mode: 'insensitive' } },
                ],
              },
            ],
            sendStatus: EmailSendStatus.SENT,
          },
        }),
      );
    });

    it('chặn findOne chéo công ty và truyền companyId khi lấy tên công ty gửi SMTP', async () => {
      prismaMock.approvalRequest.findFirst.mockResolvedValueOnce(null);

      await expect(service.findOne(99, 2)).rejects.toThrow(NotFoundException);
      expect(prismaMock.approvalRequest.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 99, companyId: 2 },
        }),
      );

      prismaMock.approvalRequest.findFirst.mockResolvedValueOnce({
        id: 40,
        companyId: 2,
        approvalType: 'DEBT_REMINDER',
        title: 'Nhắc nợ Cty 2',
        content: 'Nội dung',
        status: ApprovalStatus.APPROVED,
        emailLogs: [
          {
            id: 21,
            recipient: 'partner@company2.vn',
            subject: 'Nhắc nợ',
            content: 'Nội dung',
            sendStatus: EmailSendStatus.PENDING,
          },
        ],
      });
      prismaMock.company.findFirst.mockResolvedValueOnce({
        companyName: 'Lan Creative Studio',
      });
      prismaMock.emailAccount.findFirst.mockResolvedValueOnce({
        id: 9,
        emailAddress: 'ketoan@lan.vn',
        smtpHost: 'smtp.gmail.com',
        smtpPort: 587,
        smtpSecure: false,
        encryptedPassword: emailCrypto.encryptPassword('company2-app-pass'),
      });
      smtpMailerMock.sendMail.mockResolvedValueOnce({ messageId: '<ok-2>' });
      txMock.emailLog.update.mockResolvedValueOnce({
        id: 21,
        sendStatus: EmailSendStatus.SENT,
      });

      await dispatchApprovedEmail(40, {}, 7, 2);

      expect(prismaMock.company.findFirst).toHaveBeenCalledWith({
        where: { id: 2 },
      });
      expect(smtpMailerMock.sendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          companyName: 'Lan Creative Studio',
        }),
      );
      expect(txMock.activityLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          companyId: 2,
          action: 'SEND_APPROVED_EMAIL',
        }),
      });
    });

    it('gửi email bằng SMTP theo tài khoản email của công ty và giải mã mật khẩu', async () => {
      const encryptedPassword = emailCrypto.encryptPassword('company2-app-pass');

      prismaMock.approvalRequest.findFirst.mockResolvedValueOnce({
        id: 41,
        companyId: 2,
        approvalType: 'DEBT_REMINDER',
        title: 'Nhắc nợ Cty 2',
        content: 'Nội dung',
        status: ApprovalStatus.APPROVED,
        emailLogs: [
          {
            id: 21,
            recipient: 'partner@company2.vn',
            subject: 'Nhắc nợ',
            content: 'Nội dung',
            sendStatus: EmailSendStatus.PENDING,
          },
        ],
      });
      prismaMock.company.findFirst.mockResolvedValueOnce({
        companyName: 'Lan Creative Studio',
      });
      prismaMock.emailAccount.findFirst.mockResolvedValueOnce({
        id: 9,
        emailAddress: 'ketoan@lan.vn',
        smtpHost: 'smtp.gmail.com',
        smtpPort: 587,
        smtpSecure: false,
        encryptedPassword,
      });
      smtpMailerMock.sendMail.mockResolvedValueOnce({ messageId: '<ok-3>' });
      txMock.emailLog.update.mockResolvedValueOnce({
        id: 21,
        sendStatus: EmailSendStatus.SENT,
      });

      await dispatchApprovedEmail(41, {}, 7, 2);

      expect(smtpMailerMock.sendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          smtp: {
            host: 'smtp.gmail.com',
            port: 587,
            secure: false,
            user: 'ketoan@lan.vn',
            pass: 'company2-app-pass',
            from: 'ketoan@lan.vn',
          },
        }),
      );
      expect(prismaMock.emailAccount.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            companyId: 2,
            connectionStatus: 'CONNECTED',
          }),
        }),
      );
      expect(txMock.emailLog.update).toHaveBeenCalledWith({
        where: { id: 21 },
        data: expect.objectContaining({
          companyId: 2,
          sendStatus: EmailSendStatus.SENT,
        }),
      });
    });

    it('không fallback sang .env khi giải mã mật khẩu SMTP của công ty thất bại (C-05)', async () => {
      prismaMock.approvalRequest.findFirst.mockResolvedValueOnce({
        id: 42,
        companyId: 2,
        approvalType: 'DEBT_REMINDER',
        title: 'Nhắc nợ Cty 2',
        content: 'Nội dung',
        status: ApprovalStatus.APPROVED,
        emailLogs: [
          {
            id: 22,
            recipient: 'partner@company2.vn',
            subject: 'Nhắc nợ',
            content: 'Nội dung',
            sendStatus: EmailSendStatus.PENDING,
          },
        ],
      });
      prismaMock.company.findFirst.mockResolvedValueOnce({
        companyName: 'Lan Creative Studio',
      });
      prismaMock.emailAccount.findFirst.mockResolvedValueOnce({
        id: 9,
        emailAddress: 'ketoan@lan.vn',
        smtpHost: 'smtp.gmail.com',
        smtpPort: 587,
        smtpSecure: false,
        encryptedPassword: 'corrupted-ciphertext',
      });
      txMock.emailLog.update.mockResolvedValueOnce({
        id: 22,
        sendStatus: EmailSendStatus.FAILED,
      });

      await expect(dispatchApprovedEmail(42, {}, 7, 2)).rejects.toThrow(
        BadGatewayException,
      );
      expect(smtpMailerMock.sendMail).not.toHaveBeenCalled();
      expect(txMock.emailLog.update).toHaveBeenCalledWith({
        where: { id: 22 },
        data: expect.objectContaining({
          companyId: 2,
          sendStatus: EmailSendStatus.FAILED,
        }),
      });
    });
  });
});
