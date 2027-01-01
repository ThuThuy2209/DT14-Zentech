import { BadGatewayException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { getPrimaryCompanyInfo } from '../../common/utils/company-info.util.js';
import { EmailSendStatus } from '../../common/constants/status.constant.js';
import { formatFriendlyEmailError } from '../../common/utils/activity-log-format.util.js';
import { SmtpMailerService } from './smtp-mailer.service.js';
import {
  EmailAccountNotConnectedException,
  OutboundSmtpResolverService,
} from './outbound-smtp.resolver.service.js';

export interface DispatchApprovalEmailInput {
  companyId?: number;
  userId?: number;
  approvalId: number;
  existingEmailLogId?: number;
  recipient: string;
  subject: string;
  content: string;
  sentAction: string;
  sentDescription: string;
  failedDescription: string;
  badGatewayMessage?: string;
}

/**
 * Dùng cho approval
 * - Phân giải SMTP của doanh nghiệp và gửi qua SmtpMailerService
 * - Ghi nhận kết quả SENT / FAILED vào email_logs & activity_logs
 */
@Injectable()
export class EmailDispatchService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly smtpMailerService: SmtpMailerService,
    private readonly outboundSmtpResolver: OutboundSmtpResolverService,
  ) {}

  async sendApprovalEmail(input: DispatchApprovalEmailInput) {
    const company = await getPrimaryCompanyInfo(this.prisma, input.companyId);

    try {
      // lấy thông số host port,..
      const smtp = await this.outboundSmtpResolver.resolveOutboundSmtp(
        input.companyId,
      );

      // gửi mail
      const sendResult = await this.smtpMailerService.sendMail({
        to: input.recipient,
        subject: input.subject,
        text: input.content,
        companyName: company.companyName,
        smtp,
      });

      // ngày gửi
      const sentAt = new Date();

      const savedLog = await this.prisma.$transaction(async (tx) => {
        // cập nhật trạng thái của email (email_logs)
        const emailLog = await this.persistEmailLog(tx, input, {
          sentAt,
          sendStatus: EmailSendStatus.SENT,
          errorMessage: null,
        });

        // tạo nhật ký hoạt động
        await tx.activityLog.create({
          data: {
            companyId: input.companyId ?? null,
            userId: input.userId || null,
            action: input.sentAction,
            entityType: 'EMAIL_LOG',
            entityId: emailLog.id,
            description: input.sentDescription,
          },
        });

        return emailLog;
      });

      return {
        approvalId: input.approvalId,
        emailLog: savedLog,
        messageId: sendResult.messageId,
      };
    } catch (error) {
      if (error instanceof EmailAccountNotConnectedException) {
        throw error;
      }

      const errorMessage =
        error instanceof Error
          ? error.message
          : 'Lỗi không xác định khi gửi email qua SMTP';

      const failedAt = new Date();
      await this.prisma.$transaction(async (tx) => {
        const failedLog = await this.persistEmailLog(tx, input, {
          sentAt: failedAt,
          sendStatus: EmailSendStatus.FAILED,
          errorMessage,
        });

        await tx.activityLog.create({
          data: {
            companyId: input.companyId ?? null,
            userId: input.userId || null,
            action: 'SEND_EMAIL_FAILED',
            entityType: 'EMAIL_LOG',
            entityId: failedLog.id,
            description: `${input.failedDescription}: ${formatFriendlyEmailError(errorMessage)}`,
          },
        });
      });

      throw new BadGatewayException(
        input.badGatewayMessage ??
          'Gửi email thất bại, vui lòng kiểm tra lại cấu hình email hoặc kết nối mạng!',
      );
    }
  }

  private persistEmailLog(
    tx: Pick<PrismaService, 'emailLog'>,
    input: DispatchApprovalEmailInput,
    result: {
      sentAt: Date;
      sendStatus: (typeof EmailSendStatus)[keyof typeof EmailSendStatus];
      errorMessage: string | null;
    },
  ) {
    // dữ liệu bảng email_log lấy từ thông tin truyền vào
    const data = {
      companyId: input.companyId ?? null,
      recipient: input.recipient,
      subject: input.subject,
      content: input.content,
      sentAt: result.sentAt,
      sendStatus: result.sendStatus,
      errorMessage: result.errorMessage,
    };

    // trạng thái email(email_log) có tồn tại thì cập nhật
    if (input.existingEmailLogId) {
      return tx.emailLog.update({
        where: { id: input.existingEmailLogId },
        data,
      });
    }

    // k có thì tạo mới
    return tx.emailLog.create({
      data: {
        ...data,
        approvalId: input.approvalId,
      },
    });
  }
}
