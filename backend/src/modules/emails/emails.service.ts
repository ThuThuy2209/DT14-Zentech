import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import {
  EmailCategory,
  EmailConnectionStatus,
  EmailSyncStatus,
  RecordStatus,
} from '../../common/constants/status.constant.js';
import { getVnDayRange, toVnDate } from '../../common/utils/date-vn.util.js';
import { PurchaseInvoicesService } from '../invoices/purchase-invoices.service.js';
import {
  ConnectEmailAccountDto,
  EmailProvider,
  PROVIDER_IMAP_DEFAULTS,
} from './dto/connect-email-account.dto.js';
import {
  FilterEmailMessageDto,
  SyncEmailDto,
  UpdateEmailCategoryDto,
} from './dto/filter-email.dto.js';
import { EmailCryptoUtil } from './utils/email-crypto.util.js';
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

const INVOICE_ATTACHMENT_EXTS = new Set(['.pdf', '.png', '.jpg', '.jpeg']);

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
    private readonly configService: ConfigService,
  ) {}

  /*
   * hàm lọc bỏ thông tin mật khẩu
   */
  private toSafeAccount<T extends { credentialReference?: string | null }>(
    account: T,
  ): Omit<T, 'credentialReference'> & { hasCredentials: boolean } {
    const { credentialReference, ...rest } = account;
    return {
      ...rest,
      hasCredentials: Boolean(credentialReference),
    };
  }

  private safeDecryptExisting(credentialReference?: string | null) {
    if (!credentialReference) return null;
    try {
      return this.emailCrypto.decryptCredentials(credentialReference);
    } catch {
      return null;
    }
  }

  /**
   ** Chuẩn hóa thông số kết nối IMAP
   ** lấy thông số host, port, provider, email, password,..
   ** (ưu tiên từ input mới -> DB cũ -> cấu hình .env)
   */
  private async resolveConnectInput(
    dto: ConnectEmailAccountDto,
    companyId?: number,
  ) {
    // lấy địa chỉ email từ env
    const envEmail = (
      this.configService.get<string>('IMAP_USER')?.trim() ||
      this.configService.get<string>('SMTP_USER')?.trim() ||
      ''
    ).toLowerCase();

    // lấy mật khẩu từ env
    const envPass =
      this.configService.get<string>('IMAP_PASS')?.trim() ||
      this.configService.get<string>('SMTP_PASS')?.trim() ||
      '';

    // email của người dùng nhập vào
    const explicitEmail = dto.emailAddress?.trim().toLowerCase();
    const emailAddress = explicitEmail || envEmail;
    if (!emailAddress) {
      throw new BadRequestException(
        'Vui lòng nhập emailAddress hoặc cấu hình sẵn IMAP_USER / SMTP_USER trong file .env',
      );
    }

    // kt tk email tồn tại
    // tìm tài khoản email đã lưu = email người dùng nhập vào
    const existing = await this.prisma.emailAccount.findFirst({
      where: {
        emailAddress: { equals: emailAddress, mode: 'insensitive' },
        ...(companyId ? { companyId } : {}),
      },
    });

    // giải mã gmail tồn tại bằng mk mã hóa -> nhận lại mk đã giải mã
    const existingCreds = this.safeDecryptExisting(
      existing?.credentialReference,
    );

    // mk người dùng nhập tay -> lấy mk này
    // người dùng k nhập email lấy passord từ env hoặc password từ acc đã tồn tại
    // người dùng nhập email -> lấy mk đã giải mã ở trên từ email tồn tại ở database
    // email nhập vào giống email trong env thì lấy mk ở env
    const password =
      dto.password?.trim() ||
      (!explicitEmail ? envPass || existingCreds?.password : undefined) ||
      existingCreds?.password ||
      (emailAddress === envEmail ? envPass : '');

    if (!password) {
      throw new BadRequestException(
        'Vui lòng nhập mật khẩu ứng dụng IMAP hoặc cấu hình sẵn IMAP_PASS / SMTP_PASS trong file .env',
      );
    }

    const provider =
      dto.provider?.trim() || existing?.provider || EmailProvider.GMAIL;
    const defaults = PROVIDER_IMAP_DEFAULTS[provider];
    const host = dto.imapHost?.trim() || defaults?.host || existingCreds?.host;

    if (!host) {
      throw new BadRequestException(
        'Vui lòng nhập địa chỉ máy chủ IMAP (imapHost) khi chọn nhà cung cấp CUSTOM',
      );
    }

    const port = dto.imapPort ?? defaults?.port ?? existingCreds?.port ?? 993;
    const secure =
      dto.imapSecure ??
      defaults?.secure ??
      existingCreds?.secure ??
      port === 993;

    return {
      existing,
      emailAddress,
      provider,
      host,
      port,
      secure,
      password,
    };
  }

  /**
   * Kết nối hoặc cập nhật cấu hình tài khoản email doanh nghiệp qua IMAP
   */
  async connectAccount(
    dto: ConnectEmailAccountDto = {},
    userId?: number,
    companyId?: number,
  ) {
    // 1. Chuẩn bị thông số (input -> DB cũ -> .env)
    const { existing, emailAddress, provider, host, port, secure, password } =
      await this.resolveConnectInput(dto, companyId);

    // thông tin đăng nhập đã được mã hóa
    const encryptedCreds = this.emailCrypto.encryptCredentials({
      host,
      port,
      secure,
      password,
    });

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

    // email tồn tại cập nhật lại, chưa có tạo mới
    // địa chỉ email, nhà cung cấp, trạng thái kết nối, mk mã hóa
    const saved = await this.prisma.$transaction(async (tx) => {
      const account = existing
        ? await tx.emailAccount.update({
            where: { id: existing.id },
            data: {
              emailAddress,
              provider,
              connectionStatus,
              credentialReference: encryptedCreds,
            },
          })
        : await tx.emailAccount.create({
            data: {
              companyId: companyId ?? null,
              emailAddress,
              provider,
              connectionStatus,
              credentialReference: encryptedCreds,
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
            ? `Kết nối thành công hộp thư ${emailAddress} (${provider})`
            : `Lưu tài khoản ${emailAddress} nhưng kết nối IMAP thất bại: ${errorMessage}`,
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

    const creds = this.emailCrypto.decryptCredentials(
      account.credentialReference,
    );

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
            description: `Kiểm tra kết nối IMAP thành công cho hộp thư ${account.emailAddress}`,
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
            description: `Kiểm tra kết nối IMAP thất bại (${account.emailAddress}): ${errorMessage}`,
          },
        });
      });

      throw new BadGatewayException(
        `Kiểm tra kết nối email thất bại: ${errorMessage}`,
      );
    }
  }

  /**
   * Ngắt kết nối hộp thư và xóa thông tin xác thực đã lưu
   */
  async disconnectAccount(accountId: number, userId?: number, companyId?: number) {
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
          credentialReference: null,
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
    // giải mã mk
    const creds = this.emailCrypto.decryptCredentials(
      account.credentialReference,
    );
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
            description: `Đồng bộ email thất bại (${account.emailAddress}): ${errorMessage}`,
          },
        });
      });

      throw new BadGatewayException(`Đồng bộ email thất bại: ${errorMessage}`);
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
          description: `Cập nhật phân loại email #${id} (${existing.subject ?? ''}) sang ${dto.category}`,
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
          description: `Lưu tệp đính kèm "${attachment.fileName}" từ email #${attachment.emailId} vào kho tài liệu`,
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
        `Chỉ hỗ trợ trích xuất OCR hóa đơn cho tệp PDF/Ảnh (.pdf, .png, .jpg, .jpeg). Tệp hiện tại: "${ext || 'không xác định'}"`,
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
            syncStatus: EmailSyncStatus.PROCESSED,
          },
        }),
        this.prisma.activityLog.create({
          data: {
            companyId: companyId ?? null,
            userId: userId ?? null,
            action: 'IMPORT_INVOICE_FROM_EMAIL',
            entityType: 'PURCHASE_INVOICE',
            entityId: uploadResult.invoice.id,
            description: `Tiếp nhận hóa đơn ${uploadResult.invoice.invoiceNumber ?? `#${uploadResult.invoice.id}`} từ email #${attachment.emailId} (${attachment.fileName})`,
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
          description: `Chuyển tệp đính kèm "${attachment.fileName}" sang hóa đơn mua vào thất bại: ${errorMessage}`,
        },
      });

      throw error;
    }
  }
}
