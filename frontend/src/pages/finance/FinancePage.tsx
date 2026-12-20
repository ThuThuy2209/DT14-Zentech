// src/pages/finance/FinancePage.tsx
import React, { useState, useEffect, useCallback } from 'react';
import {
  getExpenses,
  getExpenseStatistics,
  createExpense,
  deleteExpense,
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
} from '../../services/financeService';
import type {
  ApiNoticeState,
  DebtDraftFormState,
  DebtPaymentFormState,
  DebtRecord,
  DebtTabType,
  MainTabType,
  ReconcileFilterType,
  ReconcileRecord,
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
import { FinanceHeader } from '../../components/web/finance/FinanceHeader';
import { DebtTab } from '../../components/web/finance/DebtTab';
import { ReconcileTab } from '../../components/web/finance/ReconcileTab';
import { ExpensesTab } from '../../components/web/finance/ExpensesTab';
import { BankTab } from '../../components/web/finance/BankTab';
import { formatVND } from '../../utils/format';
import { formatVnDate, getTodayVnIso } from '../../utils/dateVn';
import { getActiveTenantInfo } from '../../utils/tenantContext';
import { confirmAction, notifyError, notifyInfo, notifySuccess, promptInput } from '../../utils/notify';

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
  const companyName = item.customer?.customerName || `Khách hàng #${item.id}`;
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

function mapReceivableToReconcile(item: ReceivableItem): ReconcileRecord {
  const companyName = item.customer?.customerName || `Khách hàng #${item.id}`;
  const totalValue = Number(item.totalAmount) || 0;
  const paidAmount = Number(item.paidAmount) || 0;
  const outstandingAmount = Number(item.outstandingAmount) || 0;
  const isOverdue =
    item.agingStatus === 'OVERDUE' ||
    item.paymentStatus === 'OVERDUE' ||
    (item.overdueDays ?? 0) > 0;

  let status: ReconcileRecord['status'] = 'unpaid';
  if (outstandingAmount <= 0 || item.agingStatus === 'PAID') {
    status = 'fully_paid';
  } else if (isOverdue) {
    status = 'overdue';
  } else if (paidAmount > 0) {
    status = 'partial';
  }

  const mappedPayments = (item.payments || []).map((p) => ({
    id: String(p.id),
    date: formatVnDate(p.paymentDate),
    amount: Number(p.amount) || 0,
    method:
      p.paymentMethod === 'CASH'
        ? ('cash' as const)
        : p.paymentMethod === 'BANK_TRANSFER'
          ? ('bank_transfer' as const)
          : ('other' as const),
    referenceNo: p.transactionReference || `TT-${p.id}`,
    note: p.note || '',
    verified: p.status !== 'CANCELLED' && p.status !== 'REJECTED',
  }));

  if (mappedPayments.length === 0 && paidAmount > 0) {
    mappedPayments.push({
      id: `SUM-${item.id}`,
      date: formatVnDate(item.invoiceDate),
      amount: paidAmount,
      method: 'bank_transfer',
      referenceNo: item.invoiceNumber,
      note: 'Tổng thanh toán đã ghi nhận',
      verified: true,
    });
  }

  return {
    id: String(item.id),
    avatarText: buildInitials(companyName),
    avatarBg: isOverdue
      ? 'bg-rose-100 text-rose-700'
      : status === 'fully_paid'
        ? 'bg-emerald-100 text-emerald-700'
        : 'bg-[#d1ecdc] text-[#145a32]',
    companyName,
    taxId: item.customer?.taxCode || '—',
    contractCode: item.contract?.contractCode || item.invoiceNumber,
    contractName: item.contract?.contractName || `Hóa đơn ${item.invoiceNumber}`,
    invoiceNo: item.invoiceNumber,
    invoiceDate: formatVnDate(item.invoiceDate),
    dueDate: formatVnDate(item.dueDate),
    totalValue,
    status,
    note: isOverdue
      ? `Quá hạn ${item.overdueDays || 0} ngày`
      : status === 'fully_paid'
        ? 'Đã quyết toán đủ'
        : undefined,
    payments: mappedPayments,
  };
}

export const FinancePage: React.FC<FinancePageProps> = ({
  initialTab = 'debt',
  onNavigate,
}) => {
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

  // ================= 2. State Đối chiếu Công nợ =================
  const [reconcileSearch, setReconcileSearch] = useState<string>('');
  const [reconcileFilter, setReconcileFilter] = useState<ReconcileFilterType>('all');
  const [selectedReconcile, setSelectedReconcile] = useState<ReconcileRecord | null>(null);
  const [showReconcileDetail, setShowReconcileDetail] = useState<boolean>(false);
  const [showAddPaymentModal, setShowAddPaymentModal] = useState<boolean>(false);
  const nowDate = new Date();
  const [reconcileMonth, setReconcileMonth] = useState<string>(
    `${String(nowDate.getMonth() + 1).padStart(2, '0')}/${nowDate.getFullYear()}`
  );
  const [newPayment, setNewPayment] = useState<{
    amount: string;
    method: 'bank_transfer' | 'cash' | 'other';
    referenceNo: string;
    note: string;
  }>({
    amount: '',
    method: 'bank_transfer',
    referenceNo: '',
    note: '',
  });
  const [isLoadingReconcile, setIsLoadingReconcile] = useState<boolean>(false);
  const [autoMatchSuggestions, setAutoMatchSuggestions] = useState<AutoMatchSuggestion[]>([]);
  const [apiReconcileItems, setApiReconcileItems] = useState<ReconciliationItem[]>([]);
  const [reconcileRecords, setReconcileRecords] = useState<ReconcileRecord[]>([]);

  const getPaidTotal = (record: ReconcileRecord) =>
    record.payments.reduce((s, p) => s + p.amount, 0);
  const getRemaining = (record: ReconcileRecord) => record.totalValue - getPaidTotal(record);

  const filteredReconcile = reconcileRecords.filter((r) => {
    const matchSearch =
      !reconcileSearch ||
      r.companyName.toLowerCase().includes(reconcileSearch.toLowerCase()) ||
      r.contractCode.toLowerCase().includes(reconcileSearch.toLowerCase()) ||
      r.invoiceNo.toLowerCase().includes(reconcileSearch.toLowerCase());
    const matchFilter = reconcileFilter === 'all' || r.status === reconcileFilter;
    return matchSearch && matchFilter;
  });

  const reconcileSummary = {
    totalInvoices: reconcileRecords.length,
    totalValue: reconcileRecords.reduce((s, r) => s + r.totalValue, 0),
    totalPaid: reconcileRecords.reduce((s, r) => s + getPaidTotal(r), 0),
    totalRemaining: reconcileRecords.reduce((s, r) => s + getRemaining(r), 0),
    fullyPaid: reconcileRecords.filter((r) => r.status === 'fully_paid').length,
    overdue: reconcileRecords.filter((r) => r.status === 'overdue').length,
  };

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
        getExpenses({ page: 1, limit: 20 }),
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
        getBankTransactions({ page: 1, limit: 20 }),
        getBankStatements(),
      ]);
      if (accRes.success && accRes.data) {
        const items = accRes.data.items || [];
        setBankAccounts(items);
        if (items.length > 0 && !uploadAccountId) {
          setUploadAccountId(items[0].id.toString());
        }
      }
      if (transRes.success && transRes.data) setTransactions(transRes.data.items || []);
      if (stmtRes.success && stmtRes.data) setBankStatements(stmtRes.data.items || []);
    } catch {
      setApiNotice({ type: 'error', message: 'Lỗi tải dữ liệu ngân hàng từ máy chủ' });
    } finally {
      setIsLoadingBank(false);
    }
  }, [uploadAccountId]);

  const fetchReconcileData = useCallback(async () => {
    setIsLoadingReconcile(true);
    try {
      const [histRes, autoRes, recRes] = await Promise.all([
        getReconciliationHistory({ page: 1, limit: 50 }),
        getAutoMatch(),
        getReceivables({ page: 1, limit: 50 }),
      ]);
      if (histRes.success && histRes.data) setApiReconcileItems(histRes.data.items || []);
      if (autoRes.success && autoRes.data) setAutoMatchSuggestions(autoRes.data || []);
      if (recRes.success && recRes.data) {
        setReconcileRecords((recRes.data.items || []).map(mapReceivableToReconcile));
      }
    } catch {
      setApiNotice({ type: 'error', message: 'Không thể tải lịch sử đối chiếu từ máy chủ' });
    } finally {
      setIsLoadingReconcile(false);
    }
  }, []);

  const fetchDebtsData = useCallback(async () => {
    setIsLoadingDebts(true);
    try {
      const [listRes, summaryRes] = await Promise.all([
        getReceivables({ page: 1, limit: 50 }),
        getReceivableSummary(),
      ]);
      if (summaryRes.success && summaryRes.data) {
        setReceivableSummary(summaryRes.data);
      }
      if (listRes.success && listRes.data) {
        setDebts((listRes.data.items || []).map(mapReceivableToDebt));
      } else {
        setDebts([]);
      }
    } catch {
      setDebts([]);
    } finally {
      setIsLoadingDebts(false);
    }
  }, []);

  const handleSendEmail = async () => {
    if (!selectedDebt) return;
    if (!emailDraft.approvalId) {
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
        setApiNotice({
          type: 'success',
          message:
            res.data?.message ||
            `Đã phê duyệt và gửi email nhắc nợ thành công tới ${emailDraft.recipient}!`,
        });
        setShowEmailModal(false);
        fetchDebtsData();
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
        fetchDebtsData();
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

  useEffect(() => {
    if (mainTab === 'debt') fetchDebtsData();
    if (mainTab === 'expenses') fetchExpensesData();
    if (mainTab === 'bank') fetchBankData();
    if (mainTab === 'reconcile') fetchReconcileData();
  }, [mainTab, fetchDebtsData, fetchExpensesData, fetchBankData, fetchReconcileData]);

  // ================= 6. Action Handlers =================
  const handleAddPayment = async () => {
    if (!selectedReconcile || !newPayment.amount || Number(newPayment.amount) <= 0) return;

    const salesInvoiceId = Number(selectedReconcile.id);
    if (!Number.isNaN(salesInvoiceId) && salesInvoiceId > 0) {
      try {
        const res = await recordReceivablePayment({
          salesInvoiceId,
          amount: Number(newPayment.amount),
          paymentDate: getTodayVnIso(),
          paymentMethod:
            newPayment.method === 'cash'
              ? 'CASH'
              : newPayment.method === 'bank_transfer'
                ? 'BANK_TRANSFER'
                : 'OTHER',
          transactionReference: newPayment.referenceNo.trim() || undefined,
          note: newPayment.note.trim() || undefined,
        });
        if (!res.success) {
          setApiNotice({ type: 'error', message: res.message || 'Ghi nhận thanh toán thất bại' });
          return;
        }
        setShowAddPaymentModal(false);
        setShowReconcileDetail(false);
        setNewPayment({ amount: '', method: 'bank_transfer', referenceNo: '', note: '' });
        setApiNotice({
          type: 'success',
          message: `Ghi nhận thanh toán ${formatVND(Number(newPayment.amount))} từ ${selectedReconcile.companyName} thành công!`,
        });
        await fetchReconcileData();
      } catch {
        setApiNotice({ type: 'error', message: 'Lỗi kết nối khi ghi nhận thanh toán!' });
      }
    }
  };

  const handleToggleVerify = async (recordId: string, paymentId: string) => {
    const record = reconcileRecords.find((r) => r.id === recordId);
    const payment = record?.payments.find((p) => p.id === paymentId);

    if (payment?.verified) {
      const reconcileId = Number(paymentId.replace('P', ''));
      if (reconcileId > 0) {
        try {
          await deleteReconciliation(reconcileId);
          fetchReconcileData();
        } catch {
          // Tiếp tục toggle local
        }
      }
    }

    setReconcileRecords((prev) =>
      prev.map((r) =>
        r.id !== recordId
          ? r
          : {
              ...r,
              payments: r.payments.map((p) =>
                p.id === paymentId ? { ...p, verified: !p.verified } : p
              ),
            }
      )
    );
    if (selectedReconcile?.id === recordId) {
      setSelectedReconcile((prev) =>
        prev
          ? {
              ...prev,
              payments: prev.payments.map((p) =>
                p.id === paymentId ? { ...p, verified: !p.verified } : p
              ),
            }
          : null
      );
    }
  };

  const handleConfirmAutoMatch = async (
    transactionId: number,
    suggestion: AutoMatchSuggestion['suggestions'][number]
  ) => {
    try {
      const res = await confirmReconciliation({
        transactionId,
        documentId: suggestion.documentId,
        contractId: suggestion.contractId,
        matchedAmount: suggestion.amount,
        note: `Đối chiếu tự động: ${suggestion.description}`,
      });
      if (res.success) {
        setApiNotice({ type: 'success', message: 'Đã xác nhận đối chiếu và gạch nợ thành công!' });
        fetchReconcileData();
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
        fetchReconcileData();
      } else {
        setApiNotice({ type: 'error', message: res.message || 'Từ chối đề xuất thất bại' });
      }
    } catch {
      setApiNotice({ type: 'error', message: 'Lỗi kết nối khi từ chối đề xuất đối chiếu!' });
    }
  };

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
        fetchBankData();
      } else {
        setApiNotice({ type: 'error', message: res.message || 'Không thể lưu tài khoản ngân hàng.' });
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
        fetchBankData();
      } else {
        setApiNotice({ type: 'error', message: res.message || 'Cập nhật trạng thái thất bại' });
      }
    } catch {
      setApiNotice({ type: 'error', message: 'Lỗi kết nối khi cập nhật trạng thái tài khoản!' });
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
        fetchBankData();
      } else {
        setApiNotice({ type: 'error', message: res.message || 'Không thể xóa tài khoản đã có sao kê' });
      }
    } catch {
      setApiNotice({ type: 'error', message: 'Lỗi kết nối khi xóa tài khoản ngân hàng!' });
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
        fetchReconcileData();
      } else {
        setApiNotice({ type: 'error', message: res.message || 'Hủy đối chiếu thất bại' });
      }
    } catch {
      setApiNotice({ type: 'error', message: 'Lỗi kết nối khi hủy đối chiếu!' });
    }
  };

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
        fetchExpensesData();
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
        setApiNotice({ type: 'success', message: `Đã xóa khoản chi phí #${id}` });
        fetchExpensesData();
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
      setApiNotice({ type: 'error', message: 'Vui lòng chọn tài khoản ngân hàng và file sao kê!' });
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
        fetchBankData();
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
        fetchBankData();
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
        onNavigate={onNavigate}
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
        apiNotice={apiNotice}
        onDismissNotice={() => setApiNotice(null)}
        onOpenCreateExpense={() => setIsExpenseModalOpen(true)}
        onOpenCreateBankAccount={handleOpenCreateBankAccount}
        onOpenUploadModal={() => {
          setMainTab('bank');
          setShowUploadModal(true);
        }}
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
        <ReconcileTab
          reconcileMonth={reconcileMonth}
          onChangeMonth={setReconcileMonth}
          isLoading={isLoadingReconcile}
          onRefresh={fetchReconcileData}
          autoMatchSuggestions={autoMatchSuggestions}
          apiReconcileItems={apiReconcileItems}
          onConfirmAutoMatch={handleConfirmAutoMatch}
          onRejectAutoMatch={handleRejectAutoMatch}
          onRollbackReconciliation={handleRollbackReconciliation}
          summary={reconcileSummary}
          search={reconcileSearch}
          onChangeSearch={setReconcileSearch}
          filter={reconcileFilter}
          onChangeFilter={setReconcileFilter}
          records={filteredReconcile}
          selectedReconcile={selectedReconcile}
          showDetailModal={showReconcileDetail}
          onOpenDetail={(record) => {
            setSelectedReconcile(record);
            setShowReconcileDetail(true);
          }}
          onCloseDetail={() => setShowReconcileDetail(false)}
          showAddPaymentModal={showAddPaymentModal}
          onOpenAddPayment={(record) => {
            setSelectedReconcile(record);
            setShowAddPaymentModal(true);
          }}
          onCloseAddPayment={() => setShowAddPaymentModal(false)}
          newPayment={newPayment}
          onChangeNewPayment={setNewPayment}
          onAddPayment={handleAddPayment}
          onToggleVerify={handleToggleVerify}
          getPaidTotal={getPaidTotal}
          getRemaining={getRemaining}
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