// src/pages/tax-calendar/tax.types.ts
export interface InsuranceConfig {
  deadlineDay: number;
  remindDaysBefore: number;
  baseSalary: number;
  employeesCount: number;
  unitCode: string;
  agencyName: string;
  bankAccount: string;
  isPaid: boolean;
  paidDate: string;
  autoRemindEnabled: boolean;
  notifyEmail: boolean;
  notifyInApp: boolean;
}

export interface InsuranceHistoryItem {
  id: string;
  period: string;
  amount: string;
  payDate: string;
  bankRef: string;
  status: string;
  agency: string;
}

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
