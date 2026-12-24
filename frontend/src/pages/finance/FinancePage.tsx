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
  createReminderDraft,
  approveReminder,
  recordReceivablePayment,
  type ReceivableItem,
  type ReceivableSummary,
} from '../../services/receivableService';
import { getApprovals } from '../../services/approvalService';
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
import { getActiveTenantInfo } from '../../utils/tenantContext';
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

interface FinancePageProps {
  initialTab?: MainTabType;
  onNavigate?: (tab: string) => void;
}

function buildInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[parts.length - 2][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase() || 'KH';
}

function mapReceivableToDebt(item: ReceivableItem): DebtRecord {
  const companyName =
    item.customer?.customerName ||
    (item.invoiceNumber ? `Khách hàng (${item.invoiceNumber})` : 'Khách hàng công nợ');
  const isOverdue =
    item.agingStatus === 'OVERDUE' ||
    item.paymentStatus === 'OVERDUE' ||
    (item.overdueDays ?? 0) > 0;
  const isPaid = item.agingStatus === 'PAID' || Number(item.outstandingAmount) <= 0;

  return {
    id: String(item.id),
    salesInvoiceId: item.id,
    invoiceNumber: item.invoiceNumber,
    recipientEmail: item.customer?.email || 'ketoan@doitac.example',
    avatarText: buildInitials(companyName),
    avatarBg: isOverdue ? 'bg-rose-100 text-rose-700' : 'bg-[#d1ecdc] text-[#145a32]',
    companyName,
    taxId: item.customer?.taxCode || '—',
    city: item.customer?.address || item.customer?.phone || '—',
    contractCode: item.contract?.contractCode || item.invoiceNumber,
    contractName: item.contract?.contractName || `Hóa đơn ${item.invoiceNumber}`,
    totalValue: Number(item.totalAmount) || 0,
    paidValue: Number(item.paidAmount) || 0,
    remainingDebt: Number(item.outstandingAmount) || 0,
    isOverdue,
    overdueDays: item.overdueDays || 0,
    dueDateText: isPaid
      ? 'Đã thanh toán'
      : isOverdue
        ? `Quá hạn (${item.overdueDays || 0} ngày - ${formatVnDate(item.dueDate)})`
        : `Trong hạn (Hạn: ${formatVnDate(item.dueDate)})`,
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
  const [apiNotice, setApiNotice] = useState<ApiNoticeState | null>(null);

  useEffect(() => {
    if (!apiNotice) return;
    if (apiNotice.type === 'error') {
      void notifyError(apiNotice.message);
    } else {
      void notifySuccess(apiNotice.message);
    }
  }, [apiNotice]);

  useEffect(() => {
    setMainTab(initialTab);
  }, [initialTab]);

  // ================= 1. State Quản lý Công nợ =================
  const [debtTab, setDebtTab] = useState<DebtTabType>('all');
  const [debts, setDebts] = useState<DebtRecord[]>([]);
  const [sentReminderInvoiceIds, setSentReminderInvoiceIds] = useState<number[]>([]);
  const [receivableSummary, setReceivableSummary] = useState<ReceivableSummary | null>(null);
  const [isLoadingDebts, setIsLoadingDebts] = useState<boolean>(false);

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
    paymentMethod: 'BANK_TRANSFER',
    transactionReference: '',
    note: '',
  });

  const overdueDebtsCount = debts.filter((d) => d.isOverdue).length;
  const inTermDebtsCount = debts.filter((d) => !d.isOverdue).length;

  const filteredDebts = debts.filter((d) => {
    if (debtTab === 'overdue') return d.isOverdue;
    if (debtTab === 'in_term') return !d.isOverdue;
    return true;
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
      const [listRes, summaryRes, sentRes] = await Promise.allSettled([
        getReceivables({ page: 1, limit: 50 }),
        getReceivableSummary(),
        getApprovals({ approvalType: 'DEBT_REMINDER', status: 'APPROVED', limit: 100 }),
      ]);
      if (summaryRes.status === 'fulfilled' && summaryRes.value.success && summaryRes.value.data) {
        setReceivableSummary(summaryRes.value.data);
      }
      if (listRes.status === 'fulfilled' && listRes.value.success && listRes.value.data) {
        const unpaidDebts = (listRes.value.data.items || [])
          .filter((item) => item.agingStatus !== 'PAID' && Number(item.outstandingAmount) > 0)
          .map(mapReceivableToDebt);
        setDebts(unpaidDebts);
      } else {
        setDebts([]);
      }
      if (sentRes.status === 'fulfilled' && sentRes.value.success && sentRes.value.data) {
        const sentIds = Array.from(
          new Set(
            (sentRes.value.data.items || [])
              .filter(
                (item) =>
                  item.referenceId != null &&
                  Array.isArray(item.emailLogs) &&
                  item.emailLogs.some((log) => log.sendStatus === 'SENT')
              )
              .map((item) => Number(item.referenceId))
              .filter((id) => Number.isFinite(id) && id > 0)
          )
        );
        setSentReminderInvoiceIds((prev) => Array.from(new Set([...prev, ...sentIds])));
      }
    } catch {
      setDebts([]);
    } finally {
      setIsLoadingDebts(false);
    }
  }, []);

  useEffect(() => {
    if (mainTab === 'debt') void fetchDebtsData();
    if (mainTab === 'expenses') void fetchExpensesData();
    if (mainTab === 'bank') void fetchBankData();
    if (mainTab === 'reconcile') void fetchReconcileData();
  }, [mainTab, fetchDebtsData, fetchExpensesData, fetchBankData, fetchReconcileData]);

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
  const buildDefaultEmailDraft = (debt: DebtRecord): DebtDraftFormState => {
    const tenant = getActiveTenantInfo();
    const primaryBank = bankAccounts[0];
    const bankLine = primaryBank
      ? `${primaryBank.accountNumber} - ${primaryBank.bankName}`
      : 'Tài khoản ngân hàng doanh nghiệp';

    return {
      recipient: debt.recipientEmail || 'ketoan@doitac.example',
      subject: `[${tenant.shortCompanyLabel}] Nhắc thanh toán công nợ hợp đồng ${debt.contractCode}`,
      content: `Kính gửi: Ban Giám đốc & Phòng Kế toán ${debt.companyName},

Lời đầu tiên, ${tenant.companyName} xin gửi lời chào trân trọng đến Quý công ty.
Theo hợp đồng/hóa đơn ${debt.contractCode} (${debt.contractName}), số tiền công nợ còn lại là ${formatVND(debt.remainingDebt)} đã quá hạn thanh toán${debt.overdueDays ? ` ${debt.overdueDays} ngày` : ''}.

Kính đề nghị Quý công ty sắp xếp thanh toán vào tài khoản:
• Tên TK: ${tenant.companyName.toUpperCase()}
• Số TK: ${bankLine}
• Nội dung CK: ${debt.contractCode} thanh toan cong no

Trân trọng cảm ơn sự hợp tác của Quý công ty!
Đại diện ${tenant.shortCompanyLabel} - ${tenant.representative}`,
    };
  };

  const handleOpenEmailModal = async (debt: DebtRecord) => {
    setSelectedDebt(debt);
    const baseDraft = buildDefaultEmailDraft(debt);
    setEmailDraft(baseDraft);
    setShowEmailModal(true);

    if (!debt.salesInvoiceId) return;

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

      const approval = existing
        ? existing
        : (await createReminderDraft(debt.salesInvoiceId)).data;

      if (approval) {
        const log = approval.emailLogs?.[0];
        setEmailDraft({
          approvalId: approval.id,
          recipient: log?.recipient || baseDraft.recipient,
          subject: log?.subject || approval.title || baseDraft.subject,
          content: log?.content || approval.content || baseDraft.content,
        });
      }
    } catch {
      // Giữ bản nháp mặc định nếu backend AI/approval lỗi
    } finally {
      setIsCreatingDraft(false);
    }
  };

  const handleOpenPaymentModal = (debt: DebtRecord) => {
    setSelectedDebt(debt);
    setPaymentForm({
      amount: String(debt.remainingDebt > 0 ? debt.remainingDebt : ''),
      paymentMethod: 'BANK_TRANSFER',
      transactionReference: '',
      note: `Thu tiền công nợ ${debt.contractCode}`,
    });
    setShowPaymentModal(true);
  };

  const handleSendEmail = async () => {
    if (!selectedDebt) return;
    if (!emailDraft.approvalId) {
      if (selectedDebt.salesInvoiceId) {
        const invId = selectedDebt.salesInvoiceId;
        setSentReminderInvoiceIds((prev) => (prev.includes(invId) ? prev : [...prev, invId]));
      }
      setApiNotice({
        type: 'success',
        message: `Đã ghi nhận mô phỏng gửi email nhắc nợ tới ${selectedDebt.companyName}.`,
      });
      setShowEmailModal(false);
      return;
    }

    setIsSendingEmail(true);
    try {
      const res = await approveReminder(emailDraft.approvalId, {
        recipient: emailDraft.recipient.trim(),
        subject: emailDraft.subject.trim(),
        content: emailDraft.content.trim(),
      });
      if (res.success) {
        if (selectedDebt.salesInvoiceId) {
          const invId = selectedDebt.salesInvoiceId;
          setSentReminderInvoiceIds((prev) => (prev.includes(invId) ? prev : [...prev, invId]));
        }
        setApiNotice({
          type: 'success',
          message:
            res.data?.message ||
            `Đã phê duyệt và gửi email nhắc nợ thành công tới ${emailDraft.recipient}!`,
        });
        setShowEmailModal(false);
        void fetchDebtsData();
        window.dispatchEvent(new Event('opc-refresh-sidebar-badges'));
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

    setIsSubmittingPayment(true);
    try {
      const res = await recordReceivablePayment({
        salesInvoiceId: selectedDebt.salesInvoiceId,
        amount: Number(paymentForm.amount),
        paymentMethod: paymentForm.paymentMethod,
        transactionReference: paymentForm.transactionReference.trim() || undefined,
        note: paymentForm.note.trim() || undefined,
      });
      if (res.success) {
        setApiNotice({
          type: 'success',
          message: `Đã ghi nhận thu ${formatVND(Number(paymentForm.amount))} cho ${selectedDebt.companyName}!`,
        });
        setShowPaymentModal(false);
        void fetchDebtsData();
        window.dispatchEvent(new Event('opc-refresh-sidebar-badges'));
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
          debts={filteredDebts}
          allCount={debts.length}
          overdueCount={overdueDebtsCount}
          inTermCount={inTermDebtsCount}
          isLoading={isLoadingDebts}
          summary={receivableSummary}
          sentReminderInvoiceIds={sentReminderInvoiceIds}
          debtTab={debtTab}
          onChangeDebtTab={setDebtTab}
          onRefresh={fetchDebtsData}
          selectedDebt={selectedDebt}
          showEmailModal={showEmailModal}
          isCreatingDraft={isCreatingDraft}
          isSendingEmail={isSendingEmail}
          emailDraft={emailDraft}
          onChangeEmailDraft={setEmailDraft}
          onOpenEmailModal={handleOpenEmailModal}
          onCloseEmailModal={() => setShowEmailModal(false)}
          onSendEmail={handleSendEmail}
          showPaymentModal={showPaymentModal}
          isSubmittingPayment={isSubmittingPayment}
          paymentForm={paymentForm}
          onChangePaymentForm={setPaymentForm}
          onOpenPaymentModal={handleOpenPaymentModal}
          onClosePaymentModal={() => setShowPaymentModal(false)}
          onSubmitPayment={handleSubmitDebtPayment}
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
