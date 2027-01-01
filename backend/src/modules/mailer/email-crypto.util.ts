import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from 'node:crypto';
import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;
const TAG_LENGTH = 16;

@Injectable()
export class EmailCryptoUtil {
  constructor(private readonly configService: ConfigService) {}

  /**
   * Băm secret từ .env bằng SHA-256 để luôn thu được khóa 32 bytes (256-bit) cho AES-256-GCM.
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
   * Mã hóa mật khẩu email dùng chung (IMAP & SMTP) bằng AES-256-GCM thành chuỗi base64url
   * để lưu vào cột encrypted_password.
   */
  encryptPassword(password: string): string {
    const key = this.deriveKey();
    const iv = randomBytes(IV_LENGTH);
    const cipher = createCipheriv(ALGORITHM, key, iv);

    const encrypted = Buffer.concat([
      cipher.update(password, 'utf8'),
      cipher.final(),
    ]);
    const tag = cipher.getAuthTag();

    const secretToken = Buffer.concat([iv, tag, encrypted]).toString(
      'base64url',
    );
    if (secretToken.length > 255) {
      throw new BadRequestException(
        'Mật khẩu email quá dài để lưu trữ an toàn (tối đa 255 ký tự sau mã hóa)',
      );
    }
    return secretToken;
  }

  /**
   * Giải mã mật khẩu email từ cột encrypted_password.
   */
  decryptPassword(secretToken: string | null | undefined): string {
    if (!secretToken) {
      throw new BadRequestException('Tài khoản email chưa có mật khẩu đã lưu');
    }

    const payload = Buffer.from(secretToken, 'base64url');
    if (payload.length <= IV_LENGTH + TAG_LENGTH) {
      throw new BadRequestException('Dữ liệu mật khẩu mã hóa không hợp lệ');
    }

    const iv = payload.subarray(0, IV_LENGTH);
    const tag = payload.subarray(IV_LENGTH, IV_LENGTH + TAG_LENGTH);
    const ciphertext = payload.subarray(IV_LENGTH + TAG_LENGTH);

    const decipher = createDecipheriv(ALGORITHM, this.deriveKey(), iv);
    decipher.setAuthTag(tag);

    const decrypted = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]);

    return decrypted.toString('utf8');
  }
}
