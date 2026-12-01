// src/utils/calendar.ts
import type { CalendarDayCell } from '../pages/tax-calendar/tax.types';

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
      isInfo: day === 15,
      isUrgent: day === 20,
      hasInsurance: day === 20,
      isDue: (month === 11 || [1, 4, 7, 10].includes(month)) && day === 30,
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
