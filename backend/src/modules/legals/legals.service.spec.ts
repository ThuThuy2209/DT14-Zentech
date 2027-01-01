import { afterEach, describe, expect, it, vi } from 'vitest';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { LegalsService } from './legals.service.js';

describe('LegalsService', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('tính computedStatus chuẩn GMT+7, luôn lọc ACTIVE theo tenant và lọc ?status=PENDING không lẫn OVERDUE', async () => {
    // 2026-12-04 01:30:00 GMT+7 === 2026-12-03 18:30:00 UTC
    vi.setSystemTime(new Date('2026-12-03T18:30:00.000Z'));

    const findMany = vi.fn().mockResolvedValue([
      {
        id: 1,
        periodName: 'Quá hạn thật',
        dueDate: new Date('2026-12-03T00:00:00.000Z'),
        status: 'PENDING',
        obligation: { applicability: 'APPLICABLE', obligationType: null },
        evidenceDocument: null,
      },
      {
        id: 2,
        periodName: 'Đang làm chưa đến hạn',
        dueDate: new Date('2026-12-20T00:00:00.000Z'),
        status: 'IN_PROGRESS',
        obligation: { applicability: 'APPLICABLE', obligationType: null },
        evidenceDocument: null,
      },
      {
        id: 3,
        periodName: 'Chưa xác minh',
        dueDate: new Date('2026-12-01T00:00:00.000Z'),
        status: 'PENDING',
        obligation: {
          applicability: 'NEEDS_VERIFICATION',
          obligationType: null,
        },
        evidenceDocument: null,
      },
      {
        id: 4,
        periodName: 'Không áp dụng',
        dueDate: new Date('2026-12-01T00:00:00.000Z'),
        status: 'PENDING',
        obligation: {
          applicability: 'NOT_APPLICABLE',
          obligationType: null,
        },
        evidenceDocument: null,
      },
    ]);

    const service = new LegalsService({
      legalObligationPeriod: { findMany },
    } as any);

    const periods = await service.getPeriods({}, 7);

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          obligation: { status: 'ACTIVE', companyId: 7 },
        },
      }),
    );

    expect(periods[0].daysRemaining).toBe(-1);
    expect(periods[0].computedStatus).toBe('OVERDUE');
    expect(periods[1].daysRemaining).toBe(16);
    expect(periods[1].computedStatus).toBe('IN_PROGRESS');
    expect(periods[2].computedStatus).toBe('NEEDS_VERIFICATION');
    expect(periods[3].computedStatus).toBe('NOT_APPLICABLE');

    const pendingOnly = await service.getPeriods({ status: 'PENDING' }, 7);
    expect(pendingOnly).toHaveLength(0);

    const overdueOnly = await service.getPeriods({ status: 'OVERDUE' }, 7);
    expect(overdueOnly.map((p) => p.id)).toEqual([1]);
  });

  it('kiểm tra dữ liệu chặt chẽ khi tạo nghĩa vụ: chặn tên toàn khoảng trắng, loại đã khóa, URL độc hại và thiếu dueDate', async () => {
    const mockPrisma = {
      legalObligationType: {
        findUnique: vi.fn().mockResolvedValue({ id: 2n, isActive: false }),
      },
      $transaction: vi.fn(),
    } as any;
    const service = new LegalsService(mockPrisma);

    await expect(
      service.create({ obligationName: '   ' }, 1, 7),
    ).rejects.toBeInstanceOf(BadRequestException);

    await expect(
      service.create(
        { obligationName: 'Nộp BHXH', sourceUrl: 'javascript:alert(1)' },
        1,
        7,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    await expect(
      service.create(
        { obligationName: 'Nộp BHXH', obligationTypeId: 2 },
        1,
        7,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);

    mockPrisma.legalObligationType.findUnique.mockResolvedValue({
      id: 1n,
      isActive: true,
    });
    await expect(
      service.create(
        {
          obligationName: 'Nộp BHXH',
          obligationTypeId: 1,
          periodName: 'Tháng 12/2026',
        },
        1,
        7,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('chặn tạo/cập nhật kỳ khi gắn tài liệu khác công ty hoặc startDate > dueDate', async () => {
    const tx = {
      legalObligationPeriod: {
        update: vi.fn().mockResolvedValue({
          id: 50,
          periodName: 'Tháng 12/2026',
          dueDate: new Date('2026-12-31T00:00:00.000Z'),
          status: 'PENDING',
          completedDate: null,
          obligation: {
            obligationName: 'Nộp BHXH',
            applicability: 'APPLICABLE',
          },
        }),
      },
      activityLog: { create: vi.fn().mockResolvedValue({}) },
    };
    const mockPrisma = {
      legalObligationPeriod: {
        findFirst: vi.fn().mockResolvedValue({
          id: 50,
          periodName: 'Tháng 12/2026',
          startDate: new Date('2026-12-01T00:00:00.000Z'),
          dueDate: new Date('2026-12-31T00:00:00.000Z'),
          completedDate: new Date('2026-12-20T00:00:00.000Z'),
          status: 'COMPLETED',
          obligation: {
            obligationName: 'Nộp BHXH',
            applicability: 'APPLICABLE',
          },
        }),
      },
      document: {
        findFirst: vi.fn().mockResolvedValue(null),
      },
      $transaction: vi.fn((cb: any) => cb(tx)),
    } as any;

    const service = new LegalsService(mockPrisma);

    await expect(
      service.updatePeriod(50, { evidenceDocumentId: 999 }, 1, 7),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(mockPrisma.document.findFirst).toHaveBeenCalledWith({
      where: { id: 999, companyId: 7 },
      select: { id: true },
    });

    await expect(
      service.completePeriod(50, { evidenceDocumentId: 999 }, 1, 7),
    ).rejects.toBeInstanceOf(NotFoundException);

    await expect(
      service.updatePeriod(50, { startDate: '2027-01-05' }, 1, 7),
    ).rejects.toBeInstanceOf(BadRequestException);

    await service.updatePeriod(50, { status: 'PENDING' }, 1, 7);
    expect(tx.legalObligationPeriod.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'PENDING',
          completedDate: null,
        }),
      }),
    );
  });

  it('xóa nghĩa vụ pháp lý trong transaction: gỡ tham chiếu chưa duyệt, chặn nếu gắn tờ khai đã duyệt hoặc khác công ty', async () => {
    const tx = {
      legalObligation: {
        findFirst: vi
          .fn()
          .mockResolvedValueOnce({
            id: 10,
            obligationName: 'Nghĩa vụ test',
            periods: [{ id: 101 }, { id: 102 }],
          })
          .mockResolvedValueOnce({
            id: 10,
            obligationName: 'Nghĩa vụ test',
            periods: [{ id: 101 }, { id: 102 }],
          })
          .mockResolvedValueOnce(null),
        delete: vi.fn().mockResolvedValue({ id: 10 }),
      },
      approvalRequest: {
        findFirst: vi.fn().mockResolvedValueOnce(null).mockResolvedValueOnce({
          id: 5,
          title: 'Tờ khai GTGT Quý 4/2026',
        }),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      activityLog: { create: vi.fn().mockResolvedValue({}) },
    };
    const mockPrisma = {
      $transaction: vi.fn((cb: any) => cb(tx)),
    } as any;

    const service = new LegalsService(mockPrisma);

    const removed = await service.remove(10, 1, 7);
    expect(removed).toEqual({ id: 10 });
    expect(tx.legalObligation.findFirst).toHaveBeenCalledWith({
      where: { id: 10, companyId: 7 },
      include: { periods: { select: { id: true } } },
    });
    expect(tx.approvalRequest.updateMany).toHaveBeenCalledWith({
      where: {
        approvalType: 'TAX_DECLARATION',
        referenceId: { in: [101, 102] },
        companyId: 7,
      },
      data: { referenceId: null },
    });
    expect(tx.legalObligation.delete).toHaveBeenCalledWith({
      where: { id: 10 },
    });

    await expect(service.remove(10, 1, 7)).rejects.toBeInstanceOf(
      BadRequestException,
    );

    await expect(service.remove(99, 1, 7)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('xóa kỳ nghĩa vụ pháp lý trong transaction: thành công, chặn nếu gắn tờ khai đã duyệt và chặn khác công ty', async () => {
    const tx = {
      legalObligationPeriod: {
        findFirst: vi
          .fn()
          .mockResolvedValueOnce({
            id: 201,
            periodName: 'Tháng 12/2026',
            obligation: { obligationName: 'Nộp BHXH' },
          })
          .mockResolvedValueOnce({
            id: 201,
            periodName: 'Tháng 12/2026',
            obligation: { obligationName: 'Nộp BHXH' },
          })
          .mockResolvedValueOnce(null),
        delete: vi.fn().mockResolvedValue({ id: 201 }),
      },
      approvalRequest: {
        findFirst: vi.fn().mockResolvedValueOnce(null).mockResolvedValueOnce({
          id: 9,
          title: 'Tờ khai GTGT Tháng 12/2026',
        }),
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
      },
      activityLog: { create: vi.fn().mockResolvedValue({}) },
    };
    const mockPrisma = {
      $transaction: vi.fn((cb: any) => cb(tx)),
    } as any;

    const service = new LegalsService(mockPrisma);

    const removed = await service.removePeriod(201, 1, 7);
    expect(removed).toEqual({ id: 201 });
    expect(tx.legalObligationPeriod.findFirst).toHaveBeenCalledWith({
      where: { id: 201, obligation: { companyId: 7 } },
      include: { obligation: true },
    });
    expect(tx.legalObligationPeriod.delete).toHaveBeenCalledWith({
      where: { id: 201 },
    });

    await expect(service.removePeriod(201, 1, 7)).rejects.toBeInstanceOf(
      BadRequestException,
    );

    await expect(service.removePeriod(999, 1, 7)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('update chặn tên toàn khoảng trắng, URL độc hại và loại nghĩa vụ không tồn tại', async () => {
    const mockPrisma = {
      legalObligation: {
        findFirst: vi
          .fn()
          .mockResolvedValue({ id: 10, obligationName: 'Nộp BHXH' }),
      },
      legalObligationType: {
        findUnique: vi.fn().mockResolvedValue(null),
      },
      $transaction: vi.fn(),
    } as any;

    const service = new LegalsService(mockPrisma);

    await expect(
      service.update(10, { obligationName: '  ' }, 1, 7),
    ).rejects.toBeInstanceOf(BadRequestException);

    await expect(
      service.update(10, { sourceUrl: 'data:text/html,x' }, 1, 7),
    ).rejects.toBeInstanceOf(BadRequestException);

    await expect(
      service.update(10, { obligationTypeId: 88 }, 1, 7),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
