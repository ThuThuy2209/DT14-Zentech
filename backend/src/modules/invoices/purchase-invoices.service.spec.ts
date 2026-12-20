import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { AiExtractionService } from './ai-extraction.service.js';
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

  it('tự động nhận diện công ty theo companyId để đối chiếu MST người mua trên hóa đơn', async () => {
    const mockPrisma = {
      company: {
        findUnique: vi.fn().mockResolvedValue({
          id: 1,
          companyName: 'Công ty TNHH Một thành viên Minh Software',
          taxCode: '0319002001',
        }),
      },
      purchaseInvoice: {
        findFirst: vi.fn().mockResolvedValue({
          id: 25,
          companyId: 1,
          invoiceNumber: '000025',
          sellerTaxCode: '9900000025',
          buyerTaxCode: '0319002001',
          invoiceDate: new Date('2026-12-10T00:00:00.000Z'),
          dueDate: new Date('2027-01-09T00:00:00.000Z'),
          totalAmount: 11_000_000,
          paidAmount: 0,
        }),
        update: vi.fn().mockImplementation(({ data }) =>
          Promise.resolve({ id: 25, ...data }),
        ),
      },
      activityLog: { create: vi.fn().mockResolvedValue({ id: 1 }) },
    };
    const service = new PurchaseInvoicesService(mockPrisma as any, {} as any);

    const mismatched = await service.update(
      25,
      { buyerTaxCode: '0319002002' },
      1,
      1,
    );
    expect(mismatched.buyerTaxStatus).toBe('MISMATCHED');

    const matched = await service.update(
      25,
      { buyerTaxCode: '0319002001' },
      1,
      1,
    );
    expect(matched.buyerTaxStatus).toBe('MATCHED');
  });

  it('AiExtractionService trả trạng thái FAILED (không bịa 0319002001 hay 5.500.000đ) khi AI Service không phản hồi', async () => {
    const extractionService = new AiExtractionService();
    const prevMock = process.env.ENABLE_OCR_MOCK_FALLBACK;
    delete process.env.ENABLE_OCR_MOCK_FALLBACK;

    try {
      const result = await extractionService.extractInvoice(
        'non-existent-file.pdf',
        'HD_000001.pdf',
      );
      expect(result.ocrStatus).toBe('FAILED');
      expect(result.buyerTaxCode).toBe('');
      expect(result.totalAmount).toBe(0);
    } finally {
      if (prevMock !== undefined) {
        process.env.ENABLE_OCR_MOCK_FALLBACK = prevMock;
      }
    }
  });

  it('uploadInvoice khi OCR FAILED giữ ocrStatus FAILED, MISMATCHED và không đánh nhầm trùng hóa đơn', async () => {
    const findFirstSpy = vi.fn();
    const createInvSpy = vi.fn().mockImplementation(({ data }) =>
      Promise.resolve({ id: 99, ...data, document: null }),
    );
    const mockPrisma = {
      company: {
        findUnique: vi.fn().mockResolvedValue({
          id: 2,
          companyName: 'Lan Creative Studio',
          taxCode: '0319002002',
        }),
      },
      document: {
        create: vi.fn().mockResolvedValue({ id: 50, fileSize: BigInt(1024) }),
      },
      purchaseInvoice: {
        findFirst: findFirstSpy,
        create: createInvSpy,
      },
      activityLog: { create: vi.fn().mockResolvedValue({ id: 1 }) },
    };
    const mockAi = {
      extractInvoice: vi.fn().mockResolvedValue({
        supplierName: 'Chưa nhận diện được (OCR lỗi - vui lòng nhập tay)',
        invoiceNumber: '',
        sellerTaxCode: '',
        buyerTaxCode: '',
        invoiceDate: '2026-12-18',
        subtotal: 0,
        taxAmount: 0,
        totalAmount: 0,
        ocrStatus: 'FAILED',
        confidenceScore: 0,
      }),
    };

    const service = new PurchaseInvoicesService(
      mockPrisma as any,
      mockAi as any,
    );
    const res = await service.uploadInvoice(
      {
        originalname: 'scan.png',
        filename: 'scan-123.png',
        mimetype: 'image/png',
        size: 1024,
        path: 'uploads/documents/scan-123.png',
      } as Express.Multer.File,
      2,
      2,
    );

    expect(findFirstSpy).not.toHaveBeenCalled();
    expect(res.invoice.ocrStatus).toBe('FAILED');
    expect(res.invoice.buyerTaxStatus).toBe('MISMATCHED');
    expect(res.invoice.duplicateStatus).toBe('VALID');
    expect(res.invoice.invoiceNumber).toBeNull();
    expect(res.alerts.isOcrFailed).toBe(true);
  });
});
