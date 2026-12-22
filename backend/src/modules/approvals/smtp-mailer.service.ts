import { lookup } from 'node:dns/promises';
import { readFileSync } from 'node:fs';
import { isIP } from 'node:net';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport } from 'nodemailer';
import { DEFAULT_COMPANY_INFO } from '../../common/utils/company-info.util.js';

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
  /** Cấu hình SMTP theo tài khoản doanh nghiệp (ưu tiên hơn .env) */
  smtp?: SmtpConfigOverride;
}

export interface SendMailResult {
  messageId: string | null;
}

// tham số utf- ép chuỗi dl đọc -> string
const STANDARD_EMAIL_TEMPLATE = readFileSync(
  new URL('./templates/standard-email.html', import.meta.url),
  'utf-8',
);

// 2 hàm dưới chỉ có tác dụng chống vỡ layout email
function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatBodyHtml(content: string): string {
  const normalized = content.replace(/\r\n/g, '\n').trim();
  if (!normalized) return '';

  return normalized
    .split(/\n{2,}/)
    .map(
      (paragraph) =>
        `<p style="margin: 0 0 14px 0;">${escapeHtml(paragraph).replace(/\n/g, '<br />')}</p>`,
    )
    .join('');
}

@Injectable()
export class SmtpMailerService {
  constructor(private readonly configService: ConfigService) {}

  private getSmtpConfig(override?: SmtpConfigOverride) {
    // [Nhánh 1] Doanh nghiệp đã cấu hình email riêng -> bắt buộc dùng trọn bộ của doanh nghiệp (all-or-nothing),
    // tuyệt đối không trộn email công ty với mật khẩu trong .env hệ thống.
    if (override !== undefined) {
      const host = override.host?.trim();
      const rawPort = override.port != null ? String(override.port) : undefined;
      const user = override.user?.trim();
      const pass = override.pass;
      const from = override.from?.trim() || user;

      if (!host || !user || !pass) {
        throw new Error(
          'Cấu hình SMTP riêng của doanh nghiệp chưa đầy đủ (cần smtpHost, emailAddress và password)',
        );
      }

      const port = rawPort ? Number(rawPort) : 587;
      if (!Number.isInteger(port) || port < 1 || port > 65535) {
        throw new Error(`Cổng SMTP_PORT không hợp lệ: "${rawPort}"`);
      }

      const secure = override.secure ?? port === 465;

      return {
        host,
        port,
        secure,
        user,
        pass,
        from: from!,
      };
    }

    // [Nhánh 2] Doanh nghiệp chưa cấu hình email riêng -> dùng hộp thư mặc định của server trong .env (phục vụ demo)
    const host = this.configService.get<string>('SMTP_HOST')?.trim();
    const rawPort = this.configService.get<string>('SMTP_PORT')?.trim();
    const rawSecure = this.configService.get<string>('SMTP_SECURE')?.trim();

    const user = this.configService.get<string>('MAIL_USER')?.trim();
    const pass = this.configService.get<string>('MAIL_PASSWORD')?.trim();
    const from = this.configService.get<string>('MAIL_FROM')?.trim() || user;

    if (!host || !user || !pass) {
      throw new Error(
        'Chưa cấu hình đầy đủ thông tin máy chủ gửi email (SMTP_HOST, MAIL_USER, MAIL_PASSWORD)',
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
   * Điền nội dung vào file khung HTML chuẩn `templates/standard-email.html`
   */
  renderStandardHtml(payload: {
    subject: string;
    text: string;
    companyName?: string;
    footerNote?: string;
  }): string {
    const companyName =
      payload.companyName?.trim() || DEFAULT_COMPANY_INFO.companyName;
    const footerNote =
      payload.footerNote?.trim() ||
      `Email này được gửi từ hệ thống ${companyName}.`;

    return STANDARD_EMAIL_TEMPLATE.replaceAll(
      '{{companyName}}',
      escapeHtml(companyName),
    )
      .replaceAll('{{subject}}', escapeHtml(payload.subject.trim()))
      .replaceAll('{{body}}', formatBodyHtml(payload.text))
      .replaceAll('{{footerNote}}', escapeHtml(footerNote));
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
