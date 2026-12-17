// src/services/financeService.ts
import { del, get, post, type ApiResponse } from '../utils/request';
import type { BankAccountItem } from './dashboardService';

export type { BankAccountItem };

export interface BankTransactionItem {
  id: number;
  bankAccountId: number;
  transactionDate: string;
  amount: number;
  type: 'CREDIT' | 'DEBIT' | string;
  description: string;
  referenceNumber?: string | null;
  reconciliationStatus: string;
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

export interface ExpenseStatistics {
  totalAmount: number;
  paidAmount: number;
  unpaidAmount: number;
  categoryBreakdown?: { category: string; amount: number; count?: number }[];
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

export async function deleteExpense(id: number): Promise<ApiResponse<{ message?: string }>> {
  return del<{ message?: string }>(`/expenses/${id}`);
}
