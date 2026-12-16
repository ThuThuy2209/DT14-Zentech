import { BadRequestException } from '@nestjs/common';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  addDaysToVnDate,
  assertValidDateRange,
  buildNextMonthlyCode,
  diffVnDays,
  diffVnDaysFromToday,
  formatVnDate,
  getTodayVnDate,
  getVnDateOnlyRange,
  getVnDayRange,
  getVnYear,
  getVnYearMonth,
  toVnDate,
} from './date-vn.util.js';

describe('date-vn.util', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('lấy đúng ngày VN trong khung 00:00–06:59 GMT+7', () => {
    // 2026-12-04 01:00:00 GMT+7 === 2026-12-03 18:00:00 UTC
    vi.setSystemTime(new Date('2026-12-03T18:00:00.000Z'));

    expect(getTodayVnDate().toISOString()).toBe('2026-12-04T00:00:00.000Z');
    expect(diffVnDaysFromToday('2026-12-04')).toBe(0);
    expect(diffVnDaysFromToday('2026-12-03')).toBe(-1);
    expect(diffVnDaysFromToday('2026-12-11')).toBe(7);
  });

  it('giữ đúng ngày VN trước nửa đêm GMT+7', () => {
    // 2026-12-03 23:59:59 GMT+7 === 2026-12-03 16:59:59 UTC
    vi.setSystemTime(new Date('2026-12-03T16:59:59.000Z'));

    expect(getTodayVnDate().toISOString()).toBe('2026-12-03T00:00:00.000Z');
  });

  it('chuẩn hóa đúng YYYY-MM-DD, DD/MM/YYYY và ISO có múi giờ về ngày lịch VN', () => {
    expect(toVnDate('2026-12-04').toISOString()).toBe(
      '2026-12-04T00:00:00.000Z',
    );
    expect(toVnDate('2026/12/4').toISOString()).toBe(
      '2026-12-04T00:00:00.000Z',
    );
    expect(toVnDate('25/10/2026').toISOString()).toBe(
      '2026-10-25T00:00:00.000Z',
    );
    expect(toVnDate('4/12/2026').toISOString()).toBe(
      '2026-12-04T00:00:00.000Z',
    );
    expect(toVnDate('03-12-2026').toISOString()).toBe(
      '2026-12-03T00:00:00.000Z',
    );
    // 2026-12-03T17:00:00.000Z === 2026-12-04 00:00:00 GMT+7
    expect(toVnDate('2026-12-03T17:00:00.000Z').toISOString()).toBe(
      '2026-12-04T00:00:00.000Z',
    );
    expect(toVnDate('2026-12-04T00:00:00+07:00').toISOString()).toBe(
      '2026-12-04T00:00:00.000Z',
    );
    expect(toVnDate('2026-12-04T02:00:00').toISOString()).toBe(
      '2026-12-04T00:00:00.000Z',
    );
    expect(() => toVnDate('2026-02-31')).toThrow(BadRequestException);
    expect(() => toVnDate('2026-02-31T00:00:00Z')).toThrow(BadRequestException);
    expect(() => toVnDate('not-a-date')).toThrow(BadRequestException);
  });

  it('cộng ngày và tính chênh lệch chuẩn theo ngày lịch không lệch giờ', () => {
    expect(addDaysToVnDate('2026-12-03', 30).toISOString()).toBe(
      '2027-01-02T00:00:00.000Z',
    );
    expect(
      diffVnDays(
        toVnDate('2026-12-03'),
        new Date('2026-12-04T12:00:00.000Z'),
      ),
    ).toBe(1);
    // 2026-12-03T18:00:00Z là 2026-12-04 01:00+07
    expect(
      diffVnDays(
        toVnDate('2026-12-04'),
        new Date('2026-12-03T18:00:00.000Z'),
      ),
    ).toBe(0);
  });

  it('lấy đúng năm, YYYYMM, format ngày và khoảng lọc ngày theo GMT+7', () => {
    // 2027-01-01 01:00:00 GMT+7 === 2026-12-31 18:00:00 UTC
    vi.setSystemTime(new Date('2026-12-31T18:00:00.000Z'));

    expect(getVnYear()).toBe(2027);
    expect(getVnYearMonth()).toBe('202701');
    expect(formatVnDate(new Date(), 'compact')).toBe('20270101');
    expect(formatVnDate('2026-12-05', 'vn')).toBe('05/12/2026');
    expect(formatVnDate('25/10/2026', 'iso')).toBe('2026-10-25');

    const range = getVnDayRange('2026-12-03', '2026-12-03');
    expect(range?.gte?.toISOString()).toBe('2026-12-02T17:00:00.000Z');
    expect(range?.lte?.toISOString()).toBe('2026-12-03T16:59:59.999Z');

    const isoRange = getVnDayRange(
      '2026-12-02T17:00:00.000Z',
      '2026-12-03T16:59:59.000Z',
    );
    expect(isoRange?.gte?.toISOString()).toBe('2026-12-02T17:00:00.000Z');
    expect(isoRange?.lte?.toISOString()).toBe('2026-12-03T16:59:59.999Z');
  });

  it('sinh mã chứng từ theo tháng dựa trên số lớn nhất hiện có và bỏ qua mã tùy chỉnh', () => {
    vi.setSystemTime(new Date('2026-12-04T03:00:00.000Z'));
    expect(
      buildNextMonthlyCode('HD', [
        'HD-202612-0001',
        'HD-202612-0005',
        'HD-202612-CUSTOM',
      ]),
    ).toBe('HD-202612-0006');
    expect(buildNextMonthlyCode('BG', [])).toBe('BG-202612-0001');
  });

  it('chặn khoảng ngày không hợp lệ khi fromDate lớn hơn toDate', () => {
    expect(() => assertValidDateRange('2026-12-01', '2026-12-05')).not.toThrow();
    expect(() => assertValidDateRange('2026-12-05', '2026-12-05')).not.toThrow();
    expect(() => assertValidDateRange('2026-12-10', '2026-12-05')).toThrow(
      BadRequestException,
    );
    expect(() => getVnDayRange('2026-12-10', '2026-12-05')).toThrow(
      BadRequestException,
    );
    expect(() => getVnDateOnlyRange('2026-12-10', '2026-12-05')).toThrow(
      BadRequestException,
    );

    const dateOnlyRange = getVnDateOnlyRange('01/12/2026', '2026-12-05');
    expect(dateOnlyRange?.gte?.toISOString()).toBe('2026-12-01T00:00:00.000Z');
    expect(dateOnlyRange?.lte?.toISOString()).toBe('2026-12-05T00:00:00.000Z');
    expect(getVnDateOnlyRange()).toBeUndefined();
  });
});
