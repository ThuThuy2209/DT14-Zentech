import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { vi } from 'vitest';
import type { PrismaService } from '../../prisma/prisma.service.js';
import type { PurchaseInvoicesService } from '../invoices/purchase-invoices.service.js';
import {
  EmailCategory,
  EmailConnectionStatus,
  EmailSyncStatus,
} from '../../common/constants/status.constant.js';
import { EmailProvider } from './dto/connect-email-account.dto.js';
import { EmailsService } from './emails.service.js';
import type { ImapClientService } from './imap-client.service.js';
import { classifyEmail } from './utils/email-classifier.util.js';
import { EmailCryptoUtil } from '../mailer/email-crypto.util.js';
import * as emailStorageUtil from './utils/email-storage.util.js';

vi.mock('./utils/email-storage.util.js', async (importOriginal) => {
  const actual = await importOriginal<typeof emailStorageUtil>();
  return {
    ...actual,
    saveEmailAttachmentFile: vi.fn(),
    stageAttachmentToDocuments: vi.fn(),
    safeUnlinkFile: vi.fn(),
  };
});

function createConfigMock(
  secret = 'zentech-email-test-secret-key',
  envOverrides: Record<string, string | undefined> = {},
) {
  const values: Record<string, string | undefined> = {
    EMAIL_ENCRYPTION_KEY: secret,
    ...envOverrides,
  };
  return {
    get: vi.fn((key: string) => values[key]),
  } as unknown as ConfigService;
}

function createPrismaMock() {
  const prisma: Record<string, unknown> = {
    emailAccount: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    emailMessage: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      count: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    emailAttachment: {
      findUnique: vi.fn(),
      findMany: vi.fn().mockResolvedValue([]),
    },
    customer: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    document: {
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    purchaseInvoice: {
      findFirst: vi.fn().mockResolvedValue(null),
      findMany: vi.fn().mockResolvedValue([]),
      update: vi.fn(),
    },
    activityLog: {
      create: vi.fn().mockResolvedValue({ id: 1 }),
    },
    $transaction: vi.fn(async (arg: unknown) => {
      if (typeof arg === 'function') {
        return (arg as (tx: unknown) => Promise<unknown>)(prisma);
      }
      if (Array.isArray(arg)) {
        return Promise.all(arg);
      }
      return arg;
    }),
  };

  return prisma as {
    emailAccount: {
      findFirst: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      delete: ReturnType<typeof vi.fn>;
    };
    emailMessage: {
      findMany: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      count: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
    };
    emailAttachment: {
      findUnique: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
    };
    customer: {
      findMany: ReturnType<typeof vi.fn>;
    };
    document: {
      findFirst: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
    };
    purchaseInvoice: {
      findFirst: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
    };
    activityLog: {
      create: ReturnType<typeof vi.fn>;
    };
    $transaction: ReturnType<typeof vi.fn>;
  };
}

describe('EmailCryptoUtil (NFR-03)', () => {
  it('mã hóa và giải mã mật khẩu email dùng chung (IMAP & SMTP), <= 255 ký tự', () => {
    const util = new EmailCryptoUtil(createConfigMock());
    const token = util.encryptPassword('abcd efgh ijkl mnop');

    expect(token.length).toBeLessThanOrEqual(255);
    expect(token).not.toContain('abcd efgh ijkl mnop');

    expect(util.decryptPassword(token)).toBe('abcd efgh ijkl mnop');
  });

  it('ném BadRequestException khi encryptedPassword trống hoặc sai định dạng', () => {
    const util = new EmailCryptoUtil(createConfigMock());

    expect(() => util.decryptPassword(null)).toThrow(BadRequestException);
    expect(() => util.decryptPassword('invalid-token')).toThrow(
      BadRequestException,
    );
  });
});

describe('classifyEmail (FR-15)', () => {
  it('nhận diện INVOICE qua từ khóa tiếng Việt/Anh hoặc file .xml', () => {
    expect(
      classifyEmail({
        subject: 'Gửi Hóa đơn GTGT tháng 12 - Công ty ABC',
        body: 'Vui lòng kiểm tra file đính kèm.',
      }),
    ).toBe(EmailCategory.INVOICE);

    expect(
      classifyEmail({
        subject: 'Tài liệu tháng 12',
        attachmentNames: ['01GTKT0_0000123.xml'],
      }),
    ).toBe(EmailCategory.INVOICE);
  });

  it('nhận diện CONTRACT qua từ khóa hợp đồng/nghiệm thu/báo giá', () => {
    expect(
      classifyEmail({
        subject: 'Biên bản nghiệm thu và phụ lục hợp đồng 2026',
      }),
    ).toBe(EmailCategory.CONTRACT);
  });

  it('nhận diện CUSTOMER khi khớp email khách hàng hoặc từ khóa CSKH', () => {
    const customerEmails = new Set(['khachhang@hoanggia.vn']);

    expect(
      classifyEmail({
        sender: 'Nguyễn Văn A <khachhang@hoanggia.vn>',
        subject: 'Trao đổi tiến độ dự án',
        customerEmails,
      }),
    ).toBe(EmailCategory.CUSTOMER);
  });

  it('mặc định trả về OTHER nếu không khớp tiêu chí nào', () => {
    expect(
      classifyEmail({
        sender: 'newsletter@example.com',
        subject: 'Thông báo nghỉ lễ nội bộ',
        body: 'Chúc mừng năm mới',
      }),
    ).toBe(EmailCategory.OTHER);
  });
});

describe('EmailsService', () => {
  let prismaMock: ReturnType<typeof createPrismaMock>;
  let emailCrypto: EmailCryptoUtil;
  let imapClientMock: {
    testConnection: ReturnType<typeof vi.fn>;
    fetchMessages: ReturnType<typeof vi.fn>;
  };
  let purchaseInvoicesServiceMock: {
    uploadInvoice: ReturnType<typeof vi.fn>;
  };
  let configMock: ConfigService;
  let service: EmailsService;

  beforeEach(() => {
    vi.clearAllMocks();
    prismaMock = createPrismaMock();
    configMock = createConfigMock('zentech-email-test-secret-key');
    emailCrypto = new EmailCryptoUtil(configMock);
    imapClientMock = {
      testConnection: vi.fn(),
      fetchMessages: vi.fn(),
    };
    purchaseInvoicesServiceMock = {
      uploadInvoice: vi.fn(),
    };

    service = new EmailsService(
      prismaMock as unknown as PrismaService,
      emailCrypto,
      imapClientMock as unknown as ImapClientService,
      purchaseInvoicesServiceMock as unknown as PurchaseInvoicesService,
    );
  });

  describe('connectAccount (FR-12, FR-13, BR-30)', () => {
    it('lưu CONNECTED, ẩn encryptedPassword và trả mailboxStats khi IMAP hợp lệ', async () => {
      imapClientMock.testConnection.mockResolvedValue({
        totalMessages: 42,
        unseenMessages: 5,
      });
      prismaMock.emailAccount.findFirst.mockResolvedValue(null);
      prismaMock.emailAccount.create.mockImplementation(
        async ({ data }: { data: Record<string, unknown> }) => ({
          id: 1,
          ...data,
          lastSyncAt: null,
        }),
      );

      const result = await service.connectAccount(
        {
          emailAddress: 'Ketoan@gmail.com',
          provider: EmailProvider.GMAIL,
          password: 'app-password-1234',
        },
        7,
      );

      expect(result.connected).toBe(true);
      expect(result.mailboxStats).toEqual({
        totalMessages: 42,
        unseenMessages: 5,
      });
      expect(result.account.connectionStatus).toBe(
        EmailConnectionStatus.CONNECTED,
      );
      expect(result.account.hasCredentials).toBe(true);
      expect('encryptedPassword' in result.account).toBe(false);
      expect(prismaMock.activityLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            action: 'CONNECT_EMAIL_ACCOUNT',
            userId: 7,
          }),
        }),
      );
    });

    it('lưu chung encryptedPassword và tự điền cả imap_* lẫn smtp_* cho Gmail', async () => {
      imapClientMock.testConnection.mockResolvedValue({
        totalMessages: 0,
        unseenMessages: 0,
      });
      prismaMock.emailAccount.findFirst.mockResolvedValue(null);
      prismaMock.emailAccount.create.mockImplementation(
        async ({ data }: { data: Record<string, unknown> }) => ({
          id: 10,
          ...data,
          lastSyncAt: null,
        }),
      );

      const result = await service.connectAccount(
        {
          emailAddress: 'ketoan@gmail.com',
          provider: EmailProvider.GMAIL,
          password: 'shared-app-password',
        },
        1,
        2,
      );

      expect(prismaMock.emailAccount.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            companyId: 2,
            encryptedPassword: expect.any(String),
            imapHost: 'imap.gmail.com',
            imapPort: 993,
            imapSecure: true,
            smtpHost: 'smtp.gmail.com',
            smtpPort: 587,
            smtpSecure: false,
          }),
        }),
      );
      expect(result.account.hasCredentials).toBe(true);
      expect('encryptedPassword' in result.account).toBe(false);
    });

    it('ghi nhận trạng thái ERROR và không báo thành công giả nếu IMAP lỗi (BR-30)', async () => {
      imapClientMock.testConnection.mockRejectedValue(
        new Error('Invalid credentials'),
      );
      prismaMock.emailAccount.findFirst.mockResolvedValue(null);
      prismaMock.emailAccount.create.mockImplementation(
        async ({ data }: { data: Record<string, unknown> }) => ({
          id: 2,
          ...data,
          lastSyncAt: null,
        }),
      );

      const result = await service.connectAccount({
        emailAddress: 'bad@gmail.com',
        provider: EmailProvider.GMAIL,
        password: 'wrong-password',
      });

      expect(result.connected).toBe(false);
      expect(result.errorMessage).toContain('Invalid credentials');
      expect(result.account.connectionStatus).toBe(EmailConnectionStatus.ERROR);
      expect(prismaMock.activityLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            action: 'CONNECT_EMAIL_FAILED',
          }),
        }),
      );
    });

    it('bắt buộc nhập emailAddress và password khi kết nối mới (không đọc từ .env)', async () => {
      await expect(service.connectAccount({}, 2, 2)).rejects.toThrow(
        BadRequestException,
      );
      await expect(
        service.connectAccount({ emailAddress: 'new@gmail.com' }, 2, 2),
      ).rejects.toThrow(BadRequestException);
      expect(imapClientMock.testConnection).not.toHaveBeenCalled();
    });

    it('bắt buộc nhập password cả khi cập nhật tài khoản đã tồn tại (không tái sử dụng mật khẩu cũ trong DB)', async () => {
      const oldToken = emailCrypto.encryptPassword('saved-old-password');
      prismaMock.emailAccount.findFirst.mockResolvedValue({
        id: 4,
        emailAddress: 'other.box@gmail.com',
        provider: EmailProvider.GMAIL,
        connectionStatus: EmailConnectionStatus.CONNECTED,
        encryptedPassword: oldToken,
        imapHost: 'imap.gmail.com',
        imapPort: 993,
        imapSecure: true,
        smtpHost: 'smtp.gmail.com',
        smtpPort: 587,
        smtpSecure: false,
      });

      await expect(
        service.connectAccount(
          {
            emailAddress: 'other.box@gmail.com',
          },
          2,
          2,
        ),
      ).rejects.toThrow(BadRequestException);
      expect(imapClientMock.testConnection).not.toHaveBeenCalled();
      expect(prismaMock.emailAccount.update).not.toHaveBeenCalled();
    });

    it('cập nhật đúng bản ghi cũ theo emailAddress và mã hóa lại mật khẩu mới khi nhập đủ thông tin', async () => {
      const oldToken = emailCrypto.encryptPassword('saved-old-password');
      prismaMock.emailAccount.findFirst.mockResolvedValueOnce({
        id: 11,
        companyId: 2,
        emailAddress: 'ketoan@lan.vn',
        provider: EmailProvider.GMAIL,
        encryptedPassword: oldToken,
        imapHost: 'imap.gmail.com',
        imapPort: 993,
        imapSecure: true,
        smtpHost: 'smtp.gmail.com',
        smtpPort: 587,
        smtpSecure: false,
      });
      imapClientMock.testConnection.mockResolvedValueOnce({
        totalMessages: 8,
        unseenMessages: 0,
      });
      prismaMock.emailAccount.update.mockImplementationOnce(
        async ({ data }: { data: Record<string, unknown> }) => ({
          id: 11,
          companyId: 2,
          ...data,
          lastSyncAt: null,
        }),
      );

      const result = await service.connectAccount(
        {
          emailAddress: 'ketoan@lan.vn',
          provider: EmailProvider.GMAIL,
          password: 'new-app-password',
        },
        2,
        2,
      );

      expect(imapClientMock.testConnection).toHaveBeenCalledWith({
        emailAddress: 'ketoan@lan.vn',
        host: 'imap.gmail.com',
        port: 993,
        secure: true,
        password: 'new-app-password',
      });
      expect(prismaMock.emailAccount.create).not.toHaveBeenCalled();
      expect(prismaMock.emailAccount.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 11 },
          data: expect.objectContaining({
            encryptedPassword: expect.any(String),
          }),
        }),
      );
      const updatedToken = prismaMock.emailAccount.update.mock.calls[0][0].data
        .encryptedPassword as string;
      expect(emailCrypto.decryptPassword(updatedToken)).toBe('new-app-password');
      expect(result.connected).toBe(true);
    });
  });

  describe('testConnection (AC-05, BR-30)', () => {
    it('cập nhật trạng thái ERROR, ghi ActivityLog và ném BadGatewayException khi mất kết nối', async () => {
      const token = emailCrypto.encryptPassword('secret');
      prismaMock.emailAccount.findUnique.mockResolvedValue({
        id: 5,
        emailAddress: 'ketoan@gmail.com',
        provider: EmailProvider.GMAIL,
        connectionStatus: EmailConnectionStatus.CONNECTED,
        encryptedPassword: token,
        imapHost: 'imap.gmail.com',
        imapPort: 993,
        imapSecure: true,
      });
      imapClientMock.testConnection.mockRejectedValue(new Error('ETIMEDOUT'));

      await expect(service.testConnection(5, 1)).rejects.toThrow(
        BadGatewayException,
      );
      expect(prismaMock.emailAccount.update).toHaveBeenCalledWith({
        where: { id: 5 },
        data: { connectionStatus: EmailConnectionStatus.ERROR },
      });
      expect(prismaMock.activityLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            action: 'TEST_EMAIL_CONNECTION_FAILED',
          }),
        }),
      );
    });
  });

  describe('syncAccount (FR-14, FR-15, AC-06)', () => {
    it('chống trùng lặp externalMessageId, lưu tệp đính kèm, tự phân loại và cập nhật lastSyncAt', async () => {
      const token = emailCrypto.encryptPassword('secret');
      prismaMock.emailAccount.findUnique.mockResolvedValue({
        id: 1,
        emailAddress: 'ketoan@gmail.com',
        encryptedPassword: token,
        imapHost: 'imap.gmail.com',
        imapPort: 993,
        imapSecure: true,
      });
      vi.mocked(emailStorageUtil.saveEmailAttachmentFile).mockReturnValue({
        fileName: '01GTKT0.xml',
        relPath: 'uploads/emails/01GTKT0-mock.xml',
        absPath: '/mock/uploads/emails/01GTKT0-mock.xml',
        fileSize: 128,
      });
      imapClientMock.fetchMessages.mockResolvedValue([
        {
          externalMessageId: '<old-msg@ncc.vn>',
          sender: 'billing@ncc.vn',
          recipient: 'ketoan@gmail.com',
          subject: 'Hóa đơn cũ đã đồng bộ',
          body: 'Nội dung cũ',
          receivedAt: new Date('2026-12-10T02:00:00Z'),
          attachments: [],
        },
        {
          externalMessageId: '<new-inv@ncc.vn>',
          sender: 'billing@ncc.vn',
          recipient: 'ketoan@gmail.com',
          subject: 'Chứng từ điện tử tháng 12',
          body: 'Đính kèm file XML',
          receivedAt: new Date('2026-12-11T03:00:00Z'),
          attachments: [
            {
              fileName: '01GTKT0.xml',
              fileType: 'application/xml',
              content: Buffer.from('<HDon/>'),
            },
          ],
        },
      ]);
      prismaMock.emailMessage.findMany.mockResolvedValue([
        { externalMessageId: '<old-msg@ncc.vn>' },
      ]);
      prismaMock.emailMessage.create.mockImplementation(
        async ({ data }: { data: Record<string, unknown> }) => ({
          id: 101,
          ...data,
          attachments: [],
        }),
      );

      const result = await service.syncAccount(1, { limit: 10 }, 3);

      expect(result.scannedCount).toBe(2);
      expect(result.newlySyncedCount).toBe(1);
      expect(result.skippedExistingCount).toBe(1);
      expect(emailStorageUtil.saveEmailAttachmentFile).toHaveBeenCalledTimes(1);
      expect(prismaMock.emailMessage.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            externalMessageId: '<new-inv@ncc.vn>',
            category: EmailCategory.INVOICE,
            syncStatus: EmailSyncStatus.SYNCED,
          }),
        }),
      );
      expect(prismaMock.emailAccount.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 1 },
          data: expect.objectContaining({
            connectionStatus: EmailConnectionStatus.CONNECTED,
          }),
        }),
      );
    });
  });

  describe('importAttachmentAsInvoice (FR-20)', () => {
    it('từ chối tệp không phải PDF/Ảnh', async () => {
      prismaMock.emailAttachment.findUnique.mockResolvedValue({
        id: 12,
        emailId: 10,
        fileName: 'hopdong.docx',
        fileType:
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        filePath: 'uploads/emails/hopdong.docx',
        emailMessage: { id: 10, category: EmailCategory.CONTRACT },
      });

      await expect(service.importAttachmentAsInvoice(12, 1)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('chuyển tệp PDF sang PurchaseInvoicesService.uploadInvoice và gắn emailMessageId', async () => {
      const stagedMockFile = {
        fieldname: 'file',
        originalname: 'hd-mau-email.pdf',
        encoding: '7bit',
        mimetype: 'application/pdf',
        size: 10,
        destination: '/mock/uploads/documents',
        filename: 'hd-mau-email-staged.pdf',
        path: '/mock/uploads/documents/hd-mau-email-staged.pdf',
      } as unknown as Express.Multer.File;

      vi.mocked(emailStorageUtil.stageAttachmentToDocuments).mockReturnValue(
        stagedMockFile,
      );

      prismaMock.emailAttachment.findUnique.mockResolvedValue({
        id: 15,
        emailId: 22,
        fileName: 'hd-mau-email.pdf',
        fileType: 'application/pdf',
        filePath: 'uploads/emails/hd-mau-email-mock.pdf',
        fileSize: 10,
        emailMessage: { id: 22, category: EmailCategory.OTHER },
      });

      purchaseInvoicesServiceMock.uploadInvoice.mockResolvedValue({
        invoice: { id: 99, invoiceNumber: 'HD-MUA-099' },
        document: {
          id: 88,
          filePath: 'uploads/documents/hd-mau-email-staged.pdf',
        },
        aiExtraction: { status: 'COMPLETED' },
        alerts: [],
      });

      prismaMock.purchaseInvoice.update.mockResolvedValue({
        id: 99,
        emailMessageId: 22,
      });
      prismaMock.document.update.mockResolvedValue({
        id: 88,
        emailMessageId: 22,
      });
      prismaMock.emailMessage.update.mockResolvedValue({
        id: 22,
        category: EmailCategory.INVOICE,
        syncStatus: EmailSyncStatus.PROCESSED,
      });

      const result = await service.importAttachmentAsInvoice(15, 5);

      expect(emailStorageUtil.stageAttachmentToDocuments).toHaveBeenCalledWith(
        'uploads/emails/hd-mau-email-mock.pdf',
        'hd-mau-email.pdf',
        'application/pdf',
      );
      expect(purchaseInvoicesServiceMock.uploadInvoice).toHaveBeenCalledWith(
        stagedMockFile,
        5,
        undefined,
      );
      expect(result.invoice.emailMessageId).toBe(22);
      expect(result.document.emailMessageId).toBe(22);
      expect(prismaMock.emailMessage.update).toHaveBeenCalledWith({
        where: { id: 22 },
        data: {
          category: EmailCategory.INVOICE,
          syncStatus: EmailSyncStatus.PROCESSED,
        },
      });
    });

    it('dọn tệp tạm và ghi ActivityLog lỗi nếu OCR uploadInvoice thất bại', async () => {
      const stagedMockFile = {
        path: '/mock/uploads/documents/hd-loi-staged.png',
      } as unknown as Express.Multer.File;

      vi.mocked(emailStorageUtil.stageAttachmentToDocuments).mockReturnValue(
        stagedMockFile,
      );

      prismaMock.emailAttachment.findUnique.mockResolvedValue({
        id: 16,
        emailId: 23,
        fileName: 'hd-loi.png',
        fileType: 'image/png',
        filePath: 'uploads/emails/hd-loi-mock.png',
        fileSize: 16,
        emailMessage: { id: 23, category: EmailCategory.INVOICE },
      });

      purchaseInvoicesServiceMock.uploadInvoice.mockRejectedValue(
        new Error('AI service timeout'),
      );

      await expect(service.importAttachmentAsInvoice(16, 5)).rejects.toThrow(
        'AI service timeout',
      );
      expect(emailStorageUtil.safeUnlinkFile).toHaveBeenCalledWith(
        '/mock/uploads/documents/hd-loi-staged.png',
      );
      expect(prismaMock.activityLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            action: 'IMPORT_INVOICE_FROM_EMAIL_FAILED',
            entityId: 23,
          }),
        }),
      );
    });

    it('chặn import lặp cùng tệp đính kèm từ cùng email với ConflictException (M-06)', async () => {
      prismaMock.emailAttachment.findUnique.mockResolvedValueOnce({
        id: 17,
        emailId: 24,
        fileName: 'hd-trung.pdf',
        fileType: 'application/pdf',
        filePath: 'uploads/emails/hd-trung.pdf',
        fileSize: 100,
        emailMessage: { id: 24, category: EmailCategory.INVOICE },
      });
      prismaMock.purchaseInvoice.findFirst.mockResolvedValueOnce({
        id: 55,
        invoiceNumber: '000055',
      });

      await expect(service.importAttachmentAsInvoice(17, 5)).rejects.toThrow(
        ConflictException,
      );
      expect(purchaseInvoicesServiceMock.uploadInvoice).not.toHaveBeenCalled();
    });
  });

  describe('getPendingInvoiceAttachments & importPendingInvoiceAttachments', () => {
    it('lọc đúng tệp đính kèm hóa đơn chưa xử lý và loại bỏ tệp đã nhập trước đó', async () => {
      prismaMock.emailAttachment.findMany.mockResolvedValueOnce([
        {
          id: 101,
          emailId: 1,
          fileName: 'hd-001.pdf',
          fileType: 'application/pdf',
          fileSize: 1200,
          emailMessage: {
            id: 1,
            subject: 'Hoa don 001',
            sender: 'ncc1@example.com',
            receivedAt: new Date('2026-12-20T08:00:00Z'),
            category: EmailCategory.INVOICE,
            syncStatus: EmailSyncStatus.SYNCED,
          },
        },
        {
          id: 102,
          emailId: 2,
          fileName: 'hd-002.webp',
          fileType: 'image/webp',
          fileSize: 800,
          emailMessage: {
            id: 2,
            subject: 'Hoa don 002',
            sender: 'ncc2@example.com',
            receivedAt: new Date('2026-12-20T09:00:00Z'),
            category: EmailCategory.INVOICE,
            syncStatus: EmailSyncStatus.SYNCED,
          },
        },
        {
          id: 104,
          emailId: 4,
          fileName: 'hd-004.xml',
          fileType: 'application/xml',
          fileSize: 800,
          emailMessage: {
            id: 4,
            subject: 'Hoa don XML chua ho tro OCR',
            sender: 'ncc4@example.com',
            receivedAt: new Date('2026-12-20T09:30:00Z'),
            category: EmailCategory.INVOICE,
            syncStatus: EmailSyncStatus.SYNCED,
          },
        },
        {
          id: 103,
          emailId: 3,
          fileName: 'hop-dong.docx',
          fileType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          fileSize: 2000,
          emailMessage: {
            id: 3,
            subject: 'Hop dong',
            sender: 'kh@example.com',
            receivedAt: new Date('2026-12-20T10:00:00Z'),
            category: EmailCategory.CONTRACT,
            syncStatus: EmailSyncStatus.SYNCED,
          },
        },
      ]);
      prismaMock.purchaseInvoice.findMany.mockResolvedValueOnce([
        {
          emailMessageId: 1,
          document: { documentName: 'hd-001.pdf' },
        },
      ]);

      const res = await service.getPendingInvoiceAttachments(10);

      expect(res.count).toBe(1);
      expect(res.items[0].id).toBe(102);
      expect(res.items[0].fileName).toBe('hd-002.webp');
    });

    it('không đánh dấu PROCESSED khi email còn tệp hóa đơn hợp lệ chưa nhập', async () => {
      const stagedMockFile = {
        path: '/mock/uploads/documents/hd-a-staged.pdf',
      } as unknown as Express.Multer.File;
      vi.mocked(emailStorageUtil.stageAttachmentToDocuments).mockReturnValue(
        stagedMockFile,
      );
      prismaMock.emailAttachment.findUnique.mockResolvedValueOnce({
        id: 301,
        emailId: 50,
        fileName: 'hd-a.pdf',
        fileType: 'application/pdf',
        filePath: 'uploads/emails/hd-a.pdf',
        fileSize: 100,
        emailMessage: { id: 50, category: EmailCategory.INVOICE },
      });
      prismaMock.emailAttachment.findMany.mockResolvedValueOnce([
        { id: 301, fileName: 'hd-a.pdf' },
        { id: 302, fileName: 'hd-b.png' },
      ]);
      prismaMock.purchaseInvoice.findMany.mockResolvedValueOnce([]);
      purchaseInvoicesServiceMock.uploadInvoice.mockResolvedValueOnce({
        invoice: { id: 201, invoiceNumber: 'HD-201' },
        document: { id: 301 },
        aiExtraction: { status: 'COMPLETED' },
        alerts: [],
      });
      prismaMock.purchaseInvoice.update.mockResolvedValueOnce({
        id: 201,
        emailMessageId: 50,
      });
      prismaMock.document.update.mockResolvedValueOnce({ id: 301 });
      prismaMock.emailMessage.update.mockResolvedValueOnce({ id: 50 });

      await service.importAttachmentAsInvoice(301, 5);

      expect(prismaMock.emailMessage.update).toHaveBeenCalledWith({
        where: { id: 50 },
        data: { category: EmailCategory.INVOICE },
      });
    });

    it('đẩy tuần tự tối đa 10 tệp mỗi lượt và báo đúng số remainingCount', async () => {
      const pendingItems = Array.from({ length: 12 }, (_, i) => ({
        id: 200 + i,
        emailId: 300 + i,
        fileName: `hd-${i + 1}.pdf`,
        fileType: 'application/pdf',
        fileSize: 500,
        subject: `HD ${i + 1}`,
        sender: `ncc${i + 1}@example.com`,
        receivedAt: new Date('2026-12-20T08:00:00Z'),
      }));

      vi.spyOn(service, 'getPendingInvoiceAttachments').mockResolvedValueOnce({
        count: 12,
        items: pendingItems,
      });
      const importSpy = vi
        .spyOn(service, 'importAttachmentAsInvoice')
        .mockImplementation(async (attId: number) => ({
          invoice: { id: attId + 1000, invoiceNumber: `HD-${attId}` } as any,
          document: { id: attId + 2000 } as any,
          aiExtraction: { status: 'COMPLETED' } as any,
          alerts: {} as any,
        }));

      const res = await service.importPendingInvoiceAttachments(5, 10);

      expect(importSpy).toHaveBeenCalledTimes(10);
      expect(res.totalPendingBefore).toBe(12);
      expect(res.processedCount).toBe(10);
      expect(res.failedCount).toBe(0);
      expect(res.remainingCount).toBe(2);
    });

    it('không trừ errors.length khỏi remainingCount khi có tệp OCR lỗi', async () => {
      const pendingItems = Array.from({ length: 3 }, (_, i) => ({
        id: 400 + i,
        emailId: 500 + i,
        fileName: `hd-${i + 1}.pdf`,
        fileType: 'application/pdf',
        fileSize: 500,
        subject: `HD ${i + 1}`,
        sender: `ncc${i + 1}@example.com`,
        receivedAt: new Date('2026-12-20T08:00:00Z'),
      }));

      vi.spyOn(service, 'getPendingInvoiceAttachments').mockResolvedValueOnce({
        count: 3,
        items: pendingItems,
      });
      vi.spyOn(service, 'importAttachmentAsInvoice')
        .mockResolvedValueOnce({
          invoice: { id: 1, invoiceNumber: 'HD-1' } as any,
          document: { id: 1 } as any,
          aiExtraction: { status: 'COMPLETED' } as any,
          alerts: {} as any,
        })
        .mockRejectedValueOnce(new Error('OCR lỗi'))
        .mockResolvedValueOnce({
          invoice: { id: 3, invoiceNumber: 'HD-3' } as any,
          document: { id: 3 } as any,
          aiExtraction: { status: 'COMPLETED' } as any,
          alerts: {} as any,
        });

      const res = await service.importPendingInvoiceAttachments(5, 10);

      expect(res.processedCount).toBe(2);
      expect(res.failedCount).toBe(1);
      expect(res.remainingCount).toBe(1);
    });
  });
});
