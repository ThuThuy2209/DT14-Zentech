import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import {
  ApprovalStatus,
  EmailConnectionStatus,
  EmailSendStatus,
  LegalPeriodStatus,
} from '../../common/constants/status.constant.js';
import {
  getTodayVnDate,
  getVnDayRange,
} from '../../common/utils/date-vn.util.js';
import { getPrimaryCompanyInfo } from '../../common/utils/company-info.util.js';
import { FilterApprovalDto } from './dto/filter-approval.dto.js';
import { FilterEmailLogDto } from './dto/filter-email-log.dto.js';
import { UpdateApprovalDto } from './dto/update-approval.dto.js';
import { RejectApprovalDto } from './dto/reject-approval.dto.js';
import { SendApprovalEmailDto } from './dto/send-approval-email.dto.js';
import {
  SmtpMailerService,
  type SmtpConfigOverride,
} from './smtp-mailer.service.js';
import { EmailCryptoUtil } from '../emails/utils/email-crypto.util.js';

// yêu cầu phê duyệt cần thêm thông tin sau
const APPROVAL_DETAIL_INCLUDE = {
  reviewer: {
    select: {
      id: true,
      username: true,
      fullName: true,
    },
  },
  emailLogs: {
    orderBy: { id: 'desc' as const },
  },
};

@Injectable()
export class ApprovalsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly smtpMailerService: SmtpMailerService,
    private readonly emailCrypto: EmailCryptoUtil,
  ) {}

  /**
   * Helper tìm yêu cầu phê duyệt có kiểm tra phạm vi công ty (multi-tenant).
   */
  private async findApprovalByScope(
    client: Pick<PrismaService, 'approvalRequest'>,
    id: number,
    companyId?: number,
  ) {
    return companyId
      ? client.approvalRequest.findFirst({ where: { id, companyId } })
      : client.approvalRequest.findUnique({ where: { id } });
  }

  private async findApprovalWithDetail(id: number, companyId?: number) {
    return companyId
      ? this.prisma.approvalRequest.findFirst({
          where: { id, companyId },
          include: APPROVAL_DETAIL_INCLUDE,
        })
      : this.prisma.approvalRequest.findUnique({
          where: { id },
          include: APPROVAL_DETAIL_INCLUDE,
        });
  }

  /**
   * Danh sách yêu cầu phê duyệt kèm tổng số đang chờ duyệt
   */
  async findAll(query: FilterApprovalDto, companyId?: number) {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const where: Prisma.ApprovalRequestWhereInput = companyId
      ? { companyId }
      : {};

    if (query.status) {
      where.status = query.status;
    }

    if (query.approvalType?.trim()) {
      where.approvalType = {
        equals: query.approvalType.trim(),
        mode: 'insensitive',
      };
    }

    if (query.search?.trim()) {
      const keyword = query.search.trim();
      where.OR = [
        { title: { contains: keyword, mode: 'insensitive' } },
        { content: { contains: keyword, mode: 'insensitive' } },
      ];
    }

    const [items, total, pendingCount] = await Promise.all([
      this.prisma.approvalRequest.findMany({
        where,
        include: APPROVAL_DETAIL_INCLUDE,
        orderBy: { id: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.approvalRequest.count({ where }),
      this.prisma.approvalRequest.count({
        where: {
          status: ApprovalStatus.PENDING,
          ...(companyId ? { companyId } : {}),
        },
      }),
    ]);

    return {
      items,
      total,
      pendingCount,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * Tra cứu nhật ký gửi email
   */
  async findEmailLogs(query: FilterEmailLogDto, companyId?: number) {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const andConditions: Prisma.EmailLogWhereInput[] = [];
    if (companyId) {
      andConditions.push({
        OR: [
          { companyId },
          { companyId: null, approvalRequest: { companyId } },
        ],
      });
    }

    if (query.search?.trim()) {
      const keyword = query.search.trim();
      andConditions.push({
        OR: [
          { recipient: { contains: keyword, mode: 'insensitive' } }, // người nhận
          { subject: { contains: keyword, mode: 'insensitive' } }, // chủ đề
        ],
      });
    }

    const where: Prisma.EmailLogWhereInput =
      andConditions.length > 0 ? { AND: andConditions } : {};

    if (query.sendStatus) {
      where.sendStatus = query.sendStatus;
    }

    if (query.approvalId) {
      where.approvalId = query.approvalId;
    }

    // khoản ngày theo múi giờ vn
    const sentAtRange = getVnDayRange(query.fromDate, query.toDate);
    if (sentAtRange) {
      where.sentAt = sentAtRange;
    }

    // nhật ký gửi email, tổng số email
    const [items, total] = await Promise.all([
      this.prisma.emailLog.findMany({
        where,
        include: {
          approvalRequest: {
            select: {
              id: true,
              approvalType: true,
              title: true,
              status: true,
            },
          },
        },
        orderBy: { id: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.emailLog.count({ where }),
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
   * Xem chi tiết một yêu cầu phê duyệt kèm người duyệt và lịch sử email
   */
  async findOne(id: number, companyId?: number) {
    const approval = await this.findApprovalWithDetail(id, companyId);

    if (!approval) {
      throw new NotFoundException(`Không tìm thấy yêu cầu phê duyệt ID #${id}`);
    }

    return approval;
  }

  /**
   * Chỉnh sửa bản nháp trước khi duyệt hoặc sửa lại sau khi đã duyệt.
   * Nếu thay đổi nội dung/tiêu đề/người nhận sau khi đã APPROVED thì hủy hiệu lực duyệt cũ, chuyển về PENDING.
   */
  async update(
    id: number,
    dto: UpdateApprovalDto,
    userId?: number,
    companyId?: number,
  ) {
    // 1. Kiểm tra điều kiện được phép sửa
    // - Tìm bản ghi trong phạm vi công ty
    const existing = await this.findApprovalWithDetail(id, companyId);

    if (!existing) {
      throw new NotFoundException(`Không tìm thấy yêu cầu phê duyệt ID #${id}`);
    }

    const resolvedCompanyId = companyId ?? existing.companyId ?? undefined;

    // - Chặn nếu đã bị từ chối
    if (existing.status === ApprovalStatus.REJECTED) {
      throw new BadRequestException(
        'Yêu cầu phê duyệt đã bị từ chối, không thể chỉnh sửa. Vui lòng tạo bản nháp mới!',
      );
    }

    // - Chặn nếu đã gửi email
    const hasSentEmail = existing.emailLogs.some(
      (log) => log.sendStatus === EmailSendStatus.SENT,
    );
    if (hasSentEmail) {
      throw new BadRequestException(
        'Yêu cầu phê duyệt này đã gửi email thành công, không thể chỉnh sửa lại nội dung!',
      );
    }

    // 2. Làm sạch và kiểm tra tính hợp lệ của dữ liệu gửi lên
    // - Cắt khoảng trắng
    // tiêu đề
    const nextTitle = dto.title !== undefined ? dto.title.trim() : undefined;
    // nội dung
    const nextContent =
      dto.content !== undefined ? dto.content.trim() : undefined;
    // người nhận (gửi email)
    const nextRecipient =
      dto.recipient !== undefined ? dto.recipient.trim() : undefined;
    // tiêu đề (gửi email)
    const nextSubject =
      dto.subject !== undefined ? dto.subject.trim() : undefined;

    // - Chặn request rỗng
    if (
      nextTitle === undefined &&
      nextContent === undefined &&
      nextRecipient === undefined &&
      nextSubject === undefined
    ) {
      throw new BadRequestException(
        'Vui lòng cung cấp ít nhất một trường cần cập nhật',
      );
    }

    if (nextTitle !== undefined && !nextTitle) {
      throw new BadRequestException('Tiêu đề không được để trống');
    }
    if (nextContent !== undefined && !nextContent) {
      throw new BadRequestException('Nội dung không được để trống');
    }
    if (nextRecipient !== undefined && !nextRecipient) {
      throw new BadRequestException('Email người nhận không được để trống');
    }
    if (nextSubject !== undefined && !nextSubject) {
      throw new BadRequestException('Tiêu đề email không được để trống');
    }

    // Kiểm tra JSON (nếu là tờ khai thuế)
    if (
      existing.approvalType === 'TAX_DECLARATION' &&
      nextContent !== undefined
    ) {
      try {
        // chuyển json -> object javascript
        JSON.parse(nextContent);
      } catch {
        throw new BadRequestException(
          'Nội dung bản nháp tờ khai thuế phải đúng định dạng JSON hợp lệ',
        );
      }
    }

    // - Chặn thiếu email người nhận
    const latestEmailLog = existing.emailLogs[0];
    // chưa có bản ghi email cũ
    // có tiêu đề gửi email
    // nhưng k có email người nhận
    if (!latestEmailLog && nextSubject !== undefined && !nextRecipient) {
      throw new BadRequestException(
        'Vui lòng cung cấp email người nhận (recipient) khi thiết lập tiêu đề email mới',
      );
    }

    // 3. Phát hiện thay đổi và xử lý "Thu hồi phê duyệt"
    // tiêu đề khác tiêu đề cũ
    const titleChanged =
      nextTitle !== undefined && nextTitle !== existing.title;

    // nd khác nội dung cũ
    const contentChanged =
      nextContent !== undefined && nextContent !== (existing.content ?? '');

    // người nhận(email) khác người nhận cũ
    const recipientChanged =
      nextRecipient !== undefined &&
      nextRecipient !== (latestEmailLog?.recipient ?? '');

    // tiêu đề gửi email khác cũ
    const subjectChanged =
      nextSubject !== undefined &&
      nextSubject !== (latestEmailLog?.subject ?? '');

    // có 1 trong 4 cái thay đổi -> true
    const hasActualChange =
      titleChanged || contentChanged || recipientChanged || subjectChanged;

    // Thu hồi phê duyệt (approvalRevoked)
    // approvalRevoked: phê duyệt bị thu hồi (true) -> ApprovalStatus.PENDING
    const approvalRevoked =
      existing.status === ApprovalStatus.APPROVED && hasActualChange;

    const updatedApproval = await this.prisma.$transaction(async (tx) => {
      await tx.approvalRequest.update({
        where: { id },
        data: {
          ...(nextTitle !== undefined ? { title: nextTitle } : {}),
          ...(nextContent !== undefined ? { content: nextContent } : {}),
          ...(approvalRevoked
            ? {
                status: ApprovalStatus.PENDING,
                reviewedBy: null,
                reviewedAt: null,
                rejectionReason: null,
              }
            : {}),
        },
      });

      // nếu có bản ghi email cũ -> trạng thái thành pending
      if (latestEmailLog) {
        if (recipientChanged || subjectChanged || contentChanged) {
          await tx.emailLog.update({
            where: { id: latestEmailLog.id },
            data: {
              ...(nextRecipient !== undefined
                ? { recipient: nextRecipient }
                : {}),
              ...(nextSubject !== undefined ? { subject: nextSubject } : {}),
              ...(nextContent !== undefined ? { content: nextContent } : {}),
              ...(latestEmailLog.sendStatus === EmailSendStatus.FAILED
                ? {
                    sendStatus: EmailSendStatus.PENDING,
                    errorMessage: null,
                  }
                : {}),
            },
          });
        }
      }
      // nếu k có email cũ mà có người nhận email -> tạo
      else if (nextRecipient) {
        await tx.emailLog.create({
          data: {
            companyId: resolvedCompanyId ?? null,
            approvalId: id,
            recipient: nextRecipient,
            subject: nextSubject ?? nextTitle ?? existing.title,
            content: nextContent ?? existing.content ?? '',
            sendStatus: EmailSendStatus.PENDING,
          },
        });
      }

      if (hasActualChange) {
        await tx.activityLog.create({
          data: {
            companyId: resolvedCompanyId ?? null,
            userId: userId || null,
            action: approvalRevoked
              ? 'REVOKE_APPROVAL_ON_EDIT'
              : 'UPDATE_APPROVAL_DRAFT',
            entityType: 'APPROVAL_REQUEST',
            entityId: id,
            description: approvalRevoked
              ? `Chỉnh sửa yêu cầu phê duyệt #${id} sau khi đã duyệt; đã hủy hiệu lực duyệt cũ và chuyển về PENDING để duyệt lại`
              : `Cập nhật bản nháp yêu cầu phê duyệt #${id} (${nextTitle ?? existing.title})`,
          },
        });
      }

      return tx.approvalRequest.findUnique({
        where: { id },
        include: APPROVAL_DETAIL_INCLUDE,
      });
    });

    return {
      approval: updatedApproval,
      approvalRevoked, // true/ flase
    };
  }

  /**
   * Phê duyệt nội dung chờ duyệt
   */
  async approve(id: number, userId?: number, companyId?: number) {
    // 1. kiểm tra điều kiện hợp lệ
    return this.prisma.$transaction(async (tx) => {
      const existing = await this.findApprovalByScope(tx, id, companyId);
      if (!existing) {
        throw new NotFoundException(
          `Không tìm thấy yêu cầu phê duyệt ID #${id}`,
        );
      }

      const resolvedCompanyId = companyId ?? existing.companyId ?? undefined;

      if (existing.status === ApprovalStatus.APPROVED) {
        throw new BadRequestException(
          'Yêu cầu phê duyệt này đã được phê duyệt trước đó',
        );
      }

      if (existing.status === ApprovalStatus.REJECTED) {
        throw new BadRequestException(
          'Yêu cầu phê duyệt này đã bị từ chối, không thể phê duyệt lại',
        );
      }

      // 2 cập nhật trạng thái phê duyệt
      const updated = await tx.approvalRequest.updateMany({
        where: {
          id,
          status: ApprovalStatus.PENDING,
          ...(companyId ? { companyId } : {}),
        },
        data: {
          status: ApprovalStatus.APPROVED,
          reviewedBy: userId || null,
          reviewedAt: new Date(),
          rejectionReason: null,
        },
      });

      if (updated.count === 0) {
        throw new BadRequestException(
          'Trạng thái yêu cầu phê duyệt đã thay đổi, vui lòng tải lại',
        );
      }

      // Đồng bộ giấy tờ liên quan
      // nếu yc phê duyệt này là tờ khai báo thuế
      // thì cập nhật phê duyệt kéo theo -> kỳ pháp lý
      if (existing.approvalType === 'TAX_DECLARATION' && existing.referenceId) {
        await tx.legalObligationPeriod.updateMany({
          where: {
            id: existing.referenceId,
            ...(resolvedCompanyId
              ? { obligation: { companyId: resolvedCompanyId } }
              : {}),
          },
          data: {
            status: LegalPeriodStatus.COMPLETED,
            completedDate: getTodayVnDate(),
            note: `Đã hoàn thành nộp tờ khai thuế (Duyệt bản nháp ID #${id})`,
          },
        });
      }

      await tx.activityLog.create({
        data: {
          companyId: resolvedCompanyId ?? null,
          userId: userId || null,
          action: 'APPROVE_REQUEST',
          entityType: 'APPROVAL_REQUEST',
          entityId: id,
          description: `Chủ doanh nghiệp đã phê duyệt yêu cầu #${id} (${existing.title})`,
        },
      });

      return tx.approvalRequest.findUnique({
        where: { id },
        include: APPROVAL_DETAIL_INCLUDE,
      });
    });
  }

  /**
   * Từ chối yêu cầu phê duyệt kèm lý do bắt buộc (FR-110, RULE11)
   */
  async reject(
    id: number,
    dto: RejectApprovalDto,
    userId?: number,
    companyId?: number,
  ) {
    // 1. Kiểm tra lý do từ chối (Bắt buộc)
    const reason = dto.rejectionReason.trim();
    if (!reason) {
      throw new BadRequestException('Vui lòng nhập lý do từ chối phê duyệt');
    }

    // 2. kiểm tra điều kiện hợp lệ
    return this.prisma.$transaction(async (tx) => {
      const existing = await this.findApprovalByScope(tx, id, companyId);
      if (!existing) {
        throw new NotFoundException(
          `Không tìm thấy yêu cầu phê duyệt ID #${id}`,
        );
      }

      const resolvedCompanyId = companyId ?? existing.companyId ?? undefined;

      if (existing.status === ApprovalStatus.APPROVED) {
        throw new BadRequestException(
          'Yêu cầu phê duyệt này đã được phê duyệt, không thể từ chối',
        );
      }

      if (existing.status === ApprovalStatus.REJECTED) {
        throw new BadRequestException(
          'Yêu cầu phê duyệt này đã bị từ chối trước đó',
        );
      }

      const updated = await tx.approvalRequest.updateMany({
        where: {
          id,
          status: ApprovalStatus.PENDING,
          ...(companyId ? { companyId } : {}),
        },
        data: {
          status: ApprovalStatus.REJECTED,
          reviewedBy: userId || null,
          reviewedAt: new Date(),
          rejectionReason: reason,
        },
      });

      if (updated.count === 0) {
        throw new BadRequestException(
          'Trạng thái yêu cầu phê duyệt đã thay đổi, vui lòng tải lại',
        );
      }

      await tx.activityLog.create({
        data: {
          companyId: resolvedCompanyId ?? null,
          userId: userId || null,
          action: 'REJECT_REQUEST',
          entityType: 'APPROVAL_REQUEST',
          entityId: id,
          description: `Từ chối yêu cầu phê duyệt #${id} (${existing.title}). Lý do: ${reason}`,
        },
      });

      return tx.approvalRequest.findUnique({
        where: { id },
        include: APPROVAL_DETAIL_INCLUDE,
      });
    });
  }

  /**
   * Lấy cấu hình SMTP gửi email riêng theo doanh nghiệp (đọc từ email_accounts).
   * - Nếu công ty CHƯA cấu hình tài khoản email -> trả undefined để dùng mail mặc định trong .env (hỗ trợ demo).
   * - Nếu công ty ĐÃ có tài khoản -> giải mã mật khẩu và trả đủ bộ để gửi (lỗi giải mã sẽ ném thẳng, không lùi về .env).
   */
  async resolveOutboundSmtp(
    companyId?: number,
  ): Promise<SmtpConfigOverride | undefined> {
    if (!companyId) return undefined;

    // [Bước 1] Tìm tài khoản email đầu tiên còn hoạt động có cấu hình gửi SMTP của đúng công ty
    const account = await this.prisma.emailAccount.findFirst({
      where: {
        companyId,
        connectionStatus: { not: EmailConnectionStatus.DISCONNECTED },
        OR: [
          { smtpHost: { not: null } },
          { encryptedPassword: { not: null } },
        ],
      },
      orderBy: { id: 'asc' },
    });

    if (!account) return undefined;

    // [Bước 2] Giải mã mật khẩu dùng chung (không nuốt lỗi để tránh âm thầm gửi bằng .env hệ thống)
    const pass = account.encryptedPassword
      ? this.emailCrypto.decryptPassword(account.encryptedPassword)
      : undefined;

    // [Bước 3] Trả về cấu hình SMTP đầy đủ dùng chính emailAddress của công ty làm người gửi
    return {
      host: account.smtpHost ?? undefined,
      port: account.smtpPort ?? undefined,
      secure: account.smtpSecure ?? undefined,
      user: account.emailAddress,
      pass,
      from: account.emailAddress,
    };
  }

  /**
   * Gửi email qua SMTP cho yêu cầu ĐÃ ĐƯỢC PHÊ DUYỆT và ghi kết quả vào email_logs + activity_logs
   */
  async sendApprovedEmail(
    id: number,
    dto: SendApprovalEmailDto,
    userId?: number,
    companyId?: number,
  ) {
    const approval = await this.findApprovalWithDetail(id, companyId);

    if (!approval) {
      throw new NotFoundException(`Không tìm thấy yêu cầu phê duyệt ID #${id}`);
    }

    const resolvedCompanyId = companyId ?? approval.companyId ?? undefined;

    // Bắt buộc phải ở trạng thái APPROVED mới được gửi
    if (approval.status !== ApprovalStatus.APPROVED) {
      throw new BadRequestException(
        'Chỉ được phép gửi email khi yêu cầu phê duyệt đang ở trạng thái APPROVED (đã duyệt và còn hiệu lực)',
      );
    }

    // kt nếu đã có email gửi
    const alreadySent = approval.emailLogs.some(
      (log) => log.sendStatus === EmailSendStatus.SENT,
    );
    if (alreadySent) {
      throw new BadRequestException(
        'Email của yêu cầu phê duyệt này đã được gửi thành công trước đó',
      );
    }

    const latestEmailLog = approval.emailLogs[0];
    const requestedRecipient = dto.recipient?.trim();
    const requestedSubject = dto.subject?.trim();

    // Không cho phép đổi người nhận / tiêu đề ngay lúc gửi để tránh lách bước duyệt
    if (latestEmailLog) {
      if (
        requestedRecipient &&
        requestedRecipient !== latestEmailLog.recipient
      ) {
        throw new BadRequestException(
          'Không thể thay đổi email người nhận khi gửi. Vui lòng chỉnh sửa bản nháp và phê duyệt lại!',
        );
      }
      const approvedSubject = latestEmailLog.subject?.trim() || approval.title;
      if (requestedSubject && requestedSubject !== approvedSubject) {
        throw new BadRequestException(
          'Không thể thay đổi tiêu đề email khi gửi. Vui lòng chỉnh sửa bản nháp và phê duyệt lại!',
        );
      }
    }

    const recipient =
      latestEmailLog?.recipient?.trim() || requestedRecipient || '';
    const subject =
      latestEmailLog?.subject?.trim() || requestedSubject || approval.title;
    const content =
      latestEmailLog?.content?.trim() || approval.content?.trim() || '';

    if (!recipient) {
      throw new BadRequestException(
        'Thiếu địa chỉ email người nhận (recipient)',
      );
    }

    if (!content) {
      throw new BadRequestException('Nội dung email không được để trống');
    }

    const company = await getPrimaryCompanyInfo(
      this.prisma,
      resolvedCompanyId,
    );

    // cấu hình SMTP theo doanh nghiệp (all-or-nothing nếu công ty đã khai báo SMTP)
    try {
      const smtp = await this.resolveOutboundSmtp(resolvedCompanyId);

      // gửi mail
      const sendResult = await this.smtpMailerService.sendMail({
        to: recipient,
        subject,
        text: content,
        companyName: company.companyName,
        ...(smtp ? { smtp } : {}),
      });

      const sentAt = new Date();
      const savedLog = await this.prisma.$transaction(async (tx) => {
        // nếu có email cũ, cập nhật lại trạng thái gửi
        const emailLog = latestEmailLog
          ? await tx.emailLog.update({
              where: { id: latestEmailLog.id },
              data: {
                companyId: resolvedCompanyId ?? null,
                recipient,
                subject,
                content,
                sentAt,
                sendStatus: EmailSendStatus.SENT,
                errorMessage: null,
              },
            }) // k có tạo mới
          : await tx.emailLog.create({
              data: {
                companyId: resolvedCompanyId ?? null,
                approvalId: id,
                recipient,
                subject,
                content,
                sentAt,
                sendStatus: EmailSendStatus.SENT,
              },
            });

        await tx.activityLog.create({
          data: {
            companyId: resolvedCompanyId ?? null,
            userId: userId || null,
            action: 'SEND_APPROVED_EMAIL',
            entityType: 'EMAIL_LOG',
            entityId: emailLog.id,
            description: `Gửi email thành công tới ${recipient} cho yêu cầu phê duyệt #${id} (Tiêu đề: ${subject})`,
          },
        });

        return emailLog;
      });

      return {
        approvalId: id,
        emailLog: savedLog,
        messageId: sendResult.messageId,
      };
    } catch (error) {
      // phần catch này bắt lỗi vd k gửi sai mk smtp, rớt mạng,..
      const errorMessage =
        error instanceof Error
          ? error.message
          : 'Lỗi không xác định khi gửi email qua SMTP';

      const failedAt = new Date();

      await this.prisma.$transaction(async (tx) => {
        // nếu có email cũ cập nhật trạng thái gửi failed
        const failedLog = latestEmailLog
          ? await tx.emailLog.update({
              where: { id: latestEmailLog.id },
              data: {
                companyId: resolvedCompanyId ?? null,
                recipient,
                subject,
                content,
                sentAt: failedAt,
                sendStatus: EmailSendStatus.FAILED,
                errorMessage,
              },
            }) // k có tạo mới
          : await tx.emailLog.create({
              data: {
                companyId: resolvedCompanyId ?? null,
                approvalId: id,
                recipient,
                subject,
                content,
                sentAt: failedAt,
                sendStatus: EmailSendStatus.FAILED,
                errorMessage,
              },
            });

        // Ghi log lỗi tích hợp dịch vụ gửi email
        await tx.activityLog.create({
          data: {
            companyId: resolvedCompanyId ?? null,
            userId: userId || null,
            action: 'SEND_EMAIL_FAILED',
            entityType: 'EMAIL_LOG',
            entityId: failedLog.id,
            description: `Gửi email thất bại tới ${recipient} cho yêu cầu phê duyệt #${id}: ${errorMessage}`,
          },
        });
      });

      // Không báo thành công giả khi kết nối hoặc gửi email lỗi
      throw new BadGatewayException(`Gửi email thất bại: ${errorMessage}`);
    }
  }
}
