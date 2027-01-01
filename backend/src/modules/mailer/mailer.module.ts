import { Module } from '@nestjs/common';
import { SmtpMailerService } from './smtp-mailer.service.js';
import { EmailCryptoUtil } from './email-crypto.util.js';
import { OutboundSmtpResolverService } from './outbound-smtp.resolver.service.js';
import { EmailDispatchService } from './email-dispatch.service.js';

/**
 * Module dùng chung cho dịch vụ gửi email đi (SMTP):
 * - SmtpMailerService: gửi email thực tế qua nodemailer.
 * - EmailCryptoUtil: mã hóa/giải mã mật khẩu email (dùng chung cho IMAP & SMTP).
 * - OutboundSmtpResolverService: phân giải cấu hình SMTP theo doanh nghiệp.
 * - EmailDispatchService: gửi email gắn với approval_requests và ghi email_logs / activity_logs.
 */
@Module({
  providers: [
    SmtpMailerService,
    EmailCryptoUtil,
    OutboundSmtpResolverService,
    EmailDispatchService,
  ],
  exports: [
    SmtpMailerService,
    EmailCryptoUtil,
    OutboundSmtpResolverService,
    EmailDispatchService,
  ],
})
export class MailerModule {}
