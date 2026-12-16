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

  it('update chặn dueDate trước invoiceDate, chặn lệch tổng tiền và tự tính lại trạng thái MST/trùng lặp', async () => {
    const mockPrisma = {
      company: {
        findFirst: vi.fn().mockResolvedValue({ taxCode: '0319002001' }),
      },
      purchaseInvoice: {
        findUnique: vi.fn().mockResolvedValue({
          id: 5,
          invoiceNumber: '000025',
          sellerTaxCode: '9900000025',
          buyerTaxCode: '9999999999',
          invoiceDate: new Date('2026-12-10T00:00:00.000Z'),
          dueDate: new Date('2027-01-09T00:00:00.000Z'),
          subtotal: 10_000_000,
          taxAmount: 1_000_000,
          totalAmount: 11_000_000,
          paidAmount: 0,
          duplicateStatus: 'VALID',
          buyerTaxStatus: 'MISMATCHED',
        }),
        findFirst: vi.fn().mockResolvedValue(null),
        update: vi.fn().mockImplementation(({ data }) =>
          Promise.resolve({ id: 5, invoiceNumber: '000025', ...data }),
        ),
      },
      activityLog: { create: vi.fn().mockResolvedValue({ id: 1 }) },
    };
    const service = new PurchaseInvoicesService(mockPrisma as any, {} as any);

    await expect(
      service.update(5, { dueDate: '2026-12-01' }, 1),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.update(5, { subtotal: 10_000_000, taxAmount: 1_000_000, totalAmount: 99_000_000 }, 1),
    ).rejects.toThrow(BadRequestException);

    const updated = await service.update(5, { buyerTaxCode: '0319002001' }, 1);
    expect(updated.buyerTaxStatus).toBe('MATCHED');
  });

  it('confirm từ chối ghi sổ hóa đơn đang bị cảnh báo DUPLICATE hoặc MISMATCHED', async () => {
    const mockPrisma = {
      purchaseInvoice: {
        findUnique: vi
          .fn()
          .mockResolvedValueOnce({
            id: 24,
            invoiceNumber: '000024',
            duplicateStatus: 'DUPLICATE',
            buyerTaxStatus: 'MATCHED',
          })
          .mockResolvedValueOnce({
            id: 25,
            invoiceNumber: '000025',
            duplicateStatus: 'VALID',
            buyerTaxStatus: 'MISMATCHED',
          }),
        update: vi.fn(),
      },
    };
    const service = new PurchaseInvoicesService(mockPrisma as any, {} as any);

    await expect(service.confirm(24, 1)).rejects.toThrow(BadRequestException);
    await expect(service.confirm(25, 1)).rejects.toThrow(BadRequestException);
    expect(mockPrisma.purchaseInvoice.update).not.toHaveBeenCalled();
  });
});
