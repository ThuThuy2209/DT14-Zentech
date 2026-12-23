import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { Injectable } from '@nestjs/common';
import { createTransport } from 'nodemailer';
import { renderStandardEmailHtml } from './email-template.util.js';

export interface SmtpConfigOverride {
  host?: string;
  port?: number;
  secure?: boolean;
  user?: string;
  pass?: string;
  from?: string;
}

export interface SendMailPayload {
  to: string;
  subject: string;
  text: string;
  html?: string;
  companyName?: string;
  footerNote?: string;
  /** Cấu hình SMTP từ tài khoản email đã kết nối của doanh nghiệp */
  smtp: SmtpConfigOverride;
}

export interface SendMailResult {
  messageId: string | null;
}

@Injectable()
export class SmtpMailerService {
  private getSmtpConfig(smtp: SmtpConfigOverride) {
    // Bắt buộc dùng cấu hình SMTP từ tài khoản email đã kết nối của doanh nghiệp (không fallback sang .env).
    const host = smtp?.host?.trim();
    const rawPort = smtp?.port != null ? String(smtp.port) : undefined;
    const user = smtp?.user?.trim();
    const pass = smtp?.pass;
    const from = smtp?.from?.trim() || user;

    if (!host || !user || !pass) {
      throw new Error(
        'Cấu hình SMTP của doanh nghiệp chưa đầy đủ (cần smtpHost, emailAddress và password)',
      );
    }

    const port = rawPort ? Number(rawPort) : 587;
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw new Error(`Cổng SMTP_PORT không hợp lệ: "${rawPort}"`);
    }

    const secure = smtp.secure ?? port === 465;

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
   * Điền nội dung vào file khung HTML chuẩn `templates/standard-email.html`
   */
  renderStandardHtml(payload: {
    subject: string;
    text: string;
    companyName?: string;
    footerNote?: string;
  }): string {
    return renderStandardEmailHtml(payload);
  }

  /**
   * Ưu tiên phân giải sang IPv4 để tránh lỗi ENETUNREACH khi mạng nội bộ không hỗ trợ IPv6.
   */
  private async resolveIpv4Host(host: string): Promise<string> {
    if (isIP(host)) return host;
    // lookup(..) : hỏi hệ điều hành xem tên miền host trỏ về IP nào
    // { family: 4 } : ép hệ thống tìm ipv4
    try {
      const resolved = await lookup(host, { family: 4 });
      return resolved.address;
    } catch {
      return host;
    }
  }

  /**
   * Gửi email thực tế qua SMTP (nodemailer).
   * Ném lỗi rõ ràng nếu thiếu cấu hình hoặc gửi thất bại để tầng gọi lưu log FAILED
   */
  async sendMail(payload: SendMailPayload): Promise<SendMailResult> {
    const config = this.getSmtpConfig(payload.smtp);
    const connectHost = await this.resolveIpv4Host(config.host);

    /*
     * Cấu hình kết nối tới Gmail của thư viện Nodemailer:
     * - Khi kết nối bằng IP thô, thư viện sẽ kiểm tra chứng chỉ SSL của server Google có khớp với IP thô không.
     * - Thực tế, Google chỉ cấp chứng chỉ SSL cho tên miền "https://gmail.com" (không cấp cho IP thô) -> thư viện sẽ báo lỗi.
     * - Cấu hình tls.servername (cơ chế SNI - Server Name Indication) giúp thư viện báo cho server Google biết
     *   tên miền gốc đang gọi tới là "https://gmail.com" thay vì IP thô, từ đó lấy đúng chứng chỉ SSL để xác thực.
     */

    const transporter = createTransport({
      host: connectHost,
      port: config.port,
      secure: config.secure,
      auth: {
        user: config.user,
        pass: config.pass,
      },
      ...(connectHost !== config.host
        ? { tls: { servername: config.host } }
        : {}),
      connectionTimeout: 10_000, // tg kết nối mail
      greetingTimeout: 10_000, // thời gian tối đa gửi mail
      socketTimeout: 15_000, // gửi mail -> lỗi vd mạng chờ 15, lố -> hủy
    });

    const html = payload.html ?? this.renderStandardHtml(payload);

    try {
      const info = await transporter.sendMail({
        from: config.from,
        to: payload.to,
        subject: payload.subject,
        text: payload.text,
        html,
      });

      return {
        messageId: info.messageId ?? null,
      };
    } finally {
      transporter.close();
    }
  }
}
