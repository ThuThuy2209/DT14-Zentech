import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from 'node:crypto';
import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface EmailImapCredentials {
  host: string;
  port: number;
  secure: boolean;
  password: string;
}

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;
const TAG_LENGTH = 16;
const CREDENTIAL_PREFIX = 'v1';

@Injectable()
export class EmailCryptoUtil {
  constructor(private readonly configService: ConfigService) {}

  /**
   * Băm secret từ .env bằng SHA-256 để luôn thu được chìa khóa (key) dài đúng 32 bytes (256-bit) cho AES-256.
   */
  private deriveKey(): Buffer {
    const secret =
      this.configService.get<string>('EMAIL_ENCRYPTION_KEY')?.trim() ||
      this.configService.get<string>('JWT_SECRET')?.trim();

    if (!secret) {
      throw new Error(
        'Thiếu cấu hình khóa mã hóa (EMAIL_ENCRYPTION_KEY hoặc JWT_SECRET)',
      );
    }

    return createHash('sha256').update(secret, 'utf8').digest();
  }

  /**
   ** Mã hóa thông tin kết nối IMAP (AES-256-GCM)
   ** tại sao mã hóa?
   * Bảo mật database: người dùng đăng nhập mã hóa -> lưu và đảm bảo giải mã lại được
   */
  encryptCredentials(creds: EmailImapCredentials): string {
    // chìa khóa bí mật lấy từ env dùng để mã hóa giải mã mk
    const key = this.deriveKey();

    // Initialization Vector — Vector khởi tạo ngẫu nhiên, dài 12 bytes
    // Là một chuỗi ngẫu nhiên được sinh mới mỗi lần mã hóa
    // giúp mk 2 người giống hệt nhau cho ra chuỗi khác nhau
    const iv = randomBytes(IV_LENGTH);

    // máy mã hóa sẵn, chờ đổ mk vào
    const cipher = createCipheriv(ALGORITHM, key, iv);

    // mk đã mã hóa chuỗi nhị phân
    const encrypted = Buffer.concat([
      cipher.update(creds.password, 'utf8'), // mk dạng utf8
      cipher.final(), // ép nốt những byte còn sót lại
    ]);

    // Authentication Tag — Tem niêm phong chống sửa đổi dữ liệu (16 bytes)
    // Dùng để kiểm tra tính toàn vẹn khi giải mã
    const tag = cipher.getAuthTag();

    // gói dữ liệu mk đã mã hóa lại với iv và tag sau lấy ra giải mã
    // vd chuỗi secretTOken: 9f8aB2kL9xP0mN4vR7tW3qZ1yC6hJ5dG8sK2pL4wX9vB
    const secretToken = Buffer.concat([iv, tag, encrypted]).toString(
      'base64url',
    );

    // thay vì lưu riêng thành 4 cột trong database
    // nối 4 trường host port secure password lại lưu vào credentialReference
    // vd packed: v1|imap.gmail.com|993|1|9f8aB2kL9xP0mN4vR7tW3qZ1yC6hJ5dG8sK2pL4wX9vB
    const packed = `${CREDENTIAL_PREFIX}|${creds.host.trim()}|${creds.port}|${creds.secure ? 1 : 0}|${secretToken}`;
    if (packed.length > 255) {
      throw new BadRequestException(
        'Thông tin cấu hình IMAP vượt quá giới hạn lưu trữ an toàn (255 ký tự)',
      );
    }
    return packed;
  }

  /**
   * Giải mã credentialReference từ DB.
   */
  decryptCredentials(packed: string | null | undefined): EmailImapCredentials {
    if (!packed) {
      throw new BadRequestException(
        'Tài khoản email chưa có thông tin xác thực kết nối IMAP',
      );
    }

    // vd packed: "v1|imap.gmail.com|993|1|9f8aB2kL9xP0mN4vR7tW3qZ1yC6hJ5dG8sK2pL4wX9vB"
    const parts = packed.split('|');
    if (parts.length !== 5 || parts[0] !== CREDENTIAL_PREFIX) {
      throw new BadRequestException(
        'Thông tin xác thực email không đúng định dạng hoặc đã cũ',
      );
    }

    const [, host, rawPort, rawSecure, secretToken] = parts;

    // kt port
    const port = Number(rawPort);
    if (!host || !Number.isInteger(port) || port < 1 || port > 65535) {
      throw new BadRequestException('Cấu hình máy chủ/cổng IMAP không hợp lệ');
    }

    // buffer.toString('base64url') -> dữ liệu nhị phân -> chuỗi ký tự base64url
    // Buffer.from(chuỗi_token, 'base64url') -> chuỗi ký tự base64Url -> dữ liệu nhị phân
    const payload = Buffer.from(secretToken, 'base64url');
    if (payload.length <= IV_LENGTH + TAG_LENGTH) {
      throw new BadRequestException('Dữ liệu mật khẩu mã hóa không hợp lệ');
    }

    const iv = payload.subarray(0, IV_LENGTH); // lấy ra 12 ký tự đầu của iv
    const tag = payload.subarray(IV_LENGTH, IV_LENGTH + TAG_LENGTH); // 16 ký tự sau của tag
    const ciphertext = payload.subarray(IV_LENGTH + TAG_LENGTH); // còn lại mk đã mã hóa

    // tạo máy giải mã từ key env và iv
    const decipher = createDecipheriv(ALGORITHM, this.deriveKey(), iv);

    // Gắn tem niêm phong (tag) để máy kiểm tra dữ liệu có bị sửa đổi trong DB không
    decipher.setAuthTag(tag);

    // mk đã giải mã
    const decrypted = Buffer.concat([
      decipher.update(ciphertext), // nhị phân sau giải mã
      decipher.final(), // ép nốt những byte còn sót
    ]);

    return {
      host,
      port,
      secure: rawSecure === '1',
      password: decrypted.toString('utf8'),
    };
  }
}
