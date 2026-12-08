import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport } from 'nodemailer';

export interface SendMailPayload {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface SendMailResult {
  messageId: string | null;
}

@Injectable()
export class SmtpMailerService {
  constructor(private readonly configService: ConfigService) {}

  private getSmtpConfig() {
    const host = this.configService.get<string>('SMTP_HOST')?.trim();
    const rawPort = this.configService.get<string>('SMTP_PORT')?.trim();
    const rawSecure = this.configService.get<string>('SMTP_SECURE')?.trim();
    const user = this.configService.get<string>('SMTP_USER')?.trim();
    const pass = this.configService.get<string>('SMTP_PASS')?.trim();
    const from = this.configService.get<string>('SMTP_FROM')?.trim() || user;

    if (!host || !user || !pass) {
      throw new Error(
        'Chưa cấu hình đầy đủ thông tin máy chủ SMTP (SMTP_HOST, SMTP_USER, SMTP_PASS)',
      );
    }

    const port = rawPort ? Number(rawPort) : 587;
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw new Error(`Cổng SMTP_PORT không hợp lệ: "${rawPort}"`);
    }

    const secure =
      rawSecure !== undefined && rawSecure !== ''
        ? rawSecure.toLowerCase() === 'true'
        : port === 465;

    return {
      host,
      port,
      secure,
      user,
      pass,
      from: from!,
    };
  }

  /**
   * Gửi email thực tế qua SMTP (nodemailer).
   * Ném lỗi rõ ràng nếu thiếu cấu hình hoặc gửi thất bại để tầng gọi lưu log FAILED.
   */
  async sendMail(payload: SendMailPayload): Promise<SendMailResult> {
    const config = this.getSmtpConfig();

    const transporter = createTransport({
      host: config.host,
      port: config.port,
      secure: config.secure,
      auth: {
        user: config.user,
        pass: config.pass,
      },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    });

    try {
      const info = await transporter.sendMail({
        from: config.from,
        to: payload.to,
        subject: payload.subject,
        text: payload.text,
        html: payload.html,
      });

      return {
        messageId: info.messageId ?? null,
      };
    } finally {
      transporter.close();
    }
  }
}
