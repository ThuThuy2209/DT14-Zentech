// src/screens/debt/DebtRemindersScreen.tsx
import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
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
  AppModal,
  EmptyState,
  ScreenHeader,
  SkeletonBox,
  StatusBadge,
  type BadgeTone,
} from '../../components/common';
import { useBadges } from '../../context/BadgeContext';
import { getApprovals, type ApprovalRequestItem } from '../../services/approvalService';
import {
  approveReminder,
  createReminderDraft,
  getReceivableDetail,
  getReceivables,
  getReceivableSummary,
  getReminderHistory,
  recordReceivablePayment,
  type PaymentMethodType,
  type ReceivableItem,
  type ReceivableSummary,
} from '../../services/receivableService';
import { COLORS } from '../../theme/colors';
import { FONT_SIZE, RADIUS, SPACING } from '../../theme/tokens';
import { formatVnDate, getTodayIso } from '../../utils/dateVn';
import { formatCompactVND, formatVND } from '../../utils/format';

type DebtFilter = 'ALL' | 'OVERDUE' | 'DUE_SOON';

const getAgingBadge = (item: ReceivableItem): { label: string; tone: BadgeTone } => {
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
  const { refreshBadges } = useBadges();

  const [summary, setSummary] = useState<ReceivableSummary | null>(null);
  const [items, setItems] = useState<ReceivableItem[]>([]);
  const [sentReminderInvoiceIds, setSentReminderInvoiceIds] = useState<number[]>([]);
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
    salesInvoiceId: number;
    recipient: string;
    subject: string;
    content: string;
  } | null>(null);
  const [isSendingReminder, setIsSendingReminder] = useState<boolean>(false);

  // Detail modal (thanh toán + lịch sử nhắc nợ)
  const [detailItem, setDetailItem] = useState<ReceivableItem | null>(null);
  const [reminderHistory, setReminderHistory] = useState<ApprovalRequestItem[]>([]);
  const [isLoadingDetail, setIsLoadingDetail] = useState<boolean>(false);

  const loadData = useCallback(
    async (isPull = false) => {
      if (!isPull) setIsLoading(true);
      try {
        const [sumRes, listRes, sentRes] = await Promise.allSettled([
          getReceivableSummary(),
          getReceivables({
            page: 1,
            limit: 50,
            status: filter === 'ALL' ? undefined : filter,
            search: search.trim() || undefined,
          }),
          getApprovals({ approvalType: 'DEBT_REMINDER', status: 'APPROVED', limit: 100 }),
        ]);
        if (sumRes.status === 'fulfilled' && sumRes.value.success && sumRes.value.data) {
          setSummary(sumRes.value.data);
        }
        if (listRes.status === 'fulfilled' && listRes.value.success && listRes.value.data) {
          const unpaid = (listRes.value.data.items || []).filter(
            (inv) => inv.agingStatus !== 'PAID' && Number(inv.outstandingAmount) > 0
          );
          setItems(unpaid);
        }
        if (sentRes.status === 'fulfilled' && sentRes.value.success && sentRes.value.data) {
          const sentIds = Array.from(
            new Set(
              (sentRes.value.data.items || [])
                .filter(
                  (a) =>
                    a.referenceId != null &&
                    Array.isArray(a.emailLogs) &&
                    a.emailLogs.some((l) => l.sendStatus === 'SENT')
                )
                .map((a) => Number(a.referenceId))
                .filter((id) => Number.isFinite(id) && id > 0)
            )
          );
          setSentReminderInvoiceIds((prev) => Array.from(new Set([...prev, ...sentIds])));
        }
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
        Alert.alert(
          'Thành công',
          `Đã ghi nhận thu ${formatVND(amount)} cho ${payTarget.invoiceNumber}!`
        );
        await loadData(true);
        void refreshBadges();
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
          salesInvoiceId: item.id,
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
        const sentInvId = draftReminder.salesInvoiceId;
        setSentReminderInvoiceIds((prev) =>
          prev.includes(sentInvId) ? prev : [...prev, sentInvId]
        );
        setDraftReminder(null);
        Alert.alert('Thành công', res.message || 'Đã phê duyệt và gửi email nhắc nợ!');
        void refreshBadges();
      } else {
        Alert.alert('Lỗi', res.message || 'Không thể gửi email nhắc nợ.');
      }
    } finally {
      setIsSendingReminder(false);
    }
  };

  const handleOpenDetail = async (item: ReceivableItem) => {
    setDetailItem(item);
    setReminderHistory([]);
    setIsLoadingDetail(true);
    try {
      const [detailRes, histRes] = await Promise.all([
        getReceivableDetail(item.id),
        getReminderHistory(item.id),
      ]);
      if (detailRes.success && detailRes.data) {
        setDetailItem(detailRes.data);
      }
      if (histRes.success && Array.isArray(histRes.data)) {
        setReminderHistory(histRes.data);
      }
    } finally {
      setIsLoadingDetail(false);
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
          <Text style={styles.kpiLabel} numberOfLines={1}>
            Còn phải thu
          </Text>
          {isLoading && !summary ? (
            <SkeletonBox height={18} style={{ marginTop: 4 }} />
          ) : (
            <Text style={[styles.kpiVal, { color: COLORS.primary }]} numberOfLines={1}>
              {formatCompactVND(summary?.totalOutstanding)}
            </Text>
          )}
        </View>
        <View style={[styles.kpiBox, { borderTopColor: COLORS.danger }]}>
          <Text style={styles.kpiLabel} numberOfLines={1}>
            Quá hạn
          </Text>
          {isLoading && !summary ? (
            <SkeletonBox height={18} style={{ marginTop: 4 }} />
          ) : (
            <Text style={[styles.kpiVal, { color: COLORS.danger }]} numberOfLines={1}>
              {formatCompactVND(summary?.totalOverdue)}
            </Text>
          )}
        </View>
        <View style={[styles.kpiBox, { borderTopColor: COLORS.success }]}>
          <Text style={styles.kpiLabel} numberOfLines={1}>
            Đã thu
          </Text>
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

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}
        >
          {(
            [
              { key: 'ALL', label: 'Tất cả' },
              { key: 'OVERDUE', label: 'Quá hạn' },
              { key: 'DUE_SOON', label: 'Sắp đến hạn' },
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
                  <Text style={styles.codeText} numberOfLines={1}>
                    {item.invoiceNumber}
                  </Text>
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
                  <View style={styles.moneyCol}>
                    <Text style={styles.moneyLabel}>Tổng HĐ</Text>
                    <Text style={styles.moneyVal} numberOfLines={1}>
                      {formatVND(item.totalAmount)}
                    </Text>
                  </View>
                  <View style={styles.moneyCol}>
                    <Text style={styles.moneyLabel}>Đã thu</Text>
                    <Text style={[styles.moneyVal, { color: COLORS.success }]} numberOfLines={1}>
                      {formatVND(item.paidAmount)}
                    </Text>
                  </View>
                  <View style={[styles.moneyCol, { alignItems: 'flex-end' }]}>
                    <Text style={styles.moneyLabel}>Còn nợ</Text>
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.moneyVal,
                        { color: hasDebt ? COLORS.danger : COLORS.textMuted, fontWeight: '800' },
                      ]}
                    >
                      {formatVND(item.outstandingAmount)}
                    </Text>
                  </View>
                </View>

                <View style={styles.actionsRow}>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => void handleOpenDetail(item)}
                    style={[styles.miniBtn, styles.miniBtnOutline]}
                  >
                    <Ionicons name="eye-outline" size={14} color={COLORS.textSecondary} />
                    <Text style={[styles.miniBtnText, { color: COLORS.textSecondary }]} numberOfLines={1}>
                      Chi tiết
                    </Text>
                  </TouchableOpacity>

                  {hasDebt && (
                    <>
                      <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => handleOpenPayment(item)}
                        style={[styles.miniBtn, styles.miniBtnSoft]}
                      >
                        <Ionicons name="cash-outline" size={14} color={COLORS.primary} />
                        <Text style={[styles.miniBtnText, { color: COLORS.primary }]} numberOfLines={1}>
                          Thu tiền
                        </Text>
                      </TouchableOpacity>

                      {sentReminderInvoiceIds.includes(item.id) ? (
                        <StatusBadge label="Đã gửi email nhắc nợ" tone="success" />
                      ) : (
                        <TouchableOpacity
                          activeOpacity={0.8}
                          disabled={draftingId === item.id}
                          onPress={() => void handleCreateReminder(item)}
                          style={[styles.miniBtn, styles.miniBtnSoft]}
                        >
                          <Ionicons name="mail-outline" size={14} color={COLORS.primary} />
                          <Text style={[styles.miniBtnText, { color: COLORS.primary }]} numberOfLines={1}>
                            {draftingId === item.id ? 'Đang soạn...' : 'Nhắc nợ'}
                          </Text>
                        </TouchableOpacity>
                      )}
                    </>
                  )}
                </View>
              </AppCard>
            );
          }}
        />
      )}

      {/* Modal Ghi nhận thu tiền */}
      <AppModal
        visible={Boolean(payTarget)}
        title="Ghi nhận thu tiền"
        subtitle={
          payTarget
            ? `${payTarget.invoiceNumber} • ${payTarget.customer?.customerName || ''}`
            : undefined
        }
        onClose={() => setPayTarget(null)}
        footer={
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
        }
      >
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
      </AppModal>

      {/* Modal Duyệt & Gửi nhắc nợ */}
      <AppModal
        visible={Boolean(draftReminder)}
        title="Phê duyệt & Gửi nhắc nợ"
        onClose={() => setDraftReminder(null)}
        footer={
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
        }
      >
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
          numberOfLines={5}
          textAlignVertical="top"
          style={[styles.modalInput, { minHeight: 108 }]}
        />
      </AppModal>

      {/* Modal Chi tiết công nợ, lịch sử thanh toán & nhắc nợ */}
      <AppModal
        visible={Boolean(detailItem)}
        title={detailItem?.invoiceNumber || 'Chi tiết công nợ'}
        subtitle={detailItem?.customer?.customerName || undefined}
        onClose={() => setDetailItem(null)}
        footer={
          <View style={styles.modalFooter}>
            <AppButton
              title="Đóng"
              variant="secondary"
              onPress={() => setDetailItem(null)}
              style={styles.flex}
            />
            {detailItem && Number(detailItem.outstandingAmount) > 0 && (
              <AppButton
                title="Thu tiền"
                onPress={() => {
                  const target = detailItem;
                  setDetailItem(null);
                  handleOpenPayment(target);
                }}
                style={styles.flex}
              />
            )}
          </View>
        }
      >
        {detailItem && (
          <View style={styles.detailWrap}>
            <View style={styles.detailSummaryBox}>
              <View style={styles.detailRow}>
                <Text style={styles.detailKey}>Tổng hóa đơn</Text>
                <Text style={styles.detailVal}>{formatVND(detailItem.totalAmount)}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailKey}>Đã thanh toán</Text>
                <Text style={[styles.detailVal, { color: COLORS.success }]}>
                  {formatVND(detailItem.paidAmount)}
                </Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailKey}>Còn phải thu</Text>
                <Text style={[styles.detailVal, { color: COLORS.danger }]}>
                  {formatVND(detailItem.outstandingAmount)}
                </Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailKey}>Hạn thanh toán</Text>
                <Text style={styles.detailVal}>{formatVnDate(detailItem.dueDate)}</Text>
              </View>
            </View>

            <Text style={styles.detailSectionTitle}>
              Lịch sử thanh toán ({detailItem.payments?.length ?? 0})
            </Text>
            {isLoadingDetail ? (
              <SkeletonBox height={52} />
            ) : !detailItem.payments || detailItem.payments.length === 0 ? (
              <Text style={styles.emptyHistoryText}>Chưa có phiếu thu tiền nào.</Text>
            ) : (
              detailItem.payments.map((pay) => (
                <View key={pay.id} style={styles.historyCard}>
                  <View style={styles.detailRow}>
                    <Text style={[styles.detailVal, { color: COLORS.success }]}>
                      +{formatVND(pay.amount)}
                    </Text>
                    <Text style={styles.dateMeta}>{formatVnDate(pay.paymentDate)}</Text>
                  </View>
                  <Text style={styles.historyMeta}>
                    Phương thức: {pay.paymentMethod || 'BANK_TRANSFER'}
                    {pay.transactionReference ? ` • Mã GD: ${pay.transactionReference}` : ''}
                  </Text>
                  {Boolean(pay.note) && <Text style={styles.historyMeta}>{pay.note}</Text>}
                </View>
              ))
            )}

            <Text style={styles.detailSectionTitle}>
              Lịch sử nhắc nợ ({reminderHistory.length})
            </Text>
            {isLoadingDetail ? (
              <SkeletonBox height={52} />
            ) : reminderHistory.length === 0 ? (
              <Text style={styles.emptyHistoryText}>Chưa gửi email nhắc nợ nào.</Text>
            ) : (
              reminderHistory.map((rem) => {
                const badgeTone: BadgeTone =
                  rem.status === 'APPROVED'
                    ? 'success'
                    : rem.status === 'REJECTED'
                      ? 'danger'
                      : 'warning';
                const badgeLabel =
                  rem.status === 'APPROVED'
                    ? 'Đã duyệt & gửi'
                    : rem.status === 'REJECTED'
                      ? 'Đã từ chối'
                      : 'Chờ duyệt';
                const latestLog = rem.emailLogs?.[0];
                return (
                  <View key={rem.id} style={styles.historyCard}>
                    <View style={styles.detailRow}>
                      <Text style={styles.historyTitle} numberOfLines={1}>
                        {rem.title}
                      </Text>
                      <StatusBadge label={badgeLabel} tone={badgeTone} />
                    </View>
                    <Text style={styles.dateMeta}>
                      Ngày tạo: {formatVnDate(rem.createdAt || '')}
                      {latestLog?.recipient ? ` • Tới: ${latestLog.recipient}` : ''}
                    </Text>
                  </View>
                );
              })
            )}
          </View>
        )}
      </AppModal>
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
  codeText: {
    flex: 1,
    flexShrink: 1,
    fontSize: FONT_SIZE.xs,
    fontWeight: '800',
    color: COLORS.primary,
  },
  customerName: { fontSize: FONT_SIZE.md, fontWeight: '700', color: COLORS.textPrimary },
  dateMeta: { fontSize: FONT_SIZE.xs, color: COLORS.textMuted },
  moneyGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 8,
    marginTop: 4,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  moneyCol: {
    flex: 1,
    flexShrink: 1,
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
  miniBtnSoft: { backgroundColor: COLORS.surface, borderColor: COLORS.primaryBorder },
  miniBtnOutline: { backgroundColor: COLORS.surfaceMuted, borderColor: COLORS.borderStrong },
  miniBtnText: { fontSize: FONT_SIZE.xs, fontWeight: '700' },
  miniBtnTextLight: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textInverse },
  detailWrap: { gap: SPACING.sm },
  detailSummaryBox: {
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    gap: 6,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  detailKey: { fontSize: FONT_SIZE.xs, color: COLORS.textSecondary },
  detailVal: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textPrimary },
  detailSectionTitle: {
    fontSize: FONT_SIZE.xs,
    fontWeight: '800',
    color: COLORS.primary,
    marginTop: 6,
    textTransform: 'uppercase',
  },
  historyCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: SPACING.sm,
    gap: 4,
  },
  historyTitle: { flex: 1, fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textPrimary },
  historyMeta: { fontSize: FONT_SIZE.xs, color: COLORS.textSecondary },
  emptyHistoryText: { fontSize: FONT_SIZE.xs, color: COLORS.textMuted, fontStyle: 'italic' },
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
  methodRow: { flexDirection: 'row', gap: 8 },
  modalFooter: { flexDirection: 'row', gap: SPACING.sm },
});
