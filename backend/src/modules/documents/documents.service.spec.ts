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
