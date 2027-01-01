import { describe, expect, it, vi } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import * as path from 'path';
import {
  ALLOWED_INVOICE_OCR_EXTS,
  ALLOWED_INVOICE_OCR_MIMES,
  MAX_FILE_SIZE,
  docMulterOptions,
  getDocRelPath,
  normalizeFilename,
  resolveUploadPath,
} from './multer.config.js';

describe('Documents multer.config - Bảo vệ tệp tải lên, MIME Spoofing & Path Traversal (NFR-SEC-05 / NFR-SEC-10)', () => {
  it('resolveUploadPath cho phép đường dẫn hợp lệ nằm trong thư mục uploads', () => {
    const resolved = resolveUploadPath('uploads/documents/hop-dong-01.pdf');
    expect(resolved).toBe(
      path.resolve(process.cwd(), 'uploads/documents/hop-dong-01.pdf'),
    );
    expect(getDocRelPath('hop-dong-01.pdf')).toBe('uploads/documents/hop-dong-01.pdf');
  });

  it('resolveUploadPath chặn tấn công Path Traversal (../.env, prefix collision ngoài uploads)', () => {
    expect(() => resolveUploadPath('uploads/../../.env')).toThrow(
      BadRequestException,
    );
    expect(() => resolveUploadPath('../backend/.env')).toThrow(
      BadRequestException,
    );
    expect(() => resolveUploadPath('../uploads-evil/secret.pdf')).toThrow(
      BadRequestException,
    );
  });

  it('normalizeFilename xử lý tên file rỗng, giữ UTF-8 và giải mã mojibake latin1 -> utf8', () => {
    expect(normalizeFilename('')).toBe('file');
    expect(normalizeFilename('Báo cáo tài chính Q4.pdf')).toBe(
      'Báo cáo tài chính Q4.pdf',
    );
    const mojibake = Buffer.from('Báo cáo tháng 10.pdf', 'utf8').toString('latin1');
    expect(normalizeFilename(mojibake)).toBe('Báo cáo tháng 10.pdf');
  });

  it('docMulterOptions từ chối tệp thực thi nguy hiểm (.exe, .sh, .js) và áp dụng giới hạn 15MB', () => {
    const options = docMulterOptions();
    expect(options.limits?.fileSize).toBe(MAX_FILE_SIZE);

    for (const filename of ['malware.exe', 'shell.sh', 'inject.js']) {
      const cb = vi.fn();
      options.fileFilter!(
        {} as any,
        { originalname: filename, mimetype: 'application/octet-stream' } as Express.Multer.File,
        cb,
      );
      expect(cb.mock.calls[0][0]).toBeInstanceOf(BadRequestException);
      expect(cb.mock.calls[0][1]).toBe(false);
    }
  });

  it('docMulterOptions chấp nhận tệp chứng từ hợp lệ (.pdf, .xlsx, .png)', () => {
    const options = docMulterOptions();
    for (const [filename, mimetype] of [
      ['hoadon.pdf', 'application/pdf'],
      ['saoke.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
      ['bienban.png', 'image/png'],
    ]) {
      const cb = vi.fn();
      options.fileFilter!(
        {} as any,
        { originalname: filename, mimetype } as Express.Multer.File,
        cb,
      );
      expect(cb).toHaveBeenCalledWith(null, true);
    }
  });

  it('docMulterOptions (OCR mode #55): chặn tệp giả mạo MIME (.pdf nhưng MIME text/plain) và chấp nhận .webp/.pdf chuẩn', () => {
    const ocrOptions = docMulterOptions(
      ALLOWED_INVOICE_OCR_EXTS,
      ALLOWED_INVOICE_OCR_MIMES,
    );

    // Chặn đuôi .txt và chặn giả mạo MIME với đuôi .pdf
    for (const [filename, mimetype] of [
      ['note.txt', 'text/plain'],
      ['spoofed.pdf', 'text/plain'],
      ['spoofed.png', 'application/javascript'],
    ]) {
      const cb = vi.fn();
      ocrOptions.fileFilter!(
        {} as any,
        { originalname: filename, mimetype } as Express.Multer.File,
        cb,
      );
      expect(cb.mock.calls[0][0]).toBeInstanceOf(BadRequestException);
      expect(cb.mock.calls[0][1]).toBe(false);
    }

    // Chấp nhận PDF và WebP hợp lệ
    for (const [filename, mimetype] of [
      ['invoice.pdf', 'application/pdf'],
      ['invoice.webp', 'image/webp'],
    ]) {
      const cb = vi.fn();
      ocrOptions.fileFilter!(
        {} as any,
        { originalname: filename, mimetype } as Express.Multer.File,
        cb,
      );
      expect(cb).toHaveBeenCalledWith(null, true);
    }
  });
});
