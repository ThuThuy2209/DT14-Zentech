import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { EmailConnectionStatus } from '../../common/constants/status.constant.js';
import { EmailCryptoUtil } from './email-crypto.util.js';
import type { SmtpConfigOverride } from './smtp-mailer.service.js';

/**
 * Dịch vụ dùng chung để phân giải cấu hình SMTP gửi email theo doanh nghiệp,
 * đọc từ bảng `email_accounts` (mã hóa mật khẩu dùng chung cho cả IMAP & SMTP).
 */
@Injectable()
export class OutboundSmtpResolverService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly emailCrypto: EmailCryptoUtil,
  ) {}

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
}
