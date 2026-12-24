// src/pages/finance/FinancePage.tsx
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  getExpenses,
  getExpenseStatistics,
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
  uploadBankStatement,
  getBankStatements,
  deleteBankStatement,
  getReconciliationHistory,
  confirmReconciliation,
  rejectReconciliation,
  deleteReconciliation,
  getAutoMatch,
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
  approveReminder,
  recordReceivablePayment,
  type ReceivableItem,
  type ReceivableSummary,
} from '../../services/receivableService';
import { getApprovals, type ApprovalRequestItem } from '../../services/approvalService';
import { FinanceHeader, type LedgerSummary } from '../../components/web/finance/FinanceHeader';
import { DebtTab } from '../../components/web/finance/DebtTab';
import {
  CashflowLedgerTab,
  type LedgerFilterKey,
  type MiscCashFormState,
  type UnifiedLedgerEntry,
} from '../../components/web/finance/CashflowLedgerTab';
import { ExpensesTab } from '../../components/web/finance/ExpensesTab';
import { BankTab } from '../../components/web/finance/BankTab';
import { formatVND } from '../../utils/format';
import { formatVnDate, getTodayVnIso } from '../../utils/dateVn';
import {
  EXPENSE_CATEGORIES,
  loadCashLedgerExtras,
  saveCashLedgerExtras,
  type CashChannel,
  type CashLedgerExtrasState,
} from '../../utils/cashLedgerExtras';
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
  const isOverdue =
    !isPaid &&
    (item.agingStatus === 'OVERDUE' ||
      item.paymentStatus === 'OVERDUE' ||
      (item.overdueDays ?? 0) > 0);
  const isDueSoon = !isPaid && !isOverdue && item.agingStatus === 'DUE_SOON';

  return {
    id: String(item.id),
    salesInvoiceId: item.id,
    invoiceNumber: item.invoiceNumber,
    invoiceDate: item.invoiceDate,
    dueDate: item.dueDate,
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
    overdueDays: item.overdueDays || 0,
    latestReminder: item.latestReminder ?? null,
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
      const rawSuggestions = Array.isArray(rec.suggestions) ? rec.suggestions : [];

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
        transactionDate: String(rec.transactionDate ?? tx?.transactionDate ?? ''),
        transactionDescription: String(rec.transactionDescription ?? tx?.description ?? ''),
        transaction: tx,
        suggestions,
      } satisfies AutoMatchSuggestion;
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null);
}

function getTxAmountInfo(tx: BankTransactionItem): { isMoneyIn: boolean; amount: number } {
  const credit = Number(tx.creditAmount ?? 0);
  const debit = Number(tx.debitAmount ?? 0);
  if (credit > 0 || debit > 0) {
    return credit >= debit
      ? { isMoneyIn: true, amount: credit }
      : { isMoneyIn: false, amount: debit };
  }
  const fallback = Number(tx.amount ?? 0);
  return {
    isMoneyIn: String(tx.type).toUpperCase() === 'CREDIT',
    amount: fallback,
  };
}

function buildDefaultMiscForm(): MiscCashFormState {
  return {
    channel: 'CASH',
    category: EXPENSE_CATEGORIES[0],
    description: '',
    amount: '',
    date: getTodayVnIso(),
    expenseStatus: 'PAID',
  };
}

export const FinancePage: React.FC<FinancePageProps> = ({ initialTab = 'debt', onNavigate }) => {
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
  const [isSendingEmail, setIsSendingEmail] = useState<boolean>(false);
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
  const [autoMatchSuggestions, setAutoMatchSuggestions] = useState<AutoMatchSuggestion[]>([]);
  const [apiReconcileItems, setApiReconcileItems] = useState<ReconciliationItem[]>([]);
  const [receivableItems, setReceivableItems] = useState<ReceivableItem[]>([]);
  const [ledgerExtras, setLedgerExtras] = useState<CashLedgerExtrasState>(() =>
    loadCashLedgerExtras()
  );
  const [ledgerFilter, setLedgerFilter] = useState<LedgerFilterKey>('all');
  const [isMiscModalOpen, setIsMiscModalOpen] = useState<boolean>(false);
  const [isSubmittingMisc, setIsSubmittingMisc] = useState<boolean>(false);
  const [miscForm, setMiscForm] = useState<MiscCashFormState>(() => buildDefaultMiscForm());
  const [linkedBankTxId, setLinkedBankTxId] = useState<number | null>(null);
  const [linkedBankTxLabel, setLinkedBankTxLabel] = useState<string | null>(null);

  // ================= 3. State Sổ chi phí (Expenses API) =================
  const [expenses, setExpenses] = useState<ExpenseItem[]>([]);
  const [expenseStats, setExpenseStats] = useState<ExpenseStatistics | null>(null);
  const [isLoadingExpenses, setIsLoadingExpenses] = useState<boolean>(false);
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState<boolean>(false);
  const [isSubmittingExpense, setIsSubmittingExpense] = useState<boolean>(false);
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
        setUploadAccountId((prev) => prev || (items[0] ? String(items[0].id) : ''));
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
    setLedgerExtras(loadCashLedgerExtras());
    try {
      const [histRes, autoRes, recRes, expRes, expStatRes, accRes, transRes, stmtRes] =
        await Promise.allSettled([
          getReconciliationHistory({ page: 1, limit: 50 }),
          getAutoMatch(),
          getReceivables({ page: 1, limit: 50 }),
          getExpenses({ page: 1, limit: 50 }),
          getExpenseStatistics(),
          getBankAccounts(),
          getBankTransactions({ page: 1, limit: 50 }),
          getBankStatements(),
        ]);

      if (histRes.status === 'fulfilled' && histRes.value.success && histRes.value.data) {
        setApiReconcileItems(histRes.value.data.items || []);
      }
      if (autoRes.status === 'fulfilled' && autoRes.value.success) {
        setAutoMatchSuggestions(normalizeAutoMatchSuggestions(autoRes.value.data));
      }
      if (recRes.status === 'fulfilled' && recRes.value.success && recRes.value.data) {
        setReceivableItems(recRes.value.data.items || []);
      }
      if (expRes.status === 'fulfilled' && expRes.value.success && expRes.value.data) {
        setExpenses(expRes.value.data.items || []);
      }
      if (expStatRes.status === 'fulfilled' && expStatRes.value.success && expStatRes.value.data) {
        setExpenseStats(expStatRes.value.data);
      }
      if (accRes.status === 'fulfilled' && accRes.value.success && accRes.value.data) {
        const items = accRes.value.data.items || [];
        setBankAccounts(items);
        setUploadAccountId((prev) => prev || (items[0] ? String(items[0].id) : ''));
      }
      if (transRes.status === 'fulfilled' && transRes.value.success && transRes.value.data) {
        setTransactions(transRes.value.data.items || []);
      }
      if (stmtRes.status === 'fulfilled' && stmtRes.value.success && stmtRes.value.data) {
        setBankStatements(stmtRes.value.data.items || []);
      }
    } catch {
      setApiNotice({ type: 'error', message: 'Không thể tải Sổ Thu–Chi & sao kê từ máy chủ' });
    } finally {
      setIsLoadingReconcile(false);
    }
  }, []);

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
      }
    } catch {
      setDebts([]);
      setDebtTotalItems(0);
      setDebtTotalPages(1);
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

  useEffect(() => {
    if (mainTab === 'debt') return;
    const timer = window.setTimeout(() => {
      if (mainTab === 'expenses') void fetchExpensesData();
      if (mainTab === 'bank') void fetchBankData();
      if (mainTab === 'reconcile') void fetchReconcileData();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [mainTab, fetchExpensesData, fetchBankData, fetchReconcileData]);

  // ================= 6. Unified Cashflow Ledger Computation =================
  const { unifiedLedgerEntries, ledgerSummary } = useMemo(() => {
    const matchedSalesInvoiceIds = new Set<number>();
    const matchedExpenseIds = new Set<number>();
    apiReconcileItems.forEach((rec) => {
      if ((rec.matchStatus || rec.status) !== 'CONFIRMED') return;
      if (rec.salesInvoiceId) matchedSalesInvoiceIds.add(Number(rec.salesInvoiceId));
      if (rec.expenseId) matchedExpenseIds.add(Number(rec.expenseId));
    });

    const entries: UnifiedLedgerEntry[] = [];

    receivableItems.forEach((item) => {
      const labelCode = item.contract?.contractCode || item.invoiceNumber;
      const customerName =
        item.customer?.customerName ||
        (item.invoiceNumber ? `Khách hàng (${item.invoiceNumber})` : 'Khách hàng công nợ');
      const isSalesMatched = matchedSalesInvoiceIds.has(item.id);
      const validPayments = (item.payments || []).filter(
        (p) => p.status !== 'CANCELLED' && p.status !== 'REJECTED'
      );

      if (validPayments.length > 0) {
        validPayments.forEach((p) => {
          const channel: CashChannel = p.paymentMethod === 'CASH' ? 'CASH' : 'BANK';
          entries.push({
            key: `REC-${item.id}-PAY-${p.id}`,
            source: 'RECEIVABLE',
            numericId: p.id,
            direction: 'INCOME',
            title: `Thu nợ ${labelCode}`,
            description: [customerName, p.note].filter(Boolean).join(' · '),
            dateIso: p.paymentDate || item.invoiceDate || '',
            dateDisplay: formatVnDate(p.paymentDate || item.invoiceDate),
            channel,
            amount: Number(p.amount) || 0,
            reconcileStatus:
              channel === 'CASH' ? 'NOT_NEEDED' : isSalesMatched ? 'MATCHED' : 'PENDING',
          });
        });
      } else if (Number(item.paidAmount) > 0) {
        entries.push({
          key: `REC-${item.id}-SUM`,
          source: 'RECEIVABLE',
          numericId: item.id,
          direction: 'INCOME',
          title: `Thu nợ ${labelCode}`,
          description: customerName,
          dateIso: item.invoiceDate || '',
          dateDisplay: formatVnDate(item.invoiceDate),
          channel: 'BANK',
          amount: Number(item.paidAmount) || 0,
          reconcileStatus: isSalesMatched ? 'MATCHED' : 'PENDING',
        });
      }
    });

    expenses.forEach((exp) => {
      if (exp.status === 'CANCELLED') return;
      const channel: CashChannel = ledgerExtras.expenseChannels[String(exp.id)] || 'BANK';
      const isMatched = matchedExpenseIds.has(exp.id);
      entries.push({
        key: `EXP-${exp.id}`,
        source: 'EXPENSE',
        numericId: exp.id,
        direction: 'EXPENSE',
        title: `Chi phí (${exp.category})`,
        description: exp.description || exp.category,
        dateIso: exp.expenseDate || exp.createdAt || '',
        dateDisplay: formatVnDate(exp.expenseDate || exp.createdAt),
        channel,
        amount: Number(exp.amount) || 0,
        reconcileStatus: channel === 'CASH' ? 'NOT_NEEDED' : isMatched ? 'MATCHED' : 'PENDING',
        expenseStatus: exp.status,
      });
    });

    ledgerExtras.miscIncomes.forEach(() => {
      // Đã bỏ chức năng ghi nhận Thu khác; chỉ tổng hợp khoản thu thật từ Công nợ
    });

    entries.sort((a, b) => {
      const ta = new Date(a.dateIso).getTime() || 0;
      const tb = new Date(b.dateIso).getTime() || 0;
      if (tb !== ta) return tb - ta;
      return b.key.localeCompare(a.key);
    });

    const summary: LedgerSummary = {
      totalIn: 0,
      totalOut: 0,
      bankNet: 0,
      cashNet: 0,
    };

    entries.forEach((entry) => {
      if (entry.direction === 'INCOME') {
        summary.totalIn += entry.amount;
        if (entry.channel === 'BANK') summary.bankNet += entry.amount;
        else summary.cashNet += entry.amount;
      } else {
        summary.totalOut += entry.amount;
        if (entry.channel === 'BANK') summary.bankNet -= entry.amount;
        else summary.cashNet -= entry.amount;
      }
    });

    return { unifiedLedgerEntries: entries, ledgerSummary: summary };
  }, [receivableItems, expenses, apiReconcileItems, ledgerExtras]);

  const filteredLedgerEntries = useMemo(() => {
    return unifiedLedgerEntries.filter((entry) => {
      if (ledgerFilter === 'bank') return entry.channel === 'BANK';
      if (ledgerFilter === 'cash') return entry.channel === 'CASH';
      if (ledgerFilter === 'pending') return entry.reconcileStatus === 'PENDING';
      return true;
    });
  }, [unifiedLedgerEntries, ledgerFilter]);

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
    setPaymentForm({
      amount: String(debt.remainingDebt > 0 ? debt.remainingDebt : ''),
      paymentDate: getTodayVnIso(),
      paymentMethod: 'BANK_TRANSFER',
      transactionReference: '',
      note: `Thu tiền công nợ ${debt.invoiceNumber}`,
    });
    setShowPaymentModal(true);
  };

  const handleSendEmail = async () => {
    if (!selectedDebt || !emailDraft.approvalId) return;
    const recipient = emailDraft.recipient.trim();
    const subject = emailDraft.subject.trim();
    const content = emailDraft.content.trim();

    if (!recipient) {
      setApiNotice({ type: 'error', message: 'Vui lòng nhập email người nhận.' });
      return;
    }
    if (!content) {
      setApiNotice({ type: 'error', message: 'Nội dung email không được để trống.' });
      return;
    }

    setIsSendingEmail(true);
    try {
      const res = await approveReminder(emailDraft.approvalId, {
        recipient,
        subject: subject || undefined,
        content,
      });
      if (res.success) {
        setApiNotice({
          type: 'success',
          message: res.message || `Đã phê duyệt và gửi email nhắc nợ tới ${recipient}.`,
        });
        setShowEmailModal(false);
        void fetchDebtsData();
        refreshSidebarBadges();
        if (isDetailOpen && detailInvoiceId === selectedDebt.salesInvoiceId) {
          void loadReceivableDetailData(selectedDebt.salesInvoiceId);
        }
      } else {
        setApiNotice({
          type: 'error',
          message: res.message || 'Gửi email nhắc nợ thất bại!',
        });
      }
    } catch {
      setApiNotice({
        type: 'error',
        message: 'Lỗi kết nối máy chủ khi phê duyệt email nhắc nợ.',
      });
    } finally {
      setIsSendingEmail(false);
    }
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
      });
      if (res.success) {
        setApiNotice({
          type: 'success',
          message: `Đã ghi nhận thu ${formatVND(amount)} cho ${selectedDebt.companyName}.`,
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

  // ================= 8. Action Handlers: Chi khác & Đối chiếu =================
  const handleOpenMiscCashModal = () => {
    setLinkedBankTxId(null);
    setLinkedBankTxLabel(null);
    setMiscForm(buildDefaultMiscForm());
    setIsMiscModalOpen(true);
  };

  const handleOpenCompensatingEntry = (tx: BankTransactionItem) => {
    const { isMoneyIn, amount } = getTxAmountInfo(tx);
    if (isMoneyIn) return;
    setLinkedBankTxId(tx.id);
    setLinkedBankTxLabel(`${tx.description || 'Giao dịch ngân hàng'} (-${formatVND(amount)})`);
    setMiscForm({
      channel: 'BANK',
      category: EXPENSE_CATEGORIES[0],
      description: tx.description || '',
      amount: amount > 0 ? String(amount) : '',
      date: tx.transactionDate ? tx.transactionDate.slice(0, 10) : getTodayVnIso(),
      expenseStatus: 'PAID',
    });
    setIsMiscModalOpen(true);
  };

  const handleSubmitMiscForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(miscForm.amount);
    const trimmedDesc = miscForm.description.trim();
    if (!numericAmount || numericAmount <= 0) {
      void notifyError('Vui lòng nhập số tiền lớn hơn 0.');
      return;
    }
    if (!trimmedDesc) {
      void notifyError('Vui lòng nhập diễn giải cho khoản chi.');
      return;
    }

    setIsSubmittingMisc(true);
    try {
      const res = await createExpense({
        category: miscForm.category,
        description: trimmedDesc,
        amount: numericAmount,
        expenseDate: miscForm.date || getTodayVnIso(),
        status: miscForm.expenseStatus,
      });
      if (res.success && res.data) {
        const nextExtras: CashLedgerExtrasState = {
          ...ledgerExtras,
          expenseChannels: {
            ...ledgerExtras.expenseChannels,
            [String(res.data.id)]: miscForm.channel,
          },
          linkedBankTxLabels: linkedBankTxId
            ? {
                ...ledgerExtras.linkedBankTxLabels,
                [String(linkedBankTxId)]: `Chi phí: ${trimmedDesc}`,
              }
            : ledgerExtras.linkedBankTxLabels,
        };
        saveCashLedgerExtras(nextExtras);
        setLedgerExtras(nextExtras);
        setIsMiscModalOpen(false);
        setLinkedBankTxId(null);
        setLinkedBankTxLabel(null);
        setMiscForm(buildDefaultMiscForm());
        void notifySuccess(`Đã ghi nhận khoản chi (${formatVND(numericAmount)}) vào Sổ Thu–Chi.`);
        await fetchReconcileData();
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
        await fetchReconcileData();
      } else {
        void notifyError(res.message || 'Không thể cập nhật trạng thái chi phí.');
      }
    } catch {
      void notifyError('Lỗi kết nối khi cập nhật trạng thái chi phí.');
    }
  };

  const handleRunAutoMatch = async () => {
    setIsAutoMatching(true);
    try {
      const res = await getAutoMatch();
      if (res.success) {
        const normalized = normalizeAutoMatchSuggestions(res.data);
        setAutoMatchSuggestions(normalized);
        const withSuggestions = normalized.filter((item) => item.suggestions.length > 0).length;
        if (withSuggestions > 0) {
          void notifySuccess(`Tìm thấy ${withSuggestions} giao dịch sao kê có đề xuất khớp tự động.`);
        } else {
          void notifyInfo('Chưa tìm thấy đề xuất khớp mới cho các dòng sao kê hiện tại.');
        }
      } else {
        void notifyError(res.message || 'Không thể chạy khớp tự động.');
      }
    } catch {
      void notifyError('Lỗi kết nối khi chạy đối chiếu tự động.');
    } finally {
      setIsAutoMatching(false);
    }
  };

  const handleConfirmAutoMatch = async (
    transactionId: number,
    suggestion: AutoMatchSuggestion['suggestions'][number]
  ) => {
    try {
      const payload: ConfirmReconciliationPayload = {
        transactionId,
        matchedAmount: Number(suggestion.suggestedAmount ?? suggestion.amount),
        notes: `Đối chiếu tự động: ${suggestion.description}`,
      };
      if (suggestion.type === 'SALES_INVOICE' && suggestion.document?.id) {
        payload.salesInvoiceId = Number(suggestion.document.id);
      } else if (suggestion.type === 'PURCHASE_INVOICE' && suggestion.document?.id) {
        payload.purchaseInvoiceId = Number(suggestion.document.id);
      } else if (suggestion.type === 'EXPENSE' && suggestion.document?.id) {
        payload.expenseId = Number(suggestion.document.id);
      } else if (suggestion.documentId) {
        payload.salesInvoiceId = suggestion.documentId;
      }

      const res = await confirmReconciliation(payload);
      if (res.success) {
        setApiNotice({ type: 'success', message: 'Đã xác nhận đối chiếu và gạch nợ thành công!' });
        await fetchReconcileData();
      } else {
        setApiNotice({ type: 'error', message: res.message || 'Xác nhận đối chiếu thất bại' });
      }
    } catch {
      setApiNotice({ type: 'error', message: 'Lỗi kết nối khi xác nhận đối chiếu!' });
    }
  };

  const handleRejectAutoMatch = async (transactionId: number) => {
    const reason = await promptInput({
      title: 'Từ chối đề xuất đối chiếu?',
      inputLabel: 'Nhập lý do từ chối (tùy chọn)',
      inputPlaceholder: 'Ví dụ: Sai mã hóa đơn hoặc giao dịch nội bộ',
      confirmText: 'Từ chối đề xuất',
    });
    if (reason === null) return;

    try {
      const res = await rejectReconciliation({
        transactionId,
        notes: reason.trim() || undefined,
      });
      if (res.success) {
        setApiNotice({ type: 'success', message: res.message || 'Đã từ chối đề xuất đối chiếu!' });
        await fetchReconcileData();
      } else {
        setApiNotice({ type: 'error', message: res.message || 'Từ chối đề xuất thất bại' });
      }
    } catch {
      setApiNotice({ type: 'error', message: 'Lỗi kết nối khi từ chối đề xuất đối chiếu!' });
    }
  };

  const handleRollbackReconciliation = async (id: number) => {
    const ok = await confirmAction({
      title: 'Hủy kết quả đối chiếu?',
      text: 'Bạn có chắc chắn muốn hoàn tác kết quả đối chiếu giao dịch này?',
      confirmText: 'Hủy đối chiếu',
      isDanger: true,
    });
    if (!ok) return;
    try {
      const res = await deleteReconciliation(id);
      if (res.success) {
        setApiNotice({ type: 'success', message: 'Đã hủy kết quả đối chiếu thành công!' });
        await fetchReconcileData();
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

  // ================= 10. Action Handlers: Chi phí & Sao kê =================
  const handleCreateExpenseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (expenseForm.amount <= 0) {
      void notifyError('Vui lòng nhập số tiền chi lớn hơn 0');
      return;
    }
    setIsSubmittingExpense(true);
    try {
      const res = await createExpense({
        category: expenseForm.category,
        description: expenseForm.description,
        amount: Number(expenseForm.amount),
        expenseDate: expenseForm.expenseDate,
        status: expenseForm.status,
      });
      if (res.success) {
        setApiNotice({
          type: 'success',
          message: `Ghi nhận khoản chi "${expenseForm.description || expenseForm.category}" thành công!`,
        });
        setIsExpenseModalOpen(false);
        setExpenseForm({
          category: 'Chi phí dịch vụ mua ngoài (TK 6427)',
          description: '',
          amount: 0,
          expenseDate: getTodayVnIso(),
          status: 'PAID',
        });
        if (mainTab === 'reconcile') await fetchReconcileData();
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
        const nextChannels = { ...ledgerExtras.expenseChannels };
        delete nextChannels[String(id)];
        const nextExtras: CashLedgerExtrasState = {
          ...ledgerExtras,
          expenseChannels: nextChannels,
        };
        saveCashLedgerExtras(nextExtras);
        setLedgerExtras(nextExtras);
        setApiNotice({ type: 'success', message: 'Đã xóa khoản chi phí.' });
        if (mainTab === 'reconcile') await fetchReconcileData();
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
        if (mainTab === 'reconcile') await fetchReconcileData();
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
        if (mainTab === 'reconcile') await fetchReconcileData();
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
              : mainTab === 'reconcile'
                ? isLoadingReconcile
                : isLoadingDebts
        }
        expenseStats={expenseStats}
        expensesCount={expenses.length}
        receivableSummary={receivableSummary}
        ledgerSummary={ledgerSummary}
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
          isSendingEmail={isSendingEmail}
          emailDraft={emailDraft}
          onChangeEmailDraft={setEmailDraft}
          onOpenEmailModal={(debt, existingApproval) =>
            void handleOpenEmailModal(debt, existingApproval)
          }
          onRetryDraft={() => {
            if (selectedDebt) void handleOpenEmailModal(selectedDebt);
          }}
          onCloseEmailModal={() => setShowEmailModal(false)}
          onSendEmail={() => void handleSendEmail()}
          showPaymentModal={showPaymentModal}
          isSubmittingPayment={isSubmittingPayment}
          paymentForm={paymentForm}
          onChangePaymentForm={setPaymentForm}
          onOpenPaymentModal={handleOpenPaymentModal}
          onClosePaymentModal={() => setShowPaymentModal(false)}
          onSubmitPayment={(e) => void handleSubmitDebtPayment(e)}
          formatVND={formatVND}
        />
      )}

      {mainTab === 'reconcile' && (
        <CashflowLedgerTab
          entries={filteredLedgerEntries}
          filter={ledgerFilter}
          onChangeFilter={setLedgerFilter}
          isLoading={isLoadingReconcile}
          isAutoMatching={isAutoMatching}
          bankAccounts={bankAccounts}
          bankTransactions={transactions}
          bankStatements={bankStatements}
          autoMatchSuggestions={autoMatchSuggestions}
          apiReconcileItems={apiReconcileItems}
          linkedBankTxLabels={ledgerExtras.linkedBankTxLabels}
          onRunAutoMatch={() => void handleRunAutoMatch()}
          onConfirmAutoMatch={(txId, suggestion) => void handleConfirmAutoMatch(txId, suggestion)}
          onRejectAutoMatch={(txId) => void handleRejectAutoMatch(txId)}
          onRollbackReconciliation={(id) => void handleRollbackReconciliation(id)}
          onDeleteExpense={(id) => void handleDeleteExpense(id)}
          onMarkExpensePaid={(id) => void handleMarkExpensePaid(id)}
          onDeleteStatement={(id) => void handleDeleteStatement(id)}
          onOpenCompensatingEntry={handleOpenCompensatingEntry}
          onGoToDebt={onNavigate ? () => onNavigate('debt-reminders') : undefined}
          isMiscModalOpen={isMiscModalOpen}
          linkedBankTxLabel={linkedBankTxLabel}
          miscForm={miscForm}
          isSubmittingMisc={isSubmittingMisc}
          onChangeMiscForm={setMiscForm}
          onCloseMiscModal={() => {
            setIsMiscModalOpen(false);
            setLinkedBankTxId(null);
            setLinkedBankTxLabel(null);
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
          onDeleteExpense={handleDeleteExpense}
          isModalOpen={isExpenseModalOpen}
          onCloseModal={() => setIsExpenseModalOpen(false)}
          expenseForm={expenseForm}
          onChangeExpenseForm={setExpenseForm}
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
    </div>
  );
};
