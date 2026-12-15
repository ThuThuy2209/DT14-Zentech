import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { Injectable } from '@nestjs/common';
import { ImapFlow } from 'imapflow';
import { simpleParser } from 'mailparser';

export interface ImapConnectionConfig {
  emailAddress: string;
  host: string;
  port: number;
  secure: boolean;
  password: string;
}

export interface FetchedImapAttachment {
  fileName: string;
  fileType: string;
  content: Buffer;
}

export interface FetchedImapMessage {
  externalMessageId: string;
  sender: string;
  recipient: string;
  subject: string;
  body: string;
  receivedAt: Date;
  attachments: FetchedImapAttachment[];
}

@Injectable()
export class ImapClientService {
  /**
   * Ưu tiên phân giải IPv4 để tránh lỗi ENETUNREACH ở mạng chưa cấu hình IPv6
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

  /*
   * Cấu hình kết nối tới Gmail của thư viện ImapFlow:
   * - Khi kết nối bằng IP thô, thư viện (và Node.js TLS) sẽ tự động kiểm tra chứng chỉ SSL của server Google
   *   có khớp với IP thô không.
   * - Thực tế, Google chỉ cấp chứng chỉ SSL cho tên miền "https://gmail.com" (không cấp cho IP thô) -> thư viện sẽ báo lỗi.
   * - Cấu hình servername (cơ chế SNI - Server Name Indication) giúp thư viện báo cho server Google biết
   *   tên miền gốc đang gọi tới là "https://gmail.com" thay vì IP thô, từ đó lấy đúng chứng chỉ SSL để xác thực.
   */
  private async createConnectedClient(
    config: ImapConnectionConfig,
  ): Promise<ImapFlow> {
    const connectHost = await this.resolveIpv4Host(config.host);
    const client = new ImapFlow({
      host: connectHost,
      port: config.port,
      secure: config.secure,
      auth: {
        user: config.emailAddress,
        pass: config.password,
      },
      ...(connectHost !== config.host ? { servername: config.host } : {}),
      logger: false,
      disableAutoIdle: true,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    });

    client.on('error', (err) => console.error('IMAP error:', err.message));

    await client.connect();
    return client;
  }

  private async closeSafely(client: ImapFlow | null): Promise<void> {
    if (!client) return;
    try {
      await client.logout();
    } catch {
      client.close();
    }
  }

  /**
   * Kiểm tra kết nối đăng nhập hộp thư IMAP thực tế
   */
  async testConnection(
    config: ImapConnectionConfig,
    mailbox = 'INBOX',
  ): Promise<{ totalMessages: number; unseenMessages: number }> {
    let client: ImapFlow | null = null;
    try {
      client = await this.createConnectedClient(config);

      /*
      messages: true - trả về tổng số thư hiện có 
      unseen: true - chưa đọc
      */
      const status = await client.status(mailbox, {
        messages: true,
        unseen: true,
      });
      return {
        totalMessages: status ? (status.messages ?? 0) : 0,
        unseenMessages: status ? (status.unseen ?? 0) : 0,
      };
    } finally {
      await this.closeSafely(client);
    }
  }

  /**
   * Đọc danh sách email mới nhất từ hộp thư IMAP
   */
  async fetchMessages(
    config: ImapConnectionConfig,
    options: { mailbox?: string; limit?: number; sinceDate?: Date } = {},
  ): Promise<FetchedImapMessage[]> {
    const mailbox = options.mailbox?.trim() || 'INBOX';
    const limit = Math.min(Math.max(options.limit || 20, 1), 50);

    let client: ImapFlow | null = null;
    try {
      client = await this.createConnectedClient(config);
      const lock = await client.getMailboxLock(mailbox, { readOnly: true });

      try {
        // lấy danh sách uuid của các email
        const matchedUids = await client.search(
          options.sinceDate ? { since: options.sinceDate } : { all: true },
          { uid: true },
        );

        // nếu k có gì trả về mảng []
        if (!Array.isArray(matchedUids) || matchedUids.length === 0) {
          return [];
        }

        // Lấy các email mới nhất (UID lớn nhất ở cuối danh sách)
        const targetUids = matchedUids.slice(-limit).reverse();
        const results: FetchedImapMessage[] = [];

        // lặp qua từng lá thư trong gmail có mã nằm trong targetUids
        // rawMsg: trả về cục dữ liệu của lá thư đó, chứa rawMsg.source(nội dung gốc), rawMsg.internalDate(ngày nhận bức thư),...
        for await (const rawMsg of client.fetch(
          targetUids,
          { uid: true, source: true, internalDate: true },
          { uid: true },
        )) {
          // kt k có nd thì qua lá thư khác
          if (!rawMsg.source) continue;

          // dùng thư viện mailparser giải mã lá thư -> object dễ đọc
          const parsed = await simpleParser(rawMsg.source);
          // lấy ra mã định danh lá thư
          const messageId =
            parsed.messageId?.trim() || `${mailbox}-uid-${rawMsg.uid}`;

          // người gửi
          const sender =
            parsed.from?.text?.trim() ||
            parsed.from?.value?.[0]?.address ||
            'unknown';

          // thông tin người nhận
          const toField = Array.isArray(parsed.to) ? parsed.to[0] : parsed.to;
          const recipient =
            toField?.text?.trim() ||
            toField?.value?.[0]?.address ||
            config.emailAddress;

          // lấy ngày giờ nhận lá thư
          const receivedAt =
            parsed.date instanceof Date && !Number.isNaN(parsed.date.getTime())
              ? parsed.date
              : rawMsg.internalDate instanceof Date
                ? rawMsg.internalDate
                : new Date();

          /*
           * Xử lí file đính kèm
          lấy danh sách file đính kèm trong thư
          att duyệt qua từng file
          !att.related: bỏ qua ảnh
          att.content: file phải có ruột dữ liệu
          Buffer.isBuffer(att.content): dữ liệu ruột dạng nhị phân
          att.content.byteLength > 0 dung lượng file phải lớn hơn 0 byte
           */

          const attachments: FetchedImapAttachment[] = (
            parsed.attachments ?? []
          )
            .filter(
              (att) =>
                !att.related &&
                att.content &&
                Buffer.isBuffer(att.content) &&
                att.content.byteLength > 0,
            )
            .map((att) => ({
              fileName: att.filename?.trim() || 'attachment.bin', // tên file
              fileType: att.contentType || 'application/octet-stream', // định dạng file
              content: att.content, // nd file
            }));

          results.push({
            externalMessageId: messageId,
            sender,
            recipient,
            subject: parsed.subject?.trim() || '(Không có tiêu đề)',
            body: parsed.text?.trim() || '',
            receivedAt,
            attachments,
          });
        }

        return results;
      } finally {
        lock.release();
      }
    } finally {
      await this.closeSafely(client);
    }
  }
}
