// frontend/src/services/financeService.ts
import { get, post, patch, del, upload } from '../utils/request';
import type { ApiResponse } from '../utils/request';

// ==========================================
// 1. Interfaces Khoản chi phí (Expenses)
// ==========================================
export interface ExpenseDocumentInfo {
  id: number;
  documentName: string;
  filePath?: string | null;
  fileType?: string | null;
  fileSize?: number | null;
  uploadedAt?: string | null;
}

export interface ExpenseItem {
  id: number;
  category: string;
  description?: string | null;
  amount: number;
  expenseDate: string;
  dueDate?: string | null;
  status: 'PAID' | 'UNPAID' | 'CANCELLED' | string;
  documentId?: number | null;
  document?: ExpenseDocumentInfo | null;
  bankReconciliations?: { matchedAmount: number | string }[];
  _count?: { bankReconciliations?: number };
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

export interface ExpenseCategoryStat {
  category: string;
  totalAmount: number;
  count: number;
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
  dueDate?: string;
  status?: 'PAID' | 'UNPAID' | 'CANCELLED';
  documentId?: number;
}

export interface UpdateExpensePayload extends Partial<CreateExpensePayload> {}

export type CashflowLedgerFilter = 'all' | 'bank' | 'cash' | 'pending';

export interface CashflowLedgerItem {
  key: string;
  source: 'RECEIVABLE' | 'PURCHASE_INVOICE' | 'EXPENSE';
  numericId: number;
  direction: 'INCOME' | 'EXPENSE';
  title: string;
  description: string;
  dateIso: string;
  channel: 'BANK' | 'CASH' | 'UNKNOWN';
  amount: number;
  matchedAmount?: number;
  reconcileStatus: 'MATCHED' | 'PARTIAL' | 'PENDING' | 'NOT_NEEDED';
  expenseStatus?: string;
  paymentStatus?: string;
  hasDocument?: boolean;
}

export interface CashflowLedgerSummary {
  totalIn: number;
  totalOut: number;
  netCashflow: number;
  bankNet: number;
  cashNet: number;
}

export interface CashflowLedgerResponse {
  items: CashflowLedgerItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  summary: CashflowLedgerSummary;
}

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
  externalTransactionId?: string | null;
  balanceAfter?: number | string | null;
  duplicateStatus?: string | null;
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

// GET /api/v1/expenses/cashflow-ledger
export async function getCashflowLedger(params?: {
  page?: number;
  limit?: number;
  filter?: CashflowLedgerFilter;
}): Promise<ApiResponse<CashflowLedgerResponse>> {
  const query = new URLSearchParams();
  if (params?.page) query.append('page', String(params.page));
  if (params?.limit) query.append('limit', String(params.limit));
  if (params?.filter) query.append('filter', params.filter);
  const qs = query.toString();
  return get<CashflowLedgerResponse>(
    qs ? `/expenses/cashflow-ledger?${qs}` : '/expenses/cashflow-ledger'
  );
}

// GET /api/v1/expenses/:id
export async function getExpenseById(id: number): Promise<ApiResponse<ExpenseItem>> {
  return get<ExpenseItem>(`/expenses/${id}`);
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
  accountId?: number;
  bankAccountId?: number;
  statementId?: number;
  reconciliationStatus?: string;
  status?: string;
  type?: 'IN' | 'OUT' | 'ALL';
  search?: string;
}): Promise<ApiResponse<{ items: BankTransactionItem[]; total: number; page?: number; limit?: number; totalPages?: number }>> {
  const query = new URLSearchParams();
  if (params?.page) query.append('page', params.page.toString());
  if (params?.limit) query.append('limit', params.limit.toString());
  const accId = params?.accountId ?? params?.bankAccountId;
  if (accId) query.append('accountId', accId.toString());
  if (params?.statementId) query.append('statementId', params.statementId.toString());
  const recStatus = params?.reconciliationStatus ?? params?.status;
  if (recStatus) query.append('reconciliationStatus', recStatus);
  if (params?.type) query.append('type', params.type);
  if (params?.search) query.append('search', params.search);

  const queryString = query.toString();
  const endpoint = queryString ? `/bank-transactions?${queryString}` : '/bank-transactions';
  return get<{ items: BankTransactionItem[]; total: number; page?: number; limit?: number; totalPages?: number }>(endpoint);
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
  periodStart?: string;
  periodEnd?: string;
  uploadedAt: string;
  importedAt?: string;
  importStatus?: string;
  fileHash?: string | null;
  totalTransactions: number;
  status: string;
  importer?: {
    id: number;
    fullName?: string | null;
    username: string;
  } | null;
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
  installment?: number | null;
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

export type AutoMatchRowStatus =
  | 'MATCHED_SUGGESTION'
  | 'UNMATCHED_MONEY_OUT'
  | 'UNMATCHED_MONEY_IN';

export interface AutoMatchSuggestion {
  transactionId: number;
  transactionAmount: number;
  remainingAmount?: number;
  transactionDate: string;
  transactionDescription: string;
  transaction?: BankTransactionItem;
  matchStatus?: AutoMatchRowStatus;
  otherMatchesCount?: number;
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

export interface SuggestionInstallmentItem {
  installment: number;
  percentage: number;
  description?: string | null;
  dueDate?: string | null;
  expectedAmount: number;
  paidAmount: number;
  remainingAmount: number;
  status: 'PAID' | 'PARTIAL' | 'UNPAID' | string;
}

export interface ConfirmReconciliationPayload {
  transactionId: number;
  salesInvoiceId?: number;
  purchaseInvoiceId?: number;
  expenseId?: number;
  pendingPaymentId?: number;
  installment?: number;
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
export async function getAutoMatch(params?: {
  statementId?: number;
  includeUnmatched?: boolean;
}): Promise<ApiResponse<AutoMatchSuggestion[]>> {
  const query = new URLSearchParams();
  if (params?.statementId) query.append('statementId', String(params.statementId));
  if (params?.includeUnmatched !== undefined) {
    query.append('includeUnmatched', String(params.includeUnmatched));
  }
  const qs = query.toString();
  return get<AutoMatchSuggestion[]>(
    qs ? `/bank-reconciliations/auto-match?${qs}` : '/bank-reconciliations/auto-match'
  );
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
  matchStatus?: string;
  status?: string;
  transactionId?: number;
  statementId?: number;
}): Promise<ApiResponse<{ items: ReconciliationItem[]; total: number; page?: number; limit?: number; totalPages?: number }>> {
  const query = new URLSearchParams();
  if (params?.page) query.append('page', params.page.toString());
  if (params?.limit) query.append('limit', params.limit.toString());
  const statusVal = params?.matchStatus ?? params?.status;
  if (statusVal) query.append('matchStatus', statusVal);
  if (params?.transactionId) query.append('transactionId', params.transactionId.toString());
  if (params?.statementId) query.append('statementId', params.statementId.toString());
  const queryString = query.toString();
  const endpoint = queryString ? `/bank-reconciliations?${queryString}` : '/bank-reconciliations';
  return get<{ items: ReconciliationItem[]; total: number; page?: number; limit?: number; totalPages?: number }>(endpoint);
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

/** Chuẩn hóa chiều dòng tiền và số tiền gốc của giao dịch sao kê (dùng chung FE). */
export function getBankTransactionAmountSummary(tx: BankTransactionItem): {
  isMoneyIn: boolean;
  amount: number;
} {
  const credit = Number(tx.creditAmount ?? 0);
  const debit = Number(tx.debitAmount ?? 0);
  if (credit > 0 || debit > 0) {
    return credit >= debit
      ? { isMoneyIn: true, amount: credit }
      : { isMoneyIn: false, amount: debit };
  }
  return {
    isMoneyIn: String(tx.type).toUpperCase() === 'CREDIT',
    amount: Number(tx.amount ?? 0),
  };
}

/** Lấy danh sách các bản ghi đối chiếu đã xác nhận (từ tx.reconciliations). */
export function getConfirmedReconciliations(tx: BankTransactionItem): ReconciliationItem[] {
  return (tx.reconciliations || []).filter(
    (r) => (r.matchStatus || r.status) === 'CONFIRMED'
  );
}

/** Tính số dư còn lại chưa đối chiếu của một giao dịch sao kê. */
export function getBankTransactionRemainingAmount(tx: BankTransactionItem): number {
  const { amount } = getBankTransactionAmountSummary(tx);
  const alreadyMatched = getConfirmedReconciliations(tx).reduce(
    (sum, r) => sum + (Number(r.matchedAmount) || 0),
    0
  );
  return Math.round(Math.max(amount - alreadyMatched, 0) * 100) / 100;
}

type MatchSuggestionItem = AutoMatchSuggestion['suggestions'][number];

export function getSuggestionDocumentId(suggestion?: MatchSuggestionItem): number {
  return Number(suggestion?.document?.id ?? suggestion?.documentId ?? 0);
}

export function isSameMatchSuggestion(
  a?: MatchSuggestionItem,
  b?: MatchSuggestionItem
): boolean {
  if (!a || !b) return false;
  return a.type === b.type && getSuggestionDocumentId(a) === getSuggestionDocumentId(b);
}

/** Ánh xạ suggestion sang payload target ID dùng chung cho confirm/reject. */
export function buildReconciliationTargetPayload(
  suggestion?: MatchSuggestionItem,
  includePendingPayment = false,
  overrideInstallment?: number | null
): {
  salesInvoiceId?: number;
  purchaseInvoiceId?: number;
  expenseId?: number;
  pendingPaymentId?: number;
  installment?: number;
} {
  if (!suggestion) return {};
  const docId = getSuggestionDocumentId(suggestion);
  if (suggestion.type === 'SALES_INVOICE' && docId > 0) {
    const rawSuggestedInst = suggestion.document?.suggestedInstallment;
    const resolvedInstallment =
      overrideInstallment !== undefined
        ? overrideInstallment
        : rawSuggestedInst
          ? Number(rawSuggestedInst)
          : null;
    return {
      salesInvoiceId: docId,
      ...(includePendingPayment && suggestion.document?.pendingPaymentId
        ? { pendingPaymentId: Number(suggestion.document.pendingPaymentId) }
        : {}),
      ...(includePendingPayment && resolvedInstallment && resolvedInstallment > 0
        ? { installment: resolvedInstallment }
        : {}),
    };
  }
  if (suggestion.type === 'PURCHASE_INVOICE' && docId > 0) {
    return { purchaseInvoiceId: docId };
  }
  if (suggestion.type === 'EXPENSE' && docId > 0) {
    return { expenseId: docId };
  }
  return docId > 0 ? { salesInvoiceId: docId } : {};
}