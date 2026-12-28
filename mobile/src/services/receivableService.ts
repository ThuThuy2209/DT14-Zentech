// src/services/receivableService.ts
import { get, post, type ApiResponse } from '../utils/request';
import type { ApprovalRequestItem } from './approvalService';

export type PaymentMethodType = 'BANK_TRANSFER' | 'CASH' | 'CREDIT_CARD' | 'OTHER';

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
  note?: string | null;
  status?: string;
}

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
  agingStatus: 'PAID' | 'OVERDUE' | 'DUE_SOON' | 'NOT_DUE' | string;
  customer?: {
    id: number;
    customerName: string;
    taxCode?: string | null;
    email?: string | null;
    phone?: string | null;
  } | null;
  contract?: {
    id: number;
    contractCode: string;
    contractName?: string | null;
  } | null;
  installmentProgress?: ReceivableInstallmentProgress[];
  payments?: ReceivablePaymentItem[];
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
  note?: string;
  installment?: number;
}

export async function getReceivableSummary(): Promise<ApiResponse<ReceivableSummary>> {
  return get<ReceivableSummary>('/receivables/summary');
}

export async function getReceivables(params?: {
  page?: number;
  limit?: number;
  status?: string;
  search?: string;
}): Promise<ApiResponse<ReceivableListResponse>> {
  const query = new URLSearchParams();
  if (params?.page) query.append('page', String(params.page));
  if (params?.limit) query.append('limit', String(params.limit));
  if (params?.status) query.append('status', params.status);
  if (params?.search) query.append('search', params.search);
  const qs = query.toString();
  return get<ReceivableListResponse>(qs ? `/receivables?${qs}` : '/receivables');
}

export async function recordReceivablePayment(
  payload: RecordPaymentPayload
): Promise<ApiResponse<{ message?: string }>> {
  return post<{ message?: string }>('/receivables/payments', payload);
}

export async function createReminderDraft(
  invoiceId: number
): Promise<ApiResponse<ApprovalRequestItem>> {
  return post<ApprovalRequestItem>(`/receivables/${invoiceId}/remind-draft`, {
    salesInvoiceId: invoiceId,
  });
}

export async function approveReminder(
  approvalId: number,
  payload?: { recipient?: string; subject?: string; content?: string }
): Promise<ApiResponse<{ message?: string }>> {
  return post<{ message?: string }>(`/receivables/remind-approve/${approvalId}`, payload || {});
}

export async function getReceivableDetail(
  invoiceId: number
): Promise<ApiResponse<ReceivableItem>> {
  return get<ReceivableItem>(`/receivables/${invoiceId}`);
}

export async function getReminderHistory(
  invoiceId: number
): Promise<ApiResponse<ApprovalRequestItem[]>> {
  return get<ApprovalRequestItem[]>(`/receivables/${invoiceId}/reminder-history`);
}
