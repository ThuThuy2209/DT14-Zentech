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
