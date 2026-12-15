import { randomUUID } from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  ensureDocDir,
  getDocRelPath,
  normalizeFilename,
  resolveUploadPath,
} from '../../documents/multer.config.js';

export const EMAIL_UPLOAD_DIR = 'uploads/emails';

function ensureEmailDir(): string {
  const uploadDir = path.resolve(process.cwd(), EMAIL_UPLOAD_DIR);
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }
  return uploadDir;
}

// vd nhận vào Hóa đơn tháng 12 (bản chính)!.PDF
// trả về "H_a___n_th_ng_12__b_n_ch_nh__-9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d.pdf"
// mục đích tránh ghi đè file cũ
function buildSafeDiskFilename(originalName: string): string {
  const cleanName = normalizeFilename(originalName);
  const ext = path.extname(cleanName).toLowerCase();
  const base = path
    .basename(cleanName, ext)
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 80);
  const prefix = base ? `${base}-` : '';
  return `${prefix}${randomUUID()}${ext}`;
}

/**
 * Lưu tệp đính kèm email vào thư mục uploads/emails/ tách biệt khỏi uploads/documents/
 */
export function saveEmailAttachmentFile(
  originalName: string, // tên file
  buffer: Buffer, // file
): {
  fileName: string;
  relPath: string;
  absPath: string;
  fileSize: number;
} {
  // thư mục upload
  const uploadDir = ensureEmailDir();

  // tên file làm đẹp lại
  const fileName = normalizeFilename(originalName) || 'attachment.bin';

  // build lại tên file, để lưu tránh bị trùng
  const diskFilename = buildSafeDiskFilename(fileName);

  // đường dẫn file
  const absPath = path.join(uploadDir, diskFilename);

  // lưu file
  fs.writeFileSync(absPath, buffer);

  return {
    fileName,
    relPath: `${EMAIL_UPLOAD_DIR}/${diskFilename}`,
    absPath,
    fileSize: buffer.byteLength,
  };
}

/**
 * Xác thực đường dẫn tệp đính kèm nằm trong thư mục uploads/emails/ trước khi đọc/tải
 */
export function resolveEmailAttachmentPath(storedPath: string): string {
  return resolveUploadPath(storedPath, EMAIL_UPLOAD_DIR);
}

/**
• Thay vì người dùng phải tải file đính kèm từ email về máy rồi upload thủ công lên web để AI quét OCR,
• hàm này sẽ tự động làm cầu nối:
• 
	1. Lấy tệp đính kèm hóa đơn đã đồng bộ từ Gmail.
• 
	2. Sao chép tệp sang thư mục uploads/documents/ và đóng gói thành object chuẩn Express.Multer.File.
• 
	3. Trả về file giả lập này để tái sử dụng trọn vẹn luồng quét OCR và lưu hóa đơn của PurchaseInvoicesService.
*/
export function stageAttachmentToDocuments(
  storedPath: string,
  originalName: string,
  mimeType?: string | null,
): Express.Multer.File {
  const srcAbsPath = resolveEmailAttachmentPath(storedPath);
  if (!fs.existsSync(srcAbsPath)) {
    throw new Error(`Không tìm thấy tệp đính kèm trên đĩa: ${originalName}`);
  }

  // đảm bảo thư mục lưu chứng từ (uploads/documents/) đã tồn tại trên ổ cứng
  const docDir = ensureDocDir();

  // build lại tên file, để lưu tránh bị trùng
  const diskFilename = buildSafeDiskFilename(originalName);

  // điểm đến của file lưu
  const destAbsPath = path.join(docDir, diskFilename);

  // copy file qua đường dẫn đó
  fs.copyFileSync(srcAbsPath, destAbsPath);

  //  lấy thông tin chi tiết (metadata) của file vừa copy xong
  const stat = fs.statSync(destAbsPath);

  return {
    fieldname: 'file',
    originalname: originalName,
    encoding: '7bit',
    mimetype: mimeType || 'application/octet-stream',
    size: stat.size,
    destination: docDir,
    filename: diskFilename,
    path: destAbsPath,
    relPath: getDocRelPath(diskFilename),
  } as unknown as Express.Multer.File;
}

export function safeUnlinkFile(absPath: string): void {
  try {
    if (absPath && fs.existsSync(absPath)) {
      fs.unlinkSync(absPath);
    }
  } catch {
    // Bỏ qua nếu không thể xóa tệp tạm
  }
}
