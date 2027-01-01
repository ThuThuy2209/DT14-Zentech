// src/pages/finance/FinancePage.tsx
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  getExpenses,
  getExpenseById,
  getExpenseStatistics,
  getCashflowLedger,
  createExpense,
  deleteExpense,
  updateExpense,
  getBankAccounts,
  getBankAccountById,
  createBankAccount,
  updateBankAccount,
  updateBankAccountStatus,
  deleteBankAccount,
  getBankTransactions,
  getBankTransactionById,
  uploadBankStatement,
  getBankStatements,
  getBankStatementById,
  deleteBankStatement,
  getReconciliationHistory,
  confirmReconciliation,
  rejectReconciliation,
  deleteReconciliation,
  getAutoMatch,
  getSuggestMatch,
  getBankTransactionAmountSummary,
  getBankTransactionRemainingAmount,
  isSameMatchSuggestion,
  buildReconciliationTargetPayload,
  type ExpenseDocumentInfo,
  type ExpenseItem,
  type ExpenseStatistics,
  type CreateExpensePayload,
  type BankAccountItem,
  type CreateBankAccountPayload,
  type BankTransactionItem,
  type BankStatementItem,
  type ReconciliationItem,
  type AutoMatchSuggestion,
  type ConfirmReconciliationPayload,
} from '../../services/financeService';
import type {
  ApiNoticeState,
  DebtDraftFormState,
  DebtPaymentFormState,
  DebtRecord,
  DebtTabType,
  MainTabType,
} from './finance.types';
import {
  getReceivables,
  getReceivableSummary,
  getReceivableDetail,
  getReminderHistory,
  createReminderDraft,
  recordReceivablePayment,
  deletePendingReceivablePayment,
  type ReceivableItem,
  type ReceivableSummary,
} from '../../services/receivableService';
import { getApprovals, type ApprovalRequestItem } from '../../services/approvalService';
import { downloadDocument, uploadDocument } from '../../services/documentService';
import { FinanceHeader, type LedgerSummary } from '../../components/web/finance/FinanceHeader';
import { DebtTab } from '../../components/web/finance/DebtTab';
import {
  CashflowLedgerTab,
  type LedgerFilterKey,
  type MiscCashFormState,
  type UnifiedLedgerEntry,
} from '../../components/web/finance/CashflowLedgerTab';
import { ExpensesTab } from '../../components/web/finance/ExpensesTab';
import { ExpenseDetailModal } from '../../components/web/finance/ExpenseDetailModal';
import {
  BankStatementDetailModal,
  BankTransactionDetailModal,
  ReconciliationHistoryModal,
  SuggestMatchModal,
} from '../../components/web/finance/BankReconcileModals';
import { BankTab } from '../../components/web/finance/BankTab';
import { formatVND } from '../../utils/format';
import { formatVnDate, getTodayVnIso } from '../../utils/dateVn';
import { EXPENSE_CATEGORIES } from '../../utils/cashLedgerExtras';
import {
  confirmAction,
  notifyError,
  notifyInfo,
  notifySuccess,
  promptInput,
} from '../../utils/notify';
import { refreshSidebarBadges } from '../../utils/sidebarEvents';

interface FinancePageProps {
  initialTab?: MainTabType;
  onNavigate?: (tab: string) => void;
}

const DEBT_PAGE_LIMIT = 10;
const TRANSACTION_REF_REGEX = /^[A-Za-z0-9\-_/]+$/;

function mapReceivableToDebt(item: ReceivableItem): DebtRecord {
  const companyName =
    item.customer?.customerName ||
    (item.invoiceNumber ? `Khách hàng (${item.invoiceNumber})` : 'Khách hàng công nợ');
  const outstanding = Number(item.outstandingAmount) || 0;
  const isPaid = item.agingStatus === 'PAID' || outstanding <= 0;
  const installments = item.installmentProgress || [];
  const overdueInstallments = installments
    .filter((inst) => inst.remainingAmount > 0.01 && inst.isOverdue)
    .sort((a, b) => (b.overdueDays ?? 0) - (a.overdueDays ?? 0));
  const primaryOverdueInst = overdueInstallments[0];
  const isOverdue =
    !isPaid &&
    (item.agingStatus === 'OVERDUE' ||
      item.paymentStatus === 'OVERDUE' ||
      (item.overdueDays ?? 0) > 0 ||
      Boolean(primaryOverdueInst));
  const isDueSoon = !isPaid && !isOverdue && item.agingStatus === 'DUE_SOON';
  const effectiveDueDate =
    item.effectiveDueDate || primaryOverdueInst?.dueDate || item.dueDate;

  return {
    id: String(item.id),
    salesInvoiceId: item.id,
    invoiceNumber: item.invoiceNumber,
    invoiceDate: item.invoiceDate,
    dueDate: item.dueDate,
    effectiveDueDate,
    overdueInstallmentNo: primaryOverdueInst?.installment ?? null,
    recipientEmail: item.customer?.email || undefined,
    companyName,
    taxId: item.customer?.taxCode || '—',
    phone: item.customer?.phone || undefined,
    contractCode: item.contract?.contractCode,
    contractName: item.contract?.contractName || undefined,
    totalValue: Number(item.totalAmount) || 0,
    paidValue: Number(item.paidAmount) || 0,
    remainingDebt: outstanding,
    paymentStatus: item.paymentStatus,
    agingStatus: item.agingStatus,
    isOverdue,
    isDueSoon,
    isPaid,
    overdueDays: item.overdueDays || primaryOverdueInst?.overdueDays || 0,
    latestReminder: item.latestReminder ?? null,
    installmentProgress: installments,
  };
}

function confidenceToScore(confidence?: string): number {
  const upper = String(confidence || '').toUpperCase();
  if (upper === 'HIGH') return 95;
  if (upper === 'MEDIUM') return 75;
  if (upper === 'LOW') return 50;
  return 0;
}

function normalizeAutoMatchSuggestions(raw: unknown): AutoMatchSuggestion[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      const rec = item as Record<string, unknown>;
      const tx = rec.transaction as BankTransactionItem | undefined;
      const transactionId = Number(rec.transactionId ?? tx?.id ?? 0);
      if (!transactionId) return null;

      const credit = Number(tx?.creditAmount ?? 0);
      const debit = Number(tx?.debitAmount ?? 0);
      const transactionAmount = Number(
        rec.transactionAmount ?? (credit > 0 ? credit : debit > 0 ? debit : tx?.amount ?? 0)
      );
      const rawSuggestions = Array.isArray(rec.suggestions)
        ? rec.suggestions
        : rec.bestMatch && typeof rec.bestMatch === 'object'
          ? [rec.bestMatch]
          : [];
      const matchStatus: AutoMatchSuggestion['matchStatus'] =
        rec.matchStatus === 'MATCHED_SUGGESTION' ||
        rec.matchStatus === 'UNMATCHED_MONEY_OUT' ||
        rec.matchStatus === 'UNMATCHED_MONEY_IN'
          ? rec.matchStatus
          : rawSuggestions.length > 0
            ? 'MATCHED_SUGGESTION'
            : debit > 0
              ? 'UNMATCHED_MONEY_OUT'
              : 'UNMATCHED_MONEY_IN';
      const otherMatchesCount =
        typeof rec.otherMatchesCount === 'number'
          ? rec.otherMatchesCount
          : Math.max(0, rawSuggestions.length - 1);
      const remainingAmount =
        typeof rec.remainingAmount === 'number' ? rec.remainingAmount : undefined;

      const suggestions = rawSuggestions.map((s) => {
        const sObj = s as Record<string, unknown>;
        const doc = (sObj.document as Record<string, unknown> | undefined) || undefined;
        const type = sObj.type as 'SALES_INVOICE' | 'PURCHASE_INVOICE' | 'EXPENSE' | undefined;
        const suggestedAmount = Number(sObj.suggestedAmount ?? sObj.amount ?? 0);
        const reasons = Array.isArray(sObj.reasons) ? (sObj.reasons as string[]) : [];
        let fallbackDesc = String(sObj.description || '');
        if (!fallbackDesc && doc) {
          if (type === 'SALES_INVOICE') {
            fallbackDesc = doc.invoiceNumber ? `HĐ bán ${String(doc.invoiceNumber)}` : 'Hóa đơn bán ra';
          } else if (type === 'PURCHASE_INVOICE') {
            fallbackDesc = doc.invoiceNumber ? `HĐ mua ${String(doc.invoiceNumber)}` : 'Hóa đơn mua vào';
          } else if (type === 'EXPENSE') {
            const expLabel = String(doc.description || doc.category || '').trim();
            fallbackDesc = expLabel ? `Chi phí: ${expLabel}` : 'Khoản chi phí';
          }
        }
        return {
          type,
          document: doc,
          documentId: sObj.documentId ? Number(sObj.documentId) : undefined,
          contractId: sObj.contractId ? Number(sObj.contractId) : undefined,
          matchScore: Number(sObj.matchScore ?? confidenceToScore(String(sObj.confidence || ''))),
          confidence: sObj.confidence ? String(sObj.confidence) : undefined,
          reasons,
          description: fallbackDesc || 'Chứng từ khớp gợi ý',
          amount: suggestedAmount,
          suggestedAmount,
        };
      });

      return {
        transactionId,
        transactionAmount,
        remainingAmount,
        transactionDate: String(rec.transactionDate ?? tx?.transactionDate ?? ''),
        transactionDescription: String(rec.transactionDescription ?? tx?.description ?? ''),
        transaction: tx,
        matchStatus,
        otherMatchesCount,
        suggestions,
      } satisfies AutoMatchSuggestion;
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null);
}

function buildDefaultMiscForm(): MiscCashFormState {
  return {
    category: EXPENSE_CATEGORIES[0],
    description: '',
    amount: '',
    date: getTodayVnIso(),
    expenseStatus: 'PAID',
    file: null,
  };
}

export const FinancePage: React.FC<FinancePageProps> = ({ initialTab = 'debt' }) => {
  const [mainTab, setMainTab] = useState<MainTabType>(initialTab);
  const [prevInitialTab, setPrevInitialTab] = useState<MainTabType>(initialTab);
  const [apiNotice, setApiNotice] = useState<ApiNoticeState | null>(null);

  if (prevInitialTab !== initialTab) {
    setPrevInitialTab(initialTab);
    setMainTab(initialTab);
  }

  useEffect(() => {
    if (!apiNotice) return;
    if (apiNotice.type === 'error') {
      void notifyError(apiNotice.message);
    } else {
      void notifySuccess(apiNotice.message);
    }
  }, [apiNotice]);

  // ================= 1. State Quản lý Công nợ =================
  const [debtTab, setDebtTab] = useState<DebtTabType>('ALL');
  const [debtSearch, setDebtSearch] = useState<string>('');
  const [debtPage, setDebtPage] = useState<number>(1);
  const [debtTotalItems, setDebtTotalItems] = useState<number>(0);
  const [debtTotalPages, setDebtTotalPages] = useState<number>(1);
  const [debts, setDebts] = useState<DebtRecord[]>([]);
  const [receivableSummary, setReceivableSummary] = useState<ReceivableSummary | null>(null);
  const [isLoadingDebts, setIsLoadingDebts] = useState<boolean>(false);

  const [isDetailOpen, setIsDetailOpen] = useState<boolean>(false);
  const [detailInvoiceId, setDetailInvoiceId] = useState<number | null>(null);
  const [detailItem, setDetailItem] = useState<ReceivableItem | null>(null);
  const [reminderHistory, setReminderHistory] = useState<ApprovalRequestItem[]>([]);
  const [isLoadingDetail, setIsLoadingDetail] = useState<boolean>(false);

  const [showEmailModal, setShowEmailModal] = useState<boolean>(false);
  const [selectedDebt, setSelectedDebt] = useState<DebtRecord | null>(null);
  const [isCreatingDraft, setIsCreatingDraft] = useState<boolean>(false);
  const [emailDraft, setEmailDraft] = useState<DebtDraftFormState>({
    recipient: '',
    subject: '',
    content: '',
  });

  const [showPaymentModal, setShowPaymentModal] = useState<boolean>(false);
  const [isSubmittingPayment, setIsSubmittingPayment] = useState<boolean>(false);
  const [paymentForm, setPaymentForm] = useState<DebtPaymentFormState>({
    amount: '',
    paymentDate: getTodayVnIso(),
    paymentMethod: 'BANK_TRANSFER',
    transactionReference: '',
    note: '',
  });

  // ================= 2. State Sổ Thu–Chi & Đối chiếu sao kê =================
  const [isLoadingReconcile, setIsLoadingReconcile] = useState<boolean>(false);
  const [isAutoMatching, setIsAutoMatching] = useState<boolean>(false);
  const [autoMatchScanActive, setAutoMatchScanActive] = useState<boolean>(false);
  const [autoMatchSuggestions, setAutoMatchSuggestions] = useState<AutoMatchSuggestion[]>([]);
  const [ledgerFilter, setLedgerFilter] = useState<LedgerFilterKey>('all');
  const [ledgerPage, setLedgerPage] = useState<number>(1);
  const [ledgerTotalItems, setLedgerTotalItems] = useState<number>(0);
  const [ledgerTotalPages, setLedgerTotalPages] = useState<number>(1);
  const [cashflowEntries, setCashflowEntries] = useState<UnifiedLedgerEntry[]>([]);
  const [cashflowSummary, setCashflowSummary] = useState<LedgerSummary>({
    totalIn: 0,
    totalOut: 0,
    netCashflow: 0,
    bankNet: 0,
    cashNet: 0,
  });
  const [isLoadingCashflow, setIsLoadingCashflow] = useState<boolean>(false);
  const [reconcileStatusFilter, setReconcileStatusFilter] = useState<
    'ALL' | 'UNRECONCILED' | 'PARTIALLY_RECONCILED' | 'RECONCILED'
  >('ALL');
  const [reconcileTypeFilter, setReconcileTypeFilter] = useState<'ALL' | 'IN' | 'OUT'>('ALL');
  const [reconcileStatementFilter, setReconcileStatementFilter] = useState<string>('ALL');
  const [reconcileSearch, setReconcileSearch] = useState<string>('');
  const [reconcilePage, setReconcilePage] = useState<number>(1);
  const [reconcileTotalItems, setReconcileTotalItems] = useState<number>(0);
  const [reconcileTotalPages, setReconcileTotalPages] = useState<number>(1);
  const [bankKpiCounts, setBankKpiCounts] = useState<{ totalTx: number; reconciledTx: number }>({
    totalTx: 0,
    reconciledTx: 0,
  });

  const [isSuggestModalOpen, setIsSuggestModalOpen] = useState<boolean>(false);
  const [isLoadingSuggest, setIsLoadingSuggest] = useState<boolean>(false);
  const [suggestTargetTx, setSuggestTargetTx] = useState<BankTransactionItem | null>(null);
  const [suggestItems, setSuggestItems] = useState<AutoMatchSuggestion['suggestions']>([]);

  const [isTxDetailOpen, setIsTxDetailOpen] = useState<boolean>(false);
  const [isLoadingTxDetail, setIsLoadingTxDetail] = useState<boolean>(false);
  const [selectedTxDetail, setSelectedTxDetail] = useState<BankTransactionItem | null>(null);

  const [isStmtDetailOpen, setIsStmtDetailOpen] = useState<boolean>(false);
  const [isLoadingStmtDetail, setIsLoadingStmtDetail] = useState<boolean>(false);
  const [selectedStmtDetail, setSelectedStmtDetail] = useState<BankStatementItem | null>(null);

  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState<boolean>(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState<boolean>(false);
  const [historyStatusFilter, setHistoryStatusFilter] = useState<'ALL' | 'CONFIRMED' | 'REJECTED'>(
    'ALL'
  );
  const [historyStatementFilter, setHistoryStatementFilter] = useState<string>('ALL');
  const [historyPage, setHistoryPage] = useState<number>(1);
  const [historyItems, setHistoryItems] = useState<ReconciliationItem[]>([]);
  const [historyTotalItems, setHistoryTotalItems] = useState<number>(0);
  const [historyTotalPages, setHistoryTotalPages] = useState<number>(1);
  const [isMiscModalOpen, setIsMiscModalOpen] = useState<boolean>(false);
  const [isSubmittingMisc, setIsSubmittingMisc] = useState<boolean>(false);
  const [miscForm, setMiscForm] = useState<MiscCashFormState>(() => buildDefaultMiscForm());
  const [linkedBankTxId, setLinkedBankTxId] = useState<number | null>(null);
  const [linkedBankTxLabel, setLinkedBankTxLabel] = useState<string | null>(null);
  const [linkedBankTxAmount, setLinkedBankTxAmount] = useState<number | null>(null);

  // ================= 3. State Sổ chi phí (Expenses API) =================
  const [expenses, setExpenses] = useState<ExpenseItem[]>([]);
  const [expenseStats, setExpenseStats] = useState<ExpenseStatistics | null>(null);
  const [isLoadingExpenses, setIsLoadingExpenses] = useState<boolean>(false);
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState<boolean>(false);
  const [isSubmittingExpense, setIsSubmittingExpense] = useState<boolean>(false);
  const [expenseFile, setExpenseFile] = useState<File | null>(null);
  const [isExpenseDetailOpen, setIsExpenseDetailOpen] = useState<boolean>(false);
  const [selectedExpenseDetail, setSelectedExpenseDetail] = useState<ExpenseItem | null>(null);
  const [isLoadingExpenseDetail, setIsLoadingExpenseDetail] = useState<boolean>(false);
  const [downloadingExpenseDocId, setDownloadingExpenseDocId] = useState<number | null>(null);
  const [expenseForm, setExpenseForm] = useState<CreateExpensePayload>({
    category: 'Chi phí dịch vụ mua ngoài (TK 6427)',
    description: '',
    amount: 0,
    expenseDate: getTodayVnIso(),
    status: 'PAID',
  });

  // ================= 4. State Ngân hàng & Sao kê =================
  const [bankAccounts, setBankAccounts] = useState<BankAccountItem[]>([]);
  const [transactions, setTransactions] = useState<BankTransactionItem[]>([]);
  const [bankStatements, setBankStatements] = useState<BankStatementItem[]>([]);
  const [isLoadingBank, setIsLoadingBank] = useState<boolean>(false);
  const [showUploadModal, setShowUploadModal] = useState<boolean>(false);
  const [uploadAccountId, setUploadAccountId] = useState<string>('');
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [isUploadingStatement, setIsUploadingStatement] = useState<boolean>(false);

  const [isBankAccountModalOpen, setIsBankAccountModalOpen] = useState<boolean>(false);
  const [editingBankAccount, setEditingBankAccount] = useState<BankAccountItem | null>(null);
  const [isLoadingBankAccountDetail, setIsLoadingBankAccountDetail] = useState<boolean>(false);
  const [isSubmittingBankAccount, setIsSubmittingBankAccount] = useState<boolean>(false);
  const [bankAccountForm, setBankAccountForm] = useState<CreateBankAccountPayload>({
    bankName: '',
    accountNumber: '',
    accountHolder: '',
    currency: 'VND',
    status: 'ACTIVE',
  });

  // ================= 5. Fetch API Functions =================
  const fetchExpensesData = useCallback(async () => {
    setIsLoadingExpenses(true);
    try {
      const [listRes, statsRes] = await Promise.all([
        getExpenses({ page: 1, limit: 50 }),
        getExpenseStatistics(),
      ]);
      if (listRes.success && listRes.data) setExpenses(listRes.data.items || []);
      if (statsRes.success && statsRes.data) setExpenseStats(statsRes.data);
    } catch {
      setApiNotice({ type: 'error', message: 'Lỗi tải dữ liệu chi phí từ máy chủ' });
    } finally {
      setIsLoadingExpenses(false);
    }
  }, []);

  const fetchBankData = useCallback(async () => {
    setIsLoadingBank(true);
    try {
      const [accRes, transRes, stmtRes] = await Promise.all([
        getBankAccounts(),
        getBankTransactions({ page: 1, limit: 50 }),
        getBankStatements(),
      ]);
      if (accRes.success && accRes.data) {
        const items = accRes.data.items || [];
        setBankAccounts(items);
        setUploadAccountId((prev) =>
          prev && items.some((a) => String(a.id) === prev)
            ? prev
            : items[0]
              ? String(items[0].id)
              : ''
        );
      }
      if (transRes.success && transRes.data) setTransactions(transRes.data.items || []);
      if (stmtRes.success && stmtRes.data) setBankStatements(stmtRes.data.items || []);
    } catch {
      setApiNotice({ type: 'error', message: 'Lỗi tải dữ liệu ngân hàng từ máy chủ' });
    } finally {
      setIsLoadingBank(false);
    }
  }, []);

  const fetchReconcileData = useCallback(async () => {
    setIsLoadingReconcile(true);
    try {
      const [accRes, transRes, kpiAllRes, kpiRecRes, stmtRes] = await Promise.allSettled([
        getBankAccounts(),
        getBankTransactions({
          page: reconcilePage,
          limit: 10,
          statementId:
            reconcileStatementFilter === 'ALL' ? undefined : Number(reconcileStatementFilter),
          reconciliationStatus:
            reconcileStatusFilter === 'ALL' ? undefined : reconcileStatusFilter,
          type: reconcileTypeFilter === 'ALL' ? undefined : reconcileTypeFilter,
          search: reconcileSearch.trim() || undefined,
        }),
        getBankTransactions({ page: 1, limit: 1 }),
        getBankTransactions({ page: 1, limit: 1, reconciliationStatus: 'RECONCILED' }),
        getBankStatements(),
      ]);

      if (accRes.status === 'fulfilled' && accRes.value.success && accRes.value.data) {
        const items = accRes.value.data.items || [];
        setBankAccounts(items);
        setUploadAccountId((prev) =>
          prev && items.some((a) => String(a.id) === prev)
            ? prev
            : items[0]
              ? String(items[0].id)
              : ''
        );
      }
      if (transRes.status === 'fulfilled' && transRes.value.success && transRes.value.data) {
        const items = transRes.value.data.items || [];
        const total = transRes.value.data.total ?? items.length;
        setTransactions(items);
        setReconcileTotalItems(total);
        setReconcileTotalPages(
          Math.max(1, transRes.value.data.totalPages || Math.ceil(total / 10) || 1)
        );
      }
      if (kpiAllRes.status === 'fulfilled' && kpiAllRes.value.success && kpiAllRes.value.data) {
        const totalAll = kpiAllRes.value.data.total ?? 0;
        const totalRec =
          kpiRecRes.status === 'fulfilled' && kpiRecRes.value.success && kpiRecRes.value.data
            ? kpiRecRes.value.data.total ?? 0
            : 0;
        setBankKpiCounts({ totalTx: totalAll, reconciledTx: totalRec });
      }
      if (stmtRes.status === 'fulfilled' && stmtRes.value.success && stmtRes.value.data) {
        setBankStatements(stmtRes.value.data.items || []);
      }
    } catch {
      setApiNotice({ type: 'error', message: 'Không thể tải dữ liệu đối chiếu sao kê từ máy chủ' });
    } finally {
      setIsLoadingReconcile(false);
    }
  }, [reconcilePage, reconcileStatusFilter, reconcileTypeFilter, reconcileStatementFilter, reconcileSearch]);

  const fetchReconcileHistoryModal = useCallback(
    async (
      page = historyPage,
      status = historyStatusFilter,
      statementFilter = historyStatementFilter
    ) => {
      setIsLoadingHistory(true);
      try {
        const res = await getReconciliationHistory({
          page,
          limit: 10,
          matchStatus: status === 'ALL' ? undefined : status,
          statementId: statementFilter === 'ALL' ? undefined : Number(statementFilter),
        });
        if (res.success && res.data) {
          const items = res.data.items || [];
          const total = res.data.total ?? items.length;
          setHistoryItems(items);
          setHistoryTotalItems(total);
          setHistoryTotalPages(
            Math.max(1, res.data.totalPages || Math.ceil(total / 10) || 1)
          );
        } else {
          void notifyError(res.message || 'Không thể tải lịch sử đối chiếu.');
        }
      } catch {
        void notifyError('Lỗi kết nối khi tải lịch sử đối chiếu.');
      } finally {
        setIsLoadingHistory(false);
      }
    },
    [historyPage, historyStatusFilter, historyStatementFilter]
  );

  const fetchDebtsData = useCallback(async () => {
    setIsLoadingDebts(true);
    try {
      const [listRes, summaryRes] = await Promise.allSettled([
        getReceivables({
          page: debtPage,
          limit: DEBT_PAGE_LIMIT,
          status: debtTab === 'ALL' ? undefined : debtTab,
          search: debtSearch.trim() || undefined,
        }),
        getReceivableSummary(),
      ]);
      if (summaryRes.status === 'fulfilled' && summaryRes.value.success && summaryRes.value.data) {
        setReceivableSummary(summaryRes.value.data);
      }
      if (listRes.status === 'fulfilled' && listRes.value.success && listRes.value.data) {
        setDebts((listRes.value.data.items || []).map(mapReceivableToDebt));
        setDebtTotalItems(listRes.value.data.total ?? 0);
        setDebtTotalPages(Math.max(1, listRes.value.data.totalPages || 1));
      } else {
        setDebts([]);
        setDebtTotalItems(0);
        setDebtTotalPages(1);
        const errorMessage =
          listRes.status === 'fulfilled' && listRes.value.message
            ? listRes.value.message
            : 'Không thể tải danh sách công nợ từ máy chủ.';
        setApiNotice({ type: 'error', message: errorMessage });
      }
    } catch {
      setDebts([]);
      setDebtTotalItems(0);
      setDebtTotalPages(1);
      setApiNotice({ type: 'error', message: 'Không thể tải danh sách công nợ từ máy chủ.' });
    } finally {
      setIsLoadingDebts(false);
    }
  }, [debtPage, debtTab, debtSearch]);

  useEffect(() => {
    if (mainTab !== 'debt') return;
    const delay = debtSearch.trim() ? 250 : 0;
    const timer = window.setTimeout(() => {
      void fetchDebtsData();
    }, delay);
    return () => window.clearTimeout(timer);
  }, [mainTab, fetchDebtsData, debtSearch]);

  const fetchCashflowData = useCallback(async () => {
    setIsLoadingCashflow(true);
    try {
      const res = await getCashflowLedger({
        page: ledgerPage,
        limit: 10,
        filter: ledgerFilter,
      });
      if (res.success && res.data) {
        const mapped: UnifiedLedgerEntry[] = (res.data.items || []).map((item) => ({
          key: item.key,
          source: item.source,
          numericId: item.numericId,
          direction: item.direction,
          title: item.title,
          description: item.description,
          dateIso: item.dateIso,
          dateDisplay: formatVnDate(item.dateIso),
          channel: item.channel,
          amount: Number(item.amount) || 0,
          matchedAmount: item.matchedAmount != null ? Number(item.matchedAmount) : undefined,
          reconcileStatus: item.reconcileStatus,
          expenseStatus: item.expenseStatus,
          paymentStatus: item.paymentStatus,
        }));
        setCashflowEntries(mapped);
        setLedgerTotalItems(res.data.total ?? 0);
        setLedgerTotalPages(Math.max(1, res.data.totalPages || 1));
        if (res.data.summary) {
          setCashflowSummary(res.data.summary);
        }
      } else {
        setApiNotice({
          type: 'error',
          message: res.message || 'Không thể tải Sổ Thu–Chi từ máy chủ.',
        });
      }
    } catch {
      setApiNotice({
        type: 'error',
        message: 'Lỗi kết nối khi tải Sổ Thu–Chi từ máy chủ.',
      });
    } finally {
      setIsLoadingCashflow(false);
    }
  }, [ledgerPage, ledgerFilter]);

  useEffect(() => {
    if (mainTab === 'debt' || mainTab === 'reconcile') return;
    const timer = window.setTimeout(() => {
      if (mainTab === 'expenses') void fetchExpensesData();
      if (mainTab === 'bank') void fetchBankData();
      if (mainTab === 'cashflow') void fetchCashflowData();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [mainTab, fetchExpensesData, fetchBankData, fetchCashflowData]);

  useEffect(() => {
    if (mainTab !== 'reconcile') return;
    const delay = reconcileSearch.trim() ? 250 : 0;
    const timer = window.setTimeout(() => {
      void fetchReconcileData();
    }, delay);
    return () => window.clearTimeout(timer);
  }, [mainTab, fetchReconcileData, reconcileSearch]);

  useEffect(() => {
    if (!isHistoryModalOpen) return;
    void fetchReconcileHistoryModal(historyPage, historyStatusFilter, historyStatementFilter);
  }, [isHistoryModalOpen, historyPage, historyStatusFilter, historyStatementFilter, fetchReconcileHistoryModal]);

  // ================= 6. Bank Reconciliation Summary =================
  const bankReconcileSummary = useMemo(() => {
    const totalTx = bankKpiCounts.totalTx;
    const reconciledTx = bankKpiCounts.reconciledTx;
    return {
      totalTx,
      reconciledTx,
      pendingTx: Math.max(0, totalTx - reconciledTx),
    };
  }, [bankKpiCounts]);

  // ================= 7. Action Handlers: Công nợ =================
  const detailRecord = useMemo(
    () => (detailItem ? mapReceivableToDebt(detailItem) : null),
    [detailItem]
  );

  const loadReceivableDetailData = useCallback(async (invoiceId: number) => {
    setIsLoadingDetail(true);
    try {
      const detailRes = await getReceivableDetail(invoiceId);
      if (detailRes.success && detailRes.data) {
        setDetailItem(detailRes.data);
        if (Array.isArray(detailRes.data.reminderHistory)) {
          setReminderHistory(detailRes.data.reminderHistory);
        } else {
          const historyRes = await getReminderHistory(invoiceId);
          setReminderHistory(
            historyRes.success && Array.isArray(historyRes.data) ? historyRes.data : []
          );
        }
      } else {
        setApiNotice({
          type: 'error',
          message: detailRes.message || 'Không thể tải chi tiết công nợ.',
        });
        setReminderHistory([]);
      }
    } catch {
      setApiNotice({ type: 'error', message: 'Lỗi kết nối khi tải chi tiết công nợ.' });
    } finally {
      setIsLoadingDetail(false);
    }
  }, []);

  const handleOpenDebtDetail = (debt: DebtRecord) => {
    if (!debt.salesInvoiceId) return;
    setDetailInvoiceId(debt.salesInvoiceId);
    setDetailItem(null);
    setReminderHistory([]);
    setIsDetailOpen(true);
    void loadReceivableDetailData(debt.salesInvoiceId);
  };

  const handleCloseDebtDetail = () => {
    setIsDetailOpen(false);
    setDetailInvoiceId(null);
    setDetailItem(null);
    setReminderHistory([]);
  };

  const applyApprovalToDraft = (
    approval: ApprovalRequestItem,
    fallbackRecipient: string
  ) => {
    const log = approval.emailLogs?.[0];
    setEmailDraft({
      approvalId: approval.id,
      recipient: log?.recipient || fallbackRecipient,
      subject: log?.subject || approval.title || '',
      content: log?.content || approval.content || '',
      errorMessage: undefined,
    });
  };

  const handleOpenEmailModal = async (
    debt: DebtRecord,
    existingApproval?: ApprovalRequestItem
  ) => {
    if (!debt.salesInvoiceId) return;
    setSelectedDebt(debt);
    setEmailDraft({
      recipient: debt.recipientEmail || '',
      subject: '',
      content: '',
      errorMessage: undefined,
    });
    setShowEmailModal(true);

    if (existingApproval) {
      applyApprovalToDraft(existingApproval, debt.recipientEmail || '');
      return;
    }

    setIsCreatingDraft(true);
    try {
      const existingRes = await getApprovals({
        approvalType: 'DEBT_REMINDER',
        status: 'PENDING',
        limit: 20,
      });
      const existing = existingRes.success
        ? existingRes.data?.items?.find((a) => a.referenceId === debt.salesInvoiceId)
        : undefined;

      if (existing) {
        applyApprovalToDraft(existing, debt.recipientEmail || '');
        return;
      }

      const draftRes = await createReminderDraft(debt.salesInvoiceId);
      if (draftRes.success && draftRes.data) {
        applyApprovalToDraft(draftRes.data, debt.recipientEmail || '');
        void fetchDebtsData();
        refreshSidebarBadges();
      } else {
        setEmailDraft((prev) => ({
          ...prev,
          errorMessage: draftRes.message || 'Không thể tạo bản nháp email nhắc nợ.',
        }));
      }
    } catch {
      setEmailDraft((prev) => ({
        ...prev,
        errorMessage: 'Lỗi kết nối khi tạo bản nháp email nhắc nợ.',
      }));
    } finally {
      setIsCreatingDraft(false);
    }
  };

  const handleOpenPaymentModal = (debt: DebtRecord) => {
    setSelectedDebt(debt);
    const firstOpen = (debt.installmentProgress || []).find(
      (item) => item.status !== 'PAID' && item.remainingAmount > 0
    );
    const suggestedAmount = firstOpen
      ? Math.min(firstOpen.remainingAmount, debt.remainingDebt)
      : debt.remainingDebt;
    setPaymentForm({
      amount: String(suggestedAmount > 0 ? suggestedAmount : ''),
      paymentDate: getTodayVnIso(),
      paymentMethod: 'BANK_TRANSFER',
      transactionReference: '',
      note: firstOpen
        ? `[Đợt ${firstOpen.installment}] Thu tiền Đợt ${firstOpen.installment} hóa đơn ${debt.invoiceNumber}`
        : `Thu tiền công nợ ${debt.invoiceNumber}`,
      installment: firstOpen?.installment,
    });
    setShowPaymentModal(true);
  };

  const handleSubmitDebtPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDebt?.salesInvoiceId || !paymentForm.amount) return;

    const amount = Number(paymentForm.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setApiNotice({ type: 'error', message: 'Số tiền thanh toán phải lớn hơn 0.' });
      return;
    }

    const txRef = paymentForm.transactionReference.trim();
    if (txRef && (txRef.length < 3 || !TRANSACTION_REF_REGEX.test(txRef))) {
      setApiNotice({
        type: 'error',
        message: 'Mã giao dịch tối thiểu 3 ký tự, chỉ gồm chữ không dấu, số và -, _, /.',
      });
      return;
    }

    setIsSubmittingPayment(true);
    try {
      const res = await recordReceivablePayment({
        salesInvoiceId: selectedDebt.salesInvoiceId,
        amount,
        paymentDate: paymentForm.paymentDate || undefined,
        paymentMethod: paymentForm.paymentMethod,
        transactionReference: txRef || undefined,
        note: paymentForm.note.trim() || undefined,
        ...(paymentForm.installment ? { installment: paymentForm.installment } : {}),
      });
      if (res.success) {
        const isPendingBank = paymentForm.paymentMethod === 'BANK_TRANSFER';
        setApiNotice({
          type: 'success',
          message: isPendingBank
            ? `Đã ghi nhận khoản chuyển khoản ${formatVND(amount)} chờ sao kê đối chiếu (chưa trừ nợ).`
            : `Đã ghi nhận thu ${formatVND(amount)} cho ${selectedDebt.companyName}.`,
        });
        setShowPaymentModal(false);
        void fetchDebtsData();
        refreshSidebarBadges();
        if (isDetailOpen && detailInvoiceId === selectedDebt.salesInvoiceId) {
          void loadReceivableDetailData(selectedDebt.salesInvoiceId);
        }
      } else {
        setApiNotice({
          type: 'error',
          message: res.message || 'Ghi nhận thanh toán thất bại!',
        });
      }
    } catch {
      setApiNotice({
        type: 'error',
        message: 'Lỗi kết nối máy chủ khi ghi nhận thu tiền công nợ.',
      });
    } finally {
      setIsSubmittingPayment(false);
    }
  };

  const handleDeletePendingPayment = async (paymentId: number) => {
    const ok = await confirmAction({
      title: 'Hủy chờ sao kê?',
      text: 'Bạn có chắc muốn hủy khoản chờ sao kê này không?',
      confirmText: 'Hủy chờ sao kê',
      isDanger: true,
    });
    if (!ok) return;
    try {
      const res = await deletePendingReceivablePayment(paymentId);
      if (res.success) {
        setApiNotice({
          type: 'success',
          message: res.message || 'Đã hủy khoản chuyển khoản chờ sao kê.',
        });
        void fetchDebtsData();
        if (isDetailOpen && detailInvoiceId) {
          void loadReceivableDetailData(detailInvoiceId);
        }
      } else {
        void notifyError(res.message || 'Không thể hủy khoản chuyển khoản chờ sao kê.');
      }
    } catch {
      void notifyError('Lỗi kết nối khi hủy khoản chuyển khoản chờ sao kê.');
    }
  };

  // ================= 8. Action Handlers: Chi khác & Đối chiếu =================
  const handleOpenMiscCashModal = () => {
    setLinkedBankTxId(null);
    setLinkedBankTxLabel(null);
    setLinkedBankTxAmount(null);
    setMiscForm(buildDefaultMiscForm());
    setIsMiscModalOpen(true);
  };

  const handleOpenCompensatingEntry = (tx: BankTransactionItem) => {
    const { isMoneyIn } = getBankTransactionAmountSummary(tx);
    if (isMoneyIn) return;
    if (tx.duplicateStatus === 'DUPLICATE') {
      void notifyError('Giao dịch sao kê bị cảnh báo trùng lặp, không thể tạo khoản chi bù.');
      return;
    }
    const remainingAmount = getBankTransactionRemainingAmount(tx);
    if (remainingAmount <= 0) {
      void notifyError('Giao dịch sao kê này đã được đối chiếu hết số tiền.');
      return;
    }
    setLinkedBankTxId(tx.id);
    setLinkedBankTxAmount(remainingAmount);
    setLinkedBankTxLabel(
      `${tx.description || 'Giao dịch ngân hàng'} (còn lại -${formatVND(remainingAmount)})`
    );
    setMiscForm({
      category: EXPENSE_CATEGORIES[0],
      description: tx.description || '',
      amount: String(remainingAmount),
      date: tx.transactionDate ? tx.transactionDate.slice(0, 10) : getTodayVnIso(),
      expenseStatus: 'PAID',
      file: null,
    });
    setIsMiscModalOpen(true);
  };

  const handleSubmitMiscForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount =
      linkedBankTxId && linkedBankTxAmount != null
        ? linkedBankTxAmount
        : Number(miscForm.amount);
    const trimmedDesc = miscForm.description.trim();
    if (!numericAmount || numericAmount <= 0) {
      void notifyError('Vui lòng nhập số tiền lớn hơn 0.');
      return;
    }
    if (
      linkedBankTxId &&
      linkedBankTxAmount != null &&
      Math.abs(Number(miscForm.amount) - linkedBankTxAmount) > 0.005
    ) {
      void notifyError(
        `Khoản chi bù bắt buộc bằng đúng số dư còn lại của giao dịch sao kê (${formatVND(linkedBankTxAmount)}).`
      );
      return;
    }
    if (!trimmedDesc) {
      void notifyError('Vui lòng nhập diễn giải cho khoản chi.');
      return;
    }

    setIsSubmittingMisc(true);
    try {
      let documentId: number | undefined;
      if (miscForm.file) {
        const uploadRes = await uploadDocument({
          file: miscForm.file,
          documentName: miscForm.file.name,
          documentType: 'OTHER',
        });
        if (!uploadRes.success || !uploadRes.data?.id) {
          void notifyError(uploadRes.message || 'Tải lên tài liệu đính kèm thất bại.');
          return;
        }
        documentId = uploadRes.data.id;
      }

      const res = await createExpense({
        category: miscForm.category,
        description: trimmedDesc,
        amount: numericAmount,
        expenseDate: miscForm.date || getTodayVnIso(),
        status: linkedBankTxId ? 'PAID' : miscForm.expenseStatus,
        ...(documentId ? { documentId } : {}),
      });
      if (res.success && res.data) {
        let linkedInDb = false;
        if (linkedBankTxId) {
          try {
            const confirmRes = await confirmReconciliation({
              transactionId: linkedBankTxId,
              expenseId: res.data.id,
              matchedAmount: numericAmount,
              notes: `Tạo phiếu Chi bù: ${trimmedDesc}`,
            });
            linkedInDb = Boolean(confirmRes.success);
            if (!confirmRes.success) {
              // Hoàn tác khoản chi vừa tạo để không để lại phiếu chi mồ côi
              await deleteExpense(res.data.id).catch(() => undefined);
              void notifyError(
                confirmRes.message ||
                  'Không thể tự đối chiếu với sao kê, đã hủy tạo khoản chi bù.'
              );
              return;
            }
          } catch {
            await deleteExpense(res.data.id).catch(() => undefined);
            void notifyError(
              'Lỗi kết nối khi tự đối chiếu với sao kê, đã hủy tạo khoản chi bù.'
            );
            return;
          }
        }

        setIsMiscModalOpen(false);
        setLinkedBankTxId(null);
        setLinkedBankTxLabel(null);
        setLinkedBankTxAmount(null);
        setMiscForm(buildDefaultMiscForm());
        void notifySuccess(
          linkedInDb
            ? `Đã tạo phiếu Chi bù (${formatVND(numericAmount)}) và tự đối chiếu sao kê.`
            : `Đã ghi nhận khoản chi (${formatVND(numericAmount)}) vào Sổ Thu–Chi.`
        );
        if (mainTab === 'cashflow') await fetchCashflowData();
        else {
          await fetchReconcileData();
          if (autoMatchScanActive && linkedInDb) {
            await handleRunAutoMatch({ silent: true });
          }
        }
      } else {
        void notifyError(res.message || 'Ghi nhận khoản chi thất bại.');
      }
    } catch {
      void notifyError('Lỗi kết nối khi lưu khoản chi.');
    } finally {
      setIsSubmittingMisc(false);
    }
  };

  const handleMarkExpensePaid = async (id: number) => {
    try {
      const res = await updateExpense(id, { status: 'PAID' });
      if (res.success) {
        void notifySuccess('Đã cập nhật trạng thái Đã thanh toán cho khoản chi.');
        if (mainTab === 'cashflow') await fetchCashflowData();
        else await fetchReconcileData();
      } else {
        void notifyError(res.message || 'Không thể cập nhật trạng thái chi phí.');
      }
    } catch {
      void notifyError('Lỗi kết nối khi cập nhật trạng thái chi phí.');
    }
  };

  const handleRunAutoMatch = async (opts?: { silent?: boolean }) => {
    const silent = Boolean(opts?.silent);
    if (!silent) setIsAutoMatching(true);
    try {
      const statementId =
        reconcileStatementFilter === 'ALL' ? undefined : Number(reconcileStatementFilter);
      const res = await getAutoMatch({
        statementId,
        includeUnmatched: true,
      });
      if (res.success) {
        const normalized = normalizeAutoMatchSuggestions(res.data);
        setAutoMatchSuggestions(normalized);
        setAutoMatchScanActive(true);
        if (!silent) {
          const withSuggestions = normalized.filter(
            (item) => item.matchStatus === 'MATCHED_SUGGESTION' && item.suggestions.length > 0
          ).length;
          const unmatchedCount = normalized.length - withSuggestions;
          if (normalized.length === 0) {
            void notifyInfo('Không có giao dịch chờ đối chiếu nào cần quét gợi ý.');
          } else {
            void notifySuccess(
              `Đã quét ${normalized.length} giao dịch: ${withSuggestions} có gợi ý khớp, ${unmatchedCount} chưa tìm thấy chứng từ.`
            );
          }
        }
      } else if (!silent) {
        void notifyError(res.message || 'Không thể chạy gợi ý đối chiếu.');
      }
    } catch {
      if (!silent) {
        void notifyError('Lỗi kết nối khi chạy gợi ý đối chiếu.');
      }
    } finally {
      if (!silent) setIsAutoMatching(false);
    }
  };

  const handleOpenSuggestMatch = async (
    tx: BankTransactionItem,
    excludeSuggestion?: AutoMatchSuggestion['suggestions'][number]
  ) => {
    setSuggestTargetTx(tx);
    setSuggestItems([]);
    setIsSuggestModalOpen(true);
    setIsLoadingSuggest(true);
    try {
      const res = await getSuggestMatch(tx.id);
      if (res.success && res.data) {
        const normalized = normalizeAutoMatchSuggestions([res.data]);
        const allItems = normalized[0]?.suggestions || [];
        const filteredItems = excludeSuggestion
          ? allItems.filter((item) => !isSameMatchSuggestion(item, excludeSuggestion))
          : allItems;
        setSuggestItems(filteredItems);
      } else {
        void notifyError(res.message || 'Không thể tải danh sách gợi ý đối chiếu.');
      }
    } catch {
      void notifyError('Lỗi kết nối khi tải gợi ý đối chiếu.');
    } finally {
      setIsLoadingSuggest(false);
    }
  };

  const handleOpenTransactionDetail = async (tx: BankTransactionItem) => {
    setSelectedTxDetail(tx);
    setIsTxDetailOpen(true);
    setIsLoadingTxDetail(true);
    try {
      const res = await getBankTransactionById(tx.id);
      if (res.success && res.data) {
        setSelectedTxDetail(res.data);
      }
    } catch {
      void notifyError('Lỗi kết nối khi tải chi tiết giao dịch.');
    } finally {
      setIsLoadingTxDetail(false);
    }
  };

  const handleOpenStatementDetail = async (stmt: BankStatementItem) => {
    setSelectedStmtDetail(stmt);
    setIsStmtDetailOpen(true);
    setIsLoadingStmtDetail(true);
    try {
      const res = await getBankStatementById(stmt.id);
      if (res.success && res.data) {
        setSelectedStmtDetail(res.data);
      }
    } catch {
      void notifyError('Lỗi kết nối khi tải chi tiết đợt sao kê.');
    } finally {
      setIsLoadingStmtDetail(false);
    }
  };

  const handleConfirmAutoMatch = async (
    transactionId: number,
    suggestion: AutoMatchSuggestion['suggestions'][number],
    overrideAmount?: number,
    isManual = false,
    overrideInstallment?: number | null
  ) => {
    try {
      const matchedAmount = Number(
        overrideAmount ?? suggestion.suggestedAmount ?? suggestion.amount
      );
      const payload: ConfirmReconciliationPayload = {
        transactionId,
        matchedAmount,
        notes: `${isManual ? 'Đối chiếu thủ công' : 'Đối chiếu tự động'}: ${suggestion.description}`,
        ...buildReconciliationTargetPayload(suggestion, true, overrideInstallment),
      };

      const res = await confirmReconciliation(payload);
      if (res.success) {
        setApiNotice({ type: 'success', message: 'Đã xác nhận đối chiếu và gạch nợ thành công!' });
        setIsSuggestModalOpen(false);
        setSuggestTargetTx(null);
        await fetchReconcileData();
        if (autoMatchScanActive) {
          await handleRunAutoMatch({ silent: true });
        } else {
          setAutoMatchSuggestions((prev) =>
            prev.filter((item) => item.transactionId !== transactionId)
          );
        }
      } else {
        setApiNotice({ type: 'error', message: res.message || 'Xác nhận đối chiếu thất bại' });
      }
    } catch {
      setApiNotice({ type: 'error', message: 'Lỗi kết nối khi xác nhận đối chiếu!' });
    }
  };

  const handleRejectAutoMatch = async (
    transactionId: number,
    suggestion?: AutoMatchSuggestion['suggestions'][number]
  ) => {
    const reason = await promptInput({
      title: 'Từ chối đề xuất đối chiếu?',
      inputLabel: 'Nhập lý do từ chối (tùy chọn)',
      inputPlaceholder: 'Ví dụ: Sai mã hóa đơn hoặc giao dịch nội bộ',
      confirmText: 'Từ chối đề xuất',
    });
    if (reason === null) return;

    try {
      const payload = {
        transactionId,
        notes: reason.trim() || undefined,
        ...buildReconciliationTargetPayload(suggestion, false),
      };

      const res = await rejectReconciliation(payload);
      if (res.success) {
        setApiNotice({ type: 'success', message: res.message || 'Đã từ chối đề xuất đối chiếu!' });
        if (suggestTargetTx?.id === transactionId && suggestion) {
          setSuggestItems((prev) => prev.filter((s) => !isSameMatchSuggestion(s, suggestion)));
        }
        await fetchReconcileData();
        if (autoMatchScanActive) {
          await handleRunAutoMatch({ silent: true });
        } else {
          setAutoMatchSuggestions((prev) =>
            prev
              .map((item) => {
                if (item.transactionId !== transactionId) return item;
                if (!suggestion) return { ...item, suggestions: [] };
                return {
                  ...item,
                  suggestions: item.suggestions.filter(
                    (s) => !isSameMatchSuggestion(s, suggestion)
                  ),
                };
              })
              .filter((item) => item.suggestions.length > 0)
          );
        }
      } else {
        setApiNotice({ type: 'error', message: res.message || 'Từ chối đề xuất thất bại' });
      }
    } catch {
      setApiNotice({ type: 'error', message: 'Lỗi kết nối khi từ chối đề xuất đối chiếu!' });
    }
  };

  const handleRollbackReconciliation = async (id: number, isRejected = false) => {
    const ok = await confirmAction({
      title: isRejected ? 'Hoàn tác từ chối?' : 'Hủy kết quả đối chiếu?',
      text: isRejected
        ? 'Bản ghi từ chối này sẽ bị xóa để đề xuất đối chiếu có thể xuất hiện lại khi quét.'
        : 'Bạn có chắc chắn muốn hoàn tác kết quả đối chiếu giao dịch này?',
      confirmText: isRejected ? 'Hoàn tác' : 'Hủy đối chiếu',
      isDanger: true,
    });
    if (!ok) return;
    try {
      const res = await deleteReconciliation(id);
      if (res.success) {
        setApiNotice({
          type: 'success',
          message: isRejected
            ? 'Đã hoàn tác từ chối thành công!'
            : 'Đã hủy kết quả đối chiếu thành công!',
        });
        await fetchReconcileData();
        if (autoMatchScanActive) {
          await handleRunAutoMatch({ silent: true });
        }
        if (isHistoryModalOpen) {
          await fetchReconcileHistoryModal(
            historyPage,
            historyStatusFilter,
            historyStatementFilter
          );
        }
        if (isTxDetailOpen && selectedTxDetail) {
          const detailRes = await getBankTransactionById(selectedTxDetail.id);
          if (detailRes.success && detailRes.data) {
            setSelectedTxDetail(detailRes.data);
          }
        }
      } else {
        setApiNotice({ type: 'error', message: res.message || 'Hủy đối chiếu thất bại' });
      }
    } catch {
      setApiNotice({ type: 'error', message: 'Lỗi kết nối khi hủy đối chiếu!' });
    }
  };

  // ================= 9. Action Handlers: Ngân hàng =================
  const handleOpenCreateBankAccount = () => {
    setEditingBankAccount(null);
    setBankAccountForm({
      bankName: '',
      accountNumber: '',
      accountHolder: '',
      currency: 'VND',
      status: 'ACTIVE',
    });
    setIsBankAccountModalOpen(true);
  };

  const handleOpenEditBankAccount = async (account: BankAccountItem) => {
    setEditingBankAccount(account);
    setBankAccountForm({
      bankName: account.bankName,
      accountNumber: account.accountNumber,
      accountHolder: account.accountHolder,
      currency: account.currency || 'VND',
      status: account.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
    });
    setIsBankAccountModalOpen(true);
    setIsLoadingBankAccountDetail(true);
    try {
      const res = await getBankAccountById(account.id);
      if (res.success && res.data) {
        const fresh = res.data;
        setEditingBankAccount(fresh);
        setBankAccountForm({
          bankName: fresh.bankName,
          accountNumber: fresh.accountNumber,
          accountHolder: fresh.accountHolder,
          currency: fresh.currency || 'VND',
          status: fresh.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
        });
      }
    } finally {
      setIsLoadingBankAccountDetail(false);
    }
  };

  const handleSubmitBankAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    const bankName = bankAccountForm.bankName.trim();
    const accountNumber = bankAccountForm.accountNumber.trim();
    const accountHolder = bankAccountForm.accountHolder.trim();
    const currency = (bankAccountForm.currency || 'VND').trim().toUpperCase();

    if (bankName.length < 3) {
      void notifyError('Tên ngân hàng phải có ít nhất 3 ký tự.');
      return;
    }
    if (!/^\d{6,20}$/.test(accountNumber)) {
      void notifyError('Số tài khoản chỉ được gồm từ 6 đến 20 chữ số.');
      return;
    }
    if (accountHolder.length < 2) {
      void notifyError('Tên chủ tài khoản phải có ít nhất 2 ký tự.');
      return;
    }

    setIsSubmittingBankAccount(true);
    try {
      const payload: CreateBankAccountPayload = {
        bankName,
        accountNumber,
        accountHolder,
        currency,
        status: bankAccountForm.status || 'ACTIVE',
      };
      const res = editingBankAccount
        ? await updateBankAccount(editingBankAccount.id, payload)
        : await createBankAccount(payload);

      if (res.success) {
        setApiNotice({
          type: 'success',
          message:
            res.message ||
            (editingBankAccount
              ? 'Cập nhật tài khoản ngân hàng thành công!'
              : 'Thêm tài khoản ngân hàng mới thành công!'),
        });
        setIsBankAccountModalOpen(false);
        setEditingBankAccount(null);
        void fetchBankData();
      } else {
        setApiNotice({
          type: 'error',
          message: res.message || 'Không thể lưu tài khoản ngân hàng.',
        });
      }
    } catch {
      setApiNotice({ type: 'error', message: 'Lỗi kết nối khi lưu tài khoản ngân hàng!' });
    } finally {
      setIsSubmittingBankAccount(false);
    }
  };

  const handleToggleBankAccountStatus = async (account: BankAccountItem) => {
    const nextStatus = account.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    const ok = await confirmAction({
      title: nextStatus === 'INACTIVE' ? 'Ngừng sử dụng tài khoản?' : 'Kích hoạt lại tài khoản?',
      text: `Tài khoản ${account.bankName} (${account.accountNumber}) sẽ chuyển sang trạng thái ${
        nextStatus === 'ACTIVE' ? 'Đang hoạt động' : 'Ngừng sử dụng'
      }.`,
      confirmText: 'Xác nhận',
      isDanger: nextStatus === 'INACTIVE',
    });
    if (!ok) return;

    try {
      const res = await updateBankAccountStatus(account.id, nextStatus);
      if (res.success) {
        setApiNotice({
          type: 'success',
          message: res.message || 'Đã cập nhật trạng thái tài khoản ngân hàng!',
        });
        void fetchBankData();
      } else {
        setApiNotice({ type: 'error', message: res.message || 'Cập nhật trạng thái thất bại' });
      }
    } catch {
      setApiNotice({
        type: 'error',
        message: 'Lỗi kết nối khi cập nhật trạng thái tài khoản!',
      });
    }
  };

  const handleDeleteBankAccount = async (account: BankAccountItem) => {
    const ok = await confirmAction({
      title: 'Xóa tài khoản ngân hàng?',
      text: `Bạn có chắc chắn muốn xóa tài khoản ${account.bankName} (${account.accountNumber})?`,
      confirmText: 'Xóa tài khoản',
      isDanger: true,
    });
    if (!ok) return;

    try {
      const res = await deleteBankAccount(account.id);
      if (res.success) {
        setApiNotice({ type: 'success', message: res.message || 'Đã xóa tài khoản ngân hàng!' });
        void fetchBankData();
      } else {
        setApiNotice({
          type: 'error',
          message: res.message || 'Không thể xóa tài khoản đã có sao kê',
        });
      }
    } catch {
      setApiNotice({ type: 'error', message: 'Lỗi kết nối khi xóa tài khoản ngân hàng!' });
    }
  };

  const handleOpenExpenseDetail = async (id: number) => {
    const localMatch = expenses.find((item) => item.id === id) || null;
    setSelectedExpenseDetail(localMatch);
    setIsExpenseDetailOpen(true);
    setIsLoadingExpenseDetail(true);
    try {
      const res = await getExpenseById(id);
      if (res.success && res.data) {
        setSelectedExpenseDetail(res.data);
      } else if (!localMatch) {
        void notifyError(res.message || 'Không thể tải chi tiết khoản chi.');
      }
    } catch {
      if (!localMatch) {
        void notifyError('Lỗi kết nối khi tải chi tiết khoản chi.');
      }
    } finally {
      setIsLoadingExpenseDetail(false);
    }
  };

  const handleDownloadExpenseDocument = async (doc: ExpenseDocumentInfo) => {
    setDownloadingExpenseDocId(doc.id);
    try {
      const res = await downloadDocument(doc.id, doc.documentName || `tai-lieu-${doc.id}`);
      if (res.success) {
        void notifySuccess(`Đã tải xuống tệp ${res.data?.filename || doc.documentName}`);
      } else {
        void notifyError(res.message || 'Không thể tải xuống tài liệu.');
      }
    } catch {
      void notifyError('Lỗi kết nối khi tải xuống tài liệu.');
    } finally {
      setDownloadingExpenseDocId(null);
    }
  };

  // ================= 10. Action Handlers: Chi phí & Sao kê =================
  const handleCreateExpenseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (expenseForm.amount <= 0) {
      void notifyError('Vui lòng nhập số tiền chi lớn hơn 0');
      return;
    }
    setIsSubmittingExpense(true);
    try {
      let documentId: number | undefined;
      if (expenseFile) {
        const uploadRes = await uploadDocument({
          file: expenseFile,
          documentName: expenseFile.name,
          documentType: 'OTHER',
        });
        if (!uploadRes.success || !uploadRes.data?.id) {
          void notifyError(uploadRes.message || 'Tải lên tài liệu đính kèm thất bại.');
          return;
        }
        documentId = uploadRes.data.id;
      }

      const res = await createExpense({
        category: expenseForm.category,
        description: expenseForm.description,
        amount: Number(expenseForm.amount),
        expenseDate: expenseForm.expenseDate,
        status: expenseForm.status,
        ...(documentId ? { documentId } : {}),
      });
      if (res.success) {
        setApiNotice({
          type: 'success',
          message: `Ghi nhận khoản chi "${expenseForm.description || expenseForm.category}" thành công!`,
        });
        setIsExpenseModalOpen(false);
        setExpenseFile(null);
        setExpenseForm({
          category: 'Chi phí dịch vụ mua ngoài (TK 6427)',
          description: '',
          amount: 0,
          expenseDate: getTodayVnIso(),
          status: 'PAID',
        });
        if (mainTab === 'cashflow') await fetchCashflowData();
        else if (mainTab === 'reconcile') await fetchReconcileData();
        else await fetchExpensesData();
      } else {
        void notifyError(res.message || 'Ghi nhận chi phí thất bại');
      }
    } catch {
      void notifyError('Lỗi kết nối khi ghi nhận chi phí!');
    } finally {
      setIsSubmittingExpense(false);
    }
  };

  const handleDeleteExpense = async (id: number) => {
    const ok = await confirmAction({
      title: 'Xóa khoản chi phí?',
      text: 'Bạn có chắc chắn muốn xóa khoản chi phí này?',
      confirmText: 'Xóa chi phí',
      isDanger: true,
    });
    if (!ok) return;
    try {
      const res = await deleteExpense(id);
      if (res.success) {
        setApiNotice({ type: 'success', message: 'Đã xóa khoản chi phí.' });
        if (mainTab === 'cashflow') await fetchCashflowData();
        else if (mainTab === 'reconcile') await fetchReconcileData();
        else await fetchExpensesData();
      } else {
        void notifyError(res.message || 'Xóa chi phí thất bại');
      }
    } catch {
      void notifyError('Lỗi kết nối khi xóa chi phí!');
    }
  };

  const handleUploadStatementSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile || !uploadAccountId) {
      setApiNotice({
        type: 'error',
        message: 'Vui lòng chọn tài khoản ngân hàng và file sao kê!',
      });
      return;
    }
    setIsUploadingStatement(true);
    try {
      const res = await uploadBankStatement(uploadFile, uploadAccountId);
      if (res.success) {
        setApiNotice({
          type: 'success',
          message:
            res.data?.message || 'Tải lên file sao kê thành công! Hệ thống đã bóc tách giao dịch.',
        });
        setShowUploadModal(false);
        setUploadFile(null);
        if (mainTab === 'cashflow' || mainTab === 'reconcile') await fetchReconcileData();
        else await fetchBankData();
      } else {
        setApiNotice({ type: 'error', message: res.message || 'Tải lên sao kê thất bại' });
      }
    } catch {
      setApiNotice({ type: 'error', message: 'Lỗi kết nối khi tải lên file sao kê!' });
    } finally {
      setIsUploadingStatement(false);
    }
  };

  const handleDeleteStatement = async (id: number) => {
    const ok = await confirmAction({
      title: 'Xóa đợt sao kê?',
      text: 'Bạn có chắc chắn muốn xóa đợt sao kê ngân hàng này?',
      confirmText: 'Xóa sao kê',
      isDanger: true,
    });
    if (!ok) return;
    try {
      const res = await deleteBankStatement(id);
      if (res.success) {
        setApiNotice({ type: 'success', message: 'Đã xóa đợt sao kê!' });
        if (reconcileStatementFilter === String(id)) {
          setReconcileStatementFilter('ALL');
        }
        setAutoMatchSuggestions([]);
        setAutoMatchScanActive(false);
        if (mainTab === 'cashflow' || mainTab === 'reconcile') await fetchReconcileData();
        else await fetchBankData();
      } else {
        setApiNotice({ type: 'error', message: res.message || 'Xóa sao kê thất bại' });
      }
    } catch {
      setApiNotice({ type: 'error', message: 'Lỗi kết nối khi xóa sao kê!' });
    }
  };

  return (
    <div className="space-y-6">
      <FinanceHeader
        mainTab={mainTab}
        onChangeTab={setMainTab}
        isLoading={
          mainTab === 'expenses'
            ? isLoadingExpenses
            : mainTab === 'bank'
              ? isLoadingBank
              : mainTab === 'cashflow'
                ? isLoadingCashflow
                : mainTab === 'reconcile'
                  ? isLoadingReconcile
                  : isLoadingDebts
        }
        expenseStats={expenseStats}
        expensesCount={expenses.length}
        receivableSummary={receivableSummary}
        ledgerSummary={cashflowSummary}
        bankReconcileSummary={bankReconcileSummary}
        onOpenCreateExpense={() => setIsExpenseModalOpen(true)}
        onOpenCreateBankAccount={handleOpenCreateBankAccount}
        onOpenUploadModal={() => setShowUploadModal(true)}
        onOpenMiscCashModal={handleOpenMiscCashModal}
        onExportExcel={() =>
          void notifyInfo('Xuất sổ phụ sao kê Excel định dạng chuẩn kế toán Việt Nam.')
        }
        formatVND={formatVND}
      />

      {mainTab === 'debt' && (
        <DebtTab
          debts={debts}
          totalItems={debtTotalItems}
          page={debtPage}
          totalPages={debtTotalPages}
          isLoading={isLoadingDebts}
          summary={receivableSummary}
          debtTab={debtTab}
          search={debtSearch}
          onChangeSearch={(value) => {
            setDebtSearch(value);
            setDebtPage(1);
          }}
          onChangeDebtTab={(tab) => {
            setDebtTab(tab);
            setDebtPage(1);
          }}
          onChangePage={setDebtPage}
          onRefresh={() => void fetchDebtsData()}
          detailItem={detailItem}
          detailRecord={detailRecord}
          reminderHistory={reminderHistory}
          isLoadingDetail={isLoadingDetail}
          isDetailOpen={isDetailOpen}
          onOpenDetail={handleOpenDebtDetail}
          onCloseDetail={handleCloseDebtDetail}
          selectedDebt={selectedDebt}
          showEmailModal={showEmailModal}
          isCreatingDraft={isCreatingDraft}
          emailDraft={emailDraft}
          onOpenEmailModal={(debt, existingApproval) =>
            void handleOpenEmailModal(debt, existingApproval)
          }
          onRetryDraft={() => {
            if (selectedDebt) void handleOpenEmailModal(selectedDebt);
          }}
          onCloseEmailModal={() => setShowEmailModal(false)}
          showPaymentModal={showPaymentModal}
          isSubmittingPayment={isSubmittingPayment}
          paymentForm={paymentForm}
          onChangePaymentForm={setPaymentForm}
          onOpenPaymentModal={handleOpenPaymentModal}
          onClosePaymentModal={() => setShowPaymentModal(false)}
          onSubmitPayment={(e) => void handleSubmitDebtPayment(e)}
          onDeletePendingPayment={(paymentId) => void handleDeletePendingPayment(paymentId)}
          formatVND={formatVND}
        />
      )}

      {(mainTab === 'cashflow' || mainTab === 'reconcile') && (
        <CashflowLedgerTab
          mode={mainTab === 'cashflow' ? 'cashflow' : 'reconcile'}
          entries={cashflowEntries}
          filter={ledgerFilter}
          onChangeFilter={(nextFilter) => {
            setLedgerFilter(nextFilter);
            setLedgerPage(1);
          }}
          page={ledgerPage}
          totalItems={ledgerTotalItems}
          totalPages={ledgerTotalPages}
          onChangePage={setLedgerPage}
          isLoading={mainTab === 'cashflow' ? isLoadingCashflow : isLoadingReconcile}
          isAutoMatching={isAutoMatching}
          bankAccounts={bankAccounts}
          bankTransactions={transactions}
          bankStatements={bankStatements}
          autoMatchSuggestions={autoMatchSuggestions}
          onRunAutoMatch={() => void handleRunAutoMatch()}
          onConfirmAutoMatch={(txId, suggestion, overrideAmount, isManual) =>
            void handleConfirmAutoMatch(txId, suggestion, overrideAmount, isManual)
          }
          onRejectAutoMatch={(txId, suggestion) =>
            void handleRejectAutoMatch(txId, suggestion)
          }
          onRollbackReconciliation={(id) => void handleRollbackReconciliation(id)}
          onOpenExpenseDetail={(id) => void handleOpenExpenseDetail(id)}
          onDeleteExpense={(id) => void handleDeleteExpense(id)}
          onMarkExpensePaid={(id) => void handleMarkExpensePaid(id)}
          onOpenStatementDetail={(stmt) => void handleOpenStatementDetail(stmt)}
          onDeleteStatement={(id) => void handleDeleteStatement(id)}
          onOpenTransactionDetail={(tx) => void handleOpenTransactionDetail(tx)}
          onOpenSuggestMatch={(tx, excludeSug) => void handleOpenSuggestMatch(tx, excludeSug)}
          onOpenCompensatingEntry={handleOpenCompensatingEntry}
          onOpenReconcileHistory={() => {
            setHistoryStatementFilter(reconcileStatementFilter);
            setHistoryPage(1);
            setIsHistoryModalOpen(true);
          }}
          reconcileStatusFilter={reconcileStatusFilter}
          reconcileTypeFilter={reconcileTypeFilter}
          reconcileStatementFilter={reconcileStatementFilter}
          reconcileSearch={reconcileSearch}
          reconcilePage={reconcilePage}
          reconcileTotalItems={reconcileTotalItems}
          reconcileTotalPages={reconcileTotalPages}
          onChangeReconcileStatusFilter={(status) => {
            setReconcileStatusFilter(status);
            setReconcilePage(1);
          }}
          onChangeReconcileTypeFilter={(type) => {
            setReconcileTypeFilter(type);
            setReconcilePage(1);
          }}
          onChangeReconcileStatementFilter={(stmtId) => {
            setReconcileStatementFilter(stmtId);
            setReconcilePage(1);
            setAutoMatchSuggestions([]);
            setAutoMatchScanActive(false);
          }}
          onChangeReconcileSearch={(val) => {
            setReconcileSearch(val);
            setReconcilePage(1);
          }}
          onChangeReconcilePage={setReconcilePage}
          isMiscModalOpen={isMiscModalOpen}
          linkedBankTxLabel={linkedBankTxLabel}
          miscForm={miscForm}
          isSubmittingMisc={isSubmittingMisc}
          onChangeMiscForm={setMiscForm}
          onCloseMiscModal={() => {
            setIsMiscModalOpen(false);
            setLinkedBankTxId(null);
            setLinkedBankTxLabel(null);
            setLinkedBankTxAmount(null);
          }}
          onSubmitMiscForm={(e) => void handleSubmitMiscForm(e)}
          showUploadModal={showUploadModal}
          uploadAccountId={uploadAccountId}
          uploadFile={uploadFile}
          isUploadingStatement={isUploadingStatement}
          onChangeUploadAccountId={setUploadAccountId}
          onChangeUploadFile={setUploadFile}
          onCloseUploadModal={() => setShowUploadModal(false)}
          onSubmitUpload={(e) => void handleUploadStatementSubmit(e)}
          onOpenUploadModal={() => setShowUploadModal(true)}
          formatVND={formatVND}
        />
      )}

      {mainTab === 'expenses' && (
        <ExpensesTab
          expenses={expenses}
          isLoading={isLoadingExpenses}
          onRefresh={fetchExpensesData}
          onViewExpense={(id) => void handleOpenExpenseDetail(id)}
          onDeleteExpense={handleDeleteExpense}
          isModalOpen={isExpenseModalOpen}
          onCloseModal={() => {
            setIsExpenseModalOpen(false);
            setExpenseFile(null);
          }}
          expenseForm={expenseForm}
          onChangeExpenseForm={setExpenseForm}
          selectedFile={expenseFile}
          onChangeSelectedFile={setExpenseFile}
          onSubmitExpense={handleCreateExpenseSubmit}
          isSubmitting={isSubmittingExpense}
          formatVND={formatVND}
        />
      )}

      {mainTab === 'bank' && (
        <BankTab
          bankAccounts={bankAccounts}
          transactions={transactions}
          bankStatements={bankStatements}
          isLoading={isLoadingBank}
          showUploadModal={showUploadModal}
          onOpenUploadModal={() => setShowUploadModal(true)}
          onCloseUploadModal={() => setShowUploadModal(false)}
          uploadAccountId={uploadAccountId}
          onChangeUploadAccountId={setUploadAccountId}
          uploadFile={uploadFile}
          onChangeUploadFile={setUploadFile}
          isUploadingStatement={isUploadingStatement}
          onSubmitUpload={handleUploadStatementSubmit}
          onDeleteStatement={handleDeleteStatement}
          isAccountModalOpen={isBankAccountModalOpen}
          editingAccount={editingBankAccount}
          isLoadingAccountDetail={isLoadingBankAccountDetail}
          isSubmittingAccount={isSubmittingBankAccount}
          accountForm={bankAccountForm}
          onChangeAccountForm={setBankAccountForm}
          onOpenCreateAccount={handleOpenCreateBankAccount}
          onOpenEditAccount={(acc) => void handleOpenEditBankAccount(acc)}
          onCloseAccountModal={() => setIsBankAccountModalOpen(false)}
          onSubmitAccount={handleSubmitBankAccount}
          onToggleAccountStatus={handleToggleBankAccountStatus}
          onDeleteAccount={handleDeleteBankAccount}
          formatVND={formatVND}
        />
      )}

      <ExpenseDetailModal
        isOpen={isExpenseDetailOpen}
        isLoading={isLoadingExpenseDetail}
        expense={selectedExpenseDetail}
        downloadingDocId={downloadingExpenseDocId}
        onClose={() => {
          setIsExpenseDetailOpen(false);
          setSelectedExpenseDetail(null);
        }}
        onDownloadDocument={(doc) => void handleDownloadExpenseDocument(doc)}
        formatVND={formatVND}
      />

      <SuggestMatchModal
        key={suggestTargetTx?.id ?? 'suggest-closed'}
        isOpen={isSuggestModalOpen}
        isLoading={isLoadingSuggest}
        transaction={suggestTargetTx}
        suggestions={suggestItems}
        onClose={() => {
          setIsSuggestModalOpen(false);
          setSuggestTargetTx(null);
        }}
        onConfirm={(txId, sug, amount, installment) =>
          void handleConfirmAutoMatch(txId, sug, amount, true, installment)
        }
        onReject={(txId, sug) => void handleRejectAutoMatch(txId, sug)}
        onOpenCompensatingEntry={handleOpenCompensatingEntry}
        formatVND={formatVND}
      />

      <BankTransactionDetailModal
        isOpen={isTxDetailOpen}
        isLoading={isLoadingTxDetail}
        transaction={selectedTxDetail}
        onClose={() => {
          setIsTxDetailOpen(false);
          setSelectedTxDetail(null);
        }}
        onRollbackReconciliation={(id, isRejected) =>
          void handleRollbackReconciliation(id, isRejected)
        }
        formatVND={formatVND}
      />

      <BankStatementDetailModal
        isOpen={isStmtDetailOpen}
        isLoading={isLoadingStmtDetail}
        statement={selectedStmtDetail}
        bankAccounts={bankAccounts}
        onClose={() => {
          setIsStmtDetailOpen(false);
          setSelectedStmtDetail(null);
        }}
      />

      <ReconciliationHistoryModal
        isOpen={isHistoryModalOpen}
        isLoading={isLoadingHistory}
        items={historyItems}
        bankStatements={bankStatements}
        statementFilter={historyStatementFilter}
        statusFilter={historyStatusFilter}
        page={historyPage}
        totalItems={historyTotalItems}
        totalPages={historyTotalPages}
        onChangeStatementFilter={(stmtId) => {
          setHistoryStatementFilter(stmtId);
          setHistoryPage(1);
        }}
        onChangeStatusFilter={(status) => {
          setHistoryStatusFilter(status);
          setHistoryPage(1);
        }}
        onChangePage={setHistoryPage}
        onRollbackReconciliation={(id, isRejected) =>
          void handleRollbackReconciliation(id, isRejected)
        }
        onClose={() => setIsHistoryModalOpen(false)}
        formatVND={formatVND}
      />
    </div>
  );
};
