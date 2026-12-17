// src/screens/approvals/ApprovalsScreen.tsx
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
import { useFocusEffect } from '@react-navigation/native';
import {
  AppButton,
  AppCard,
  EmptyState,
  ScreenHeader,
  SkeletonBox,
  StatusBadge,
  type BadgeTone,
} from '../../components/common';
import { useBadges } from '../../context/BadgeContext';
import {
  approveRequest,
  getApprovalEmailLogs,
  getApprovals,
  rejectRequest,
  sendApprovalEmail,
  updateApproval,
  type ApprovalEmailLogItem,
  type ApprovalRequestItem,
} from '../../services/approvalService';
import { COLORS } from '../../theme/colors';
import { FONT_SIZE, RADIUS, SPACING } from '../../theme/tokens';
import { formatVnDate, formatVnDateTime } from '../../utils/dateVn';
import { formatVND } from '../../utils/format';

type MainTab = 'requests' | 'email-logs';
type StatusFilter = 'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED';
type EmailFilter = 'ALL' | 'SENT' | 'PENDING' | 'FAILED';

const getTypeLabel = (type: string): string => {
  switch (type) {
    case 'DEBT_REMINDER':
      return 'Nhắc công nợ';
    case 'PURCHASE_INVOICE':
      return 'Hóa đơn mua vào';
    case 'CONTRACT':
      return 'Hợp đồng';
    case 'TAX_DECLARATION':
      return 'Tờ khai thuế';
    default:
      return type;
  }
};

const getStatusBadge = (status: string): { label: string; tone: BadgeTone } => {
  switch (status) {
    case 'APPROVED':
      return { label: 'Đã phê duyệt', tone: 'success' };
    case 'REJECTED':
      return { label: 'Đã từ chối', tone: 'danger' };
    default:
      return { label: 'Chờ phê duyệt', tone: 'warning' };
  }
};

const getEmailBadge = (status?: string): { label: string; tone: BadgeTone } => {
  switch (status) {
    case 'SENT':
      return { label: 'Đã gửi', tone: 'success' };
    case 'FAILED':
      return { label: 'Thất bại', tone: 'danger' };
    default:
      return { label: 'Đang chờ', tone: 'warning' };
  }
};

/** Định dạng nội dung phê duyệt dễ đọc (xử lý đẹp nếu là JSON Tờ khai thuế) */
const formatApprovalDetail = (item: ApprovalRequestItem | null): string => {
  if (!item?.content) return 'Không có nội dung chi tiết đính kèm.';
  const trimmed = item.content.trim();
  if (trimmed.startsWith('{') && item.approvalType === 'TAX_DECLARATION') {
    try {
      const parsed = JSON.parse(trimmed) as {
        periodName?: string;
        company?: { name?: string; taxCode?: string };
        indicators?: {
          item25_deductibleInputTax?: number;
          item35_totalOutputTax?: number;
          item40_taxPayable?: number;
          item43_taxCarriedForward?: number;
        };
      };
      return [
        `Kỳ tính thuế: ${parsed.periodName || '—'}`,
        `Doanh nghiệp: ${parsed.company?.name || '—'} (MST: ${parsed.company?.taxCode || '—'})`,
        `Thuế đầu vào khấu trừ [25]: ${formatVND(parsed.indicators?.item25_deductibleInputTax)}`,
        `Thuế đầu ra [35]: ${formatVND(parsed.indicators?.item35_totalOutputTax)}`,
        `Thuế còn phải nộp [40]: ${formatVND(parsed.indicators?.item40_taxPayable)}`,
        `Khấu trừ chuyển kỳ sau [43]: ${formatVND(parsed.indicators?.item43_taxCarriedForward)}`,
      ].join('\n');
    } catch {
      return item.content;
    }
  }
  return item.content;
};

export const ApprovalsScreen: React.FC = () => {
  const { setPendingApprovals } = useBadges();

  const [mainTab, setMainTab] = useState<MainTab>('requests');

  // State tab Yêu cầu phê duyệt
  const [approvals, setApprovals] = useState<ApprovalRequestItem[]>([]);
  const [pendingCount, setPendingCount] = useState<number>(0);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [search, setSearch] = useState<string>('');
  const [isLoadingApprovals, setIsLoadingApprovals] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [processingId, setProcessingId] = useState<number | null>(null);

  // State tab Nhật ký Email
  const [emailLogs, setEmailLogs] = useState<ApprovalEmailLogItem[]>([]);
  const [emailFilter, setEmailFilter] = useState<EmailFilter>('ALL');
  const [isLoadingLogs, setIsLoadingLogs] = useState<boolean>(false);

  // Modals
  const [detailTarget, setDetailTarget] = useState<ApprovalRequestItem | null>(null);
  const [editTarget, setEditTarget] = useState<ApprovalRequestItem | null>(null);
  const [editTitle, setEditTitle] = useState<string>('');
  const [editContent, setEditContent] = useState<string>('');
  const [isSavingEdit, setIsSavingEdit] = useState<boolean>(false);

  const [rejectTarget, setRejectTarget] = useState<ApprovalRequestItem | null>(null);
  const [rejectReason, setRejectReason] = useState<string>('');
  const [isRejecting, setIsRejecting] = useState<boolean>(false);

  const [emailTarget, setEmailTarget] = useState<ApprovalRequestItem | null>(null);
  const [emailRecipient, setEmailRecipient] = useState<string>('');
  const [emailSubject, setEmailSubject] = useState<string>('');
  const [emailBody, setEmailBody] = useState<string>('');
  const [isSendingEmail, setIsSendingEmail] = useState<boolean>(false);

  const [selectedLog, setSelectedLog] = useState<ApprovalEmailLogItem | null>(null);

  const loadApprovals = useCallback(
    async (isPull = false) => {
      if (!isPull) setIsLoadingApprovals(true);
      try {
        const res = await getApprovals({
          page: 1,
          limit: 50,
          status: statusFilter === 'ALL' ? undefined : statusFilter,
          search: search.trim() || undefined,
        });
        if (res.success && res.data) {
          setApprovals(res.data.items || []);
          const nextPending = Number(res.data.pendingCount ?? 0);
          setPendingCount(nextPending);
          setPendingApprovals(nextPending);
        }
      } finally {
        setIsLoadingApprovals(false);
        setRefreshing(false);
      }
    },
    [statusFilter, search, setPendingApprovals]
  );

  const loadEmailLogs = useCallback(
    async (isPull = false) => {
      if (!isPull) setIsLoadingLogs(true);
      try {
        const res = await getApprovalEmailLogs({
          page: 1,
          limit: 50,
          sendStatus: emailFilter === 'ALL' ? undefined : emailFilter,
        });
        if (res.success && res.data) {
          setEmailLogs(res.data.items || []);
        }
      } finally {
        setIsLoadingLogs(false);
        setRefreshing(false);
      }
    },
    [emailFilter]
  );

  useFocusEffect(
    useCallback(() => {
      if (mainTab === 'requests') {
        void loadApprovals(approvals.length > 0);
      } else {
        void loadEmailLogs(emailLogs.length > 0);
      }
    }, [mainTab, loadApprovals, loadEmailLogs, approvals.length, emailLogs.length])
  );

  useEffect(() => {
    if (mainTab !== 'requests') return;
    const timer = setTimeout(() => {
      void loadApprovals();
    }, 250);
    return () => clearTimeout(timer);
  }, [mainTab, statusFilter, search, loadApprovals]);

  useEffect(() => {
    if (mainTab !== 'email-logs') return;
    void loadEmailLogs();
  }, [mainTab, emailFilter, loadEmailLogs]);

  const handleApprove = (item: ApprovalRequestItem) => {
    Alert.alert('Phê duyệt yêu cầu?', `#${item.id} • ${item.title}`, [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Phê duyệt',
        onPress: async () => {
          setProcessingId(item.id);
          try {
            const res = await approveRequest(item.id);
            if (res.success) {
              Alert.alert('Thành công', `Đã phê duyệt yêu cầu #${item.id}!`);
              await loadApprovals(true);
            } else {
              Alert.alert('Lỗi', res.message || 'Không thể phê duyệt yêu cầu.');
            }
          } finally {
            setProcessingId(null);
          }
        },
      },
    ]);
  };

  const handleOpenEdit = (item: ApprovalRequestItem) => {
    setEditTarget(item);
    setEditTitle(item.title || '');
    setEditContent(item.content || '');
  };

  const handleSubmitEdit = async () => {
    if (!editTarget) return;
    if (!editTitle.trim()) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập tiêu đề yêu cầu.');
      return;
    }
    setIsSavingEdit(true);
    try {
      const res = await updateApproval(editTarget.id, {
        title: editTitle.trim(),
        content: editContent,
      });
      if (res.success) {
        setEditTarget(null);
        Alert.alert('Thành công', `Đã cập nhật bản nháp #${editTarget.id}!`);
        await loadApprovals(true);
      } else {
        Alert.alert('Lỗi', res.message || 'Không thể cập nhật bản nháp.');
      }
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleSubmitReject = async () => {
    if (!rejectTarget) return;
    if (!rejectReason.trim()) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập lý do từ chối.');
      return;
    }
    setIsRejecting(true);
    try {
      const res = await rejectRequest(rejectTarget.id, rejectReason.trim());
      if (res.success) {
        setRejectTarget(null);
        setRejectReason('');
        Alert.alert('Đã từ chối', `Đã từ chối yêu cầu #${rejectTarget.id}.`);
        await loadApprovals(true);
      } else {
        Alert.alert('Lỗi', res.message || 'Không thể từ chối yêu cầu.');
      }
    } finally {
      setIsRejecting(false);
    }
  };

  const handleOpenSendEmail = (item: ApprovalRequestItem) => {
    setEmailTarget(item);
    setEmailRecipient('');
    setEmailSubject(item.title || '');
    setEmailBody(formatApprovalDetail(item));
  };

  const handleSubmitSendEmail = async () => {
    if (!emailTarget) return;
    if (!emailRecipient.trim()) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập địa chỉ email người nhận.');
      return;
    }
    setIsSendingEmail(true);
    try {
      const res = await sendApprovalEmail(emailTarget.id, {
        recipient: emailRecipient.trim(),
        subject: emailSubject.trim() || undefined,
        content: emailBody.trim() || undefined,
      });
      if (res.success) {
        setEmailTarget(null);
        Alert.alert('Thành công', res.message || 'Đã gửi email thông báo thành công!');
        await loadEmailLogs(true);
      } else {
        Alert.alert('Lỗi', res.message || 'Gửi email thất bại.');
      }
    } finally {
      setIsSendingEmail(false);
    }
  };

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Trung tâm Phê duyệt"
        subtitle={`${pendingCount} hồ sơ đang chờ xử lý`}
      />

      {/* Tab chuyển Yêu cầu / Nhật ký Email */}
      <View style={styles.tabSwitch}>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => setMainTab('requests')}
          style={[styles.tabBtn, mainTab === 'requests' && styles.tabBtnActive]}
        >
          <Ionicons
            name="checkmark-done-outline"
            size={16}
            color={mainTab === 'requests' ? COLORS.primary : COLORS.textMuted}
          />
          <Text style={[styles.tabBtnText, mainTab === 'requests' && styles.tabBtnTextActive]}>
            Yêu cầu duyệt ({pendingCount})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => setMainTab('email-logs')}
          style={[styles.tabBtn, mainTab === 'email-logs' && styles.tabBtnActive]}
        >
          <Ionicons
            name="mail-outline"
            size={16}
            color={mainTab === 'email-logs' ? COLORS.primary : COLORS.textMuted}
          />
          <Text style={[styles.tabBtnText, mainTab === 'email-logs' && styles.tabBtnTextActive]}>
            Nhật ký Email
          </Text>
        </TouchableOpacity>
      </View>

      {mainTab === 'requests' ? (
        <>
          <View style={styles.filterPanel}>
            <View style={styles.searchWrap}>
              <Ionicons name="search-outline" size={16} color={COLORS.textMuted} />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Tìm theo tiêu đề yêu cầu..."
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
                  { key: 'PENDING', label: 'Chờ duyệt' },
                  { key: 'APPROVED', label: 'Đã duyệt' },
                  { key: 'REJECTED', label: 'Từ chối' },
                ] as { key: StatusFilter; label: string }[]
              ).map((chip) => {
                const active = statusFilter === chip.key;
                return (
                  <TouchableOpacity
                    key={chip.key}
                    activeOpacity={0.8}
                    onPress={() => setStatusFilter(chip.key)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {chip.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          {isLoadingApprovals ? (
            <View style={styles.listContent}>
              {Array.from({ length: 4 }).map((_, idx) => (
                <AppCard key={`sk-${idx}`} style={{ gap: 10 }}>
                  <SkeletonBox width="45%" height={14} />
                  <SkeletonBox width="90%" height={16} />
                  <SkeletonBox width="70%" height={34} />
                </AppCard>
              ))}
            </View>
          ) : (
            <FlatList
              data={approvals}
              keyExtractor={(item) => String(item.id)}
              contentContainerStyle={styles.listContent}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={() => {
                    setRefreshing(true);
                    void loadApprovals(true);
                  }}
                  tintColor={COLORS.primary}
                  colors={[COLORS.primary]}
                />
              }
              ListEmptyComponent={
                <EmptyState
                  icon="checkmark-done-circle-outline"
                  title="Không có yêu cầu phê duyệt nào"
                  description="Thử chuyển bộ lọc trạng thái hoặc kéo xuống để làm mới dữ liệu."
                />
              }
              renderItem={({ item }) => {
                const st = getStatusBadge(item.status);
                const isPending = item.status === 'PENDING';
                const isApproved = item.status === 'APPROVED';

                return (
                  <AppCard style={styles.itemCard}>
                    <View style={styles.itemTop}>
                      <View style={styles.itemTopLeft}>
                        <Text style={styles.itemId}>#{item.id}</Text>
                        <StatusBadge label={getTypeLabel(item.approvalType)} tone="info" />
                      </View>
                      <StatusBadge label={st.label} tone={st.tone} />
                    </View>

                    <Text style={styles.itemTitle}>{item.title}</Text>
                    <Text style={styles.itemDate}>Tạo ngày: {formatVnDate(item.createdAt)}</Text>

                    {Boolean(item.rejectionReason) && (
                      <View style={styles.rejectNoteBox}>
                        <Text style={styles.rejectNoteText}>
                          Lý do từ chối: {item.rejectionReason}
                        </Text>
                      </View>
                    )}

                    <View style={styles.cardActions}>
                      <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => setDetailTarget(item)}
                        style={styles.miniBtn}
                      >
                        <Ionicons name="eye-outline" size={14} color={COLORS.textSecondary} />
                        <Text style={styles.miniBtnText}>Xem</Text>
                      </TouchableOpacity>

                      {(isPending || isApproved) && item.approvalType !== 'TAX_DECLARATION' && (
                        <TouchableOpacity
                          activeOpacity={0.8}
                          onPress={() => handleOpenEdit(item)}
                          style={styles.miniBtn}
                        >
                          <Ionicons name="create-outline" size={14} color={COLORS.textSecondary} />
                          <Text style={styles.miniBtnText}>Sửa</Text>
                        </TouchableOpacity>
                      )}

                      {isPending && (
                        <>
                          <TouchableOpacity
                            activeOpacity={0.8}
                            disabled={processingId === item.id}
                            onPress={() => handleApprove(item)}
                            style={[styles.miniBtn, styles.miniBtnApprove]}
                          >
                            <Ionicons name="checkmark-circle-outline" size={14} color={COLORS.textInverse} />
                            <Text style={styles.miniBtnTextLight}>
                              {processingId === item.id ? 'Đang duyệt...' : 'Duyệt'}
                            </Text>
                          </TouchableOpacity>

                          <TouchableOpacity
                            activeOpacity={0.8}
                            onPress={() => {
                              setRejectTarget(item);
                              setRejectReason('');
                            }}
                            style={[styles.miniBtn, styles.miniBtnReject]}
                          >
                            <Ionicons name="close-circle-outline" size={14} color={COLORS.danger} />
                            <Text style={[styles.miniBtnText, { color: COLORS.danger }]}>Từ chối</Text>
                          </TouchableOpacity>
                        </>
                      )}

                      {isApproved && (
                        <TouchableOpacity
                          activeOpacity={0.8}
                          onPress={() => handleOpenSendEmail(item)}
                          style={[styles.miniBtn, styles.miniBtnEmail]}
                        >
                          <Ionicons name="send-outline" size={13} color={COLORS.primary} />
                          <Text style={[styles.miniBtnText, { color: COLORS.primary }]}>Gửi Email</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </AppCard>
                );
              }}
            />
          )}
        </>
      ) : (
        <>
          <View style={styles.filterPanel}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipsRow}
            >
              {(
                [
                  { key: 'ALL', label: 'Tất cả' },
                  { key: 'SENT', label: 'Đã gửi' },
                  { key: 'PENDING', label: 'Đang chờ' },
                  { key: 'FAILED', label: 'Thất bại' },
                ] as { key: EmailFilter; label: string }[]
              ).map((chip) => {
                const active = emailFilter === chip.key;
                return (
                  <TouchableOpacity
                    key={chip.key}
                    activeOpacity={0.8}
                    onPress={() => setEmailFilter(chip.key)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {chip.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          {isLoadingLogs ? (
            <View style={styles.listContent}>
              {Array.from({ length: 4 }).map((_, idx) => (
                <AppCard key={`lsk-${idx}`} style={{ gap: 8 }}>
                  <SkeletonBox width="50%" height={14} />
                  <SkeletonBox width="85%" height={15} />
                  <SkeletonBox width="40%" height={11} />
                </AppCard>
              ))}
            </View>
          ) : (
            <FlatList
              data={emailLogs}
              keyExtractor={(item) => String(item.id)}
              contentContainerStyle={styles.listContent}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={() => {
                    setRefreshing(true);
                    void loadEmailLogs(true);
                  }}
                  tintColor={COLORS.primary}
                  colors={[COLORS.primary]}
                />
              }
              ListEmptyComponent={
                <EmptyState
                  icon="mail-open-outline"
                  title="Chưa có nhật ký gửi Email"
                  description="Các email nhắc nợ hoặc thông báo gửi từ hồ sơ đã duyệt sẽ hiển thị tại đây."
                />
              }
              renderItem={({ item }) => {
                const st = getEmailBadge(item.sendStatus);
                return (
                  <TouchableOpacity activeOpacity={0.82} onPress={() => setSelectedLog(item)}>
                    <AppCard style={styles.itemCard}>
                      <View style={styles.itemTop}>
                        <Text style={styles.itemId}>#{item.id} • {item.recipient || '—'}</Text>
                        <StatusBadge label={st.label} tone={st.tone} />
                      </View>
                      <Text style={styles.itemTitle} numberOfLines={2}>
                        {item.subject || '(Không có tiêu đề)'}
                      </Text>
                      <Text style={styles.itemDate}>
                        {formatVnDateTime(item.sentAt || item.createdAt)}
                      </Text>
                    </AppCard>
                  </TouchableOpacity>
                );
              }}
            />
          )}
        </>
      )}

      {/* Modal Xem chi tiết yêu cầu */}
      <Modal
        visible={Boolean(detailTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setDetailTarget(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {detailTarget ? `#${detailTarget.id} • ${detailTarget.title}` : ''}
            </Text>
            <ScrollView style={styles.modalBodyScroll}>
              <Text style={styles.modalContentText}>{formatApprovalDetail(detailTarget)}</Text>
            </ScrollView>
            <AppButton
              title="Đóng"
              variant="secondary"
              fullWidth
              onPress={() => setDetailTarget(null)}
            />
          </View>
        </View>
      </Modal>

      {/* Modal Sửa bản nháp */}
      <Modal
        visible={Boolean(editTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setEditTarget(null)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalBackdrop}
        >
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Chỉnh sửa yêu cầu #{editTarget?.id}</Text>
            <Text style={styles.modalLabel}>Tiêu đề yêu cầu *</Text>
            <TextInput
              value={editTitle}
              onChangeText={setEditTitle}
              style={styles.modalInput}
              placeholder="Nhập tiêu đề..."
            />
            <Text style={styles.modalLabel}>Nội dung chi tiết</Text>
            <TextInput
              value={editContent}
              onChangeText={setEditContent}
              multiline
              numberOfLines={5}
              textAlignVertical="top"
              style={[styles.modalInput, styles.modalTextarea]}
              placeholder="Nhập nội dung..."
            />
            <View style={styles.modalFooter}>
              <AppButton
                title="Hủy"
                variant="secondary"
                onPress={() => setEditTarget(null)}
                style={styles.flex}
              />
              <AppButton
                title="Lưu thay đổi"
                isLoading={isSavingEdit}
                onPress={() => void handleSubmitEdit()}
                style={styles.flex}
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Modal Nhập lý do từ chối */}
      <Modal
        visible={Boolean(rejectTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setRejectTarget(null)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalBackdrop}
        >
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Từ chối yêu cầu #{rejectTarget?.id}</Text>
            <Text style={styles.modalSub}>{rejectTarget?.title}</Text>
            <Text style={styles.modalLabel}>Lý do từ chối *</Text>
            <TextInput
              value={rejectReason}
              onChangeText={setRejectReason}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              placeholder="Nhập lý do cần điều chỉnh..."
              placeholderTextColor={COLORS.textMuted}
              style={[styles.modalInput, styles.modalTextarea]}
            />
            <View style={styles.modalFooter}>
              <AppButton
                title="Hủy"
                variant="secondary"
                onPress={() => setRejectTarget(null)}
                style={styles.flex}
              />
              <AppButton
                title="Xác nhận từ chối"
                variant="danger"
                isLoading={isRejecting}
                onPress={() => void handleSubmitReject()}
                style={styles.flex}
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Modal Gửi Email */}
      <Modal
        visible={Boolean(emailTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setEmailTarget(null)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalBackdrop}
        >
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Gửi Email từ hồ sơ #{emailTarget?.id}</Text>
            <Text style={styles.modalLabel}>Email người nhận *</Text>
            <TextInput
              value={emailRecipient}
              onChangeText={setEmailRecipient}
              keyboardType="email-address"
              autoCapitalize="none"
              placeholder="khachhang@doanhnghiep.vn"
              placeholderTextColor={COLORS.textMuted}
              style={styles.modalInput}
            />
            <Text style={styles.modalLabel}>Tiêu đề Email</Text>
            <TextInput
              value={emailSubject}
              onChangeText={setEmailSubject}
              style={styles.modalInput}
            />
            <Text style={styles.modalLabel}>Nội dung Email</Text>
            <TextInput
              value={emailBody}
              onChangeText={setEmailBody}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              style={[styles.modalInput, styles.modalTextarea]}
            />
            <View style={styles.modalFooter}>
              <AppButton
                title="Hủy"
                variant="secondary"
                onPress={() => setEmailTarget(null)}
                style={styles.flex}
              />
              <AppButton
                title="Gửi Email"
                isLoading={isSendingEmail}
                onPress={() => void handleSubmitSendEmail()}
                style={styles.flex}
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Modal Xem nội dung Email Log */}
      <Modal
        visible={Boolean(selectedLog)}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedLog(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{selectedLog?.subject || 'Nội dung Email'}</Text>
            <Text style={styles.modalSub}>Người nhận: {selectedLog?.recipient || '—'}</Text>
            <ScrollView style={styles.modalBodyScroll}>
              <Text style={styles.modalContentText}>
                {selectedLog?.content || 'Không có nội dung văn bản.'}
              </Text>
            </ScrollView>
            <AppButton
              title="Đóng"
              variant="secondary"
              fullWidth
              onPress={() => setSelectedLog(null)}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  flex: { flex: 1 },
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
    paddingVertical: 9,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  tabBtnActive: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primaryAccent,
  },
  tabBtnText: { fontSize: FONT_SIZE.sm, fontWeight: '700', color: COLORS.textMuted },
  tabBtnTextActive: { color: COLORS.primary },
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
  chipActive: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primaryAccent,
  },
  chipText: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textSecondary },
  chipTextActive: { color: COLORS.primary },
  listContent: { padding: SPACING.lg, gap: SPACING.md, paddingBottom: 32 },
  itemCard: { padding: SPACING.md, gap: 8 },
  itemTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  itemTopLeft: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  itemId: { fontSize: FONT_SIZE.xs, fontWeight: '800', color: COLORS.textSecondary },
  itemTitle: { fontSize: FONT_SIZE.md, fontWeight: '700', color: COLORS.textPrimary },
  itemDate: { fontSize: FONT_SIZE.xs, color: COLORS.textMuted },
  rejectNoteBox: {
    padding: SPACING.sm,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.dangerBg,
    borderWidth: 1,
    borderColor: COLORS.dangerBorder,
  },
  rejectNoteText: { fontSize: FONT_SIZE.xs, color: COLORS.danger, fontWeight: '600' },
  cardActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  miniBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
  },
  miniBtnApprove: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  miniBtnReject: {
    backgroundColor: COLORS.dangerBg,
    borderColor: COLORS.dangerBorder,
  },
  miniBtnEmail: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primaryBorder,
  },
  miniBtnText: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textPrimary },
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
    gap: SPACING.sm,
    maxHeight: '85%',
  },
  modalTitle: { fontSize: FONT_SIZE.lg, fontWeight: '800', color: COLORS.textPrimary },
  modalSub: { fontSize: FONT_SIZE.xs, color: COLORS.textMuted },
  modalBodyScroll: {
    maxHeight: 280,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    marginVertical: 4,
  },
  modalContentText: { fontSize: FONT_SIZE.sm, color: COLORS.textPrimary, lineHeight: 21 },
  modalLabel: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textSecondary, marginTop: 4 },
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
  modalTextarea: { minHeight: 96 },
  modalFooter: { flexDirection: 'row', gap: SPACING.sm, marginTop: SPACING.sm },
});
