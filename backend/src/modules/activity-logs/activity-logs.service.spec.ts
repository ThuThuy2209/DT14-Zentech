import { NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { ActivityLogsService } from './activity-logs.service.js';

describe('ActivityLogsService (Multi-Tenant & Secret Sanitization)', () => {
  it('tự động che bí mật trong description khi ghi log và cho phép entityId null', async () => {
    const create = vi.fn().mockResolvedValue({ id: 1 });
    const service = new ActivityLogsService({
      activityLog: { create },
    } as any);

    await service.recordLog({
      userId: null,
      companyId: 2,
      action: 'INTEGRATION_ERROR',
      entityType: 'EMAIL',
      description:
        'Kết nối thất bại postgresql://postgres:TopSecret99@localhost:5432/opc với Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOjF9.sig123',
    });

    expect(create).toHaveBeenCalledTimes(1);
    const data = create.mock.calls[0][0].data;
    expect(data.companyId).toBe(2);
    expect(data.entityId).toBeNull();
    expect(data.description).not.toContain('TopSecret99');
    expect(data.description).not.toContain('sig123');
    expect(data.description).toContain('[REDACTED]');
  });

  it('cô lập truy vấn findAll và findOne theo companyId của từng doanh nghiệp', async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    const count = vi.fn().mockResolvedValue(0);
    const findFirst = vi.fn().mockResolvedValue(null);
    const service = new ActivityLogsService({
      activityLog: { findMany, count, findFirst },
    } as any);

    await service.findAll({ page: 1, limit: 10 } as any, 5);
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ companyId: 5 }),
      }),
    );

    await expect(service.findOne(99, 5)).rejects.toThrow(NotFoundException);
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 99, companyId: 5 },
      }),
    );
  });
});
