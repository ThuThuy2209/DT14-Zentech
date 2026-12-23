import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { EmailConnectionStatus } from '../../common/constants/status.constant.js';
import { EmailCryptoUtil } from './email-crypto.util.js';
import type { SmtpConfigOverride } from './smtp-mailer.service.js';

export class EmailAccountNotConnectedException extends BadRequestException {
  constructor(
    message = 'Doanh nghiệp chưa kết nối tài khoản email. Vui lòng vào mục Email để kết nối tài khoản trước khi gửi!',
  ) {
    super(message);
  }
}

/**
 * Dịch vụ dùng chung để phân giải cấu hình SMTP gửi email theo doanh nghiệp,
 * đọc bắt buộc từ bảng `email_accounts` (mã hóa mật khẩu dùng chung cho cả IMAP & SMTP).
 */
@Injectable()
export class OutboundSmtpResolverService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly emailCrypto: EmailCryptoUtil,
  ) {}

  /**
   * Lấy cấu hình SMTP gửi email theo doanh nghiệp (đọc bắt buộc từ email_accounts).
   * - Nếu công ty CHƯA kết nối tài khoản email -> ném EmailAccountNotConnectedException (400).
   * - Nếu công ty ĐÃ có tài khoản -> giải mã mật khẩu và trả đủ bộ để gửi.
   */
  async resolveOutboundSmtp(companyId?: number): Promise<SmtpConfigOverride> {
    if (!companyId) {
      throw new EmailAccountNotConnectedException(
        'Không xác định được doanh nghiệp để gửi email. Vui lòng đăng nhập lại!',
      );
    }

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

    if (!account) {
      throw new EmailAccountNotConnectedException();
    }

    // [Bước 2] Giải mã mật khẩu dùng chung của tài khoản email đã kết nối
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
}
