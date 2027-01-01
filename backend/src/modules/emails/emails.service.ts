import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import {
  EmailCategory,
  EmailConnectionStatus,
  EmailSyncStatus,
  RecordStatus,
} from '../../common/constants/status.constant.js';
import { getVnDayRange, toVnDate } from '../../common/utils/date-vn.util.js';
import {
  formatEmailCategory,
  formatEmailProvider,
  formatFriendlyEmailError,
} from '../../common/utils/activity-log-format.util.js';
import { PurchaseInvoicesService } from '../invoices/purchase-invoices.service.js';
import {
  ConnectEmailAccountDto,
  EmailProvider,
  PROVIDER_IMAP_DEFAULTS,
  PROVIDER_SMTP_DEFAULTS,
} from './dto/connect-email-account.dto.js';
import {
  FilterEmailMessageDto,
  SyncEmailDto,
  UpdateEmailCategoryDto,
} from './dto/filter-email.dto.js';
import { EmailCryptoUtil } from '../mailer/email-crypto.util.js';
import { classifyEmail } from './utils/email-classifier.util.js';
import {
  resolveEmailAttachmentPath,
  safeUnlinkFile,
  saveEmailAttachmentFile,
  stageAttachmentToDocuments,
} from './utils/email-storage.util.js';
import {
  type FetchedImapMessage,
  ImapClientService,
} from './imap-client.service.js';

// Đồng bộ đúng các định dạng Multer & AI Service hỗ trợ OCR (chưa có parser XML)
const INVOICE_ATTACHMENT_EXTS = new Set([
  '.pdf',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
]);

const SAFE_ACCOUNT_SELECT = {
  id: true,
  emailAddress: true,
  provider: true,
  connectionStatus: true,
  lastSyncAt: true,
} as const;

@Injectable()
export class EmailsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly emailCrypto: EmailCryptoUtil,
    private readonly imapClient: ImapClientService,
    private readonly purchaseInvoicesService: PurchaseInvoicesService,
  ) {}

  /*
   * Hàm ẩn mật khẩu đã mã hóa trước khi trả dữ liệu tài khoản email về FE.
   * FE dựa vào cờ hasCredentials để biết tài khoản đã lưu mật khẩu hay chưa.
   */
  private toSafeAccount<T extends { encryptedPassword?: string | null }>(
    account: T,
  ): Omit<T, 'encryptedPassword'> & {
    hasCredentials: boolean;
  } {
    const { encryptedPassword, ...rest } = account;
    return {
      ...rest,
      hasCredentials: Boolean(encryptedPassword),
    };
  }

  /**
   * Chuẩn hóa toàn bộ thông số kết nối dùng chung 1 tài khoản/mật khẩu cho IMAP (nhận) & SMTP (gửi).
   * Thứ tự ưu tiên cấu hình máy chủ:
   *   1. Dữ liệu người dùng vừa nhập (dto)
   *   2. Mặc định theo nhà cung cấp GMAIL / OUTLOOK (host, port, secure)
   *   3. Cấu hình máy chủ cũ đã lưu trong DB (khi cập nhật cùng emailAddress)
   * Luôn bắt buộc nhập emailAddress và password (App Password) mỗi lần kết nối/cập nhật.
   */
  private async resolveConnectInput(
    dto: Partial<ConnectEmailAccountDto>,
    companyId?: number,
  ) {
    // [Bước 1] Kiểm tra địa chỉ email người dùng nhập vào
    const emailAddress = dto.emailAddress?.trim().toLowerCase() || '';
    if (!emailAddress) {
      throw new BadRequestException(
        'Vui lòng nhập địa chỉ email của doanh nghiệp (emailAddress)!',
      );
    }

    // [Bước 2] Kiểm tra mật khẩu ứng dụng bắt buộc nhập (không lấy lại mật khẩu cũ trong DB hay .env)
    const password = dto.password?.trim() || '';
    if (!password) {
      throw new BadRequestException(
        'Vui lòng nhập mật khẩu ứng dụng email của doanh nghiệp!',
      );
    }

    // [Bước 3] Tìm bản ghi cùng emailAddress trong công ty để cập nhật lại thay vì tạo trùng dòng mới
    const existing = await this.prisma.emailAccount.findFirst({
      where: {
        emailAddress: { equals: emailAddress, mode: 'insensitive' },
        ...(companyId ? { companyId } : {}),
      },
    });

    // [Bước 4] Lấy bộ mặc định IMAP/SMTP theo nhà cung cấp (GMAIL / OUTLOOK; CUSTOM thì tự nhập)
    const provider =
      dto.provider?.trim() || existing?.provider || EmailProvider.GMAIL;
    const imapDefaults = PROVIDER_IMAP_DEFAULTS[provider];
    const smtpDefaults = PROVIDER_SMTP_DEFAULTS[provider];

    // [Bước 5] Chuẩn hóa thông số chiều NHẬN (IMAP): host, port, secure
    const host =
      dto.imapHost?.trim() || imapDefaults?.host || existing?.imapHost;

    if (!host) {
      throw new BadRequestException(
        'Vui lòng nhập địa chỉ máy chủ IMAP (imapHost) khi chọn nhà cung cấp CUSTOM',
      );
    }

    const port = dto.imapPort ?? imapDefaults?.port ?? existing?.imapPort ?? 993;
    const secure =
      dto.imapSecure ??
      imapDefaults?.secure ??
      existing?.imapSecure ??
      port === 993;

    // [Bước 6] Chuẩn hóa thông số chiều GỬI (SMTP): host, port, secure
    // (đăng nhập SMTP dùng chung emailAddress + password đã kiểm tra ở Bước 1 & 2)
    const smtpHost = (
      dto.smtpHost?.trim() ||
      smtpDefaults?.host ||
      existing?.smtpHost ||
      ''
    ).trim();

    const smtpPort = smtpHost
      ? (dto.smtpPort ?? smtpDefaults?.port ?? existing?.smtpPort ?? 587)
      : null;

    const smtpSecure =
      smtpPort != null
        ? (dto.smtpSecure ??
          smtpDefaults?.secure ??
          existing?.smtpSecure ??
          smtpPort === 465)
        : null;

    return {
      existing,
      emailAddress,
      provider,
      host,
      port,
      secure,
      password,
      smtpHost,
      smtpPort,
      smtpSecure,
    };
  }
  /**
   * Kết nối hoặc cập nhật cấu hình tài khoản email doanh nghiệp (dùng chung cho IMAP & SMTP)
   */
  async connectAccount(
    dto: Partial<ConnectEmailAccountDto> = {},
    userId?: number,
    companyId?: number,
  ) {
    // [Bước 1] Chuẩn bị đủ thông số kết nối (input -> defaults -> host/port cũ nếu có)
    const {
      existing,
      emailAddress,
      provider,
      host,
      port,
      secure,
      password,
      smtpHost,
      smtpPort,
      smtpSecure,
    } = await this.resolveConnectInput(dto, companyId);

    // [Bước 2] Mã hóa mật khẩu AES-256-GCM trước khi lưu
    const encryptedPassword = this.emailCrypto.encryptPassword(password);

    // [Bước 3] Thử đăng nhập thật vào máy chủ IMAP để biết trạng thái CONNECTED hay ERROR
    let connected = false;
    let errorMessage: string | null = null;
    let mailboxStats: {
      totalMessages: number;
      unseenMessages: number;
    } | null = null;

    try {
      mailboxStats = await this.imapClient.testConnection({
        emailAddress,
        host,
        port,
        secure,
        password,
      });
      connected = true;
    } catch (error) {
      errorMessage =
        error instanceof Error
          ? error.message
          : 'Không thể kết nối tới máy chủ IMAP';
    }

    const connectionStatus = connected
      ? EmailConnectionStatus.CONNECTED
      : EmailConnectionStatus.ERROR;

    // [Bước 4] Lưu/cập nhật tài khoản vào bảng email_accounts và ghi nhật ký thao tác trong cùng transaction
    const saved = await this.prisma.$transaction(async (tx) => {
      const account = existing
        ? await tx.emailAccount.update({
            where: { id: existing.id },
            data: {
              emailAddress,
              provider,
              connectionStatus,
              encryptedPassword,
              imapHost: host,
              imapPort: port,
              imapSecure: secure,
              smtpHost: smtpHost || null,
              smtpPort: smtpPort ?? null,
              smtpSecure: smtpSecure ?? null,
            },
          })
        : await tx.emailAccount.create({
            data: {
              companyId: companyId ?? null,
              emailAddress,
              provider,
              connectionStatus,
              encryptedPassword,
              imapHost: host,
              imapPort: port,
              imapSecure: secure,
              smtpHost: smtpHost || null,
              smtpPort: smtpPort ?? null,
              smtpSecure: smtpSecure ?? null,
            },
          });

      await tx.activityLog.create({
        data: {
          companyId: companyId ?? null,
          userId: userId ?? null,
          action: connected ? 'CONNECT_EMAIL_ACCOUNT' : 'CONNECT_EMAIL_FAILED',
          entityType: 'EMAIL_ACCOUNT',
          entityId: account.id,
          description: connected
            ? `Kết nối thành công hộp thư ${emailAddress} (${formatEmailProvider(provider)})`
            : `Lưu tài khoản ${emailAddress} nhưng kết nối hộp thư thất bại: ${formatFriendlyEmailError(errorMessage)}`,
        },
      });

      return account;
    });

    return {
      account: this.toSafeAccount(saved),
      connected,
      mailboxStats,
      errorMessage,
    };
  }

  /**
   * Danh sách tài khoản email đã cấu hình (che hoàn toàn thông tin mật khẩu)
   */
  async findAllAccounts(companyId?: number) {
    const accounts = await this.prisma.emailAccount.findMany({
      where: companyId ? { companyId } : {},
      orderBy: { id: 'desc' },
      include: {
        _count: {
          select: { messages: true },
        },
      },
    });

    return accounts.map((acc) => this.toSafeAccount(acc));
  }

  /**
   * Kiểm tra lại trạng thái kết nối IMAP của một tài khoản
   */
  async testConnection(accountId: number, userId?: number, companyId?: number) {
    const account = companyId
      ? await this.prisma.emailAccount.findFirst({
          where: { id: accountId, companyId },
        })
      : await this.prisma.emailAccount.findUnique({
          where: { id: accountId },
        });

    if (!account) {
      throw new NotFoundException(
        `Không tìm thấy tài khoản email ID #${accountId}`,
      );
    }

    if (!account.imapHost) {
      throw new BadRequestException(
        'Tài khoản email chưa có cấu hình máy chủ IMAP (imapHost)',
      );
    }

    const password = this.emailCrypto.decryptPassword(
      account.encryptedPassword,
    );
    const creds = {
      host: account.imapHost,
      port: account.imapPort ?? 993,
      secure: account.imapSecure ?? true,
      password,
    };

    try {
      const mailboxStats = await this.imapClient.testConnection({
        emailAddress: account.emailAddress,
        ...creds,
      });

      const updated = await this.prisma.$transaction(async (tx) => {
        const saved = await tx.emailAccount.update({
          where: { id: accountId },
          data: { connectionStatus: EmailConnectionStatus.CONNECTED },
        });

        await tx.activityLog.create({
          data: {
            companyId: companyId ?? null,
            userId: userId ?? null,
            action: 'TEST_EMAIL_CONNECTION',
            entityType: 'EMAIL_ACCOUNT',
            entityId: accountId,
            description: `Kiểm tra kết nối thành công cho hộp thư ${account.emailAddress}`,
          },
        });

        return saved;
      });

      return {
        account: this.toSafeAccount(updated),
        connected: true,
        mailboxStats,
      };
    } catch (error) {
      const errorMessage =
        error instanceof Error
          ? error.message
          : 'Lỗi không xác định khi kiểm tra kết nối IMAP';

      await this.prisma.$transaction(async (tx) => {
        await tx.emailAccount.update({
          where: { id: accountId },
          data: { connectionStatus: EmailConnectionStatus.ERROR },
        });

        await tx.activityLog.create({
          data: {
            companyId: companyId ?? null,
            userId: userId ?? null,
            action: 'TEST_EMAIL_CONNECTION_FAILED',
            entityType: 'EMAIL_ACCOUNT',
            entityId: accountId,
            description: `Kiểm tra kết nối thất bại cho hộp thư ${account.emailAddress}: ${formatFriendlyEmailError(errorMessage)}`,
          },
        });
      });

      throw new BadGatewayException(
        'Kiểm tra kết nối email thất bại, vui lòng kiểm tra lại cấu hình!',
      );
    }
  }

  /**
   * Ngắt kết nối hộp thư và xóa thông tin xác thực đã lưu
   */
  async disconnectAccount(
    accountId: number,
    userId?: number,
    companyId?: number,
  ) {
    // tìm tài khoản email
    const account = companyId
      ? await this.prisma.emailAccount.findFirst({
          where: { id: accountId, companyId },
        })
      : await this.prisma.emailAccount.findUnique({
          where: { id: accountId },
        });

    if (!account) {
      throw new NotFoundException(
        `Không tìm thấy tài khoản email ID #${accountId}`,
      );
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.emailAccount.update({
        where: { id: accountId },
        data: {
          connectionStatus: EmailConnectionStatus.DISCONNECTED,
          encryptedPassword: null,
        },
      });

      await tx.activityLog.create({
        data: {
          companyId: companyId ?? null,
          userId: userId ?? null,
          action: 'DISCONNECT_EMAIL_ACCOUNT',
          entityType: 'EMAIL_ACCOUNT',
          entityId: accountId,
          description: `Ngắt kết nối hộp thư ${account.emailAddress}`,
        },
      });

      return saved;
    });

    return this.toSafeAccount(updated);
  }

  /**
   * Xóa tài khoản email (chỉ cho phép khi chưa có email đã đồng bộ)
   */
  async removeAccount(accountId: number, userId?: number, companyId?: number) {
    const includeRelations = {
      _count: {
        select: { messages: true },
      },
    };

    const account = companyId
      ? await this.prisma.emailAccount.findFirst({
          where: { id: accountId, companyId },
          include: includeRelations,
        })
      : await this.prisma.emailAccount.findUnique({
          where: { id: accountId },
          include: includeRelations,
        });

    if (!account) {
      throw new NotFoundException(
        `Không tìm thấy tài khoản email ID #${accountId}`,
      );
    }

    if (account._count.messages > 0) {
      throw new BadRequestException(
        'Tài khoản đã có email đồng bộ, không thể xóa. Vui lòng dùng chức năng ngắt kết nối!',
      );
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.emailAccount.delete({ where: { id: accountId } });
      await tx.activityLog.create({
        data: {
          companyId: companyId ?? null,
          userId: userId ?? null,
          action: 'DELETE_EMAIL_ACCOUNT',
          entityType: 'EMAIL_ACCOUNT',
          entityId: accountId,
          description: `Xóa tài khoản email ${account.emailAddress}`,
        },
      });
    });

    return { deletedId: accountId };
  }

  /**
   * Đồng bộ email mới và tệp đính kèm từ hộp thư IMAP
   */
  async syncAccount(
    accountId: number,
    dto: SyncEmailDto,
    userId?: number,
    companyId?: number,
  ) {
    // tài khoản email
    const account = companyId
      ? await this.prisma.emailAccount.findFirst({
          where: { id: accountId, companyId },
        })
      : await this.prisma.emailAccount.findUnique({
          where: { id: accountId },
        });

    if (!account) {
      throw new NotFoundException(
        `Không tìm thấy tài khoản email ID #${accountId}`,
      );
    }
    if (!account.imapHost) {
      throw new BadRequestException(
        'Tài khoản email chưa có cấu hình máy chủ IMAP (imapHost)',
      );
    }

    // giải mã mật khẩu dùng chung
    const password = this.emailCrypto.decryptPassword(
      account.encryptedPassword,
    );
    const creds = {
      host: account.imapHost,
      port: account.imapPort ?? 993,
      secure: account.imapSecure ?? true,
      password,
    };
    // dùng để lọc ngày
    const sinceDate = dto.sinceDate ? toVnDate(dto.sinceDate) : undefined;

    let fetchedMessages: FetchedImapMessage[];
    try {
      // đọc mail mới nhất từ hộp thư
      fetchedMessages = await this.imapClient.fetchMessages(
        {
          emailAddress: account.emailAddress,
          ...creds,
        },
        {
          mailbox: dto.mailbox,
          limit: dto.limit,
          sinceDate,
        },
      );
    } catch (error) {
      const errorMessage =
        error instanceof Error
          ? error.message
          : 'Lỗi không xác định khi đồng bộ hộp thư IMAP';

      await this.prisma.$transaction(async (tx) => {
        await tx.emailAccount.update({
          where: { id: accountId },
          data: { connectionStatus: EmailConnectionStatus.ERROR },
        });

        await tx.activityLog.create({
          data: {
            companyId: companyId ?? null,
            userId: userId ?? null,
            action: 'SYNC_EMAIL_FAILED',
            entityType: 'EMAIL_ACCOUNT',
            entityId: accountId,
            description: `Đồng bộ email thất bại cho hộp thư ${account.emailAddress}: ${formatFriendlyEmailError(errorMessage)}`,
          },
        });
      });

      throw new BadGatewayException(
        'Đồng bộ email thất bại, vui lòng kiểm tra lại cấu hình tài khoản email!',
      );
    }

    // lấy ra danh sách toàn bộ mã ID của các email vừa quét trong hộp thư
    const candidateExternalIds = fetchedMessages.map((msg) =>
      msg.externalMessageId.slice(0, 255),
    );

    const [existingMessages, customers] = await Promise.all([
      // lấy ds các thư tồn tại để lọc trùng
      candidateExternalIds.length > 0
        ? this.prisma.emailMessage.findMany({
            where: {
              emailAccountId: accountId,
              externalMessageId: { in: candidateExternalIds },
            },
            select: { externalMessageId: true },
          })
        : Promise.resolve([]),

      // danh sách khách hàng có email
      this.prisma.customer.findMany({
        where: {
          status: RecordStatus.ACTIVE,
          email: { not: null },
          ...(companyId ? { companyId } : {}),
        },
        select: { email: true },
      }),
    ]);

    // mục đích tạo 1 ds các mã thư đã có sẵn trong database
    const existingIdSet = new Set(
      existingMessages
        .map((m) => m.externalMessageId)
        .filter((v): v is string => Boolean(v)),
    );

    // mục đích tạo 1 ds khách hàng có email đang hoạt động
    const customerEmailSet = new Set(
      customers
        .map((c) => c.email?.trim().toLowerCase())
        .filter((v): v is string => Boolean(v)),
    );

    // lọc bỏ những email từ hộp thư đã có trong database
    const newFetched = fetchedMessages.filter(
      (msg) => !existingIdSet.has(msg.externalMessageId.slice(0, 255)),
    );

    const savedDiskFiles: string[] = []; // ds theo dõi file đã lưu
    // map qua từng email mới k bị trùng
    const preparedMessages = newFetched.map((msg) => {
      // qua từng file đính kèm
      const storedAttachments = msg.attachments.map((att) => {
        // lưu file đính kèm vào server
        const savedFile = saveEmailAttachmentFile(att.fileName, att.content);
        // push từng đường dẫn lưu file vào savedDiskFiles
        savedDiskFiles.push(savedFile.absPath);
        return {
          fileName: savedFile.fileName.slice(0, 255),
          fileType: att.fileType.slice(0, 100),
          filePath: savedFile.relPath,
          fileSize: savedFile.fileSize,
        };
      });

      // phân loại thư vừa nhân thuộc nhóm nào
      const category = classifyEmail({
        sender: msg.sender,
        recipient: msg.recipient,
        subject: msg.subject,
        body: msg.body,
        attachmentNames: storedAttachments.map((a) => a.fileName),
        customerEmails: customerEmailSet, // ds khách hàng email đang hoạt động
      });

      return {
        // mã định danh duy nhất của thư
        externalMessageId: msg.externalMessageId.slice(0, 255),
        sender: msg.sender.slice(0, 255),
        recipient: msg.recipient.slice(0, 255),
        subject: msg.subject.slice(0, 500),
        body: msg.body,
        // thời gian nhận
        receivedAt: msg.receivedAt,
        category,
        attachments: storedAttachments,
      };
    });

    try {
      const syncedAt = new Date();
      const createdMessages = await this.prisma.$transaction(async (tx) => {
        const created = [];
        //lưu toàn bộ email mới vào database
        for (const item of preparedMessages) {
          const savedMsg = await tx.emailMessage.create({
            data: {
              emailAccountId: accountId,
              externalMessageId: item.externalMessageId,
              sender: item.sender,
              recipient: item.recipient,
              subject: item.subject,
              body: item.body,
              receivedAt: item.receivedAt,
              category: item.category,
              syncStatus: EmailSyncStatus.SYNCED,
              ...(item.attachments.length > 0
                ? {
                    attachments: {
                      create: item.attachments,
                    },
                  }
                : {}),
            },
            include: {
              attachments: true,
            },
          });
          created.push(savedMsg);
        }

        await tx.emailAccount.update({
          where: { id: accountId },
          data: {
            connectionStatus: EmailConnectionStatus.CONNECTED,
            lastSyncAt: syncedAt,
          },
        });

        await tx.activityLog.create({
          data: {
            companyId: companyId ?? null,
            userId: userId ?? null,
            action: 'SYNC_EMAILS',
            entityType: 'EMAIL_ACCOUNT',
            entityId: accountId,
            description: `Đồng bộ hộp thư ${account.emailAddress}: quét ${fetchedMessages.length} thư, thêm mới ${created.length} thư`,
          },
        });

        return created;
      });

      return {
        accountId,
        emailAddress: account.emailAddress,
        scannedCount: fetchedMessages.length, // tổng số email đã kéo về
        newlySyncedCount: createdMessages.length, // tổng số email đã đồng bộ
        skippedExistingCount: fetchedMessages.length - createdMessages.length, // số email đã bỏ qua vì đã tồn tại trc dó
        lastSyncAt: syncedAt, // ngày đồng bộ
        items: createdMessages, // dòng email đã tạo
      };
    } catch (error) {
      for (const filePath of savedDiskFiles) {
        safeUnlinkFile(filePath);
      }
      throw error;
    }
  }

  /**
   * Tra cứu danh sách email đã đồng bộ (FR-15, FR-16, FR-19)
   */
  async findAllMessages(query: FilterEmailMessageDto, companyId?: number) {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const where: Prisma.EmailMessageWhereInput = {};
    if (companyId) {
      where.emailAccount = { companyId };
    }

    if (query.emailAccountId) {
      where.emailAccountId = query.emailAccountId;
    }

    if (query.category) {
      where.category = query.category;
    }

    if (query.syncStatus) {
      where.syncStatus = query.syncStatus;
    }

    if (query.hasAttachments === true) {
      where.attachments = { some: {} };
    } else if (query.hasAttachments === false) {
      where.attachments = { none: {} };
    }

    if (query.search?.trim()) {
      const keyword = query.search.trim();
      where.OR = [
        { sender: { contains: keyword, mode: 'insensitive' } },
        { recipient: { contains: keyword, mode: 'insensitive' } },
        { subject: { contains: keyword, mode: 'insensitive' } },
        { body: { contains: keyword, mode: 'insensitive' } },
      ];
    }

    const receivedAtRange = getVnDayRange(query.fromDate, query.toDate);
    if (receivedAtRange) {
      where.receivedAt = receivedAtRange;
    }

    const [items, total] = await Promise.all([
      this.prisma.emailMessage.findMany({
        where,
        include: {
          emailAccount: { select: SAFE_ACCOUNT_SELECT },
          attachments: {
            orderBy: { id: 'asc' },
          },
          _count: {
            select: {
              documents: true,
              purchaseInvoices: true,
            },
          },
        },
        orderBy: [{ receivedAt: 'desc' }, { id: 'desc' }],
        skip,
        take: limit,
      }),
      this.prisma.emailMessage.count({ where }),
    ]);

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * Xem chi tiết nội dung email và tệp đính kèm (FR-16)
   */
  async findOneMessage(id: number, companyId?: number) {
    const includeRelations = {
      emailAccount: { select: SAFE_ACCOUNT_SELECT },
      attachments: {
        orderBy: { id: 'asc' as const },
      },
      documents: {
        select: {
          id: true,
          documentName: true,
          documentType: true,
          filePath: true,
          uploadedAt: true,
        },
      },
      purchaseInvoices: {
        select: {
          id: true,
          invoiceNumber: true,
          supplierName: true,
          totalAmount: true,
          duplicateStatus: true,
          buyerTaxStatus: true,
          paymentStatus: true,
        },
      },
    };

    const message = companyId
      ? await this.prisma.emailMessage.findFirst({
          where: { id, emailAccount: { companyId } },
          include: includeRelations,
        })
      : await this.prisma.emailMessage.findUnique({
          where: { id },
          include: includeRelations,
        });

    if (!message) {
      throw new NotFoundException(`Không tìm thấy email ID #${id}`);
    }

    return message;
  }

  /**
   * Cập nhật lại phân loại của email (FR-15)
   */
  async updateCategory(
    id: number,
    dto: UpdateEmailCategoryDto,
    userId?: number,
    companyId?: number,
  ) {
    const existing = companyId
      ? await this.prisma.emailMessage.findFirst({
          where: { id, emailAccount: { companyId } },
        })
      : await this.prisma.emailMessage.findUnique({
          where: { id },
        });

    if (!existing) {
      throw new NotFoundException(`Không tìm thấy email ID #${id}`);
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.emailMessage.update({
        where: { id },
        data: { category: dto.category },
        include: {
          attachments: true,
        },
      });

      await tx.activityLog.create({
        data: {
          companyId: companyId ?? null,
          userId: userId ?? null,
          action: 'CLASSIFY_EMAIL',
          entityType: 'EMAIL_MESSAGE',
          entityId: id,
          description: `Cập nhật phân loại email "${existing.subject?.trim() || '(Không có tiêu đề)'}" sang ${formatEmailCategory(dto.category)}`,
        },
      });

      return updated;
    });
  }

  /**
   * Lấy đường dẫn an toàn để tải về tệp đính kèm email
   */
  async getAttachmentForDownload(attachmentId: number, companyId?: number) {
    const attachment = companyId
      ? await this.prisma.emailAttachment.findFirst({
          where: {
            id: attachmentId,
            emailMessage: { emailAccount: { companyId } },
          },
        })
      : await this.prisma.emailAttachment.findUnique({
          where: { id: attachmentId },
        });

    if (!attachment) {
      throw new NotFoundException(
        `Không tìm thấy tệp đính kèm email ID #${attachmentId}`,
      );
    }

    const absPath = resolveEmailAttachmentPath(attachment.filePath);
    if (!fs.existsSync(absPath)) {
      throw new NotFoundException(
        `Tệp đính kèm "${attachment.fileName}" không còn tồn tại trên hệ thống`,
      );
    }

    return {
      absPath,
      fileName: attachment.fileName,
    };
  }

  /**
   * Lưu tệp đính kèm email vào kho Tài liệu (documents) gắn liên kết emailMessageId (FR-17, FR-18)
   */
  async saveAttachmentAsDocument(
    attachmentId: number,
    userId?: number,
    companyId?: number,
  ) {
    const attachment = companyId
      ? await this.prisma.emailAttachment.findFirst({
          where: {
            id: attachmentId,
            emailMessage: { emailAccount: { companyId } },
          },
          include: {
            emailMessage: true,
          },
        })
      : await this.prisma.emailAttachment.findUnique({
          where: { id: attachmentId },
          include: {
            emailMessage: true,
          },
        });

    if (!attachment) {
      throw new NotFoundException(
        `Không tìm thấy tệp đính kèm email ID #${attachmentId}`,
      );
    }

    const absPath = resolveEmailAttachmentPath(attachment.filePath);
    if (!fs.existsSync(absPath)) {
      throw new NotFoundException(
        `Tệp vật lý "${attachment.fileName}" không còn tồn tại trên đĩa`,
      );
    }

    const existingDoc = await this.prisma.document.findFirst({
      where: {
        emailMessageId: attachment.emailId,
        filePath: attachment.filePath,
        ...(companyId ? { companyId } : {}),
      },
    });

    if (existingDoc) {
      return {
        ...existingDoc,
        fileSize:
          existingDoc.fileSize !== null ? Number(existingDoc.fileSize) : null,
      };
    }

    const documentType =
      attachment.emailMessage.category === EmailCategory.CONTRACT
        ? 'CONTRACT'
        : attachment.emailMessage.category === EmailCategory.INVOICE
          ? 'PURCHASE_INVOICE'
          : 'EMAIL_ATTACHMENT';

    return this.prisma.$transaction(async (tx) => {
      const created = await tx.document.create({
        data: {
          companyId: companyId ?? null,
          documentName: attachment.fileName,
          filePath: attachment.filePath,
          fileType: attachment.fileType,
          fileSize:
            attachment.fileSize !== null ? BigInt(attachment.fileSize) : null,
          documentType,
          uploadedBy: userId ?? null,
          emailMessageId: attachment.emailId,
        },
      });

      await tx.activityLog.create({
        data: {
          companyId: companyId ?? null,
          userId: userId ?? null,
          action: 'ARCHIVE_EMAIL_ATTACHMENT',
          entityType: 'DOCUMENT',
          entityId: created.id,
          description: `Lưu tệp đính kèm "${attachment.fileName}" từ email "${attachment.emailMessage?.subject?.trim() || '(Không có tiêu đề)'}" vào kho tài liệu`,
        },
      });

      return {
        ...created,
        fileSize: created.fileSize !== null ? Number(created.fileSize) : null,
      };
    });
  }

  /**
   * Đẩy tệp đính kèm hóa đơn từ email sang quy trình OCR hóa đơn đầu vào
   * Tái sử dụng trọn vẹn PurchaseInvoicesService.uploadInvoice và gắn emailMessageId liên kết.
   */
  async importAttachmentAsInvoice(
    attachmentId: number,
    userId?: number,
    companyId?: number,
  ) {
    const attachment = companyId
      ? await this.prisma.emailAttachment.findFirst({
          where: {
            id: attachmentId,
            emailMessage: { emailAccount: { companyId } },
          },
          include: {
            emailMessage: true,
          },
        })
      : await this.prisma.emailAttachment.findUnique({
          where: { id: attachmentId },
          include: {
            emailMessage: true,
          },
        });

    if (!attachment) {
      throw new NotFoundException(
        `Không tìm thấy tệp đính kèm email ID #${attachmentId}`,
      );
    }

    // kt loại file
    const ext = path.extname(attachment.fileName).toLowerCase();
    if (!INVOICE_ATTACHMENT_EXTS.has(ext)) {
      throw new BadRequestException(
        `Chỉ hỗ trợ trích xuất OCR hóa đơn cho tệp PDF/Ảnh (.pdf, .png, .jpg, .jpeg, .webp). Tệp hiện tại: "${ext || 'không xác định'}"`,
      );
    }

    // Chặn import lặp cùng 1 tệp đính kèm từ cùng email (kể cả hóa đơn đã REJECTED)
    const alreadyImported = await this.prisma.purchaseInvoice.findFirst({
      where: {
        emailMessageId: attachment.emailId,
        document: { documentName: attachment.fileName },
        ...(companyId ? { companyId } : {}),
      },
      select: { id: true, invoiceNumber: true },
    });
    if (alreadyImported) {
      throw new ConflictException(
        `Tệp "${attachment.fileName}" từ email #${attachment.emailId} đã được nhập thành hóa đơn mua vào #${alreadyImported.id}${alreadyImported.invoiceNumber ? ` (${alreadyImported.invoiceNumber})` : ''}!`,
      );
    }

    // tệp đính kèm được coppy sang uploads/documents/
    const stagedFile = stageAttachmentToDocuments(
      attachment.filePath,
      attachment.fileName,
      attachment.fileType,
    );

    try {
      // gọi ai bóc tách hóa đơn
      const uploadResult = await this.purchaseInvoicesService.uploadInvoice(
        stagedFile,
        userId,
        companyId,
      );

      // Chỉ đánh dấu email là PROCESSED khi mọi tệp hóa đơn hợp lệ trong email đã được nhập
      const [siblingAttachments, importedInvoices] = await Promise.all([
        this.prisma.emailAttachment.findMany({
          where: { emailId: attachment.emailId },
          select: { id: true, fileName: true },
        }),
        this.prisma.purchaseInvoice.findMany({
          where: {
            emailMessageId: attachment.emailId,
            ...(companyId ? { companyId } : {}),
          },
          select: {
            document: { select: { documentName: true } },
          },
        }),
      ]);
      const importedFileNames = new Set(
        importedInvoices
          .map((inv) => inv.document?.documentName)
          .filter((name): name is string => Boolean(name)),
      );
      importedFileNames.add(attachment.fileName);

      const hasOtherPendingAttachment = siblingAttachments.some(
        (att) =>
          att.id !== attachment.id &&
          INVOICE_ATTACHMENT_EXTS.has(
            path.extname(att.fileName).toLowerCase(),
          ) &&
          !importedFileNames.has(att.fileName),
      );

      // cập nhật hóa đơn, tài liệu đính kèm
      const [linkedInvoice] = await this.prisma.$transaction([
        this.prisma.purchaseInvoice.update({
          where: { id: uploadResult.invoice.id },
          data: { emailMessageId: attachment.emailId },
        }),
        this.prisma.document.update({
          where: { id: uploadResult.document.id },
          data: { emailMessageId: attachment.emailId },
        }),
        this.prisma.emailMessage.update({
          where: { id: attachment.emailId },
          data: {
            category: EmailCategory.INVOICE,
            ...(hasOtherPendingAttachment
              ? {}
              : { syncStatus: EmailSyncStatus.PROCESSED }),
          },
        }),
        this.prisma.activityLog.create({
          data: {
            companyId: companyId ?? null,
            userId: userId ?? null,
            action: 'IMPORT_INVOICE_FROM_EMAIL',
            entityType: 'PURCHASE_INVOICE',
            entityId: uploadResult.invoice.id,
            description: `Tiếp nhận hóa đơn ${uploadResult.invoice.invoiceNumber || '(Chưa có số HĐ)'} từ tệp "${attachment.fileName}" trong email "${attachment.emailMessage?.subject?.trim() || '(Không có tiêu đề)'}"`,
          },
        }),
      ]);

      return {
        ...uploadResult,
        invoice: {
          ...uploadResult.invoice,
          emailMessageId: linkedInvoice.emailMessageId,
        },
        document: {
          ...uploadResult.document,
          emailMessageId: attachment.emailId,
        },
      };
    } catch (error) {
      safeUnlinkFile(stagedFile.path);

      const errorMessage =
        error instanceof Error
          ? error.message
          : 'Lỗi không xác định khi xử lý hóa đơn từ email';

      await this.prisma.activityLog.create({
        data: {
          companyId: companyId ?? null,
          userId: userId ?? null,
          action: 'IMPORT_INVOICE_FROM_EMAIL_FAILED',
          entityType: 'EMAIL_MESSAGE',
          entityId: attachment.emailId,
          description: `Chuyển tệp đính kèm "${attachment.fileName}" sang hóa đơn mua vào thất bại: ${formatFriendlyEmailError(errorMessage)}`,
        },
      });

      throw error;
    }
  }

  /**
   * Liệt kê các tệp đính kèm hóa đơn từ Email chưa được đẩy sang OCR
   */
  async getPendingInvoiceAttachments(companyId?: number) {
    const candidates = await this.prisma.emailAttachment.findMany({
      where: {
        emailMessage: {
          syncStatus: { not: EmailSyncStatus.PROCESSED },
          ...(companyId ? { emailAccount: { companyId } } : {}),
        },
      },
      include: {
        emailMessage: {
          select: {
            id: true,
            subject: true,
            sender: true,
            receivedAt: true,
            category: true,
            syncStatus: true,
          },
        },
      },
      orderBy: { id: 'asc' },
    });

    const validExtCandidates = candidates.filter((att) =>
      INVOICE_ATTACHMENT_EXTS.has(path.extname(att.fileName).toLowerCase()),
    );

    if (validExtCandidates.length === 0) {
      return { count: 0, items: [] };
    }

    const emailIds = Array.from(
      new Set(validExtCandidates.map((att) => att.emailId)),
    );
    const existingInvoices = await this.prisma.purchaseInvoice.findMany({
      where: {
        emailMessageId: { in: emailIds },
        ...(companyId ? { companyId } : {}),
      },
      select: {
        emailMessageId: true,
        document: { select: { documentName: true } },
      },
    });

    const importedKeys = new Set(
      existingInvoices.map(
        (inv) => `${inv.emailMessageId}:${inv.document?.documentName ?? ''}`,
      ),
    );

    const items = validExtCandidates
      .filter((att) => !importedKeys.has(`${att.emailId}:${att.fileName}`))
      .map((att) => ({
        id: att.id,
        emailId: att.emailId,
        fileName: att.fileName,
        fileType: att.fileType,
        fileSize: att.fileSize,
        subject: att.emailMessage.subject,
        sender: att.emailMessage.sender,
        receivedAt: att.emailMessage.receivedAt,
      }));

    return { count: items.length, items };
  }

  /**
   * Đẩy tuần tự các tệp đính kèm hóa đơn chưa xử lý từ Email sang OCR (tránh tràn RAM)
   */
  async importPendingInvoiceAttachments(
    userId?: number,
    companyId?: number,
    limit = 10,
  ) {
    const safeLimit = Math.min(10, Math.max(1, Number(limit) || 10));
    const pending = await this.getPendingInvoiceAttachments(companyId);
    const batch = pending.items.slice(0, safeLimit);

    const results: Array<{
      attachmentId: number;
      fileName: string;
      invoiceId: number;
      invoiceNumber?: string | null;
    }> = [];
    const errors: Array<{
      attachmentId: number;
      fileName: string;
      message: string;
    }> = [];

    for (const att of batch) {
      try {
        const res = await this.importAttachmentAsInvoice(
          att.id,
          userId,
          companyId,
        );
        results.push({
          attachmentId: att.id,
          fileName: att.fileName,
          invoiceId: res.invoice.id,
          invoiceNumber: res.invoice.invoiceNumber,
        });
      } catch (error) {
        errors.push({
          attachmentId: att.id,
          fileName: att.fileName,
          message:
            error instanceof Error
              ? error.message
              : 'Lỗi không xác định khi bóc tách tệp từ email',
        });
      }
    }

    // Các tệp lỗi vẫn còn trong danh sách chờ xử lý lại nên không trừ errors.length
    const remainingCount = Math.max(0, pending.count - results.length);

    return {
      totalPendingBefore: pending.count,
      processedCount: results.length,
      failedCount: errors.length,
      remainingCount,
      items: results,
      errors,
    };
  }
}
