import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { PurchaseInvoicesService } from './purchase-invoices.service.js';
import {
  ALLOWED_INVOICE_OCR_EXTS,
  ALLOWED_INVOICE_OCR_MIMES,
  docMulterOptions,
} from '../documents/multer.config.js';

describe('PurchaseInvoicesService & OCR Upload Filter (BUG-04)', () => {
  it('Multer fileFilter từ chối file .txt với BadRequestException (HTTP 400)', () => {
    const options = docMulterOptions(
      ALLOWED_INVOICE_OCR_EXTS,
      ALLOWED_INVOICE_OCR_MIMES,
    );
    const cb = vi.fn();

    options.fileFilter!(
      {} as any,
      {
        originalname: 'malicious.txt',
        mimetype: 'text/plain',
      } as Express.Multer.File,
      cb,
    );

    expect(cb).toHaveBeenCalledTimes(1);
    const [err, accepted] = cb.mock.calls[0];
    expect(err).toBeInstanceOf(BadRequestException);
    expect(accepted).toBe(false);
  });

  it('Multer fileFilter từ chối file giả mạo đuôi .pdf nhưng MIME text/plain', () => {
    const options = docMulterOptions(
      ALLOWED_INVOICE_OCR_EXTS,
      ALLOWED_INVOICE_OCR_MIMES,
    );
    const cb = vi.fn();

    options.fileFilter!(
      {} as any,
      {
        originalname: 'fake.pdf',
        mimetype: 'text/plain',
      } as Express.Multer.File,
      cb,
    );

    expect(cb).toHaveBeenCalledTimes(1);
    const [err, accepted] = cb.mock.calls[0];
    expect(err).toBeInstanceOf(BadRequestException);
    expect(accepted).toBe(false);
  });

  it('Multer fileFilter chấp nhận file .pdf và ảnh .png/.jpg hợp lệ', () => {
    const options = docMulterOptions(
      ALLOWED_INVOICE_OCR_EXTS,
      ALLOWED_INVOICE_OCR_MIMES,
    );

    for (const file of [
      { originalname: 'HD_000001.pdf', mimetype: 'application/pdf' },
      { originalname: 'invoice.png', mimetype: 'image/png' },
      { originalname: 'invoice.jpg', mimetype: 'image/jpeg' },
    ]) {
      const cb = vi.fn();
      options.fileFilter!({} as any, file as Express.Multer.File, cb);
      expect(cb).toHaveBeenCalledWith(null, true);
    }
  });

  it('uploadInvoice từ chối file .txt với BadRequestException và không ghi DB hay gọi AI', async () => {
    const mockPrisma = {
      document: { create: vi.fn() },
      purchaseInvoice: { create: vi.fn() },
    };
    const mockAi = {
      extractInvoice: vi.fn(),
    };
    const service = new PurchaseInvoicesService(
      mockPrisma as any,
      mockAi as any,
    );

    await expect(
      service.uploadInvoice(
        {
          originalname: 'test.txt',
          filename: 'test-123.txt',
          mimetype: 'text/plain',
          size: 120,
          path: '',
        } as Express.Multer.File,
        1,
      ),
    ).rejects.toThrow(BadRequestException);

    expect(mockPrisma.document.create).not.toHaveBeenCalled();
    expect(mockAi.extractInvoice).not.toHaveBeenCalled();
  });
});
