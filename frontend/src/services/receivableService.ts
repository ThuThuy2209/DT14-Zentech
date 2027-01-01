// src/services/receivableService.ts
import { del, get, post } from '../utils/request';
import type { ApiResponse } from '../utils/request';
import type { ApprovalRequestItem } from './approvalService';
import type { ApiPaymentTerm } from '../utils/paymentSchedule';

export type ReceivableAgingStatus = 'PAID' | 'OVERDUE' | 'DUE_SOON' | 'NOT_DUE';
export type PaymentMethodType = 'BANK_TRANSFER' | 'CASH' | 'CREDIT_CARD' | 'OTHER';

export interface ReceivableInstallmentProgress {
  installment: number;
  percentage: number;
  description: string;
  dueDate: string | null;
  expectedAmount: number;
  paidAmount: number;
  remainingAmount: number;
  status: 'PAID' | 'PARTIAL' | 'UNPAID' | string;
  isOverdue?: boolean;
  overdueDays?: number;
}

export interface ReceivableSummary {
  totalInvoiced: number;
  totalCollected: number;
  totalOutstanding: number;
  totalOverdue: number;
  counts: {
    total: number;
    paidCount: number;
    overdueCount: number;
    dueSoonCount: number;
    normalCount: number;
  };
}

export interface ReceivablePaymentItem {
  id: number;
  amount: number;
  paymentDate: string;
  paymentMethod?: string | null;
  transactionReference?: string | null;
  paymentStatus?: 'CONFIRMED' | 'PENDING' | 'FAILED' | string;
  note?: string | null;
  status?: string;
}

export interface ReceivableLatestReminder {
  approvalId: number;
  status: string;
  sendStatus?: string | null;
  sentAt?: string | null;
  reviewedAt?: string | null;
}

export interface ReceivableItem {
  id: number;
  invoiceNumber: string;
  invoiceDate: string;
  dueDate: string;
  effectiveDueDate?: string | null;
  totalAmount: number;
  paidAmount: number;
  outstandingAmount: number;
  invoiceStatus: string;
  paymentStatus: string;
  overdueDays: number;
  agingStatus: ReceivableAgingStatus | string;
  latestReminder?: ReceivableLatestReminder | null;
  customer?: {
    id: number;
    customerName: string;
    taxCode?: string | null;
    contactPerson?: string | null;
    email?: string | null;
    phone?: string | null;
    address?: string | null;
  } | null;
  contract?: {
    id: number;
    contractCode: string;
    contractName?: string | null;
    contractValue?: number | string | null;
    paymentTerms?: ApiPaymentTerm[] | null;
  } | null;
  installmentProgress?: ReceivableInstallmentProgress[];
  payments?: ReceivablePaymentItem[];
  reminderHistory?: ApprovalRequestItem[];
}

export interface ReceivableListResponse {
  items: ReceivableItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface RecordPaymentPayload {
  salesInvoiceId: number;
  amount: number;
  paymentDate?: string;
  paymentMethod?: PaymentMethodType;
  transactionReference?: string;
  note?: string;
  installment?: number;
}

export interface CreateReminderDraftPayload {
  salesInvoiceId: number;
  customPrompt?: string;
}

export interface ApproveReminderPayload {
  recipient?: string;
  subject?: string;
  content?: string;
}

export async function getReceivableSummary(): Promise<ApiResponse<ReceivableSummary>> {
  return get<ReceivableSummary>('/receivables/summary');
}

export async function getReceivables(params?: {
  page?: number;
  limit?: number;
  status?: string;
  search?: string;
  customerId?: number;
}): Promise<ApiResponse<ReceivableListResponse>> {
  const query = new URLSearchParams();
  if (params?.page) query.append('page', String(params.page));
  if (params?.limit) query.append('limit', String(params.limit));
  if (params?.status) query.append('status', params.status);
  if (params?.search) query.append('search', params.search);
  if (params?.customerId) query.append('customerId', String(params.customerId));

  const qs = query.toString();
  return get<ReceivableListResponse>(qs ? `/receivables?${qs}` : '/receivables');
}

export async function getReceivableDetail(invoiceId: number): Promise<ApiResponse<ReceivableItem>> {
  return get<ReceivableItem>(`/receivables/${invoiceId}`);
}

export async function recordReceivablePayment(
  payload: RecordPaymentPayload
): Promise<ApiResponse<{ message?: string; payment?: ReceivablePaymentItem }>> {
  return post<{ message?: string; payment?: ReceivablePaymentItem }>('/receivables/payments', payload);
}

export async function deletePendingReceivablePayment(
  paymentId: number
): Promise<ApiResponse<{ message?: string }>> {
  return del<{ message?: string }>(`/receivables/payments/${paymentId}`);
}

export async function createReminderDraft(
  invoiceId: number,
  payload?: Partial<CreateReminderDraftPayload>
): Promise<ApiResponse<ApprovalRequestItem>> {
  return post<ApprovalRequestItem>(`/receivables/${invoiceId}/remind-draft`, {
    salesInvoiceId: invoiceId,
    customPrompt: payload?.customPrompt,
  });
}

export async function approveReminder(
  approvalId: number,
  payload?: ApproveReminderPayload
): Promise<ApiResponse<{ message?: string; approval?: ApprovalRequestItem }>> {
  return post<{ message?: string; approval?: ApprovalRequestItem }>(
    `/receivables/remind-approve/${approvalId}`,
    payload || {}
  );
}

export async function getReminderHistory(
  invoiceId: number
): Promise<ApiResponse<ApprovalRequestItem[]>> {
  return get<ApprovalRequestItem[]>(`/receivables/${invoiceId}/reminder-history`);
}
