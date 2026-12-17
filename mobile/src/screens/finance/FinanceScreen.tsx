// src/screens/finance/FinanceScreen.tsx
import React, { useCallback, useEffect, useState } from 'react';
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
import { useNavigation } from '@react-navigation/native';
import { DonutChartCard } from '../../components/charts/MobileCharts';
import {
  AppButton,
  AppCard,
  AppModal,
  EmptyState,
  ScreenHeader,
  SkeletonBox,
  StatusBadge,
} from '../../components/common';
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
  getExpenseStatistics,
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
  type ExpenseStatistics,
  type ReconciliationItem,
} from '../../services/financeService';
import { COLORS } from '../../theme/colors';
import { FONT_SIZE, RADIUS, SPACING } from '../../theme/tokens';
import { formatVnDate, getTodayIso } from '../../utils/dateVn';
import { formatVND } from '../../utils/format';
import { ReconcileSection } from './ReconcileSection';

type FinanceTab = 'bank' | 'reconcile' | 'expenses';
const EXPENSE_CATEGORIES = [
  'Văn phòng',
  'Cộng tác viên',
  'Tiếp khách',
  'Tiện ích',
  'Phần mềm & Cloud',
  'Khác',
];
const CHART_PALETTE = ['#197A42', '#B45309', '#145A32', '#229954', '#64748B', '#BE123C'];

export const FinanceScreen: React.FC = () => {
  const navigation = useNavigation();
  const currentYear = new Date().getFullYear();

  const [activeTab, setActiveTab] = useState<FinanceTab>('bank');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);

  const [accounts, setAccounts] = useState<BankAccountItem[]>([]);
  const [statements, setStatements] = useState<BankStatementItem[]>([]);
  const [transactions, setTransactions] = useState<BankTransactionItem[]>([]);
  const [expenses, setExpenses] = useState<ExpenseItem[]>([]);
  const [stats, setStats] = useState<ExpenseStatistics | null>(null);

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
  const [stmtFile, setStmtFile] = useState<{ uri: string; name: string; mimeType: string } | null>(null);
  const [isUploadingStmt, setIsUploadingStmt] = useState<boolean>(false);

  // Add / Edit Expense Modal
  const [showExpenseModal, setShowExpenseModal] = useState<boolean>(false);
  const [editingExpense, setEditingExpense] = useState<ExpenseItem | null>(null);
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]!);
  const [description, setDescription] = useState<string>('');
  const [amount, setAmount] = useState<string>('');
  const [status, setStatus] = useState<'PAID' | 'UNPAID'>('PAID');
  const [isSubmittingExp, setIsSubmittingExp] = useState<boolean>(false);

  const loadData = useCallback(
    async (isPull = false) => {
      if (!isPull) setIsLoading(true);
      try {
        const [accRes, stmtRes, txRes, expRes, statRes, autoRes, histRes] = await Promise.all([
          getBankAccounts(),
          getBankStatements(),
          getBankTransactions({ page: 1, limit: 20 }),
          getExpenses({ page: 1, limit: 50 }),
          getExpenseStatistics(currentYear),
          getAutoMatch(),
          getReconciliationHistory({ page: 1, limit: 30 }),
        ]);
        if (accRes.success && accRes.data) setAccounts(accRes.data.items || []);
        if (stmtRes.success && stmtRes.data) setStatements(stmtRes.data.items || []);
        if (txRes.success && txRes.data) setTransactions(txRes.data.items || []);
        if (expRes.success && expRes.data) setExpenses(expRes.data.items || []);
        if (statRes.success && statRes.data) setStats(statRes.data);
        if (autoRes.success && Array.isArray(autoRes.data)) setAutoMatches(autoRes.data);
        if (histRes.success && histRes.data) setReconcileHistory(histRes.data.items || []);
      } finally {
        setIsLoading(false);
        setRefreshing(false);
      }
    },
    [currentYear]
  );

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const totalBalance = accounts.reduce((sum, a) => sum + (Number(a.currentBalance) || 0), 0);

  const expenseSlices = (stats?.categoryBreakdown || [])
    .filter((c) => Number(c.amount) > 0)
    .map((cat, idx) => ({
      name: cat.category,
      value: Number(cat.amount) || 0,
      color: CHART_PALETTE[idx % CHART_PALETTE.length]!,
    }));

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
    if (bankName.trim().length < 3 || !/^\d{6,20}$/.test(accountNumber.trim()) || accountHolder.trim().length < 2) {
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
        status: (editingBank?.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE') as 'ACTIVE' | 'INACTIVE',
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
  const handleConfirmMatch = async (item: AutoMatchItem) => {
    const txId = item.transaction.id;
    const best = item.bestMatch;
    setProcessingTxId(txId);
    try {
      const res = await confirmReconciliation({
        transactionId: txId,
        salesInvoiceId: best.type === 'SALES_INVOICE' ? best.document.id : undefined,
        purchaseInvoiceId: best.type === 'PURCHASE_INVOICE' ? best.document.id : undefined,
        expenseId: best.type === 'EXPENSE' ? best.document.id : undefined,
        matchedAmount: best.suggestedAmount,
        notes: best.reasons[0],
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
    Alert.alert('Hoàn tác đối chiếu?', 'Hủy gạch nợ và đưa giao dịch về trạng thái chờ đối chiếu?', [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Hoàn tác',
        style: 'destructive',
        onPress: async () => {
          setRollingBackId(reconciliationId);
          try {
            const res = await deleteReconciliation(reconciliationId);
            if (res.success) {
              Alert.alert('Hoàn tất', 'Đã hoàn tác kết quả đối chiếu.');
              await loadData(true);
            } else {
              Alert.alert('Lỗi', res.message || 'Không thể hoàn tác đối chiếu.');
            }
          } finally {
            setRollingBackId(null);
          }
        },
      },
    ]);
  };

  // Expenses CRUD
  const openCreateExpense = () => {
    setEditingExpense(null);
    setCategory(EXPENSE_CATEGORIES[0]!);
    setDescription('');
    setAmount('');
    setStatus('PAID');
    setShowExpenseModal(true);
  };

  const openEditExpense = (exp: ExpenseItem) => {
    setEditingExpense(exp);
    setCategory(exp.category || EXPENSE_CATEGORIES[0]!);
    setDescription(exp.description || '');
    setAmount(String(Math.round(Number(exp.amount) || 0)));
    setStatus(exp.status === 'UNPAID' ? 'UNPAID' : 'PAID');
    setShowExpenseModal(true);
  };

  const handleSaveExpense = async () => {
    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      Alert.alert('Số tiền chưa hợp lệ', 'Vui lòng nhập số tiền chi phí lớn hơn 0.');
      return;
    }
    setIsSubmittingExp(true);
    try {
      const payload = {
        category,
        description: description.trim() || `Chi phí ${category}`,
        amount: numAmount,
        expenseDate: editingExpense?.expenseDate?.slice(0, 10) || getTodayIso(),
        status,
      };
      const res = editingExpense
        ? await updateExpense(editingExpense.id, payload)
        : await createExpense(payload);

      if (res.success) {
        setShowExpenseModal(false);
        Alert.alert(
          'Thành công',
          editingExpense ? 'Đã cập nhật khoản chi phí!' : 'Đã ghi nhận khoản chi phí mới!'
        );
        await loadData(true);
      } else {
        Alert.alert('Lỗi', res.message || 'Không thể lưu chi phí.');
      }
    } finally {
      setIsSubmittingExp(false);
    }
  };

  const handleDeleteExpense = (item: ExpenseItem) => {
    Alert.alert('Xóa khoản chi phí?', `${item.category} • ${formatVND(item.amount)}`, [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: async () => {
          const res = await deleteExpense(item.id);
          if (res.success) await loadData(true);
          else Alert.alert('Lỗi', res.message || 'Không thể xóa khoản chi phí.');
        },
      },
    ]);
  };

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Tài chính & Chi phí"
        subtitle={`Năm tài chính ${currentYear}`}
        onPressBack={() => navigation.goBack()}
        rightSlot={
          activeTab === 'expenses' ? (
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={openCreateExpense}
              style={styles.addHeaderBtn}
            >
              <Ionicons name="add" size={16} color={COLORS.textInverse} />
              <Text style={styles.addHeaderText}>Thêm chi</Text>
            </TouchableOpacity>
          ) : activeTab === 'bank' ? (
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={openCreateBank}
              style={styles.addHeaderBtn}
            >
              <Ionicons name="add" size={16} color={COLORS.textInverse} />
              <Text style={styles.addHeaderText}>Thêm TK</Text>
            </TouchableOpacity>
          ) : undefined
        }
      />

      <View style={styles.tabSwitch}>
        {(
          [
            { key: 'bank', label: `Ngân hàng (${accounts.length})` },
            { key: 'reconcile', label: `Đối chiếu (${autoMatches.length})` },
            { key: 'expenses', label: `Chi phí (${expenses.length})` },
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
        {activeTab === 'bank' ? (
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

            <Text style={styles.sectionTitle}>Lịch sử sao kê ({statements.length})</Text>
            {statements.length === 0 ? (
              <EmptyState
                icon="document-text-outline"
                title="Chưa có đợt sao kê nào"
                actionLabel="Tải lên sao kê"
                onAction={openUploadStmt}
              />
            ) : (
              statements.map((st) => (
                <AppCard key={st.id} style={styles.txCard}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.txDesc} numberOfLines={1}>
                      {st.fileName}
                    </Text>
                    <TouchableOpacity onPress={() => handleDeleteStatement(st)} hitSlop={8}>
                      <Ionicons name="trash-outline" size={16} color={COLORS.danger} />
                    </TouchableOpacity>
                  </View>
                  <Text style={styles.mutedSub}>
                    {st.totalTransactions ?? 0} giao dịch • {formatVnDate(st.uploadedAt)} • {st.status}
                  </Text>
                </AppCard>
              ))
            )}

            <Text style={styles.sectionTitle}>Giao dịch gần nhất</Text>
            {transactions.length === 0 ? (
              <EmptyState icon="swap-horizontal-outline" title="Chưa có giao dịch sao kê" />
            ) : (
              transactions.slice(0, 10).map((tx) => {
                const credit = Number(tx.creditAmount || 0);
                const debit = Number(tx.debitAmount || 0);
                const isCredit = credit > 0 || tx.type === 'CREDIT';
                const displayAmt = Math.max(credit, debit, Math.abs(Number(tx.amount) || 0));
                return (
                  <AppCard key={tx.id} style={styles.txCard}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.mutedSubFlex}>{formatVnDate(tx.transactionDate)}</Text>
                      <Text
                        style={[
                          styles.txAmount,
                          { color: isCredit ? COLORS.success : COLORS.danger },
                        ]}
                      >
                        {isCredit ? '+' : '-'}
                        {formatVND(displayAmt)}
                      </Text>
                    </View>
                    <Text style={styles.txDesc} numberOfLines={2}>
                      {tx.description || 'Giao dịch ngân hàng'}
                    </Text>
                  </AppCard>
                );
              })
            )}
          </>
        ) : activeTab === 'reconcile' ? (
          <ReconcileSection
            autoMatches={autoMatches}
            history={reconcileHistory}
            isLoading={isLoading}
            processingTxId={processingTxId}
            rollingBackId={rollingBackId}
            onScanAutoMatch={() => void loadData(true)}
            onConfirmMatch={(item) => void handleConfirmMatch(item)}
            onRejectMatch={(item) => void handleRejectMatch(item)}
            onRollback={handleRollback}
          />
        ) : (
          <>
            <AppCard style={styles.heroCard}>
              <Text style={styles.heroLabel}>Tổng chi năm {currentYear}</Text>
              {isLoading && !stats ? (
                <SkeletonBox width="60%" height={26} style={{ marginTop: 6 }} />
              ) : (
                <Text style={styles.heroVal}>{formatVND(stats?.totalAmount)}</Text>
              )}
              <Text style={styles.heroSub}>
                Đã chi: {formatVND(stats?.paidAmount)} • Chưa chi: {formatVND(stats?.unpaidAmount)}
              </Text>
            </AppCard>

            {!isLoading && expenseSlices.length > 0 && (
              <DonutChartCard
                title={`Phân bổ chi phí ${currentYear}`}
                subtitle="Chạm vào từng mục để xem tỷ trọng"
                centerLabel="Tổng chi"
                slices={expenseSlices}
              />
            )}

            <AppButton
              title="Thêm khoản chi"
              onPress={openCreateExpense}
              fullWidth
              leftIcon={
                <Ionicons name="add-circle-outline" size={18} color={COLORS.textInverse} />
              }
            />

            <Text style={styles.sectionTitle}>Sổ chi phí ({expenses.length})</Text>
            {isLoading ? (
              <AppCard>
                <SkeletonBox height={56} />
              </AppCard>
            ) : expenses.length === 0 ? (
              <EmptyState icon="wallet-outline" title="Chưa có khoản chi phí nào" />
            ) : (
              expenses.map((exp) => (
                <AppCard key={exp.id} style={styles.itemCard}>
                  <View style={styles.rowBetween}>
                    <View style={styles.flexShrinkBox}>
                      <StatusBadge label={exp.category} tone="primary" />
                    </View>
                    <StatusBadge
                      label={exp.status === 'PAID' ? 'Đã chi' : 'Chưa chi'}
                      tone={exp.status === 'PAID' ? 'success' : 'warning'}
                    />
                  </View>
                  <Text style={styles.itemTitle}>{exp.description || exp.category}</Text>
                  <View style={styles.rowBetween}>
                    <Text style={styles.mutedSubFlex}>{formatVnDate(exp.expenseDate)}</Text>
                    <View style={styles.expRight}>
                      <Text style={styles.balanceVal}>{formatVND(exp.amount)}</Text>
                      <TouchableOpacity onPress={() => openEditExpense(exp)} hitSlop={8}>
                        <Ionicons name="create-outline" size={16} color={COLORS.primary} />
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => handleDeleteExpense(exp)} hitSlop={8}>
                        <Ionicons name="trash-outline" size={16} color={COLORS.textMuted} />
                      </TouchableOpacity>
                    </View>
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
          placeholder="CONG TY TNHH MTV MINH SOFTWARE"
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
        title="Tải tệp sao kê ngân hàng"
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

      {/* Modal Thêm / Sửa Chi phí */}
      <AppModal
        visible={showExpenseModal}
        title={editingExpense ? 'Cập nhật khoản chi' : 'Ghi nhận chi phí mới'}
        onClose={() => setShowExpenseModal(false)}
        footer={
          <View style={styles.modalFooter}>
            <AppButton
              title="Hủy"
              variant="secondary"
              onPress={() => setShowExpenseModal(false)}
              style={styles.flex}
            />
            <AppButton
              title="Lưu chi phí"
              isLoading={isSubmittingExp}
              onPress={() => void handleSaveExpense()}
              style={styles.flex}
            />
          </View>
        }
      >
        <Text style={styles.modalLabel}>Danh mục chi phí</Text>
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
          placeholder="Ví dụ: 500000"
          placeholderTextColor={COLORS.textMuted}
          style={styles.modalInput}
        />
        <Text style={styles.modalLabel}>Diễn giải nội dung</Text>
        <TextInput
          value={description}
          onChangeText={setDescription}
          placeholder="Ví dụ: Cước internet văn phòng tháng này"
          placeholderTextColor={COLORS.textMuted}
          style={styles.modalInput}
        />
        <Text style={styles.modalLabel}>Trạng thái</Text>
        <View style={styles.catWrap}>
          {(['PAID', 'UNPAID'] as const).map((st) => (
            <TouchableOpacity
              key={st}
              onPress={() => setStatus(st)}
              style={[styles.chip, status === st && styles.chipActive]}
            >
              <Text style={[styles.chipText, status === st && styles.chipTextActive]}>
                {st === 'PAID' ? 'Đã chi' : 'Chưa chi'}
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
  flexShrinkBox: { flex: 1, flexShrink: 1 },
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
    gap: 6,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
    paddingVertical: 8,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  tabBtnActive: { backgroundColor: COLORS.primarySoft, borderColor: COLORS.primaryAccent },
  tabText: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textMuted },
  tabTextActive: { color: COLORS.primary },
  content: { padding: SPACING.lg, gap: SPACING.md, paddingBottom: 32 },
  heroCard: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
    gap: 4,
  },
  heroLabel: { fontSize: FONT_SIZE.xs, color: 'rgba(255,255,255,0.8)', fontWeight: '600' },
  heroVal: { fontSize: FONT_SIZE.xxl, fontWeight: '800', color: COLORS.textInverse },
  heroSub: { fontSize: FONT_SIZE.xs, color: 'rgba(255,255,255,0.85)', marginTop: 2 },
  sectionTitle: {
    fontSize: FONT_SIZE.xs,
    fontWeight: '800',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginTop: 4,
  },
  linkAction: { fontSize: FONT_SIZE.xs, fontWeight: '800', color: COLORS.primary },
  itemCard: { padding: SPACING.md, gap: 6 },
  txCard: { padding: SPACING.md, gap: 4 },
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
  itemTitle: { fontSize: FONT_SIZE.md, fontWeight: '700', color: COLORS.textPrimary },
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
  mutedSubFlex: { flex: 1, flexShrink: 1, fontSize: FONT_SIZE.xs, color: COLORS.textMuted },
  balanceVal: { flexShrink: 0, fontSize: FONT_SIZE.md, fontWeight: '800', color: COLORS.primary },
  txAmount: { flexShrink: 0, fontSize: FONT_SIZE.sm, fontWeight: '800' },
  txDesc: { flex: 1, fontSize: FONT_SIZE.sm, color: COLORS.textPrimary, fontWeight: '600' },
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
