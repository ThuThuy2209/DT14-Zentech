import { BadRequestException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { DocumentsService } from './documents.service.js';

describe('DocumentsService (Multi-Tenant Isolation & Path Traversal Guard)', () => {
  it('ngăn doanh nghiệp A xem hoặc tải tài liệu của doanh nghiệp B (companyId mismatch)', async () => {
    const findFirst = vi.fn().mockResolvedValue(null);
    const service = new DocumentsService({
      document: { findFirst },
    } as any);

    await expect(service.findOne(10, 1)).rejects.toThrow(NotFoundException);
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 10, companyId: 1 } }),
    );

    await expect(service.getFileForDownload(10, 1)).rejects.toThrow(
      NotFoundException,
    );
    expect(findFirst).toHaveBeenCalledWith({
      where: { id: 10, companyId: 1 },
    });
  });

  it('chặn Path Traversal (../../.env) khi getFileForDownload gặp đường dẫn ngoài thư mục uploads', async () => {
    const findFirst = vi.fn().mockResolvedValue({
      id: 11,
      companyId: 1,
      documentName: 'evil.pdf',
      filePath: 'uploads/../../.env',
    });
    const service = new DocumentsService({
      document: { findFirst },
    } as any);

    await expect(service.getFileForDownload(11, 1)).rejects.toThrow(
      BadRequestException,
    );
  });
});

describe('DocumentsService (Filter Mapping & Summary Counts)', () => {
  it('mở rộng filter INVOICE/ACCEPTANCE/TAX/OTHER khớp cả các mã module BE khác và vẫn giữ exact-match cho LEGAL_EVIDENCE', async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    const count = vi.fn().mockResolvedValue(0);
    const groupBy = vi.fn().mockResolvedValue([
      { documentType: 'CONTRACT', _count: { _all: 2 } },
      { documentType: 'PURCHASE_INVOICE', _count: { _all: 5 } },
      { documentType: 'ACCEPTANCE_EVIDENCE', _count: { _all: 3 } },
      { documentType: 'LEGAL_EVIDENCE', _count: { _all: 1 } },
      { documentType: 'EMAIL_ATTACHMENT', _count: { _all: 4 } },
    ]);

    const service = new DocumentsService({
      document: { findMany, count, groupBy },
    } as any);

    const invoiceRes = await service.findAll(
      { documentType: 'INVOICE', search: 'FPT', page: 1, limit: 15 },
      2,
    );

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          companyId: 2,
          documentType: { in: ['INVOICE', 'PURCHASE_INVOICE'] },
          documentName: { contains: 'FPT', mode: 'insensitive' },
        },
      }),
    );
    expect(invoiceRes.summary).toEqual({
      totalAll: 15,
      contractCount: 2,
      invoiceCount: 5,
      acceptanceCount: 3,
      taxLegalCount: 1,
      otherCount: 4,
    });

    await service.findAll({ documentType: 'LEGAL_EVIDENCE' }, 2);
    expect(findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: {
          companyId: 2,
          documentType: { equals: 'LEGAL_EVIDENCE', mode: 'insensitive' },
        },
      }),
    );
  });
});
