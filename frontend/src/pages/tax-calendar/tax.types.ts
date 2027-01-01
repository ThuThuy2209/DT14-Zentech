// src/pages/tax-calendar/tax.types.ts
export interface FilingHistoryItem {
  id: string;
  formName: string;
  period: string;
  submitDate: string;
  txnCode: string;
  payableAmount: string;
  status: string;
  statusColor: string;
}

export interface CalendarDayCell {
  day: number;
  isCurrentMonth: boolean;
  isInfo?: boolean;
  isToday?: boolean;
  isUrgent?: boolean;
  hasInsurance?: boolean;
  isDue?: boolean;
}
