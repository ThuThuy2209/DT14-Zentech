import { BadRequestException } from '@nestjs/common';
import dayjs, { type Dayjs } from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat.js';
import timezone from 'dayjs/plugin/timezone.js';
import utc from 'dayjs/plugin/utc.js';

dayjs.extend(utc);
dayjs.extend(timezone);
dayjs.extend(customParseFormat);

/**
 * Quy ước ngày giờ thống nhất toàn hệ thống (múi giờ Việt Nam GMT+7):
 * - Query lọc khoảng ngày: dùng `fromDate` / `toDate` (định dạng `YYYY-MM-DD`).
 * - Cột ngày lịch (`@db.Date`): đặt tên kết thúc bằng `*Date` (`expenseDate`, `dueDate`, `startDate`, `completedDate`...), chuẩn hóa qua `toVnDate()`.
 * - Cột mốc thời gian thực (`TIMESTAMP`): đặt tên kết thúc bằng `*At` (`createdAt`, `importedAt`, `confirmedAt`...), lưu UTC và lọc ngày bằng `getVnDayRange()`.
 */
const VN_TZ = 'Asia/Ho_Chi_Minh';

const DATE_ONLY_FORMATS = [
  'YYYY-MM-DD',
  'YYYY-M-D',
  'YYYY-M-DD',
  'YYYY-MM-D',
  'YYYY/MM/DD',
  'YYYY/M/D',
  'YYYY/M/DD',
  'YYYY/MM/D',
  'DD/MM/YYYY',
  'D/M/YYYY',
  'D/MM/YYYY',
  'DD/M/YYYY',
  'DD-MM-YYYY',
  'D-M-YYYY',
  'D-MM-YYYY',
  'DD-M-YYYY',
];

/**
 * Chốt đúng ngày theo lịch Việt Nam (UTC+7), sau đó đưa về mốc 00:00:00.000Z (UTC+0).
 *
 * @param dateInput Date | YYYY-MM-DD | DD/MM/YYYY | ISO
 * @example
 * // Lúc 02:00 sáng 06/12 giờ VN (tức 19:00 ngày 05/12 giờ UTC):
 * // - Nếu convert vật lý thường: sẽ bị lùi về 2026-12-05T19:00:00.000Z (sai ngày VN)
 * // - Hàm này giữ đúng lịch VN : vd trả về 2026-12-06T00:00:00.000Z thực chất là object Dayjs
 * // vd convertToVnDateUTC('2026-12-06T02:00:00+07:00');
 */

function convertToVnDateUTC(dateInput: Date | string): Dayjs {
  if (typeof dateInput === 'string') {
    const raw = dateInput.trim();
    if (!raw) {
      throw new BadRequestException('Giá trị ngày không được để trống');
    }

    // Chuỗi chỉ gồm ngày (YYYY-MM-DD, YYYY/MM/DD, DD/MM/YYYY, DD-MM-YYYY...)
    if (/^\d+[/-]\d+[/-]\d+$/.test(raw)) {
      for (const fmt of DATE_ONLY_FORMATS) {
        const parsed = dayjs.utc(raw, fmt, true);
        if (parsed.isValid()) return parsed;
      }
      throw new BadRequestException(`Ngày tháng không hợp lệ: "${raw}"`);
    }

    // Chặn ngày tháng sai trong chuỗi ISO (vd: 2026-02-31T00:00:00Z tự nhảy sang tháng 3)
    if (
      /^\d{4}-\d{2}-\d{2}[T ]/.test(raw) &&
      !dayjs.utc(raw.slice(0, 10), 'YYYY-MM-DD', true).isValid()
    ) {
      throw new BadRequestException(`Ngày tháng không hợp lệ: "${raw}"`);
    }
    // kt múi giờ
    const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw);
    // true -> convert sang giờ VN,
    // false -> giờ VN luôn
    const parsed = hasTimezone ? dayjs(raw).tz(VN_TZ) : dayjs.tz(raw, VN_TZ);
    if (!parsed.isValid()) {
      throw new BadRequestException(
        `Định dạng ngày tháng không hợp lệ: "${raw}"`,
      );
    }

    return dayjs.utc(parsed.format('YYYY-MM-DD'));
  }

  if (dateInput instanceof Date) {
    const parsed = dayjs(dateInput);
    if (!parsed.isValid()) {
      throw new BadRequestException('Đối tượng Date không hợp lệ');
    }
    return dayjs.utc(parsed.tz(VN_TZ).format('YYYY-MM-DD'));
  }

  throw new BadRequestException('Kiểu dữ liệu ngày tháng không hợp lệ');
}

/**
 * @param dateInput Date | YYYY-MM-DD | DD/MM/YYYY | ISO
 * @example
 * // convertToVnDateUTC('2026-12-06T02:00:00+07:00');
 * // --> trả về object Dayjs
 *
 * // convertToVnDateUTC(...).toDate();
 * // --> 2026-12-06T00:00:00.000Z
 * // - giải quyết `@db.Date` của PostgreSQL chỉ lưu ngày-tháng-năm.
 */
export function toVnDate(dateInput: Date | string): Date {
  return convertToVnDateUTC(dateInput).toDate();
}

/** Lấy ngày hôm nay theo giờ Việt Nam (00:00:00.000Z)
 *
 * @example
 * // convertToVnDateUTC('2026-12-06T02:00:00+07:00');
 * // --> trả về object Dayjs
 *
 * // convertToVnDateUTC(...).toDate();
 * // --> 2026-12-06T00:00:00.000Z
 */
export function getTodayVnDate(): Date {
  return convertToVnDateUTC(new Date()).toDate();
}

/** Cộng/trừ số ngày trên ngày Việt Nam */
export function addDaysToVnDate(baseDate: Date | string, days: number): Date {
  return convertToVnDateUTC(baseDate).add(days, 'day').toDate();
}

/**
 * Tính số ngày chênh lệch (toDate - fromDate)
 * @returns number
 * */
export function diffVnDays(
  fromDate: Date | string,
  toDate: Date | string,
): number {
  return convertToVnDateUTC(toDate).diff(convertToVnDateUTC(fromDate), 'day');
}

/** Tính số ngày còn lại từ hôm nay đến hạn (âm = quá hạn, 0 = hôm nay, dương = còn hạn) */
export function diffVnDaysFromToday(dueDate: Date | string): number {
  return diffVnDays(getTodayVnDate(), dueDate);
}

/**
 * @param dateInput Date | YYYY-MM-DD | DD/MM/YYYY | ISO
 * @param style: KDL muốn xuất ra 'iso' | 'vn' | 'compact'
 * @example
 * // convertToVnDateUTC('2026-12-06T02:00:00+07:00');
 * // --> trả về object Dayjs
 *
 * // if iso KQ:
 * // iso Date: 2026-12-06
 * // iso DateTime: 2026-12-06T00:00:00.000Z
 * */
export function formatVnDate(
  dateInput: Date | string = new Date(),
  style: 'iso' | 'vn' | 'compact' = 'iso',
): string {
  const vnDate = convertToVnDateUTC(dateInput);
  if (style === 'vn') return vnDate.format('DD/MM/YYYY');
  if (style === 'compact') return vnDate.format('YYYYMMDD');
  return vnDate.format('YYYY-MM-DD');
}

/**
 * Lấy năm theo giờ Việt Nam
 * @example
 * // convertToVnDateUTC('2026-12-06T02:00:00+07:00');
 * // --> trả về object Dayjs
 *
 * // convertToVnDateUTC(...).year();
 * // --> 2026
 */
export function getVnYear(dateInput: Date | string = new Date()): number {
  return convertToVnDateUTC(dateInput).year();
}

/**
 * Lấy chuỗi YYYYMM theo giờ Việt Nam
 *
 * @example
 * // convertToVnDateUTC('2026-12-06T02:00:00+07:00');
 * // --> trả về object Dayjs
 *
 * // convertToVnDateUTC(...).format('YYYYMM');
 * // --> 202612
 */

export function getVnYearMonth(dateInput: Date | string = new Date()): string {
  return convertToVnDateUTC(dateInput).format('YYYYMM');
}

/** Hàm KT ngày bắt đầu phải nhỏ hơn ngày kết thúc */
export function assertValidDateRange(
  fromDate?: Date | string | null,
  toDate?: Date | string | null,
  fromLabel = 'Ngày bắt đầu',
  toLabel = 'Ngày kết thúc',
): void {
  if (!fromDate || !toDate) return;
  if (diffVnDays(fromDate, toDate) < 0) {
    throw new BadRequestException(`${fromLabel} không được lớn hơn ${toLabel}`);
  }
}

/**\
 * @param
 * fromDate
 * toDate
 * @returns
 * Trả về khoảng ngày lịch đã lọc theo mốc giờ vn
 */
export function getVnDateOnlyRange(
  fromDate?: string,
  toDate?: string,
): { gte?: Date; lte?: Date } | undefined {
  if (!fromDate && !toDate) return undefined;
  assertValidDateRange(
    fromDate,
    toDate,
    'Từ ngày (fromDate)',
    'Đến ngày (toDate)',
  );
  const range: { gte?: Date; lte?: Date } = {};
  if (fromDate) range.gte = toVnDate(fromDate);
  if (toDate) range.lte = toVnDate(toDate);
  return range;
}

/**
 *  Lấy khoảng cách ngày từ ngày bắt đầu đến ngày kết thúc
 *  @param fromDate YYYY-MM-DD | DD/MM/YYYY | ISO
 *  @param toDate YYYY-MM-DD | DD/MM/YYYY | ISO
 *  @returns
 ** { gte: Date, lte: Date } | undefined
 */
export function getVnDayRange(
  fromDate?: string,
  toDate?: string,
): { gte?: Date; lte?: Date } | undefined {
  if (!fromDate && !toDate) return undefined;
  assertValidDateRange(
    fromDate,
    toDate,
    'Từ ngày (fromDate)',
    'Đến ngày (toDate)',
  );
  const range: { gte?: Date; lte?: Date } = {};
  // fomatdatVnDate vd 5/12/2026 -> 2026-12-05
  // tz(.., VN_TZ) -> 2026-12-05T00:00:00+07:00
  // startOf lấy ra giờ 0h đầu ngày 0p0s
  // thực chất mấy đoạn trên là object Dayjs,
  // nhưng nhờ toDate -> object Date js
  if (fromDate) {
    range.gte = dayjs
      .tz(formatVnDate(fromDate, 'iso'), VN_TZ)
      .startOf('day')
      .toDate();
  }
  if (toDate) {
    range.lte = dayjs
      .tz(formatVnDate(toDate, 'iso'), VN_TZ)
      .endOf('day')
      .toDate();
  }
  return range;
}

/** Sinh mã chứng từ dạng `<PREFIX>-YYYYMM-XXXX` */
export function buildNextMonthlyCode(
  prefixTag: string,
  existingCodes: string[],
  dateInput?: Date | string,
): string {
  const prefix = `${prefixTag}-${getVnYearMonth(dateInput)}-`;
  let maxSeq = 0;
  // Tìm số thứ tự lớn nhất trong các mã hiện có
  for (const code of existingCodes) {
    if (!code.startsWith(prefix)) continue;
    // cắt bỏ prefix, lấy phần số thứ tự phía sau
    const suffix = code.slice(prefix.length);
    if (/^\d+$/.test(suffix)) {
      maxSeq = Math.max(maxSeq, Number(suffix));
    }
  }
  // tăng số thứ tự lên 1, padStart(4, '0') để thành 4 chữ số, ghép lại với prefix
  // vd: prefix = 'NT-202312-', maxSeq = 42 -> return 'NT-202312-0043'
  return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
}
