import { afterEach, describe, expect, it, vi } from 'vitest';
import { LegalsService } from './legals.service.js';

describe('LegalsService', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('tính computedStatus chuẩn GMT+7 và không đánh quá hạn với nghĩa vụ NEEDS_VERIFICATION / NOT_APPLICABLE', async () => {
    // 2026-12-04 01:30:00 GMT+7 === 2026-12-03 18:30:00 UTC
    vi.setSystemTime(new Date('2026-12-03T18:30:00.000Z'));

    const mockPrisma = {
      legalObligationPeriod: {
        findMany: vi.fn().mockResolvedValue([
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
        ]),
      },
    } as any;

    const service = new LegalsService(mockPrisma);
    const periods = await service.getPeriods({});

    expect(periods[0].daysRemaining).toBe(-1);
    expect(periods[0].computedStatus).toBe('OVERDUE');

    expect(periods[1].daysRemaining).toBe(16);
    expect(periods[1].computedStatus).toBe('IN_PROGRESS');

    expect(periods[2].computedStatus).toBe('NEEDS_VERIFICATION');
    expect(periods[3].computedStatus).toBe('NOT_APPLICABLE');
  });
});
