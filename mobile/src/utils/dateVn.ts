// src/utils/dateVn.ts

const pad2 = (n: number): string => String(n).padStart(2, '0');

/** Định dạng ngày DD/MM/YYYY */
export const formatVnDate = (input?: string | Date | null): string => {
  if (!input) return '—';
  const d = typeof input === 'string' ? new Date(input) : input;
  if (Number.isNaN(d.getTime())) return String(input);
  return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`;
};

/** Định dạng giờ và ngày HH:mm DD/MM/YYYY */
export const formatVnDateTime = (input?: string | Date | null): string => {
  if (!input) return '—';
  const d = typeof input === 'string' ? new Date(input) : input;
  if (Number.isNaN(d.getTime())) return String(input);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())} ${formatVnDate(d)}`;
};

/** Trả về quý hiện tại (1..4) */
export const getCurrentQuarter = (date: Date = new Date()): number => {
  return Math.ceil((date.getMonth() + 1) / 3);
};

/** Trả về chuỗi ngày hôm nay dạng YYYY-MM-DD */
export const getTodayIso = (date: Date = new Date()): string => {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
};

export interface CalendarDayCell {
  day: number;
  isCurrentMonth: boolean;
  isToday?: boolean;
  isUrgent?: boolean;
  isDue?: boolean;
}

export const getDaysInMonth = (year: number, month: number): number => {
  return new Date(year, month, 0).getDate();
};

export const getMondayStartOffset = (year: number, month: number): number => {
  const jsDay = new Date(year, month - 1, 1).getDay(); // CN = 0, T2 = 1
  return (jsDay + 6) % 7;
};

export const getQuarter = (month: number): number => Math.ceil(month / 3);

export const stepMonth = (year: number, month: number, delta: -1 | 1): { year: number; month: number } => {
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
    cells.push({ day: prevMonthDays - i, isCurrentMonth: false });
  }

  const todayYear = today.getFullYear();
  const todayMonth = today.getMonth() + 1;
  const todayDay = today.getDate();

  for (let day = 1; day <= totalDays; day++) {
    cells.push({
      day,
      isCurrentMonth: true,
      isToday: year === todayYear && month === todayMonth && day === todayDay,
      isUrgent: day === 20,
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
