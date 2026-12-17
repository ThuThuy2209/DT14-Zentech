// src/screens/debt/DebtRemindersScreen.tsx
import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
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
import {
  AppButton,
  AppCard,
  EmptyState,
  ScreenHeader,
  SkeletonBox,
  StatusBadge,
  type BadgeTone,
} from '../../components/common';
import type { ApprovalRequestItem } from '../../services/approvalService';
import {
  approveReminder,
  createReminderDraft,
  getReceivables,
  getReceivableSummary,
  recordReceivablePayment,
  type PaymentMethodType,
  type ReceivableItem,
  type ReceivableSummary,
} from '../../services/receivableService';
import { COLORS } from '../../theme/colors';
import { FONT_SIZE, RADIUS, SPACING } from '../../theme/tokens';
import { formatVnDate, getTodayIso } from '../../utils/dateVn';
import { formatCompactVND, formatVND } from '../../utils/format';

type DebtFilter = 'ALL' | 'OVERDUE' | 'DUE_SOON' | 'PAID';

const getAgingBadge = (
  item: ReceivableItem
): { label: string; tone: BadgeTone } => {
  if (item.agingStatus === 'PAID' || Number(item.outstandingAmount) <= 0) {
    return { label: 'Đã thu đủ', tone: 'success' };
  }
  if (item.agingStatus === 'OVERDUE' || (item.overdueDays ?? 0) > 0) {
    return { label: `Quá hạn ${item.overdueDays || 0} ngày`, tone: 'danger' };
  }
  if (item.agingStatus === 'DUE_SOON') {
    return { label: 'Sắp đến hạn', tone: 'warning' };
  }
  return { label: 'Trong hạn', tone: 'info' };
};

export const DebtRemindersScreen: React.FC = () => {
  const navigation = useNavigation();

  const [summary, setSummary] = useState<ReceivableSummary | null>(null);
  const [items, setItems] = useState<ReceivableItem[]>([]);
  const [filter, setFilter] = useState<DebtFilter>('ALL');
  const [search, setSearch] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [draftingId, setDraftingId] = useState<number | null>(null);

  // Payment modal
  const [payTarget, setPayTarget] = useState<ReceivableItem | null>(null);
  const [payAmount, setPayAmount] = useState<string>('');
  const [payMethod, setPayMethod] = useState<PaymentMethodType>('BANK_TRANSFER');
  const [payNote, setPayNote] = useState<string>('');
  const [isRecordingPay, setIsRecordingPay] = useState<boolean>(false);

  // Reminder approval modal
  const [draftReminder, setDraftReminder] = useState<{
    approval: ApprovalRequestItem;
    recipient: string;
    subject: string;
    content: string;
  } | null>(null);
  const [isSendingReminder, setIsSendingReminder] = useState<boolean>(false);

  const loadData = useCallback(
    async (isPull = false) => {
      if (!isPull) setIsLoading(true);
      try {
        const [sumRes, listRes] = await Promise.all([
          getReceivableSummary(),
          getReceivables({
            page: 1,
            limit: 50,
            status: filter === 'ALL' ? undefined : filter,
            search: search.trim() || undefined,
          }),
        ]);
        if (sumRes.success && sumRes.data) setSummary(sumRes.data);
        if (listRes.success && listRes.data) setItems(listRes.data.items || []);
      } finally {
        setIsLoading(false);
        setRefreshing(false);
      }
    },
    [filter, search]
  );

  useEffect(() => {
    const timer = setTimeout(() => void loadData(), 250);
    return () => clearTimeout(timer);
  }, [loadData]);

  const handleOpenPayment = (item: ReceivableItem) => {
    setPayTarget(item);
    setPayAmount(String(Math.round(Number(item.outstandingAmount) || 0)));
    setPayMethod('BANK_TRANSFER');
    setPayNote(`Thu tiền hóa đơn ${item.invoiceNumber}`);
  };

  const handleSubmitPayment = async () => {
    if (!payTarget) return;
    const amount = Number(payAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      Alert.alert('Số tiền không hợp lệ', 'Vui lòng nhập số tiền thanh toán lớn hơn 0.');
      return;
    }
    setIsRecordingPay(true);
    try {
      const res = await recordReceivablePayment({
        salesInvoiceId: payTarget.id,
        amount,
        paymentDate: getTodayIso(),
        paymentMethod: payMethod,
        note: payNote.trim() || undefined,
      });
      if (res.success) {
        setPayTarget(null);
        Alert.alert('Thành công', `Đã ghi nhận thu ${formatVND(amount)} cho ${payTarget.invoiceNumber}!`);
        await loadData(true);
      } else {
        Alert.alert('Lỗi', res.message || 'Không thể ghi nhận thanh toán.');
      }
    } finally {
      setIsRecordingPay(false);
    }
  };

  const handleCreateReminder = async (item: ReceivableItem) => {
    setDraftingId(item.id);
    try {
      const res = await createReminderDraft(item.id);
      if (res.success && res.data) {
        setDraftReminder({
          approval: res.data,
          recipient: item.customer?.email || '',
          subject: res.data.title || `Nhắc thanh toán công nợ ${item.invoiceNumber}`,
          content: res.data.content || '',
        });
      } else {
        Alert.alert('Lỗi', res.message || 'Không thể soạn bản nháp nhắc nợ.');
      }
    } finally {
      setDraftingId(null);
    }
  };

  const handleSendReminder = async () => {
    if (!draftReminder) return;
    if (!draftReminder.recipient.trim()) {
      Alert.alert('Thiếu email', 'Vui lòng nhập địa chỉ email khách hàng nhận nhắc nợ.');
      return;
    }
    setIsSendingReminder(true);
    try {
      const res = await approveReminder(draftReminder.approval.id, {
        recipient: draftReminder.recipient.trim(),
        subject: draftReminder.subject.trim() || undefined,
        content: draftReminder.content.trim() || undefined,
      });
      if (res.success) {
        setDraftReminder(null);
        Alert.alert('Thành công', res.message || 'Đã phê duyệt và gửi email nhắc nợ!');
      } else {
        Alert.alert('Lỗi', res.message || 'Không thể gửi email nhắc nợ.');
      }
    } finally {
      setIsSendingReminder(false);
    }
  };

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Công nợ & Nhắc nợ"
        subtitle={`${summary?.counts.overdueCount ?? 0} khoản quá hạn`}
        onPressBack={() => navigation.goBack()}
      />

      {/* 3 KPI tóm tắt công nợ */}
      <View style={styles.kpiRow}>
        <View style={[styles.kpiBox, { borderTopColor: COLORS.primary }]}>
          <Text style={styles.kpiLabel}>Còn phải thu</Text>
          {isLoading && !summary ? (
            <SkeletonBox height={18} style={{ marginTop: 4 }} />
          ) : (
            <Text style={[styles.kpiVal, { color: COLORS.primary }]} numberOfLines={1}>
              {formatCompactVND(summary?.totalOutstanding)}
            </Text>
          )}
        </View>
        <View style={[styles.kpiBox, { borderTopColor: COLORS.danger }]}>
          <Text style={styles.kpiLabel}>Quá hạn</Text>
          {isLoading && !summary ? (
            <SkeletonBox height={18} style={{ marginTop: 4 }} />
          ) : (
            <Text style={[styles.kpiVal, { color: COLORS.danger }]} numberOfLines={1}>
              {formatCompactVND(summary?.totalOverdue)}
            </Text>
          )}
        </View>
        <View style={[styles.kpiBox, { borderTopColor: COLORS.success }]}>
          <Text style={styles.kpiLabel}>Đã thu</Text>
          {isLoading && !summary ? (
            <SkeletonBox height={18} style={{ marginTop: 4 }} />
          ) : (
            <Text style={[styles.kpiVal, { color: COLORS.success }]} numberOfLines={1}>
              {formatCompactVND(summary?.totalCollected)}
            </Text>
          )}
        </View>
      </View>

      <View style={styles.filterPanel}>
        <View style={styles.searchWrap}>
          <Ionicons name="search-outline" size={16} color={COLORS.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Tìm khách hàng, số hóa đơn..."
            placeholderTextColor={COLORS.textMuted}
            style={styles.searchInput}
          />
          {Boolean(search) && (
            <TouchableOpacity onPress={() => setSearch('')} hitSlop={8}>
              <Ionicons name="close-circle" size={16} color={COLORS.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
          {(
            [
              { key: 'ALL', label: 'Tất cả' },
              { key: 'OVERDUE', label: 'Quá hạn' },
              { key: 'DUE_SOON', label: 'Sắp đến hạn' },
              { key: 'PAID', label: 'Đã thu đủ' },
            ] as { key: DebtFilter; label: string }[]
          ).map((chip) => {
            const active = filter === chip.key;
            return (
              <TouchableOpacity
                key={chip.key}
                activeOpacity={0.8}
                onPress={() => setFilter(chip.key)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{chip.label}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {isLoading ? (
        <View style={styles.listContent}>
          {Array.from({ length: 3 }).map((_, idx) => (
            <AppCard key={`dsk-${idx}`} style={{ gap: 8 }}>
              <SkeletonBox width="50%" height={14} />
              <SkeletonBox width="85%" height={16} />
              <SkeletonBox width="60%" height={14} />
            </AppCard>
          ))}
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.listContent}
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
          ListEmptyComponent={
            <EmptyState
              icon="checkmark-circle-outline"
              title="Không có khoản công nợ nào phù hợp"
              description="Các hóa đơn bán ra phát sinh công nợ sẽ hiển thị tại đây."
            />
          }
          renderItem={({ item }) => {
            const badge = getAgingBadge(item);
            const hasDebt = Number(item.outstandingAmount) > 0;
            return (
              <AppCard
                style={[
                  styles.itemCard,
                  badge.tone === 'danger' && { borderLeftWidth: 4, borderLeftColor: COLORS.danger },
                ]}
              >
                <View style={styles.itemTop}>
                  <Text style={styles.codeText}>{item.invoiceNumber}</Text>
                  <StatusBadge label={badge.label} tone={badge.tone} />
                </View>

                <Text style={styles.customerName}>
                  {item.customer?.customerName || 'Khách hàng'}
                </Text>
                <Text style={styles.dateMeta}>
                  Hạn thanh toán: {formatVnDate(item.dueDate)}
                  {item.contract?.contractCode ? ` • ${item.contract.contractCode}` : ''}
                </Text>

                <View style={styles.moneyGrid}>
                  <View>
                    <Text style={styles.moneyLabel}>Tổng HĐ</Text>
                    <Text style={styles.moneyVal}>{formatVND(item.totalAmount)}</Text>
                  </View>
                  <View>
                    <Text style={styles.moneyLabel}>Đã thu</Text>
                    <Text style={[styles.moneyVal, { color: COLORS.success }]}>
                      {formatVND(item.paidAmount)}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={styles.moneyLabel}>Còn nợ</Text>
                    <Text
                      style={[
                        styles.moneyVal,
                        { color: hasDebt ? COLORS.danger : COLORS.textMuted, fontWeight: '800' },
                      ]}
                    >
                      {formatVND(item.outstandingAmount)}
                    </Text>
                  </View>
                </View>

                {hasDebt && (
                  <View style={styles.actionsRow}>
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() => handleOpenPayment(item)}
                      style={[styles.miniBtn, styles.miniBtnPrimary]}
                    >
                      <Ionicons name="cash-outline" size={14} color={COLORS.textInverse} />
                      <Text style={styles.miniBtnTextLight}>Ghi nhận thu</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      activeOpacity={0.8}
                      disabled={draftingId === item.id}
                      onPress={() => void handleCreateReminder(item)}
                      style={[styles.miniBtn, styles.miniBtnSoft]}
                    >
                      <Ionicons name="mail-outline" size={14} color={COLORS.primary} />
                      <Text style={[styles.miniBtnText, { color: COLORS.primary }]}>
                        {draftingId === item.id ? 'Đang soạn...' : 'Soạn nhắc nợ'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </AppCard>
            );
          }}
        />
      )}

      {/* Modal Ghi nhận thu tiền */}
      <Modal
        visible={Boolean(payTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setPayTarget(null)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalBackdrop}
        >
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Ghi nhận thu tiền</Text>
            <Text style={styles.modalSub}>
              {payTarget?.invoiceNumber} • {payTarget?.customer?.customerName}
            </Text>

            <Text style={styles.modalLabel}>Số tiền thu (VNĐ) *</Text>
            <TextInput
              value={payAmount}
              onChangeText={setPayAmount}
              keyboardType="numeric"
              style={styles.modalInput}
            />

            <Text style={styles.modalLabel}>Phương thức</Text>
            <View style={styles.methodRow}>
              {(
                [
                  { key: 'BANK_TRANSFER', label: 'Chuyển khoản' },
                  { key: 'CASH', label: 'Tiền mặt' },
                ] as { key: PaymentMethodType; label: string }[]
              ).map((m) => (
                <TouchableOpacity
                  key={m.key}
                  onPress={() => setPayMethod(m.key)}
                  style={[styles.chip, payMethod === m.key && styles.chipActive]}
                >
                  <Text style={[styles.chipText, payMethod === m.key && styles.chipTextActive]}>
                    {m.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.modalLabel}>Ghi chú</Text>
            <TextInput value={payNote} onChangeText={setPayNote} style={styles.modalInput} />

            <View style={styles.modalFooter}>
              <AppButton
                title="Hủy"
                variant="secondary"
                onPress={() => setPayTarget(null)}
                style={styles.flex}
              />
              <AppButton
                title="Xác nhận thu"
                isLoading={isRecordingPay}
                onPress={() => void handleSubmitPayment()}
                style={styles.flex}
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Modal Duyệt & Gửi nhắc nợ */}
      <Modal
        visible={Boolean(draftReminder)}
        transparent
        animationType="fade"
        onRequestClose={() => setDraftReminder(null)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalBackdrop}
        >
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Phê duyệt &amp; Gửi nhắc nợ</Text>
            <Text style={styles.modalLabel}>Email khách hàng *</Text>
            <TextInput
              value={draftReminder?.recipient || ''}
              onChangeText={(val) =>
                setDraftReminder((prev) => (prev ? { ...prev, recipient: val } : null))
              }
              keyboardType="email-address"
              autoCapitalize="none"
              placeholder="ketoan@khachhang.vn"
              style={styles.modalInput}
            />
            <Text style={styles.modalLabel}>Tiêu đề Email</Text>
            <TextInput
              value={draftReminder?.subject || ''}
              onChangeText={(val) =>
                setDraftReminder((prev) => (prev ? { ...prev, subject: val } : null))
              }
              style={styles.modalInput}
            />
            <Text style={styles.modalLabel}>Nội dung nhắc nợ</Text>
            <TextInput
              value={draftReminder?.content || ''}
              onChangeText={(val) =>
                setDraftReminder((prev) => (prev ? { ...prev, content: val } : null))
              }
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              style={[styles.modalInput, { minHeight: 96 }]}
            />
            <View style={styles.modalFooter}>
              <AppButton
                title="Để sau"
                variant="secondary"
                onPress={() => setDraftReminder(null)}
                style={styles.flex}
              />
              <AppButton
                title="Duyệt & Gửi ngay"
                isLoading={isSendingReminder}
                onPress={() => void handleSendReminder()}
                style={styles.flex}
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  flex: { flex: 1 },
  kpiRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.sm,
  },
  kpiBox: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderTopWidth: 3,
    borderRadius: RADIUS.lg,
    padding: 10,
  },
  kpiLabel: { fontSize: 10.5, fontWeight: '600', color: COLORS.textMuted },
  kpiVal: { fontSize: FONT_SIZE.md, fontWeight: '800', marginTop: 3 },
  filterPanel: {
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    gap: SPACING.sm,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 40,
    paddingHorizontal: SPACING.md,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
  },
  searchInput: { flex: 1, fontSize: FONT_SIZE.sm, color: COLORS.textPrimary, paddingVertical: 6 },
  chipsRow: { flexDirection: 'row', gap: SPACING.sm },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
  },
  chipActive: { backgroundColor: COLORS.primarySoft, borderColor: COLORS.primaryAccent },
  chipText: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textSecondary },
  chipTextActive: { color: COLORS.primary },
  listContent: { padding: SPACING.lg, gap: SPACING.md, paddingBottom: 32 },
  itemCard: { padding: SPACING.md, gap: 6 },
  itemTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  codeText: { fontSize: FONT_SIZE.xs, fontWeight: '800', color: COLORS.primary },
  customerName: { fontSize: FONT_SIZE.md, fontWeight: '700', color: COLORS.textPrimary },
  dateMeta: { fontSize: FONT_SIZE.xs, color: COLORS.textMuted },
  moneyGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 8,
    marginTop: 4,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  moneyLabel: { fontSize: 10.5, color: COLORS.textMuted },
  moneyVal: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textPrimary, marginTop: 2 },
  actionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 6,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  miniBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  miniBtnPrimary: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  miniBtnSoft: { backgroundColor: COLORS.primarySoft, borderColor: COLORS.primaryBorder },
  miniBtnText: { fontSize: FONT_SIZE.xs, fontWeight: '700' },
  miniBtnTextLight: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textInverse },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    padding: SPACING.lg,
  },
  modalCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: 8,
  },
  modalTitle: { fontSize: FONT_SIZE.lg, fontWeight: '800', color: COLORS.textPrimary },
  modalSub: { fontSize: FONT_SIZE.xs, color: COLORS.textMuted },
  modalLabel: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textSecondary, marginTop: 2 },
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
  methodRow: { flexDirection: 'row', gap: 8 },
  modalFooter: { flexDirection: 'row', gap: SPACING.sm, marginTop: SPACING.sm },
});
