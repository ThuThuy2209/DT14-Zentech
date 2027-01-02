// src/utils/dateVn.ts
// Đồng bộ quy ước ngày giờ Việt Nam (Asia/Ho_Chi_Minh, GMT+7) với backend/src/common/utils/date-vn.util.ts
import type { CalendarDayCell } from '../pages/tax-calendar/tax.types';

const VN_TIME_ZONE = 'Asia/Ho_Chi_Minh';

/**
 * Hiển thị ngày theo chuẩn Việt Nam DD/MM/YYYY (GMT+7).
 */
export const formatVnDate = (input?: string | Date | null): string => {
  if (!input) return '—';
  const d = typeof input === 'string' ? new Date(input) : input;
  if (Number.isNaN(d.getTime())) return String(input);
  return d.toLocaleDateString('vi-VN', {
    timeZone: VN_TIME_ZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
};

/**
 * Hiển thị giờ và ngày theo chuẩn Việt Nam HH:mm DD/MM/YYYY (GMT+7).
 */
export const formatVnDateTime = (input?: string | Date | null): string => {
  if (!input) return '—';
  const d = typeof input === 'string' ? new Date(input) : input;
  if (Number.isNaN(d.getTime())) return String(input);
  return d.toLocaleString('vi-VN', {
    timeZone: VN_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
};

/**
 * Chuẩn hóa chuỗi ngày gửi lên API Backend dạng YYYY-MM-DD (trả về undefined nếu rỗng).
 */
export const toApiDate = (input?: string | null): string | undefined => {
  if (!input) return undefined;
  const trimmed = input.trim();
  if (!trimmed) return undefined;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;

  const d = new Date(trimmed);
  if (Number.isNaN(d.getTime())) return undefined;
  return getTodayVnIso(d);
};

/**
 * Lấy chuỗi ngày YYYY-MM-DD theo múi giờ Việt Nam (mặc định là hôm nay).
 */
export const getTodayVnIso = (date: Date = new Date()): string => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: VN_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const year = parts.find((p) => p.type === 'year')?.value ?? '';
  const month = parts.find((p) => p.type === 'month')?.value ?? '';
  const day = parts.find((p) => p.type === 'day')?.value ?? '';
  return `${year}-${month}-${day}`;
};

export const getDaysInMonth = (year: number, month: number): number => {
  return new Date(year, month, 0).getDate();
};

/**
 * Trả về số ô trống đầu tuần (Thứ 2 = 0 ... Chủ nhật = 6) cho ngày 1 của tháng.
 */
export const getMondayStartOffset = (year: number, month: number): number => {
  const jsDay = new Date(year, month - 1, 1).getDay(); // CN = 0, T2 = 1...
  return (jsDay + 6) % 7;
};

export const getQuarter = (month: number): number => {
  return Math.ceil(month / 3);
};

export const stepMonth = (
  year: number,
  month: number,
  delta: -1 | 1
): { year: number; month: number } => {
  const d = new Date(year, month - 1 + delta, 1);
  return { year: d.getFullYear(), month: d.getMonth() + 1 };
};

export const buildMonthGridCells = (
  year: number,
  month: number,
  today: Date = new Date()
): CalendarDayCell[] => {
  const offset = getMondayStartOffset(year, month);
  const totalDays = getDaysInMonth(year, month);
  const prev = stepMonth(year, month, -1);
  const prevMonthDays = getDaysInMonth(prev.year, prev.month);

  const cells: CalendarDayCell[] = [];

  for (let i = offset - 1; i >= 0; i--) {
    cells.push({
      day: prevMonthDays - i,
      isCurrentMonth: false,
    });
  }

  const todayYear = today.getFullYear();
  const todayMonth = today.getMonth() + 1;
  const todayDay = today.getDate();

  for (let day = 1; day <= totalDays; day++) {
    cells.push({
      day,
      isCurrentMonth: true,
      isToday: year === todayYear && month === todayMonth && day === todayDay,
    });
  }

  return cells;
};

export const getDaysRemainingText = (
  targetYear: number,
  targetMonth: number,
  targetDay: number,
  today: Date = new Date()
): string => {
  const startToday = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const target = new Date(targetYear, targetMonth - 1, targetDay).getTime();
  const diffDays = Math.round((target - startToday) / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return 'Hôm nay';
  if (diffDays > 0) return `Còn ${diffDays} ngày`;
  return `Đã qua ${Math.abs(diffDays)} ngày`;
};

export type DashboardPeriodPreset = 'week' | 'month' | 'quarter' | 'year';

/**
 * Trả về khoảng ngày YYYY-MM-DD và nhãn hiển thị theo kỳ (Tuần/Tháng/Quý/Năm) giờ Việt Nam.
 */
export const getPeriodDateRange = (
  preset: DashboardPeriodPreset,
  anchorDate?: Date
): { fromDate: string; toDate: string; label: string } => {
  const todayIso = getTodayVnIso();
  const anchorIso = anchorDate ? getTodayVnIso(anchorDate) : todayIso;
  const isCurrentAnchor = anchorIso === todayIso;
  const [y, m, d] = anchorIso.split('-').map(Number);

  const fmt = (year: number, month: number, day: number) =>
    `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const fmtShort = (dateObj: Date) =>
    `${String(dateObj.getUTCDate()).padStart(2, '0')}/${String(dateObj.getUTCMonth() + 1).padStart(2, '0')}`;

  if (preset === 'week') {
    const dt = new Date(Date.UTC(y, m - 1, d));
    const dayOfWeek = (dt.getUTCDay() + 6) % 7; // Thứ 2 = 0 ... CN = 6
    const start = new Date(dt);
    start.setUTCDate(dt.getUTCDate() - dayOfWeek);
    const end = new Date(start);
    end.setUTCDate(start.getUTCDate() + 6);
    const prefix = isCurrentAnchor ? 'Tuần này' : 'Tuần';
    return {
      fromDate: fmt(start.getUTCFullYear(), start.getUTCMonth() + 1, start.getUTCDate()),
      toDate: fmt(end.getUTCFullYear(), end.getUTCMonth() + 1, end.getUTCDate()),
      label: `${prefix} (${fmtShort(start)} - ${fmtShort(end)})`,
    };
  }

  if (preset === 'month') {
    const lastDay = getDaysInMonth(y, m);
    return {
      fromDate: fmt(y, m, 1),
      toDate: fmt(y, m, lastDay),
      label: `Tháng ${m}/${y}`,
    };
  }

  if (preset === 'quarter') {
    const q = getQuarter(m);
    const qStart = (q - 1) * 3 + 1;
    const qEnd = qStart + 2;
    const lastDay = getDaysInMonth(y, qEnd);
    return {
      fromDate: fmt(y, qStart, 1),
      toDate: fmt(y, qEnd, lastDay),
      label: `Quý ${q}/${y}`,
    };
  }

  return {
    fromDate: `${y}-01-01`,
    toDate: `${y}-12-31`,
    label: `Năm ${y}`,
  };
};
