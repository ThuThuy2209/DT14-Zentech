// src/services/financeService.ts
import { del, get, patch, post, uploadFormData, type ApiResponse } from '../utils/request';
import type { BankAccountItem } from './dashboardService';

export type { BankAccountItem };

export interface SaveBankAccountPayload {
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  currency?: string;
  status?: 'ACTIVE' | 'INACTIVE';
}

export interface BankStatementItem {
  id: number;
  bankAccountId?: number;
  accountId?: number;
  fileName: string;
  uploadedAt: string;
  importedAt?: string;
  totalTransactions?: number;
  status: string;
  bankAccount?: { id: number; bankName: string; accountNumber: string } | null;
  _count?: { transactions: number };
}

export interface BankTransactionItem {
  id: number;
  bankAccountId?: number;
  transactionDate: string;
  amount?: number;
  creditAmount?: number | string;
  debitAmount?: number | string;
  type?: 'CREDIT' | 'DEBIT' | string;
  description: string;
  referenceNumber?: string | null;
  referenceCode?: string | null;
  reconciliationStatus: string;
  statement?: {
    bankAccount?: { id: number; bankName: string; accountNumber: string } | null;
  } | null;
  reconciliations?: ReconciliationItem[];
}

export interface SuggestionInstallmentItem {
  installment: number;
  percentage: number;
  description?: string | null;
  dueDate?: string | null;
  expectedAmount: number;
  paidAmount: number;
  remainingAmount: number;
  status: 'PAID' | 'PARTIAL' | 'UNPAID' | string;
  isOverdue?: boolean;
  overdueDays?: number;
}

export interface AutoMatchItem {
  transaction: BankTransactionItem;
  bestMatch: {
    type: 'SALES_INVOICE' | 'PURCHASE_INVOICE' | 'EXPENSE';
    document: {
      id: number;
      invoiceNumber?: string;
      customer?: { customerName?: string } | null;
      contract?: { id?: number; contractCode?: string | null } | null;
      supplierName?: string;
      category?: string;
      description?: string;
      totalAmount?: number | string;
      outstandingAmount?: number | string;
      amount?: number | string;
      suggestedInstallment?: number | null;
      installments?: SuggestionInstallmentItem[];
    };
    suggestedAmount: number;
    confidence: 'HIGH' | 'MEDIUM' | 'LOW' | string;
    reasons: string[];
  };
  otherMatchesCount: number;
}

export interface ReconciliationItem {
  id: number;
  transactionId: number;
  salesInvoiceId?: number | null;
  purchaseInvoiceId?: number | null;
  expenseId?: number | null;
  installment?: number | null;
  matchedAmount: number | string;
  matchStatus: string;
  confirmedAt?: string | null;
  notes?: string | null;
  transaction?: BankTransactionItem | null;
  salesInvoice?: { id: number; invoiceNumber: string } | null;
  purchaseInvoice?: { id: number; invoiceNumber: string; supplierName?: string } | null;
  expense?: { id: number; category: string; description?: string | null } | null;
}

export interface ConfirmReconciliationPayload {
  transactionId: number;
  salesInvoiceId?: number;
  purchaseInvoiceId?: number;
  expenseId?: number;
  installment?: number;
  matchedAmount: number;
  notes?: string;
}

export interface RejectReconciliationPayload {
  transactionId: number;
  salesInvoiceId?: number;
  purchaseInvoiceId?: number;
  expenseId?: number;
  notes?: string;
}

export interface ExpenseItem {
  id: number;
  category: string;
  description?: string | null;
  amount: number;
  expenseDate: string;
  status: 'PAID' | 'UNPAID' | 'CANCELLED' | string;
  createdAt: string;
}

export interface ExpenseListResponse {
  items: ExpenseItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ExpenseCategoryStat {
  category: string;
  totalAmount: number;
  count?: number;
  percentage?: number;
}

export interface ExpenseStatistics {
  year?: number;
  totalSpent: number;
  totalTransactions: number;
  categories?: ExpenseCategoryStat[];
  paidAmount?: number;
  unpaidAmount?: number;
}

export interface CreateExpensePayload {
  category: string;
  description?: string;
  amount: number;
  expenseDate: string;
  status?: 'PAID' | 'UNPAID';
}

export async function getBankAccounts(): Promise<
  ApiResponse<{ items: BankAccountItem[]; total: number }>
> {
  return get<{ items: BankAccountItem[]; total: number }>('/bank-accounts');
}

export async function createBankAccount(
  payload: SaveBankAccountPayload
): Promise<ApiResponse<BankAccountItem>> {
  return post<BankAccountItem>('/bank-accounts', payload);
}

export async function updateBankAccount(
  id: number,
  payload: Partial<SaveBankAccountPayload>
): Promise<ApiResponse<BankAccountItem>> {
  return patch<BankAccountItem>(`/bank-accounts/${id}`, payload);
}

export async function updateBankAccountStatus(
  id: number,
  status: 'ACTIVE' | 'INACTIVE'
): Promise<ApiResponse<BankAccountItem>> {
  return patch<BankAccountItem>(`/bank-accounts/${id}/status`, { status });
}

export async function deleteBankAccount(id: number): Promise<ApiResponse<null>> {
  return del<null>(`/bank-accounts/${id}`);
}

export async function getBankStatements(): Promise<
  ApiResponse<{ items: BankStatementItem[]; total: number }>
> {
  return get<{ items: BankStatementItem[]; total: number }>('/bank-statements?limit=30');
}

export async function uploadBankStatement(
  file: { uri: string; name: string; mimeType: string },
  accountId: number
): Promise<ApiResponse<{ statementId?: number; totalTransactions?: number; message?: string }>> {
  const formData = new FormData();
  formData.append('file', {
    uri: file.uri,
    name: file.name,
    type: file.mimeType || 'text/csv',
  } as unknown as Blob);
  formData.append('accountId', String(accountId));
  return uploadFormData('/bank-statements/upload', formData);
}

export async function deleteBankStatement(id: number): Promise<ApiResponse<{ message?: string }>> {
  return del<{ message?: string }>(`/bank-statements/${id}`);
}

export async function getAutoMatch(): Promise<ApiResponse<AutoMatchItem[]>> {
  return get<AutoMatchItem[]>('/bank-reconciliations/auto-match');
}

export async function confirmReconciliation(
  payload: ConfirmReconciliationPayload
): Promise<ApiResponse<ReconciliationItem>> {
  return post<ReconciliationItem>('/bank-reconciliations/confirm', payload);
}

export async function rejectReconciliation(
  payload: RejectReconciliationPayload
): Promise<ApiResponse<ReconciliationItem>> {
  return post<ReconciliationItem>('/bank-reconciliations/reject', payload);
}

export async function getReconciliationHistory(params?: {
  page?: number;
  limit?: number;
}): Promise<ApiResponse<{ items: ReconciliationItem[]; total: number }>> {
  const query = new URLSearchParams();
  if (params?.page) query.append('page', String(params.page));
  if (params?.limit) query.append('limit', String(params.limit));
  const qs = query.toString();
  return get<{ items: ReconciliationItem[]; total: number }>(
    qs ? `/bank-reconciliations?${qs}` : '/bank-reconciliations'
  );
}

export async function deleteReconciliation(
  id: number
): Promise<ApiResponse<{ message?: string }>> {
  return del<{ message?: string }>(`/bank-reconciliations/${id}`);
}

export async function getBankTransactions(params?: {
  page?: number;
  limit?: number;
}): Promise<ApiResponse<{ items: BankTransactionItem[]; total: number }>> {
  const query = new URLSearchParams();
  if (params?.page) query.append('page', String(params.page));
  if (params?.limit) query.append('limit', String(params.limit));
  const qs = query.toString();
  return get<{ items: BankTransactionItem[]; total: number }>(
    qs ? `/bank-transactions?${qs}` : '/bank-transactions'
  );
}

export async function getExpenses(params?: {
  page?: number;
  limit?: number;
  category?: string;
  search?: string;
}): Promise<ApiResponse<ExpenseListResponse>> {
  const query = new URLSearchParams();
  if (params?.page) query.append('page', String(params.page));
  if (params?.limit) query.append('limit', String(params.limit));
  if (params?.category) query.append('category', params.category);
  if (params?.search) query.append('search', params.search);
  const qs = query.toString();
  return get<ExpenseListResponse>(qs ? `/expenses?${qs}` : '/expenses');
}

export async function getExpenseStatistics(year?: number): Promise<ApiResponse<ExpenseStatistics>> {
  const endpoint = year ? `/expenses/statistics?year=${year}` : '/expenses/statistics';
  return get<ExpenseStatistics>(endpoint);
}

export async function createExpense(
  payload: CreateExpensePayload
): Promise<ApiResponse<ExpenseItem>> {
  return post<ExpenseItem>('/expenses', payload);
}

export async function updateExpense(
  id: number,
  payload: Partial<CreateExpensePayload>
): Promise<ApiResponse<ExpenseItem>> {
  return patch<ExpenseItem>(`/expenses/${id}`, payload);
}

export async function deleteExpense(id: number): Promise<ApiResponse<{ message?: string }>> {
  return del<{ message?: string }>(`/expenses/${id}`);
}
