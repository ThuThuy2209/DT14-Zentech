// frontend/src/services/financeService.ts
import { get, post, patch, del, upload } from '../utils/request';
import type { ApiResponse } from '../utils/request';

// ==========================================
// 1. Interfaces Khoản chi phí (Expenses)
// ==========================================
export interface ExpenseItem {
  id: number;
  category: string;
  description?: string | null;
  amount: number;
  expenseDate: string;
  dueDate?: string | null;
  status: 'PAID' | 'UNPAID' | 'CANCELLED' | string;
  documentId?: number | null;
  createdAt: string;
  updatedAt: string;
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
  categoryBreakdown?: { category: string; amount: number; count: number }[];
}

export interface CreateExpensePayload {
  category: string;
  description?: string;
  amount: number;
  expenseDate: string;
  dueDate?: string;
  status?: 'PAID' | 'UNPAID' | 'CANCELLED';
  documentId?: number;
}

export interface UpdateExpensePayload extends Partial<CreateExpensePayload> {}

// ==========================================
// 2. Interfaces Tài khoản ngân hàng (Bank Accounts)
// ==========================================
export interface BankAccountItem {
  id: number;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  currency?: string | null;
  branch?: string | null;
  initialBalance?: number;
  currentBalance: number;
  status: 'ACTIVE' | 'INACTIVE' | string;
  createdAt: string;
}

export interface CreateBankAccountPayload {
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  currency?: string;
  status?: 'ACTIVE' | 'INACTIVE';
}

export type UpdateBankAccountPayload = Partial<CreateBankAccountPayload>;

// ==========================================
// 3. Interfaces Giao dịch & Đối soát (Bank Transactions)
// ==========================================
export interface BankTransactionItem {
  id: number;
  bankAccountId: number;
  statementId?: number;
  transactionDate: string;
  amount: number;
  creditAmount?: number | string;
  debitAmount?: number | string;
  type: 'CREDIT' | 'DEBIT' | string; // CREDIT: Tiền vào, DEBIT: Tiền ra
  description: string;
  referenceNumber?: string | null;
  referenceCode?: string | null;
  reconciliationStatus: 'UNRECONCILED' | 'RECONCILED' | 'PARTIALLY_RECONCILED' | 'IGNORED' | string;
  statement?: {
    id?: number;
    fileName?: string;
    bankAccount?: {
      id: number;
      bankName: string;
      accountNumber: string;
    } | null;
  } | null;
  reconciliations?: ReconciliationItem[];
}

export interface BankStatementUploadResponse {
  statementId: number;
  totalTransactions: number;
  message: string;
}

// ==========================================
// 4. API FUNCTIONS: Chi phí (Expenses)
// ==========================================

// GET /api/v1/expenses
export async function getExpenses(params?: {
  page?: number;
  limit?: number;
  category?: string;
  status?: string;
  search?: string;
}): Promise<ApiResponse<ExpenseListResponse>> {
  const query = new URLSearchParams();
  if (params?.page) query.append('page', params.page.toString());
  if (params?.limit) query.append('limit', params.limit.toString());
  if (params?.category) query.append('category', params.category);
  if (params?.status) query.append('status', params.status);
  if (params?.search) query.append('search', params.search);

  const queryString = query.toString();
  const endpoint = queryString ? `/expenses?${queryString}` : '/expenses';
  return get<ExpenseListResponse>(endpoint);
}

// GET /api/v1/expenses/statistics
export async function getExpenseStatistics(year?: number): Promise<ApiResponse<ExpenseStatistics>> {
  const endpoint = year ? `/expenses/statistics?year=${year}` : '/expenses/statistics';
  return get<ExpenseStatistics>(endpoint);
}

// POST /api/v1/expenses
export async function createExpense(payload: CreateExpensePayload): Promise<ApiResponse<ExpenseItem>> {
  return post<ExpenseItem>('/expenses', payload);
}

// PATCH /api/v1/expenses/:id
export async function updateExpense(
  id: number,
  payload: UpdateExpensePayload
): Promise<ApiResponse<ExpenseItem>> {
  return patch<ExpenseItem>(`/expenses/${id}`, payload);
}

// DELETE /api/v1/expenses/:id
export async function deleteExpense(id: number): Promise<ApiResponse<{ message: string }>> {
  return del<{ message: string }>(`/expenses/${id}`);
}

// ==========================================
// 5. API FUNCTIONS: Tài khoản & Giao dịch ngân hàng
// ==========================================

export const BANK_ACCOUNTS_UPDATED_EVENT = 'opc-bank-accounts-updated';

export function notifyBankAccountsUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(BANK_ACCOUNTS_UPDATED_EVENT));
  }
}

// GET /api/v1/bank-accounts
export async function getBankAccounts(): Promise<ApiResponse<{ items: BankAccountItem[]; total: number }>> {
  return get<{ items: BankAccountItem[]; total: number }>('/bank-accounts');
}

// GET /api/v1/bank-accounts/:id
export async function getBankAccountById(id: number): Promise<ApiResponse<BankAccountItem>> {
  return get<BankAccountItem>(`/bank-accounts/${id}`);
}

// POST /api/v1/bank-accounts
export async function createBankAccount(
  payload: CreateBankAccountPayload
): Promise<ApiResponse<BankAccountItem>> {
  const res = await post<BankAccountItem>('/bank-accounts', payload);
  if (res.success) notifyBankAccountsUpdated();
  return res;
}

// PATCH /api/v1/bank-accounts/:id
export async function updateBankAccount(
  id: number,
  payload: UpdateBankAccountPayload
): Promise<ApiResponse<BankAccountItem>> {
  const res = await patch<BankAccountItem>(`/bank-accounts/${id}`, payload);
  if (res.success) notifyBankAccountsUpdated();
  return res;
}

// PATCH /api/v1/bank-accounts/:id/status
export async function updateBankAccountStatus(
  id: number,
  status: 'ACTIVE' | 'INACTIVE'
): Promise<ApiResponse<BankAccountItem>> {
  const res = await patch<BankAccountItem>(`/bank-accounts/${id}/status`, { status });
  if (res.success) notifyBankAccountsUpdated();
  return res;
}

// DELETE /api/v1/bank-accounts/:id
export async function deleteBankAccount(id: number): Promise<ApiResponse<null>> {
  const res = await del<null>(`/bank-accounts/${id}`);
  if (res.success) notifyBankAccountsUpdated();
  return res;
}

// GET /api/v1/bank-transactions
export async function getBankTransactions(params?: {
  page?: number;
  limit?: number;
  bankAccountId?: number;
  status?: string;
}): Promise<ApiResponse<{ items: BankTransactionItem[]; total: number }>> {
  const query = new URLSearchParams();
  if (params?.page) query.append('page', params.page.toString());
  if (params?.limit) query.append('limit', params.limit.toString());
  if (params?.bankAccountId) query.append('bankAccountId', params.bankAccountId.toString());
  if (params?.status) query.append('status', params.status);

  const queryString = query.toString();
  const endpoint = queryString ? `/bank-transactions?${queryString}` : '/bank-transactions';
  return get<{ items: BankTransactionItem[]; total: number }>(endpoint);
}

// GET /api/v1/bank-transactions/:id
export async function getBankTransactionById(id: number): Promise<ApiResponse<BankTransactionItem>> {
  return get<BankTransactionItem>(`/bank-transactions/${id}`);
}

// POST /api/v1/bank-statements/upload
export async function uploadBankStatement(file: File, accountId: number | string): Promise<ApiResponse<BankStatementUploadResponse>> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('accountId', accountId.toString());
  return upload<BankStatementUploadResponse>('/bank-statements/upload', formData);
}

// ==========================================
// 6. Interfaces Bank Statements
// ==========================================
export interface BankStatementItem {
  id: number;
  bankAccountId: number;
  accountId?: number;
  fileName: string;
  uploadedAt: string;
  importedAt?: string;
  totalTransactions: number;
  status: string;
  bankAccount?: {
    id: number;
    bankName: string;
    accountNumber: string;
    accountHolder?: string | null;
  } | null;
  _count?: {
    transactions: number;
  };
}

// ==========================================
// 7. Interfaces Bank Reconciliations
// ==========================================
export interface ReconciliationItem {
  id: number;
  transactionId: number;
  documentId?: number | null;
  contractId?: number | null;
  salesInvoiceId?: number | null;
  purchaseInvoiceId?: number | null;
  expenseId?: number | null;
  matchedAmount: number;
  status: 'CONFIRMED' | 'PENDING' | 'CANCELLED' | string;
  matchStatus?: 'CONFIRMED' | 'PENDING' | 'REJECTED' | 'CANCELLED' | string;
  confirmedAt?: string | null;
  note?: string | null;
  notes?: string | null;
  transaction?: BankTransactionItem;
  salesInvoice?: {
    id: number;
    invoiceNumber: string;
    totalAmount?: number | string;
    customer?: { customerName: string } | null;
  } | null;
  purchaseInvoice?: {
    id: number;
    invoiceNumber: string;
    totalAmount?: number | string;
    supplierName?: string | null;
  } | null;
  expense?: {
    id: number;
    category: string;
    description?: string | null;
    amount?: number | string;
  } | null;
}

export interface AutoMatchSuggestion {
  transactionId: number;
  transactionAmount: number;
  transactionDate: string;
  transactionDescription: string;
  transaction?: BankTransactionItem;
  suggestions: {
    type?: 'SALES_INVOICE' | 'PURCHASE_INVOICE' | 'EXPENSE';
    document?: Record<string, unknown>;
    documentId?: number;
    contractId?: number;
    matchScore: number;
    confidence?: string;
    reasons?: string[];
    description: string;
    amount: number;
    suggestedAmount?: number;
  }[];
}

export interface ConfirmReconciliationPayload {
  transactionId: number;
  salesInvoiceId?: number;
  purchaseInvoiceId?: number;
  expenseId?: number;
  documentId?: number;
  contractId?: number;
  matchedAmount: number;
  note?: string;
  notes?: string;
}

export interface RejectReconciliationPayload {
  transactionId: number;
  salesInvoiceId?: number;
  purchaseInvoiceId?: number;
  expenseId?: number;
  notes?: string;
}

// ==========================================
// 8. API FUNCTIONS: Bank Statements
// ==========================================

// GET /api/v1/bank-statements
export async function getBankStatements(): Promise<ApiResponse<{ items: BankStatementItem[]; total: number }>> {
  return get<{ items: BankStatementItem[]; total: number }>('/bank-statements');
}

// GET /api/v1/bank-statements/:id
export async function getBankStatementById(id: number): Promise<ApiResponse<BankStatementItem>> {
  return get<BankStatementItem>(`/bank-statements/${id}`);
}

// DELETE /api/v1/bank-statements/:id
export async function deleteBankStatement(id: number): Promise<ApiResponse<{ message: string }>> {
  return del<{ message: string }>(`/bank-statements/${id}`);
}

// ==========================================
// 9. API FUNCTIONS: Bank Reconciliations
// ==========================================

// GET /api/v1/bank-reconciliations/auto-match
export async function getAutoMatch(): Promise<ApiResponse<AutoMatchSuggestion[]>> {
  return get<AutoMatchSuggestion[]>('/bank-reconciliations/auto-match');
}

// GET /api/v1/bank-reconciliations/suggest/:transactionId
export async function getSuggestMatch(transactionId: number): Promise<ApiResponse<AutoMatchSuggestion>> {
  return get<AutoMatchSuggestion>(`/bank-reconciliations/suggest/${transactionId}`);
}

// POST /api/v1/bank-reconciliations/confirm
export async function confirmReconciliation(payload: ConfirmReconciliationPayload): Promise<ApiResponse<ReconciliationItem>> {
  return post<ReconciliationItem>('/bank-reconciliations/confirm', payload);
}

// POST /api/v1/bank-reconciliations/reject
export async function rejectReconciliation(
  payload: RejectReconciliationPayload
): Promise<ApiResponse<ReconciliationItem>> {
  return post<ReconciliationItem>('/bank-reconciliations/reject', payload);
}

// DELETE /api/v1/bank-reconciliations/:id
export async function deleteReconciliation(id: number): Promise<ApiResponse<{ message: string }>> {
  return del<{ message: string }>(`/bank-reconciliations/${id}`);
}

// GET /api/v1/bank-reconciliations
export async function getReconciliationHistory(params?: {
  page?: number;
  limit?: number;
  status?: string;
}): Promise<ApiResponse<{ items: ReconciliationItem[]; total: number }>> {
  const query = new URLSearchParams();
  if (params?.page) query.append('page', params.page.toString());
  if (params?.limit) query.append('limit', params.limit.toString());
  if (params?.status) query.append('status', params.status);
  const queryString = query.toString();
  const endpoint = queryString ? `/bank-reconciliations?${queryString}` : '/bank-reconciliations';
  return get<{ items: ReconciliationItem[]; total: number }>(endpoint);
}

// ==========================================
// 10. UI Display Helpers
// ==========================================

export function resolveStatementAccountLabel(
  stmt: Pick<BankStatementItem, 'accountId' | 'bankAccountId' | 'bankAccount'>,
  bankAccounts: BankAccountItem[]
): string {
  if (stmt.bankAccount) {
    return `${stmt.bankAccount.bankName} · ${stmt.bankAccount.accountNumber}`;
  }
  const targetAccountId = stmt.accountId ?? stmt.bankAccountId;
  const matched = bankAccounts.find((acc) => acc.id === targetAccountId);
  if (matched) {
    return `${matched.bankName} · ${matched.accountNumber}`;
  }
  return 'Tài khoản ngân hàng';
}

export function getBankStatementStatusLabel(status?: string | null): string {
  switch (String(status || '').toUpperCase()) {
    case 'SUCCESS':
    case 'COMPLETED':
    case 'IMPORTED':
      return 'Đã nhập';
    case 'PENDING':
    case 'PROCESSING':
      return 'Đang xử lý';
    case 'FAILED':
    case 'ERROR':
      return 'Lỗi nhập liệu';
    default:
      return status || 'Đã nhập';
  }
}

export function getReconciliationTargetLabel(
  rec: ReconciliationItem,
  fallbackLabel = 'Chứng từ đã đối chiếu'
): string {
  if (rec.salesInvoice?.invoiceNumber) return `HĐ ${rec.salesInvoice.invoiceNumber}`;
  if (rec.purchaseInvoice?.invoiceNumber) return `HĐ mua ${rec.purchaseInvoice.invoiceNumber}`;
  if (rec.expense) {
    const desc = rec.expense.description?.trim();
    return desc ? `Chi phí: ${desc}` : `Chi phí (${rec.expense.category})`;
  }
  return fallbackLabel;
}