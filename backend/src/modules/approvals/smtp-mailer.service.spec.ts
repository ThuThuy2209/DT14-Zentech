import type { ConfigService } from '@nestjs/config';
import { SmtpMailerService } from './smtp-mailer.service.js';

describe('SmtpMailerService.renderStandardHtml', () => {
  const service = new SmtpMailerService({} as ConfigService);

  it('điền đúng tên công ty, tiêu đề và giữ nguyên xuống dòng vào templates/standard-email.html', () => {
    const html = service.renderStandardHtml({
      subject: '[Nhắc thanh toán] HĐ-001',
      text: 'Kính gửi Quý khách,\n\nDòng 1\nDòng 2',
      companyName: 'Công ty TNHH ABC',
    });

    expect(html).toContain('Công ty TNHH ABC');
    expect(html).toContain('[Nhắc thanh toán] HĐ-001');
    expect(html).toContain(
      '<p style="margin: 0 0 14px 0;">Kính gửi Quý khách,</p>',
    );
    expect(html).toContain(
      '<p style="margin: 0 0 14px 0;">Dòng 1<br />Dòng 2</p>',
    );
  });

  it('escape ký tự HTML đặc biệt để chống XSS', () => {
    const html = service.renderStandardHtml({
      subject: '<b>Test</b>',
      text: '<script>alert("x")</script>',
      companyName: 'A & B',
    });

    expect(html).toContain('&lt;b&gt;Test&lt;/b&gt;');
    expect(html).toContain('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;');
    expect(html).toContain('A &amp; B');
  });
});

describe('SmtpMailerService all-or-nothing tenant SMTP override (C-05)', () => {
  it('từ chối cấu hình SMTP công ty bị thiếu trường thay vì trộn với .env hệ thống', async () => {
    const configWithEnv = {
      get: (key: string) => {
        const map: Record<string, string> = {
          SMTP_HOST: 'smtp.system.local',
          SMTP_PORT: '587',
          MAIL_USER: 'system@opc.local',
          MAIL_PASSWORD: 'system-secret-pass',
        };
        return map[key];
      },
    } as unknown as ConfigService;

    const service = new SmtpMailerService(configWithEnv);

    await expect(
      service.sendMail({
        to: 'customer@example.com',
        subject: 'Test',
        text: 'Body',
        smtp: {
          host: 'smtp.company-b.vn',
          user: 'ketoan@company-b.vn',
          pass: undefined,
        },
      }),
    ).rejects.toThrow('Cấu hình SMTP riêng của doanh nghiệp chưa đầy đủ');
  });
});
