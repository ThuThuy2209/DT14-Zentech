// src/screens/finance/FinanceScreen.tsx
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  AppButton,
  AppCard,
  AppModal,
  EmptyState,
  ScreenHeader,
  SkeletonBox,
  StatusBadge,
} from '../../components/common';
import { useAuth } from '../../context/AuthContext';
import type { MainStackParamList } from '../../navigation/RootNavigator';
import {
  confirmReconciliation,
  createBankAccount,
  createExpense,
  deleteBankAccount,
  deleteBankStatement,
  deleteExpense,
  deleteReconciliation,
  getAutoMatch,
  getBankAccounts,
  getBankStatements,
  getBankTransactions,
  getExpenses,
  getReconciliationHistory,
  rejectReconciliation,
  updateBankAccount,
  updateBankAccountStatus,
  updateExpense,
  uploadBankStatement,
  type AutoMatchItem,
  type BankAccountItem,
  type BankStatementItem,
  type BankTransactionItem,
  type ExpenseItem,
  type ReconciliationItem,
} from '../../services/financeService';
import { getReceivables, type ReceivableItem } from '../../services/receivableService';
import { COLORS } from '../../theme/colors';
import { FONT_SIZE, RADIUS, SPACING } from '../../theme/tokens';
import {
  EXPENSE_CATEGORIES,
  loadCashLedgerExtras,
  saveCashLedgerExtras,
  type CashChannel,
  type CashLedgerExtrasState,
} from '../../utils/cashLedgerExtras';
import { formatVnDate, getTodayIso } from '../../utils/dateVn';
import { formatCompactVND, formatVND } from '../../utils/format';
import { ReconcileSection } from './ReconcileSection';

type FinanceTab = 'ledger' | 'reconcile' | 'bank';
type LedgerFilter = 'all' | 'bank' | 'cash' | 'pending';

interface UnifiedLedgerEntry {
  key: string;
  source: 'RECEIVABLE' | 'EXPENSE';
  numericId: number;
  direction: 'INCOME' | 'EXPENSE';
  title: string;
  description: string;
  dateIso: string;
  dateDisplay: string;
  channel: CashChannel;
  amount: number;
  reconcileStatus: 'MATCHED' | 'PENDING' | 'NOT_NEEDED';
  expenseItem?: ExpenseItem;
}

type FinanceNav = NativeStackNavigationProp<MainStackParamList>;

function normalizeAutoMatches(raw: unknown): AutoMatchItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((entry) => {
      const item = entry as Record<string, unknown>;
      const tx = item.transaction as BankTransactionItem | undefined;
      if (!tx?.id) return null;

      if (item.bestMatch && typeof item.bestMatch === 'object') {
        return item as unknown as AutoMatchItem;
      }

      const suggestions = Array.isArray(item.suggestions) ? item.suggestions : [];
      if (suggestions.length === 0) return null;
      const first = suggestions[0] as Record<string, unknown>;
      const doc = (first.document as AutoMatchItem['bestMatch']['document']) || { id: 0 };

      return {
        transaction: tx,
        bestMatch: {
          type: (first.type as AutoMatchItem['bestMatch']['type']) || 'SALES_INVOICE',
          document: doc,
          suggestedAmount: Number(first.suggestedAmount ?? 0),
          confidence: String(first.confidence || 'LOW'),
          reasons: Array.isArray(first.reasons) ? (first.reasons as string[]) : [],
        },
        otherMatchesCount: Math.max(suggestions.length - 1, 0),
      } satisfies AutoMatchItem;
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
  const fallback = Math.abs(Number(tx.amount ?? 0));
  return {
    isMoneyIn: String(tx.type || '').toUpperCase() === 'CREDIT',
    amount: fallback,
  };
}

export const FinanceScreen: React.FC = () => {
  const navigation = useNavigation<FinanceNav>();
  const route = useRoute<RouteProp<MainStackParamList, 'Finance'>>();
  const { user, company } = useAuth();

  const [activeTab, setActiveTab] = useState<FinanceTab>(
    route.params?.initialTab || 'ledger'
  );

  useEffect(() => {
    if (route.params?.initialTab) {
      setActiveTab(route.params.initialTab);
    }
  }, [route.params?.initialTab]);
  const [ledgerFilter, setLedgerFilter] = useState<LedgerFilter>('all');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isAutoMatching, setIsAutoMatching] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);

  const [accounts, setAccounts] = useState<BankAccountItem[]>([]);
  const [statements, setStatements] = useState<BankStatementItem[]>([]);
  const [transactions, setTransactions] = useState<BankTransactionItem[]>([]);
  const [receivables, setReceivables] = useState<ReceivableItem[]>([]);
  const [expenses, setExpenses] = useState<ExpenseItem[]>([]);
  const [ledgerExtras, setLedgerExtras] = useState<CashLedgerExtrasState>({
    expenseChannels: {},
    linkedBankTxLabels: {},
  });

  // Reconcile state
  const [autoMatches, setAutoMatches] = useState<AutoMatchItem[]>([]);
  const [reconcileHistory, setReconcileHistory] = useState<ReconciliationItem[]>([]);
  const [processingTxId, setProcessingTxId] = useState<number | null>(null);
  const [rollingBackId, setRollingBackId] = useState<number | null>(null);

  // Bank Account Modal
  const [showBankModal, setShowBankModal] = useState<boolean>(false);
  const [editingBank, setEditingBank] = useState<BankAccountItem | null>(null);
  const [bankName, setBankName] = useState<string>('');
  const [accountNumber, setAccountNumber] = useState<string>('');
  const [accountHolder, setAccountHolder] = useState<string>('');
  const [currency, setCurrency] = useState<string>('VND');
  const [isSavingBank, setIsSavingBank] = useState<boolean>(false);

  // Statement Upload Modal
  const [showStmtModal, setShowStmtModal] = useState<boolean>(false);
  const [stmtAccountId, setStmtAccountId] = useState<number | null>(null);
  const [stmtFile, setStmtFile] = useState<{ uri: string; name: string; mimeType: string } | null>(
    null
  );
  const [isUploadingStmt, setIsUploadingStmt] = useState<boolean>(false);

  // Add / Edit Chi khác Modal (expense-only)
  const [showExpenseModal, setShowExpenseModal] = useState<boolean>(false);
  const [editingExpense, setEditingExpense] = useState<ExpenseItem | null>(null);
  const [expChannel, setExpChannel] = useState<CashChannel>('CASH');
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]!);
  const [description, setDescription] = useState<string>('');
  const [amount, setAmount] = useState<string>('');
  const [status, setStatus] = useState<'PAID' | 'UNPAID'>('PAID');
  const [linkedBankTxId, setLinkedBankTxId] = useState<number | null>(null);
  const [linkedBankTxLabel, setLinkedBankTxLabel] = useState<string | null>(null);
  const [isSubmittingExp, setIsSubmittingExp] = useState<boolean>(false);

  const loadData = useCallback(
    async (isPull = false) => {
      if (!isPull) setIsLoading(true);
      try {
        const [accRes, stmtRes, txRes, expRes, recRes, autoRes, histRes, extras] =
          await Promise.allSettled([
            getBankAccounts(),
            getBankStatements(),
            getBankTransactions({ page: 1, limit: 50 }),
            getExpenses({ page: 1, limit: 50 }),
            getReceivables({ page: 1, limit: 50 }),
            getAutoMatch(),
            getReconciliationHistory({ page: 1, limit: 50 }),
            loadCashLedgerExtras(company?.id, user?.id),
          ]);

        if (accRes.status === 'fulfilled' && accRes.value.success && accRes.value.data) {
          setAccounts(accRes.value.data.items || []);
        }
        if (stmtRes.status === 'fulfilled' && stmtRes.value.success && stmtRes.value.data) {
          setStatements(stmtRes.value.data.items || []);
        }
        if (txRes.status === 'fulfilled' && txRes.value.success && txRes.value.data) {
          setTransactions(txRes.value.data.items || []);
        }
        if (expRes.status === 'fulfilled' && expRes.value.success && expRes.value.data) {
          setExpenses(expRes.value.data.items || []);
        }
        if (recRes.status === 'fulfilled' && recRes.value.success && recRes.value.data) {
          setReceivables(recRes.value.data.items || []);
        }
        if (autoRes.status === 'fulfilled' && autoRes.value.success) {
          setAutoMatches(normalizeAutoMatches(autoRes.value.data));
        }
        if (histRes.status === 'fulfilled' && histRes.value.success && histRes.value.data) {
          setReconcileHistory(histRes.value.data.items || []);
        }
        if (extras.status === 'fulfilled') {
          setLedgerExtras(extras.value);
        }
      } finally {
        setIsLoading(false);
        setRefreshing(false);
      }
    },
    [company?.id, user?.id]
  );

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const totalBalance = accounts.reduce((sum, a) => sum + (Number(a.currentBalance) || 0), 0);

  // Unified Thu–Chi Ledger
  const { unifiedEntries, ledgerSummary } = useMemo(() => {
    const matchedSalesInvoiceIds = new Set<number>();
    const matchedExpenseIds = new Set<number>();
    reconcileHistory.forEach((rec) => {
      if (rec.matchStatus !== 'CONFIRMED') return;
      if (rec.salesInvoiceId) matchedSalesInvoiceIds.add(Number(rec.salesInvoiceId));
      if (rec.expenseId) matchedExpenseIds.add(Number(rec.expenseId));
    });

    const entries: UnifiedLedgerEntry[] = [];

    receivables.forEach((item) => {
      const labelCode = item.contract?.contractCode || item.invoiceNumber;
      const customerName = item.customer?.customerName || `Khách hàng #${item.id}`;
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
            description: [customerName, p.note].filter(Boolean).join(' • '),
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
        title: `Chi phí #${exp.id} (${exp.category})`,
        description: exp.description || exp.category,
        dateIso: exp.expenseDate || exp.createdAt || '',
        dateDisplay: formatVnDate(exp.expenseDate || exp.createdAt),
        channel,
        amount: Number(exp.amount) || 0,
        reconcileStatus: channel === 'CASH' ? 'NOT_NEEDED' : isMatched ? 'MATCHED' : 'PENDING',
        expenseItem: exp,
      });
    });

    entries.sort((a, b) => {
      const ta = new Date(a.dateIso).getTime() || 0;
      const tb = new Date(b.dateIso).getTime() || 0;
      if (tb !== ta) return tb - ta;
      return b.key.localeCompare(a.key);
    });

    const summary = { totalIn: 0, totalOut: 0, bankNet: 0, cashNet: 0 };
    entries.forEach((e) => {
      if (e.direction === 'INCOME') {
        summary.totalIn += e.amount;
        if (e.channel === 'BANK') summary.bankNet += e.amount;
        else summary.cashNet += e.amount;
      } else {
        summary.totalOut += e.amount;
        if (e.channel === 'BANK') summary.bankNet -= e.amount;
        else summary.cashNet -= e.amount;
      }
    });

    return { unifiedEntries: entries, ledgerSummary: summary };
  }, [receivables, expenses, reconcileHistory, ledgerExtras]);

  const filteredEntries = useMemo(() => {
    return unifiedEntries.filter((e) => {
      if (ledgerFilter === 'bank') return e.channel === 'BANK';
      if (ledgerFilter === 'cash') return e.channel === 'CASH';
      if (ledgerFilter === 'pending') return e.reconcileStatus === 'PENDING';
      return true;
    });
  }, [unifiedEntries, ledgerFilter]);

  // Bank Account CRUD
  const openCreateBank = () => {
    setEditingBank(null);
    setBankName('');
    setAccountNumber('');
    setAccountHolder('');
    setCurrency('VND');
    setShowBankModal(true);
  };

  const openEditBank = (acc: BankAccountItem) => {
    setEditingBank(acc);
    setBankName(acc.bankName);
    setAccountNumber(acc.accountNumber);
    setAccountHolder(acc.accountHolder);
    setCurrency('VND');
    setShowBankModal(true);
  };

  const handleSaveBank = async () => {
    if (
      bankName.trim().length < 3 ||
      !/^\d{6,20}$/.test(accountNumber.trim()) ||
      accountHolder.trim().length < 2
    ) {
      Alert.alert(
        'Thông tin chưa hợp lệ',
        'Tên ngân hàng (>=3 ký tự), số TK (6-20 số) và chủ tài khoản (>=2 ký tự) là bắt buộc.'
      );
      return;
    }
    setIsSavingBank(true);
    try {
      const payload = {
        bankName: bankName.trim(),
        accountNumber: accountNumber.trim(),
        accountHolder: accountHolder.trim(),
        currency: currency.trim().toUpperCase() || 'VND',
        status: (editingBank?.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE') as
          | 'ACTIVE'
          | 'INACTIVE',
      };
      const res = editingBank
        ? await updateBankAccount(editingBank.id, payload)
        : await createBankAccount(payload);
      if (res.success) {
        setShowBankModal(false);
        Alert.alert(
          'Thành công',
          editingBank ? 'Đã cập nhật tài khoản ngân hàng!' : 'Đã thêm tài khoản ngân hàng mới!'
        );
        await loadData(true);
      } else {
        Alert.alert('Lỗi', res.message || 'Không thể lưu tài khoản ngân hàng.');
      }
    } finally {
      setIsSavingBank(false);
    }
  };

  const handleToggleBankStatus = (acc: BankAccountItem) => {
    const nextStatus = acc.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    Alert.alert(
      nextStatus === 'INACTIVE' ? 'Tạm ngừng tài khoản?' : 'Kích hoạt tài khoản?',
      `${acc.bankName} (${acc.accountNumber})`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Xác nhận',
          onPress: async () => {
            const res = await updateBankAccountStatus(acc.id, nextStatus);
            if (res.success) await loadData(true);
            else Alert.alert('Lỗi', res.message || 'Không thể đổi trạng thái tài khoản.');
          },
        },
      ]
    );
  };

  const handleDeleteBank = (acc: BankAccountItem) => {
    Alert.alert('Xóa tài khoản ngân hàng?', `${acc.bankName} (${acc.accountNumber})`, [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: async () => {
          const res = await deleteBankAccount(acc.id);
          if (res.success) {
            Alert.alert('Thành công', 'Đã xóa tài khoản ngân hàng.');
            await loadData(true);
          } else {
            Alert.alert('Không thể xóa', res.message || 'Tài khoản đã có sao kê liên kết.');
          }
        },
      },
    ]);
  };

  // Bank Statements
  const openUploadStmt = () => {
    setStmtAccountId(accounts[0]?.id ?? null);
    setStmtFile(null);
    setShowStmtModal(true);
  };

  const pickStmtFile = async () => {
    const picked = await DocumentPicker.getDocumentAsync({
      type: [
        'text/csv',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        '*/*',
      ],
      copyToCacheDirectory: true,
    });
    if (!picked.canceled && picked.assets?.[0]) {
      const a = picked.assets[0];
      setStmtFile({
        uri: a.uri,
        name: a.name || `sao-ke-${Date.now()}.csv`,
        mimeType: a.mimeType || 'text/csv',
      });
    }
  };

  const handleSubmitStatement = async () => {
    if (!stmtAccountId || !stmtFile) {
      Alert.alert('Thiếu thông tin', 'Vui lòng chọn tài khoản ngân hàng và tệp Excel/CSV.');
      return;
    }
    setIsUploadingStmt(true);
    try {
      const res = await uploadBankStatement(stmtFile, stmtAccountId);
      if (res.success) {
        setShowStmtModal(false);
        Alert.alert(
          'Thành công',
          res.message || `Đã nhập ${res.data?.totalTransactions ?? ''} giao dịch sao kê!`
        );
        await loadData(true);
      } else {
        Alert.alert('Lỗi', res.message || 'Không thể tải tệp sao kê.');
      }
    } finally {
      setIsUploadingStmt(false);
    }
  };

  const handleDeleteStatement = (stmt: BankStatementItem) => {
    Alert.alert('Xóa đợt sao kê?', stmt.fileName, [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: async () => {
          const res = await deleteBankStatement(stmt.id);
          if (res.success) await loadData(true);
          else Alert.alert('Lỗi', res.message || 'Không thể xóa đợt sao kê.');
        },
      },
    ]);
  };

  // Reconciliations
  const handleScanAutoMatch = async () => {
    setIsAutoMatching(true);
    try {
      const res = await getAutoMatch();
      if (res.success) {
        const normalized = normalizeAutoMatches(res.data);
        setAutoMatches(normalized);
        if (normalized.length > 0) {
          Alert.alert(
            'Đã đối chiếu tự động',
            `Tìm thấy ${normalized.length} dòng sao kê có đề xuất khớp.`
          );
        } else {
          Alert.alert('Thông báo', 'Chưa tìm thấy đề xuất khớp mới cho các dòng sao kê hiện tại.');
        }
      } else {
        Alert.alert('Lỗi', res.message || 'Không thể quét khớp tự động.');
      }
    } finally {
      setIsAutoMatching(false);
    }
  };

  const handleConfirmMatch = async (
    item: AutoMatchItem,
    selectedInstallment?: number,
    overrideAmount?: number
  ) => {
    const txId = item.transaction.id;
    const best = item.bestMatch;
    const resolvedInst =
      best.type === 'SALES_INVOICE'
        ? (selectedInstallment ?? best.document.suggestedInstallment ?? undefined)
        : undefined;
    const baseNote = best.reasons[0] || `Khớp sao kê ${txId}`;
    const noteWithInst =
      resolvedInst && !/\[Đợt\s+\d+\]/i.test(baseNote)
        ? `[Đợt ${resolvedInst}] ${baseNote}`
        : baseNote;

    setProcessingTxId(txId);
    try {
      const res = await confirmReconciliation({
        transactionId: txId,
        salesInvoiceId: best.type === 'SALES_INVOICE' ? best.document.id : undefined,
        purchaseInvoiceId: best.type === 'PURCHASE_INVOICE' ? best.document.id : undefined,
        expenseId: best.type === 'EXPENSE' ? best.document.id : undefined,
        ...(resolvedInst ? { installment: resolvedInst } : {}),
        matchedAmount: overrideAmount ?? best.suggestedAmount,
        notes: noteWithInst,
      });
      if (res.success) {
        Alert.alert('Thành công', res.message || 'Đã xác nhận đối chiếu và gạch nợ!');
        await loadData(true);
      } else {
        Alert.alert('Lỗi', res.message || 'Không thể xác nhận đối chiếu.');
      }
    } finally {
      setProcessingTxId(null);
    }
  };

  const handleRejectMatch = async (item: AutoMatchItem) => {
    const txId = item.transaction.id;
    const best = item.bestMatch;
    setProcessingTxId(txId);
    try {
      const res = await rejectReconciliation({
        transactionId: txId,
        salesInvoiceId: best.type === 'SALES_INVOICE' ? best.document.id : undefined,
        purchaseInvoiceId: best.type === 'PURCHASE_INVOICE' ? best.document.id : undefined,
        expenseId: best.type === 'EXPENSE' ? best.document.id : undefined,
        notes: 'Người dùng bỏ qua đề xuất trên di động',
      });
      if (res.success) {
        await loadData(true);
      } else {
        Alert.alert('Lỗi', res.message || 'Không thể từ chối đề xuất.');
      }
    } finally {
      setProcessingTxId(null);
    }
  };

  const handleRollback = (reconciliationId: number) => {
    Alert.alert('Hủy kết quả đối chiếu?', 'Hoàn tác gạch nợ cho giao dịch này?', [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Hủy khớp',
        style: 'destructive',
        onPress: async () => {
          setRollingBackId(reconciliationId);
          try {
            const res = await deleteReconciliation(reconciliationId);
            if (res.success) {
              Alert.alert('Hoàn tất', 'Đã hủy kết quả đối chiếu.');
              await loadData(true);
            } else {
              Alert.alert('Lỗi', res.message || 'Không thể hủy đối chiếu.');
            }
          } finally {
            setRollingBackId(null);
          }
        },
      },
    ]);
  };

  // Expenses / Chi khác CRUD
  const openCreateExpense = () => {
    setEditingExpense(null);
    setLinkedBankTxId(null);
    setLinkedBankTxLabel(null);
    setExpChannel('CASH');
    setCategory(EXPENSE_CATEGORIES[0]!);
    setDescription('');
    setAmount('');
    setStatus('PAID');
    setShowExpenseModal(true);
  };

  const openCompensatingExpense = (tx: BankTransactionItem) => {
    const { isMoneyIn, amount: txAmt } = getTxAmountInfo(tx);
    if (isMoneyIn) return;
    setEditingExpense(null);
    setLinkedBankTxId(tx.id);
    setLinkedBankTxLabel(`${tx.description || `GD #${tx.id}`} (-${formatVND(txAmt)})`);
    setExpChannel('BANK');
    setCategory(EXPENSE_CATEGORIES[0]!);
    setDescription(tx.description || '');
    setAmount(txAmt > 0 ? String(Math.round(txAmt)) : '');
    setStatus('PAID');
    setShowExpenseModal(true);
  };

  const openEditExpense = (exp: ExpenseItem) => {
    setEditingExpense(exp);
    setLinkedBankTxId(null);
    setLinkedBankTxLabel(null);
    setExpChannel(ledgerExtras.expenseChannels[String(exp.id)] || 'BANK');
    setCategory(exp.category || EXPENSE_CATEGORIES[0]!);
    setDescription(exp.description || '');
    setAmount(String(Math.round(Number(exp.amount) || 0)));
    setStatus(exp.status === 'UNPAID' ? 'UNPAID' : 'PAID');
    setShowExpenseModal(true);
  };

  const handleSaveExpense = async () => {
    const numAmount = Number(amount);
    const trimmedDesc = description.trim();
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      Alert.alert('Số tiền chưa hợp lệ', 'Vui lòng nhập số tiền chi lớn hơn 0.');
      return;
    }
    if (!trimmedDesc) {
      Alert.alert('Thiếu diễn giải', 'Vui lòng nhập diễn giải cho khoản chi.');
      return;
    }
    setIsSubmittingExp(true);
    try {
      const payload = {
        category,
        description: trimmedDesc,
        amount: numAmount,
        expenseDate: editingExpense?.expenseDate?.slice(0, 10) || getTodayIso(),
        status,
      };
      const res = editingExpense
        ? await updateExpense(editingExpense.id, payload)
        : await createExpense(payload);

      if (res.success && res.data) {
        const nextExtras: CashLedgerExtrasState = {
          expenseChannels: {
            ...ledgerExtras.expenseChannels,
            [String(res.data.id)]: expChannel,
          },
          linkedBankTxLabels: linkedBankTxId
            ? {
                ...ledgerExtras.linkedBankTxLabels,
                [String(linkedBankTxId)]: `Chi phí #${res.data.id}`,
              }
            : ledgerExtras.linkedBankTxLabels,
        };
        await saveCashLedgerExtras(nextExtras, company?.id, user?.id);
        setLedgerExtras(nextExtras);
        setShowExpenseModal(false);
        setLinkedBankTxId(null);
        setLinkedBankTxLabel(null);
        Alert.alert(
          'Thành công',
          editingExpense ? 'Đã cập nhật khoản chi!' : 'Đã ghi nhận khoản chi vào Sổ Thu–Chi!'
        );
        await loadData(true);
      } else {
        Alert.alert('Lỗi', res.message || 'Không thể lưu khoản chi.');
      }
    } finally {
      setIsSubmittingExp(false);
    }
  };

  const handleMarkExpensePaid = async (exp: ExpenseItem) => {
    const res = await updateExpense(exp.id, { status: 'PAID' });
    if (res.success) {
      Alert.alert('Hoàn tất', `Đã đánh dấu Đã thanh toán cho Chi phí #${exp.id}.`);
      await loadData(true);
    } else {
      Alert.alert('Lỗi', res.message || 'Không thể cập nhật trạng thái chi phí.');
    }
  };

  const handleDeleteExpense = (item: ExpenseItem) => {
    Alert.alert('Xóa khoản chi?', `${item.category} • ${formatVND(item.amount)}`, [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: async () => {
          const res = await deleteExpense(item.id);
          if (res.success) {
            const nextChannels = { ...ledgerExtras.expenseChannels };
            delete nextChannels[String(item.id)];
            const nextExtras: CashLedgerExtrasState = {
              ...ledgerExtras,
              expenseChannels: nextChannels,
            };
            await saveCashLedgerExtras(nextExtras, company?.id, user?.id);
            setLedgerExtras(nextExtras);
            await loadData(true);
          } else {
            Alert.alert('Lỗi', res.message || 'Không thể xóa khoản chi.');
          }
        },
      },
    ]);
  };

  return (
    <View style={styles.root}>
      <ScreenHeader
        title={
          activeTab === 'reconcile'
            ? 'Đối chiếu sao kê'
            : activeTab === 'bank'
              ? 'Tài khoản ngân hàng'
              : 'Sổ Thu–Chi'
        }
        subtitle="Ngân hàng và quỹ"
        onPressBack={() => navigation.goBack()}
        rightSlot={
          activeTab === 'ledger' ? (
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={openCreateExpense}
              style={styles.addHeaderBtn}
            >
              <Ionicons name="add" size={16} color={COLORS.textInverse} />
              <Text style={styles.addHeaderText}>Chi khác</Text>
            </TouchableOpacity>
          ) : activeTab === 'reconcile' ? (
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={openUploadStmt}
              style={styles.addHeaderBtn}
            >
              <Ionicons name="cloud-upload-outline" size={15} color={COLORS.textInverse} />
              <Text style={styles.addHeaderText}>Nạp sao kê</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={openCreateBank}
              style={styles.addHeaderBtn}
            >
              <Ionicons name="add" size={16} color={COLORS.textInverse} />
              <Text style={styles.addHeaderText}>Thêm TK</Text>
            </TouchableOpacity>
          )
        }
      />

      <View style={styles.tabSwitch}>
        {(
          [
            { key: 'ledger', label: 'Sổ Thu–Chi' },
            { key: 'reconcile', label: 'Đối chiếu' },
            { key: 'bank', label: `TK NH (${accounts.length})` },
          ] as { key: FinanceTab; label: string }[]
        ).map((t) => {
          const active = activeTab === t.key;
          return (
            <TouchableOpacity
              key={t.key}
              activeOpacity={0.8}
              onPress={() => setActiveTab(t.key)}
              style={[styles.tabBtn, active && styles.tabBtnActive]}
            >
              <Text numberOfLines={1} style={[styles.tabText, active && styles.tabTextActive]}>
                {t.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void loadData(true);
            }}
            tintColor={COLORS.primary}
            colors={[COLORS.primary]}
          />
        }
      >
        {activeTab === 'ledger' ? (
          <>
            {/* 4 thẻ KPI (2x2) */}
            <View style={styles.kpiGrid}>
              <AppCard style={styles.kpiBox}>
                <Text style={styles.kpiLabel}>Tổng Thu (Sổ chung)</Text>
                {isLoading && unifiedEntries.length === 0 ? (
                  <SkeletonBox height={18} style={{ marginTop: 4 }} />
                ) : (
                  <Text style={[styles.kpiVal, { color: COLORS.success }]} numberOfLines={1}>
                    +{formatCompactVND(ledgerSummary.totalIn)}
                  </Text>
                )}
              </AppCard>
              <AppCard style={styles.kpiBox}>
                <Text style={styles.kpiLabel}>Tổng Chi (Sổ chung)</Text>
                {isLoading && unifiedEntries.length === 0 ? (
                  <SkeletonBox height={18} style={{ marginTop: 4 }} />
                ) : (
                  <Text style={[styles.kpiVal, { color: COLORS.danger }]} numberOfLines={1}>
                    -{formatCompactVND(ledgerSummary.totalOut)}
                  </Text>
                )}
              </AppCard>
              <AppCard style={styles.kpiBox}>
                <Text style={styles.kpiLabel}>Dòng tiền Ngân hàng</Text>
                {isLoading && unifiedEntries.length === 0 ? (
                  <SkeletonBox height={18} style={{ marginTop: 4 }} />
                ) : (
                  <Text style={styles.kpiVal} numberOfLines={1}>
                    {formatCompactVND(ledgerSummary.bankNet)}
                  </Text>
                )}
              </AppCard>
              <AppCard style={styles.kpiBox}>
                <Text style={styles.kpiLabel}>Dòng tiền Tiền mặt</Text>
                {isLoading && unifiedEntries.length === 0 ? (
                  <SkeletonBox height={18} style={{ marginTop: 4 }} />
                ) : (
                  <Text style={styles.kpiVal} numberOfLines={1}>
                    {formatCompactVND(ledgerSummary.cashNet)}
                  </Text>
                )}
              </AppCard>
            </View>

            {/* Nút thao tác nhanh */}
            <View style={styles.quickActionRow}>
              <TouchableOpacity
                activeOpacity={0.82}
                onPress={openCreateExpense}
                style={styles.quickBtnOutline}
              >
                <Ionicons name="add" size={16} color={COLORS.textPrimary} />
                <Text style={styles.quickBtnOutlineText}>Ghi nhận chi khác</Text>
              </TouchableOpacity>
              <TouchableOpacity
                activeOpacity={0.82}
                onPress={() => setActiveTab('reconcile')}
                style={styles.quickBtnPrimary}
              >
                <Ionicons name="swap-horizontal-outline" size={15} color={COLORS.textInverse} />
                <Text style={styles.quickBtnPrimaryText}>Đối chiếu sao kê</Text>
              </TouchableOpacity>
            </View>

            {/* Sổ giao dịch Thu – Chi */}
            <View style={styles.sectionHeaderBlock}>
              <Text style={styles.sectionTitle}>Sổ giao dịch Thu – Chi (Tự động tổng hợp)</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterRow}
              >
                {(
                  [
                    { key: 'all', label: 'Tất cả' },
                    { key: 'bank', label: 'Ngân hàng' },
                    { key: 'cash', label: 'Tiền mặt' },
                    { key: 'pending', label: 'Chờ đối chiếu' },
                  ] as const
                ).map((pill) => {
                  const active = ledgerFilter === pill.key;
                  return (
                    <TouchableOpacity
                      key={pill.key}
                      onPress={() => setLedgerFilter(pill.key)}
                      style={[styles.filterPill, active && styles.filterPillActive]}
                    >
                      <Text style={[styles.filterPillText, active && styles.filterPillTextActive]}>
                        {pill.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>

            {isLoading && filteredEntries.length === 0 ? (
              <AppCard>
                <SkeletonBox height={64} />
              </AppCard>
            ) : filteredEntries.length === 0 ? (
              <EmptyState
                icon="swap-horizontal-outline"
                title="Chưa có giao dịch phù hợp"
                description='Chạm "Ghi nhận chi khác" hoặc thu công nợ để thêm giao dịch.'
              />
            ) : (
              filteredEntries.map((entry) => {
                const isIncome = entry.direction === 'INCOME';
                const isUnpaid =
                  entry.source === 'EXPENSE' && entry.expenseItem?.status === 'UNPAID';
                return (
                  <AppCard key={entry.key} style={styles.ledgerCard}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.ledgerTitle} numberOfLines={2}>
                        {entry.title}
                      </Text>
                      <Text
                        style={[
                          styles.ledgerAmt,
                          { color: isIncome ? COLORS.success : COLORS.danger },
                        ]}
                      >
                        {isIncome ? '+' : '-'}
                        {formatVND(entry.amount)}
                      </Text>
                    </View>
                    <Text style={styles.mutedSub} numberOfLines={2}>
                      {entry.dateDisplay}
                      {entry.description ? ` • ${entry.description}` : ''}
                    </Text>
                    <View style={styles.ledgerMetaRow}>
                      <View style={styles.badgeGroup}>
                        <View
                          style={[
                            styles.channelBadge,
                            entry.channel === 'BANK'
                              ? styles.channelBadgeBank
                              : styles.channelBadgeCash,
                          ]}
                        >
                          <Text
                            style={[
                              styles.channelText,
                              entry.channel === 'BANK'
                                ? styles.channelTextBank
                                : styles.channelTextCash,
                            ]}
                          >
                            {entry.channel === 'BANK' ? 'Ngân hàng' : 'Tiền mặt'}
                          </Text>
                        </View>
                        {entry.reconcileStatus === 'MATCHED' ? (
                          <StatusBadge label="Đã khớp" tone="success" />
                        ) : entry.reconcileStatus === 'PENDING' ? (
                          <StatusBadge label="Chờ sao kê" tone="warning" />
                        ) : (
                          <Text style={styles.noNeedText}>Không cần</Text>
                        )}
                        {isUnpaid && <StatusBadge label="Chưa chi" tone="warning" />}
                      </View>

                      {entry.source === 'EXPENSE' && entry.expenseItem && (
                        <View style={styles.expRight}>
                          {isUnpaid && (
                            <TouchableOpacity
                              onPress={() => void handleMarkExpensePaid(entry.expenseItem!)}
                              hitSlop={8}
                            >
                              <Ionicons
                                name="checkmark-circle-outline"
                                size={18}
                                color={COLORS.success}
                              />
                            </TouchableOpacity>
                          )}
                          <TouchableOpacity
                            onPress={() => openEditExpense(entry.expenseItem!)}
                            hitSlop={8}
                          >
                            <Ionicons name="create-outline" size={16} color={COLORS.primary} />
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => handleDeleteExpense(entry.expenseItem!)}
                            hitSlop={8}
                          >
                            <Ionicons name="trash-outline" size={16} color={COLORS.textMuted} />
                          </TouchableOpacity>
                        </View>
                      )}
                    </View>
                  </AppCard>
                );
              })
            )}

          </>
        ) : activeTab === 'reconcile' ? (
          <ReconcileSection
            transactions={transactions}
            statements={statements}
            autoMatches={autoMatches}
            history={reconcileHistory}
            linkedBankTxLabels={ledgerExtras.linkedBankTxLabels}
            isLoading={isLoading}
            isAutoMatching={isAutoMatching}
            processingTxId={processingTxId}
            rollingBackId={rollingBackId}
            onScanAutoMatch={() => void handleScanAutoMatch()}
            onConfirmMatch={(item, selectedInstallment, overrideAmount) =>
              void handleConfirmMatch(item, selectedInstallment, overrideAmount)
            }
            onRejectMatch={(item) => void handleRejectMatch(item)}
            onRollback={handleRollback}
            onOpenCompensatingExpense={openCompensatingExpense}
            onGoToDebt={() => navigation.navigate('DebtReminders')}
            onDeleteStatement={handleDeleteStatement}
            onOpenUploadStmt={openUploadStmt}
          />
        ) : (
          <>
            <AppCard style={styles.heroCard}>
              <Text style={styles.heroLabel}>Số dư ngân hàng khả dụng</Text>
              {isLoading ? (
                <SkeletonBox width="65%" height={26} style={{ marginTop: 6 }} />
              ) : (
                <Text style={styles.heroVal}>{formatVND(totalBalance)}</Text>
              )}
              <Text style={styles.heroSub}>{accounts.length} tài khoản</Text>
            </AppCard>

            <View style={styles.rowBetween}>
              <Text style={styles.sectionTitle}>Tài khoản ngân hàng</Text>
              <TouchableOpacity onPress={openUploadStmt}>
                <Text style={styles.linkAction}>+ Tải sao kê Excel/CSV</Text>
              </TouchableOpacity>
            </View>

            {isLoading ? (
              <AppCard>
                <SkeletonBox height={56} />
              </AppCard>
            ) : accounts.length === 0 ? (
              <EmptyState
                icon="card-outline"
                title="Chưa có tài khoản ngân hàng"
                actionLabel="Thêm tài khoản"
                onAction={openCreateBank}
              />
            ) : (
              accounts.map((acc) => (
                <AppCard key={acc.id} style={styles.itemCard}>
                  <View style={styles.rowTop}>
                    <Text style={styles.itemTitleFlex}>{acc.bankName}</Text>
                    <StatusBadge
                      label={acc.status === 'ACTIVE' ? 'Hoạt động' : 'Ngừng'}
                      tone={acc.status === 'ACTIVE' ? 'success' : 'neutral'}
                    />
                  </View>
                  <Text style={styles.monoSub}>STK: {acc.accountNumber}</Text>
                  <Text style={styles.mutedSub}>{acc.accountHolder}</Text>
                  <Text style={styles.balanceVal}>{formatVND(acc.currentBalance)}</Text>

                  <View style={styles.actionsRow}>
                    <TouchableOpacity
                      onPress={() => openEditBank(acc)}
                      style={[styles.miniBtn, styles.miniBtnSoft]}
                    >
                      <Ionicons name="create-outline" size={14} color={COLORS.primary} />
                      <Text style={[styles.miniBtnText, { color: COLORS.primary }]}>Sửa</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => handleToggleBankStatus(acc)}
                      style={styles.miniBtn}
                    >
                      <Ionicons name="power-outline" size={14} color={COLORS.textSecondary} />
                      <Text style={styles.miniBtnText}>
                        {acc.status === 'ACTIVE' ? 'Tạm ngừng' : 'Kích hoạt'}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => handleDeleteBank(acc)}
                      style={styles.iconDeleteBtn}
                    >
                      <Ionicons name="trash-outline" size={15} color={COLORS.danger} />
                    </TouchableOpacity>
                  </View>
                </AppCard>
              ))
            )}
          </>
        )}
      </ScrollView>

      {/* Modal Thêm / Sửa Tài khoản Ngân hàng */}
      <AppModal
        visible={showBankModal}
        title={editingBank ? 'Cập nhật tài khoản NH' : 'Thêm tài khoản ngân hàng'}
        onClose={() => setShowBankModal(false)}
        footer={
          <View style={styles.modalFooter}>
            <AppButton
              title="Hủy"
              variant="secondary"
              onPress={() => setShowBankModal(false)}
              style={styles.flex}
            />
            <AppButton
              title="Lưu"
              isLoading={isSavingBank}
              onPress={() => void handleSaveBank()}
              style={styles.flex}
            />
          </View>
        }
      >
        <Text style={styles.modalLabel}>Tên ngân hàng *</Text>
        <TextInput
          value={bankName}
          onChangeText={setBankName}
          placeholder="Ví dụ: Ngân hàng TMCP Ngoại thương (Vietcombank)"
          style={styles.modalInput}
        />
        <Text style={styles.modalLabel}>Số tài khoản *</Text>
        <TextInput
          value={accountNumber}
          onChangeText={setAccountNumber}
          keyboardType="numeric"
          placeholder="102099000001"
          style={styles.modalInput}
        />
        <Text style={styles.modalLabel}>Chủ tài khoản *</Text>
        <TextInput
          value={accountHolder}
          onChangeText={setAccountHolder}
          placeholder="CONG TY TNHH MTV..."
          style={styles.modalInput}
        />
        <Text style={styles.modalLabel}>Loại tiền tệ</Text>
        <TextInput
          value={currency}
          onChangeText={setCurrency}
          autoCapitalize="characters"
          placeholder="VND"
          style={styles.modalInput}
        />
      </AppModal>

      {/* Modal Upload Sao kê Ngân hàng */}
      <AppModal
        visible={showStmtModal}
        title="Nạp file sao kê ngân hàng"
        subtitle="Hỗ trợ tệp .csv, .xls, .xlsx"
        onClose={() => setShowStmtModal(false)}
        footer={
          <View style={styles.modalFooter}>
            <AppButton
              title="Hủy"
              variant="secondary"
              onPress={() => setShowStmtModal(false)}
              style={styles.flex}
            />
            <AppButton
              title="Tải lên"
              isLoading={isUploadingStmt}
              onPress={() => void handleSubmitStatement()}
              style={styles.flex}
            />
          </View>
        }
      >
        <Text style={styles.modalLabel}>Chọn tài khoản ngân hàng *</Text>
        <View style={styles.catWrap}>
          {accounts.map((acc) => {
            const active = stmtAccountId === acc.id;
            return (
              <TouchableOpacity
                key={acc.id}
                onPress={() => setStmtAccountId(acc.id)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {acc.accountNumber} ({acc.bankName})
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
        <TouchableOpacity onPress={() => void pickStmtFile()} style={styles.pickBox}>
          <Ionicons name="document-attach-outline" size={20} color={COLORS.primary} />
          <Text style={styles.pickText} numberOfLines={1}>
            {stmtFile ? stmtFile.name : 'Chạm để chọn file Excel / CSV...'}
          </Text>
        </TouchableOpacity>
      </AppModal>

      {/* Modal Ghi nhận chi khác / Cập nhật khoản chi */}
      <AppModal
        visible={showExpenseModal}
        title={
          editingExpense
            ? 'Cập nhật khoản chi'
            : linkedBankTxLabel
              ? 'Tạo phiếu Chi bù từ sao kê'
              : 'Ghi nhận chi khác'
        }
        subtitle={
          linkedBankTxLabel
            ? `Từ sao kê: ${linkedBankTxLabel}`
            : 'Dành cho các khoản mua sắm, chi tiêu phát sinh không có hóa đơn'
        }
        onClose={() => {
          setShowExpenseModal(false);
          setLinkedBankTxId(null);
          setLinkedBankTxLabel(null);
        }}
        footer={
          <View style={styles.modalFooter}>
            <AppButton
              title="Hủy"
              variant="secondary"
              onPress={() => {
                setShowExpenseModal(false);
                setLinkedBankTxId(null);
                setLinkedBankTxLabel(null);
              }}
              style={styles.flex}
            />
            <AppButton
              title="Lưu khoản chi"
              isLoading={isSubmittingExp}
              onPress={() => void handleSaveExpense()}
              style={styles.flex}
            />
          </View>
        }
      >
        <Text style={styles.modalLabel}>Kênh thanh toán</Text>
        <View style={styles.catWrap}>
          {(
            [
              { key: 'CASH', label: 'Tiền mặt' },
              { key: 'BANK', label: 'Ngân hàng' },
            ] as const
          ).map((ch) => (
            <TouchableOpacity
              key={ch.key}
              onPress={() => setExpChannel(ch.key)}
              style={[styles.chip, expChannel === ch.key && styles.chipActive]}
            >
              <Text style={[styles.chipText, expChannel === ch.key && styles.chipTextActive]}>
                {ch.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.modalLabel}>Hạng mục</Text>
        <View style={styles.catWrap}>
          {EXPENSE_CATEGORIES.map((cat) => (
            <TouchableOpacity
              key={cat}
              onPress={() => setCategory(cat)}
              style={[styles.chip, category === cat && styles.chipActive]}
            >
              <Text style={[styles.chipText, category === cat && styles.chipTextActive]}>{cat}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.modalLabel}>Số tiền (VNĐ) *</Text>
        <TextInput
          value={amount}
          onChangeText={setAmount}
          keyboardType="numeric"
          placeholder="Ví dụ: 150000"
          placeholderTextColor={COLORS.textMuted}
          style={styles.modalInput}
        />

        <Text style={styles.modalLabel}>Diễn giải *</Text>
        <TextInput
          value={description}
          onChangeText={setDescription}
          multiline
          numberOfLines={3}
          textAlignVertical="top"
          placeholder="VD: Mua nước uống tiếp khách, đồ dùng lẻ không có hóa đơn..."
          placeholderTextColor={COLORS.textMuted}
          style={[styles.modalInput, { minHeight: 84 }]}
        />

        <Text style={styles.modalLabel}>Trạng thái chi</Text>
        <View style={styles.catWrap}>
          {(['PAID', 'UNPAID'] as const).map((st) => (
            <TouchableOpacity
              key={st}
              onPress={() => setStatus(st)}
              style={[styles.chip, status === st && styles.chipActive]}
            >
              <Text style={[styles.chipText, status === st && styles.chipTextActive]}>
                {st === 'PAID' ? 'Đã thanh toán' : 'Chưa thanh toán'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </AppModal>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  flex: { flex: 1 },
  addHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: RADIUS.md,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
  },
  addHeaderText: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textInverse },
  tabSwitch: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    gap: 8,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  tabBtnActive: { backgroundColor: COLORS.primarySoft, borderColor: COLORS.primaryAccent },
  tabText: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textMuted },
  tabTextActive: { color: COLORS.primary },
  content: { padding: SPACING.lg, gap: SPACING.md, paddingBottom: 32 },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  kpiBox: { width: '48.5%', padding: 12, gap: 3 },
  kpiLabel: { fontSize: 11, fontWeight: '600', color: COLORS.textMuted },
  kpiVal: { fontSize: FONT_SIZE.lg, fontWeight: '800', color: COLORS.textPrimary },
  quickActionRow: { flexDirection: 'row', gap: 8 },
  quickBtnOutline: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  quickBtnOutlineText: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textPrimary },
  quickBtnPrimary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primary,
  },
  quickBtnPrimaryText: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textInverse },
  sectionHeaderBlock: { gap: 8, marginTop: 2 },
  sectionTitle: {
    fontSize: FONT_SIZE.xs,
    fontWeight: '800',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  filterRow: { flexDirection: 'row', gap: 6 },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  filterPillActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  filterPillText: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textSecondary },
  filterPillTextActive: { color: COLORS.textInverse },
  ledgerCard: { padding: SPACING.md, gap: 6 },
  ledgerTitle: {
    flex: 1,
    flexShrink: 1,
    fontSize: FONT_SIZE.sm,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  ledgerAmt: { flexShrink: 0, fontSize: FONT_SIZE.sm, fontWeight: '800' },
  ledgerMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  badgeGroup: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, flex: 1 },
  channelBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
  },
  channelBadgeBank: { backgroundColor: '#EFF6FF', borderColor: '#DBEAFE' },
  channelBadgeCash: { backgroundColor: '#F1F5F9', borderColor: '#E2E8F0' },
  channelText: { fontSize: 10.5, fontWeight: '700' },
  channelTextBank: { color: '#1D4ED8' },
  channelTextCash: { color: '#475569' },
  noNeedText: { fontSize: 11, color: COLORS.textMuted, fontWeight: '500' },
  heroCard: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
    gap: 4,
  },
  heroLabel: { fontSize: FONT_SIZE.xs, color: 'rgba(255,255,255,0.8)', fontWeight: '600' },
  heroVal: { fontSize: FONT_SIZE.xxl, fontWeight: '800', color: COLORS.textInverse },
  heroSub: { fontSize: FONT_SIZE.xs, color: 'rgba(255,255,255,0.85)', marginTop: 2 },
  linkAction: { fontSize: FONT_SIZE.xs, fontWeight: '800', color: COLORS.primary },
  itemCard: { padding: SPACING.md, gap: 6 },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  itemTitleFlex: {
    flex: 1,
    flexShrink: 1,
    fontSize: FONT_SIZE.md,
    fontWeight: '700',
    color: COLORS.textPrimary,
    lineHeight: 21,
  },
  monoSub: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textSecondary },
  mutedSub: { fontSize: FONT_SIZE.xs, color: COLORS.textMuted },
  balanceVal: { fontSize: FONT_SIZE.md, fontWeight: '800', color: COLORS.primary },
  expRight: { flexShrink: 0, flexDirection: 'row', alignItems: 'center', gap: 12 },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  miniBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 7,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
  },
  miniBtnSoft: { backgroundColor: COLORS.primarySoft, borderColor: COLORS.primaryBorder },
  miniBtnText: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textSecondary },
  iconDeleteBtn: {
    width: 34,
    height: 32,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.dangerBorder,
    backgroundColor: COLORS.dangerBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    backgroundColor: COLORS.primarySoft,
  },
  pickText: { flex: 1, fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.primary },
  modalLabel: {
    fontSize: FONT_SIZE.xs,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  modalInput: {
    minHeight: 42,
    paddingHorizontal: SPACING.md,
    paddingVertical: 8,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.md,
    fontSize: FONT_SIZE.sm,
    color: COLORS.textPrimary,
  },
  catWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
  },
  chipActive: { backgroundColor: COLORS.primarySoft, borderColor: COLORS.primaryAccent },
  chipText: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textSecondary },
  chipTextActive: { color: COLORS.primary },
  modalFooter: { flexDirection: 'row', gap: SPACING.sm },
});
