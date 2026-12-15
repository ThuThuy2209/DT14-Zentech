import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NotFoundException } from '@nestjs/common';
import { ActivityLogsService } from './activity-logs.service.js';

describe('ActivityLogsService (FR-124..126 / NFR-SEC-09)', () => {
  let service: ActivityLogsService;
  let prismaMock: any;

  beforeEach(() => {
    prismaMock = {
      activityLog: {
        create: vi.fn().mockImplementation(({ data }) => Promise.resolve({ id: 1, ...data })),
        findMany: vi.fn().mockResolvedValue([]),
        count: vi.fn().mockResolvedValue(0),
        findUnique: vi.fn(),
      },
    };
    service = new ActivityLogsService(prismaMock);
  });

  it('recordLog tự động lọc bỏ mật khẩu / token nhạy cảm trước khi lưu DB (NFR-SEC-09)', async () => {
    await service.recordLog({
      userId: 1,
      action: 'TEST_ACTION',
      entityType: 'SYSTEM',
      entityId: 10,
      description: 'Lỗi kết nối postgresql://postgres:SecretPass@db:5432/opc với password="MyPass123"',
    });

    expect(prismaMock.activityLog.create).toHaveBeenCalledOnce();
    const saved = prismaMock.activityLog.create.mock.calls[0][0].data;
    expect(saved.description).not.toContain('SecretPass');
    expect(saved.description).not.toContain('MyPass123');
    expect(saved.description).toContain('[REDACTED]');
  });

  it('recordIntegrationError ghi nhận lỗi tích hợp với chuẩn action INTEGRATION_ERROR_* (FR-126)', async () => {
    await service.recordIntegrationError({
      userId: 1,
      integration: 'OCR',
      entityType: 'PURCHASE_INVOICE',
      entityId: 25,
      errorMessage: 'AI Service timeout tại http://ai_service:5000',
    });

    const saved = prismaMock.activityLog.create.mock.calls[0][0].data;
    expect(saved.action).toBe('INTEGRATION_ERROR_OCR');
    expect(saved.entityType).toBe('PURCHASE_INVOICE');
    expect(saved.description).toContain('[Lỗi tích hợp OCR]');
  });

  it('findAll hỗ trợ lọc theo action, entityType, search và phân trang', async () => {
    prismaMock.activityLog.findMany.mockResolvedValue([
      { id: 5, action: 'APPROVE_REQUEST', entityType: 'APPROVAL_REQUEST', entityId: 2 },
    ]);
    prismaMock.activityLog.count.mockResolvedValue(1);

    const result = await service.findAll({
      action: 'APPROVE',
      entityType: 'APPROVAL_REQUEST',
      search: 'duyệt',
      page: 1,
      limit: 10,
    });

    expect(result.total).toBe(1);
    expect(result.items).toHaveLength(1);
    expect(result.totalPages).toBe(1);
  });

  it('findOne ném NotFoundException khi không tồn tại bản ghi nhật ký', async () => {
    prismaMock.activityLog.findUnique.mockResolvedValue(null);

    await expect(service.findOne(999)).rejects.toThrow(NotFoundException);
  });
});
