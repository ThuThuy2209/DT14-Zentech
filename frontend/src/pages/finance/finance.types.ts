// src/pages/finance/finance.types.ts
import type { ReceivableInstallmentProgress } from '../../services/receivableService';

export type MainTabType = 'debt' | 'cashflow' | 'reconcile' | 'expenses' | 'bank';
export type DebtTabType = 'ALL' | 'OVERDUE' | 'DUE_SOON' | 'NOT_DUE' | 'PAID';
export type ReconcileFilterType = 'all' | 'fully_paid' | 'partial' | 'unpaid' | 'overdue';

export interface DebtLatestReminder {
  approvalId: number;
  status: string;
  sendStatus?: string | null;
  sentAt?: string | null;
  reviewedAt?: string | null;
}

export interface DebtRecord {
  id: string;
  salesInvoiceId?: number;
  invoiceNumber: string;
  invoiceDate: string;
  dueDate: string;
  effectiveDueDate?: string | null;
  overdueInstallmentNo?: number | null;
  recipientEmail?: string;
  companyName: string;
  taxId: string;
  phone?: string;
  contractCode?: string;
  contractName?: string;
  totalValue: number;
  paidValue: number;
  remainingDebt: number;
  paymentStatus: string;
  agingStatus: string;
  isOverdue: boolean;
  isDueSoon: boolean;
  isPaid: boolean;
  overdueDays: number;
  latestReminder?: DebtLatestReminder | null;
  installmentProgress?: ReceivableInstallmentProgress[];
}

export interface DebtDraftFormState {
  approvalId?: number;
  recipient: string;
  subject: string;
  content: string;
  errorMessage?: string;
}

export interface DebtPaymentFormState {
  amount: string;
  paymentDate: string;
  paymentMethod: 'BANK_TRANSFER' | 'CASH' | 'CREDIT_CARD' | 'OTHER';
  transactionReference: string;
  note: string;
  installment?: number;
}

export interface PaymentEntry {
  id: string;
  date: string;
  amount: number;
  method: 'bank_transfer' | 'cash' | 'other';
  referenceNo: string;
  note: string;
  verified: boolean;
}

export interface ReconcileRecord {
  id: string;
  avatarText: string;
  avatarBg: string;
  companyName: string;
  taxId: string;
  contractCode: string;
  contractName: string;
  invoiceNo: string;
  invoiceDate: string;
  dueDate: string;
  totalValue: number;
  payments: PaymentEntry[];
  status: 'fully_paid' | 'partial' | 'unpaid' | 'overdue';
  note?: string;
}

export interface ApiNoticeState {
  type: 'success' | 'error';
  message: string;
}
