import { BadRequestException } from '@nestjs/common';
import { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface.js';
import { diskStorage } from 'multer';
import * as fs from 'fs';
import * as path from 'path';
import { randomUUID } from 'crypto';

export const UPLOAD_ROOT_DIR = 'uploads';
export const DOC_UPLOAD_DIR = 'uploads/documents';
export const MAX_FILE_SIZE = 15 * 1024 * 1024; // 15MB

export const ALLOWED_DOC_EXTS = new Set([
  '.pdf',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.csv',
  '.txt',
]);

export const ALLOWED_INVOICE_OCR_EXTS = new Set([
  '.pdf',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
]);

export const ALLOWED_INVOICE_OCR_MIMES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
]);

/**
 * Chuẩn hóa tên file tiếng Việt từ Multer (tránh lỗi font mojibake latin1 -> utf8)
 *
 * @example
 * normalizeFilename('BÃ¡o cÃ¡o thÃ¡ng 10.pdf') // => 'Báo cáo tháng 10.pdf'
 * normalizeFilename('Báo cáo tháng 10.pdf')   // => 'Báo cáo tháng 10.pdf'
 * normalizeFilename('')                       // => 'file'
 */
export function normalizeFilename(originalname: string): string {
  if (!originalname) return 'file';

  if (
    /[\u0080-\u00ff]/.test(originalname) &&
    !/[\u0100-\uffff]/.test(originalname)
  ) {
    const decoded = Buffer.from(originalname, 'latin1').toString('utf8');
    if (!decoded.includes('\ufffd')) {
      return decoded;
    }
  }
  return originalname;
}

/**
 * Kiểm tra đường dẫn tệp hợp lệ (nằm trong thư mục uploads) và trả về đường dẫn tuyệt đối
 * @example
 * // Hợp lệ (nằm trong thư mục uploads)
 * resolveUploadPath('uploads/documents/baocao.pdf')
 * // => 'D:\project\uploads\documents\baocao.pdf'
 *
 * // Không hợp lệ (nằm ngoài thư mục uploads)
 * resolveUploadPath('uploads/../../.env')
 * // => Throw BadRequestException: 'Đường dẫn tệp không hợp lệ'
 */
export function resolveUploadPath(
  storedPath: string,
  rootDir: string = UPLOAD_ROOT_DIR,
): string {
  const allowedRoot = path.resolve(process.cwd(), rootDir);
  const absPath = path.isAbsolute(storedPath)
    ? path.resolve(storedPath)
    : path.resolve(process.cwd(), storedPath);

  if (absPath !== allowedRoot && !absPath.startsWith(allowedRoot + path.sep)) {
    throw new BadRequestException('Đường dẫn tệp không hợp lệ');
  }
  return absPath;
}

export function getDocRelPath(filename: string): string {
  return `${DOC_UPLOAD_DIR}/${filename}`;
}

export function ensureDocDir(): string {
  const uploadDir = path.resolve(process.cwd(), DOC_UPLOAD_DIR);
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }
  return uploadDir;
}

export function docMulterOptions(
  allowedExts: Set<string> = ALLOWED_DOC_EXTS,
  allowedMimes?: Set<string>,
): MulterOptions {
  const uploadDir = ensureDocDir();

  return {
    storage: diskStorage({
      destination: (_req: any, _file: any, cb: any) => cb(null, uploadDir),
      filename: (_req: any, file: any, cb: any) => {
        const ext = path.extname(file.originalname).toLowerCase();
        const baseName = path
          .basename(file.originalname, ext)
          .replace(/[^a-zA-Z0-9_-]/g, '_');
        const prefix = baseName ? `${baseName}-` : '';
        cb(null, `${prefix}${randomUUID()}${ext}`);
      },
    }),
    fileFilter: (_req: any, file: Express.Multer.File, cb: any) => {
      const ext = path.extname(file.originalname || '').toLowerCase();
      if (!allowedExts.has(ext)) {
        const supportedList = Array.from(allowedExts)
          .map((e) => e.replace(/^\./, '').toUpperCase())
          .join(', ');
        return cb(
          new BadRequestException(
            `Định dạng tệp "${ext || 'không xác định'}" không được hỗ trợ. Chỉ chấp nhận: ${supportedList}`,
          ),
          false,
        );
      }

      const mime = (file.mimetype || '').toLowerCase();
      if (allowedMimes && mime && !allowedMimes.has(mime)) {
        const supportedList = Array.from(allowedExts)
          .map((e) => e.replace(/^\./, '').toUpperCase())
          .join(', ');
        return cb(
          new BadRequestException(
            `Loại tệp (MIME "${mime}") không được hỗ trợ. Chỉ chấp nhận: ${supportedList}`,
          ),
          false,
        );
      }

      cb(null, true);
    },
    limits: {
      fileSize: MAX_FILE_SIZE,
    },
  };
}
