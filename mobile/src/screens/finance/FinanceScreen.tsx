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
  createExpense,
  deleteExpense,
  getBankAccounts,
  getBankTransactions,
  getExpenses,
  getExpenseStatistics,
  type BankAccountItem,
  type BankTransactionItem,
  type ExpenseItem,
  type ExpenseStatistics,
} from '../../services/financeService';
import { COLORS } from '../../theme/colors';
import { FONT_SIZE, RADIUS, SPACING } from '../../theme/tokens';
import { formatVnDate, getTodayIso } from '../../utils/dateVn';
import { formatVND } from '../../utils/format';

type FinanceTab = 'bank' | 'expenses';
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
  const [transactions, setTransactions] = useState<BankTransactionItem[]>([]);
  const [expenses, setExpenses] = useState<ExpenseItem[]>([]);
  const [stats, setStats] = useState<ExpenseStatistics | null>(null);

  // Add Expense Modal
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]!);
  const [description, setDescription] = useState<string>('');
  const [amount, setAmount] = useState<string>('');
  const [status, setStatus] = useState<'PAID' | 'UNPAID'>('PAID');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const loadData = useCallback(
    async (isPull = false) => {
      if (!isPull) setIsLoading(true);
      try {
        const [accRes, txRes, expRes, statRes] = await Promise.all([
          getBankAccounts(),
          getBankTransactions({ page: 1, limit: 15 }),
          getExpenses({ page: 1, limit: 50 }),
          getExpenseStatistics(currentYear),
        ]);
        if (accRes.success && accRes.data) setAccounts(accRes.data.items || []);
        if (txRes.success && txRes.data) setTransactions(txRes.data.items || []);
        if (expRes.success && expRes.data) setExpenses(expRes.data.items || []);
        if (statRes.success && statRes.data) setStats(statRes.data);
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

  const handleCreateExpense = async () => {
    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      Alert.alert('Số tiền chưa hợp lệ', 'Vui lòng nhập số tiền chi phí lớn hơn 0.');
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await createExpense({
        category,
        description: description.trim() || `Chi phí ${category}`,
        amount: numAmount,
        expenseDate: getTodayIso(),
        status,
      });
      if (res.success) {
        setShowAddModal(false);
        setDescription('');
        setAmount('');
        Alert.alert('Thành công', 'Đã ghi nhận khoản chi phí mới!');
        await loadData(true);
      } else {
        Alert.alert('Lỗi', res.message || 'Không thể lưu chi phí.');
      }
    } finally {
      setIsSubmitting(false);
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
          if (res.success) {
            await loadData(true);
          } else {
            Alert.alert('Lỗi', res.message || 'Không thể xóa khoản chi phí.');
          }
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
              onPress={() => setShowAddModal(true)}
              style={styles.addHeaderBtn}
            >
              <Ionicons name="add" size={16} color={COLORS.textInverse} />
              <Text style={styles.addHeaderText}>Thêm chi</Text>
            </TouchableOpacity>
          ) : undefined
        }
      />

      <View style={styles.tabSwitch}>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => setActiveTab('bank')}
          style={[styles.tabBtn, activeTab === 'bank' && styles.tabBtnActive]}
        >
          <Ionicons
            name="business-outline"
            size={15}
            color={activeTab === 'bank' ? COLORS.primary : COLORS.textMuted}
          />
          <Text
            numberOfLines={1}
            style={[styles.tabText, activeTab === 'bank' && styles.tabTextActive]}
          >
            Tài khoản NH ({accounts.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => setActiveTab('expenses')}
          style={[styles.tabBtn, activeTab === 'expenses' && styles.tabBtnActive]}
        >
          <Ionicons
            name="wallet-outline"
            size={15}
            color={activeTab === 'expenses' ? COLORS.primary : COLORS.textMuted}
          />
          <Text
            numberOfLines={1}
            style={[styles.tabText, activeTab === 'expenses' && styles.tabTextActive]}
          >
            Chi phí ({expenses.length})
          </Text>
        </TouchableOpacity>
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
              <Text style={styles.heroLabel}>Tổng số dư ngân hàng khả dụng</Text>
              {isLoading ? (
                <SkeletonBox width="65%" height={26} style={{ marginTop: 6 }} />
              ) : (
                <Text style={styles.heroVal}>{formatVND(totalBalance)}</Text>
              )}
              <Text style={styles.heroSub}>{accounts.length} tài khoản doanh nghiệp</Text>
            </AppCard>

            <Text style={styles.sectionTitle}>Danh sách tài khoản ngân hàng</Text>
            {isLoading ? (
              <AppCard>
                <SkeletonBox height={56} />
              </AppCard>
            ) : accounts.length === 0 ? (
              <EmptyState icon="card-outline" title="Chưa có tài khoản ngân hàng" />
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
                </AppCard>
              ))
            )}

            <Text style={styles.sectionTitle}>Giao dịch ngân hàng gần nhất</Text>
            {isLoading ? (
              <AppCard>
                <SkeletonBox height={56} />
              </AppCard>
            ) : transactions.length === 0 ? (
              <EmptyState icon="swap-horizontal-outline" title="Chưa có giao dịch sao kê" />
            ) : (
              transactions.slice(0, 10).map((tx) => {
                const isCredit = tx.type === 'CREDIT';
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
                        {formatVND(Math.abs(Number(tx.amount) || 0))}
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
        ) : (
          <>
            <AppCard style={styles.heroCard}>
              <Text style={styles.heroLabel}>Tổng chi phí ghi nhận năm {currentYear}</Text>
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
                title={`Phân bổ chi phí năm ${currentYear}`}
                subtitle="Chạm vào từng mục để xem tỷ trọng"
                centerLabel="Tổng chi"
                slices={expenseSlices}
              />
            )}

            <AppButton
              title="Ghi nhận khoản chi phí mới"
              onPress={() => setShowAddModal(true)}
              fullWidth
              leftIcon={
                <Ionicons name="add-circle-outline" size={18} color={COLORS.textInverse} />
              }
            />

            <Text style={styles.sectionTitle}>Sổ theo dõi chi phí ({expenses.length})</Text>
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

      {/* Modal thêm chi phí chuẩn AppModal */}
      <AppModal
        visible={showAddModal}
        title="Ghi nhận chi phí mới"
        onClose={() => setShowAddModal(false)}
        footer={
          <View style={styles.modalFooter}>
            <AppButton
              title="Hủy"
              variant="secondary"
              onPress={() => setShowAddModal(false)}
              style={styles.flex}
            />
            <AppButton
              title="Lưu chi phí"
              isLoading={isSubmitting}
              onPress={() => void handleCreateExpense()}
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
              <Text style={[styles.chipText, category === cat && styles.chipTextActive]}>
                {cat}
              </Text>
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
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    gap: SPACING.sm,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 6,
    paddingVertical: 9,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  tabBtnActive: { backgroundColor: COLORS.primarySoft, borderColor: COLORS.primaryAccent },
  tabText: { flexShrink: 1, fontSize: FONT_SIZE.sm, fontWeight: '700', color: COLORS.textMuted },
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
  txDesc: { fontSize: FONT_SIZE.sm, color: COLORS.textPrimary },
  expRight: { flexShrink: 0, flexDirection: 'row', alignItems: 'center', gap: 12 },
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
