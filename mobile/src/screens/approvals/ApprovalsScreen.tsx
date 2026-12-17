// src/screens/approvals/ApprovalsScreen.tsx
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
import { useFocusEffect } from '@react-navigation/native';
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
import { formatCompactVND, formatVND } from '../../utils/format';

type MainTab = 'requests' | 'email-logs';
type StatusFilter = 'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED';
type EmailFilter = 'ALL' | 'SENT' | 'PENDING' | 'FAILED';

const getTypeLabel = (type: string): string => {
  switch (type) {
    case 'DEBT_REMINDER':
      return 'Nhắc nợ';
    case 'PURCHASE_INVOICE':
      return 'HĐ mua';
    case 'CONTRACT':
      return 'Hợp đồng';
    case 'TAX_DECLARATION':
      return 'Thuế GTGT';
    default:
      return type;
  }
};

const getStatusBadge = (status: string): { label: string; tone: BadgeTone } => {
  switch (status) {
    case 'APPROVED':
      return { label: 'Đã duyệt', tone: 'success' };
    case 'REJECTED':
      return { label: 'Từ chối', tone: 'danger' };
    default:
      return { label: 'Chờ duyệt', tone: 'warning' };
  }
};

const getEmailBadge = (status?: string): { label: string; tone: BadgeTone } => {
  switch (status) {
    case 'SENT':
      return { label: 'Đã gửi', tone: 'success' };
    case 'FAILED':
      return { label: 'Lỗi gửi', tone: 'danger' };
    default:
      return { label: 'Chờ gửi', tone: 'warning' };
  }
};

/** Rút gọn tên pháp nhân dài cho vừa màn hình di động */
const shortenCompanyName = (raw: string): string => {
  return raw
    .replace(/Công ty TNHH Một thành viên/gi, 'Cty TNHH MTV')
    .replace(/Công ty TNHH Thương mại Dịch vụ/gi, 'Cty TNHH TM DV')
    .replace(/Công ty TNHH Thương mại/gi, 'Cty TNHH TM')
    .replace(/Công ty TNHH/gi, 'Cty TNHH')
    .replace(/Công ty Cổ phần/gi, 'Cty CP')
    .trim();
};

/**
 * Tách và rút gọn tiêu đề dài từ Backend (ví dụ:
 * "AI soạn email nhắc nợ hóa đơn HD-BAN-2026-001 (Công ty TNHH Thương mại Hoàng Gia)"
 * -> headline: "Nhắc nợ HD-BAN-2026-001", subline: "Cty TNHH TM Hoàng Gia")
 */
const parseCompactApprovalTitle = (
  rawTitle?: string | null,
  approvalType?: string
): { headline: string; subline: string } => {
  if (!rawTitle) return { headline: 'Yêu cầu phê duyệt', subline: '' };

  let text = rawTitle.trim();
  let subline = '';

  // Bỏ hậu tố "(Mẫu 01/GTGT)" dư thừa trên tờ khai
  text = text.replace(/\s*\(Mẫu\s*01\/GTGT\)/gi, '');

  // Tách tên khách hàng / đối tác trong ngoặc đơn cuối chuỗi thành dòng phụ gọn gàng
  const trailingParen = text.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
  if (trailingParen && trailingParen[1] && trailingParen[2]) {
    text = trailingParen[1].trim();
    subline = shortenCompanyName(trailingParen[2]);
  }

  // Rút gọn các cụm từ mở đầu dài dòng
  text = text
    .replace(/^AI\s+soạn\s+(?:email|thư)\s+nhắc\s+nợ\s+hóa\s+đơn\s+/i, 'Nhắc nợ ')
    .replace(/^AI\s+soạn\s+(?:email|thư)\s+nhắc\s+nợ\s+/i, 'Nhắc nợ ')
    .replace(/^(?:Email|Thư)\s+nhắc\s+nợ\s+hóa\s+đơn\s+/i, 'Nhắc nợ ')
    .replace(/^Bản\s+nháp\s+Tờ\s+khai\s+thuế\s+GTGT\s+/i, 'Tờ khai GTGT ')
    .replace(/^Tờ\s+khai\s+thuế\s+GTGT\s+/i, 'Tờ khai GTGT ')
    .replace(/^Yêu\s+cầu\s+phê\s+duyệt\s+/i, '')
    .replace(/^Phê\s+duyệt\s+/i, '');

  text = shortenCompanyName(text);

  // Nếu badge loại đã là "Nhắc nợ" và có mã hóa đơn rõ ràng thì vẫn giữ ngắn gọn 1 dòng
  if (!text && approvalType === 'DEBT_REMINDER') {
    text = 'Nhắc thanh toán công nợ';
  }

  return { headline: text, subline };
};

/** Rút gọn tiêu đề Email trong Nhật ký Email */
const compactEmailSubject = (raw?: string | null): string => {
  if (!raw) return '(Không tiêu đề)';
  return shortenCompanyName(
    raw
      .replace(/^\[Nhắc thanh toán\]\s*/i, '')
      .replace(/^AI\s+soạn\s+(?:email|thư)\s+nhắc\s+nợ\s+hóa\s+đơn\s+/i, 'Nhắc nợ ')
      .replace(/Hóa đơn quá hạn\s+/i, 'Quá hạn ')
      .trim()
  );
};

/** Tóm tắt 1 dòng nhanh trên thẻ (nếu là Tờ khai thuế thì hiện số tiền thuế rút gọn) */
const getCardQuickMeta = (item: ApprovalRequestItem): string => {
  if (item.approvalType === 'TAX_DECLARATION' && item.content?.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(item.content) as {
        indicators?: {
          item40_taxPayable?: number;
          item43_taxCarriedForward?: number;
        };
      };
      const pay = Number(parsed.indicators?.item40_taxPayable || 0);
      const carry = Number(parsed.indicators?.item43_taxCarriedForward || 0);
      return pay > 0
        ? `Phải nộp [40]: ${formatCompactVND(pay)}`
        : `Khấu trừ [43]: ${formatCompactVND(carry)}`;
    } catch {
      return '';
    }
  }
  const recipient = item.emailLogs?.[0]?.recipient;
  if (recipient) return `Gửi tới: ${recipient}`;
  return '';
};

/** Định dạng nội dung phê duyệt gọn gàng, hỗ trợ thu gọn phần chân chữ ký dài của Email */
const formatApprovalDetail = (
  item: ApprovalRequestItem | null,
  expanded = true
): { text: string; canToggle: boolean } => {
  if (!item?.content) return { text: 'Không có nội dung đính kèm.', canToggle: false };
  const trimmed = item.content.trim().replace(/\n{3,}/g, '\n\n');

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
      return {
        canToggle: false,
        text: [
          `Kỳ thuế: ${parsed.periodName || '—'}`,
          `Đơn vị: ${shortenCompanyName(parsed.company?.name || '—')} (${parsed.company?.taxCode || '—'})`,
          `• Khấu trừ kỳ này [25]: ${formatVND(parsed.indicators?.item25_deductibleInputTax)}`,
          `• Thuế đầu ra [35]: ${formatVND(parsed.indicators?.item35_totalOutputTax)}`,
          `• Còn phải nộp [40]: ${formatVND(parsed.indicators?.item40_taxPayable)}`,
          `• Chuyển kỳ sau [43]: ${formatVND(parsed.indicators?.item43_taxCarriedForward)}`,
        ].join('\n'),
      };
    } catch {
      return { text: trimmed, canToggle: false };
    }
  }

  // Rút gọn phần lời chúc & chữ ký dài cuối email khi xem nhanh trên điện thoại
  const footerMarkers = [
    '\nMọi thắc mắc xin vui lòng liên hệ',
    '\nKính chúc Quý khách',
    '\nTrân trọng,',
  ];
  let cutIndex = -1;
  for (const marker of footerMarkers) {
    const idx = trimmed.indexOf(marker);
    if (idx > 80 && (cutIndex === -1 || idx < cutIndex)) {
      cutIndex = idx;
    }
  }

  if (cutIndex !== -1) {
    return {
      canToggle: true,
      text: expanded ? trimmed : `${trimmed.slice(0, cutIndex).trim()}...`,
    };
  }

  if (trimmed.length > 360) {
    return {
      canToggle: true,
      text: expanded ? trimmed : `${trimmed.slice(0, 340).trim()}...`,
    };
  }

  return { text: trimmed, canToggle: false };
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
  const [detailExpanded, setDetailExpanded] = useState<boolean>(false);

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
    const parsed = parseCompactApprovalTitle(item.title, item.approvalType);
    Alert.alert(
      'Duyệt yêu cầu?',
      `#${item.id} • ${parsed.headline}${parsed.subline ? `\n${parsed.subline}` : ''}`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Duyệt',
          onPress: async () => {
            setProcessingId(item.id);
            try {
              const res = await approveRequest(item.id);
              if (res.success) {
                Alert.alert('Thành công', `Đã duyệt yêu cầu #${item.id}!`);
                await loadApprovals(true);
              } else {
                Alert.alert('Lỗi', res.message || 'Không thể phê duyệt.');
              }
            } finally {
              setProcessingId(null);
            }
          },
        },
      ]
    );
  };

  const handleOpenEdit = (item: ApprovalRequestItem) => {
    setEditTarget(item);
    setEditTitle(item.title || '');
    setEditContent(item.content || '');
  };

  const handleSubmitEdit = async () => {
    if (!editTarget) return;
    if (!editTitle.trim()) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập tiêu đề.');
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
        Alert.alert('Thành công', `Đã lưu bản nháp #${editTarget.id}!`);
        await loadApprovals(true);
      } else {
        Alert.alert('Lỗi', res.message || 'Không thể cập nhật.');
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
        Alert.alert('Lỗi', res.message || 'Không thể từ chối.');
      }
    } finally {
      setIsRejecting(false);
    }
  };

  const handleOpenSendEmail = (item: ApprovalRequestItem) => {
    const parsed = parseCompactApprovalTitle(item.title, item.approvalType);
    setEmailTarget(item);
    setEmailRecipient(item.emailLogs?.[0]?.recipient || '');
    setEmailSubject(parsed.headline);
    setEmailBody(formatApprovalDetail(item, true).text);
  };

  const handleSubmitSendEmail = async () => {
    if (!emailTarget) return;
    if (!emailRecipient.trim()) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập email người nhận.');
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
        Alert.alert('Thành công', res.message || 'Đã gửi email thành công!');
        await loadEmailLogs(true);
      } else {
        Alert.alert('Lỗi', res.message || 'Gửi email thất bại.');
      }
    } finally {
      setIsSendingEmail(false);
    }
  };

  const detailParsed = detailTarget
    ? parseCompactApprovalTitle(detailTarget.title, detailTarget.approvalType)
    : null;
  const detailContent = formatApprovalDetail(detailTarget, detailExpanded);
  const rejectParsed = rejectTarget
    ? parseCompactApprovalTitle(rejectTarget.title, rejectTarget.approvalType)
    : null;

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Phê duyệt"
        subtitle={pendingCount > 0 ? `${pendingCount} chờ duyệt` : 'Đã xử lý hết'}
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
            size={15}
            color={mainTab === 'requests' ? COLORS.primary : COLORS.textMuted}
          />
          <Text
            numberOfLines={1}
            style={[styles.tabBtnText, mainTab === 'requests' && styles.tabBtnTextActive]}
          >
            Yêu cầu ({pendingCount})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => setMainTab('email-logs')}
          style={[styles.tabBtn, mainTab === 'email-logs' && styles.tabBtnActive]}
        >
          <Ionicons
            name="mail-outline"
            size={15}
            color={mainTab === 'email-logs' ? COLORS.primary : COLORS.textMuted}
          />
          <Text
            numberOfLines={1}
            style={[styles.tabBtnText, mainTab === 'email-logs' && styles.tabBtnTextActive]}
          >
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
                placeholder="Tìm mã HĐ, khách hàng..."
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
                <AppCard key={`sk-${idx}`} style={{ gap: 8 }}>
                  <SkeletonBox width="45%" height={14} />
                  <SkeletonBox width="75%" height={16} />
                  <SkeletonBox width="60%" height={30} />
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
                  title="Không có yêu cầu phê duyệt"
                  description="Kéo xuống để làm mới dữ liệu."
                />
              }
              renderItem={({ item }) => {
                const st = getStatusBadge(item.status);
                const isPending = item.status === 'PENDING';
                const isApproved = item.status === 'APPROVED';
                const parsed = parseCompactApprovalTitle(item.title, item.approvalType);
                const quickMeta = getCardQuickMeta(item);
                const dateStamp = item.reviewedAt || item.createdAt;

                return (
                  <AppCard style={styles.itemCard}>
                    <View style={styles.itemTop}>
                      <View style={styles.itemTopLeft}>
                        <Text style={styles.itemId}>#{item.id}</Text>
                        <StatusBadge label={getTypeLabel(item.approvalType)} tone="info" />
                        {Boolean(dateStamp) && (
                          <Text style={styles.inlineDate}>{formatVnDate(dateStamp)}</Text>
                        )}
                      </View>
                      <StatusBadge label={st.label} tone={st.tone} />
                    </View>

                    <Text style={styles.itemTitle} numberOfLines={1}>
                      {parsed.headline}
                    </Text>

                    {Boolean(parsed.subline || quickMeta) && (
                      <Text style={styles.itemSub} numberOfLines={1}>
                        {[parsed.subline, quickMeta].filter(Boolean).join(' • ')}
                      </Text>
                    )}

                    {Boolean(item.rejectionReason) && (
                      <View style={styles.rejectNoteBox}>
                        <Text style={styles.rejectNoteText} numberOfLines={2}>
                          Từ chối: {item.rejectionReason}
                        </Text>
                      </View>
                    )}

                    <View style={styles.cardActions}>
                      <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => {
                          setDetailExpanded(false);
                          setDetailTarget(item);
                        }}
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
                            <Ionicons
                              name="checkmark-circle-outline"
                              size={14}
                              color={COLORS.textInverse}
                            />
                            <Text style={styles.miniBtnTextLight}>
                              {processingId === item.id ? '...' : 'Duyệt'}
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
                            <Text style={[styles.miniBtnText, { color: COLORS.danger }]}>
                              Từ chối
                            </Text>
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
                          <Text style={[styles.miniBtnText, { color: COLORS.primary }]}>
                            Gửi mail
                          </Text>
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
                  { key: 'PENDING', label: 'Chờ gửi' },
                  { key: 'FAILED', label: 'Lỗi gửi' },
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
                  title="Chưa có nhật ký Email"
                  description="Email gửi từ hồ sơ đã duyệt sẽ lưu tại đây."
                />
              }
              renderItem={({ item }) => {
                const st = getEmailBadge(item.sendStatus);
                const timeStamp = item.sentAt || item.createdAt;
                return (
                  <TouchableOpacity activeOpacity={0.82} onPress={() => setSelectedLog(item)}>
                    <AppCard style={styles.itemCard}>
                      <View style={styles.itemTop}>
                        <Text style={styles.itemRecipient} numberOfLines={1}>
                          #{item.id} • {item.recipient || 'Chưa có email'}
                        </Text>
                        <StatusBadge label={st.label} tone={st.tone} />
                      </View>
                      <Text style={styles.itemTitle} numberOfLines={1}>
                        {compactEmailSubject(item.subject)}
                      </Text>
                      {Boolean(timeStamp) && (
                        <Text style={styles.itemSub}>{formatVnDateTime(timeStamp)}</Text>
                      )}
                    </AppCard>
                  </TouchableOpacity>
                );
              }}
            />
          )}
        </>
      )}

      {/* Modal Xem chi tiết yêu cầu (tiêu đề gọn + tự thu gọn phần chữ ký dài) */}
      <AppModal
        visible={Boolean(detailTarget)}
        title={
          detailTarget && detailParsed
            ? `#${detailTarget.id} • ${detailParsed.headline}`
            : 'Chi tiết'
        }
        subtitle={detailParsed?.subline || undefined}
        boxed
        onClose={() => setDetailTarget(null)}
        footer={
          <AppButton
            title="Đóng"
            variant="secondary"
            fullWidth
            onPress={() => setDetailTarget(null)}
          />
        }
      >
        <Text style={styles.modalContentText}>{detailContent.text}</Text>
        {detailContent.canToggle && (
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => setDetailExpanded((prev) => !prev)}
            style={styles.expandToggle}
          >
            <Text style={styles.expandToggleText}>
              {detailExpanded ? 'Thu gọn nội dung' : 'Xem toàn bộ nội dung'}
            </Text>
            <Ionicons
              name={detailExpanded ? 'chevron-up' : 'chevron-down'}
              size={14}
              color={COLORS.primary}
            />
          </TouchableOpacity>
        )}
      </AppModal>

      {/* Modal Sửa bản nháp */}
      <AppModal
        visible={Boolean(editTarget)}
        title={`Sửa yêu cầu #${editTarget?.id ?? ''}`}
        onClose={() => setEditTarget(null)}
        footer={
          <View style={styles.modalFooter}>
            <AppButton
              title="Hủy"
              variant="secondary"
              onPress={() => setEditTarget(null)}
              style={styles.flex}
            />
            <AppButton
              title="Lưu"
              isLoading={isSavingEdit}
              onPress={() => void handleSubmitEdit()}
              style={styles.flex}
            />
          </View>
        }
      >
        <Text style={styles.modalLabel}>Tiêu đề *</Text>
        <TextInput
          value={editTitle}
          onChangeText={setEditTitle}
          style={styles.modalInput}
          placeholder="Nhập tiêu đề..."
        />
        <Text style={styles.modalLabel}>Nội dung</Text>
        <TextInput
          value={editContent}
          onChangeText={setEditContent}
          multiline
          numberOfLines={6}
          textAlignVertical="top"
          style={[styles.modalInput, styles.modalTextarea]}
          placeholder="Nhập nội dung..."
        />
      </AppModal>

      {/* Modal Nhập lý do từ chối */}
      <AppModal
        visible={Boolean(rejectTarget)}
        title={`Từ chối #${rejectTarget?.id ?? ''}`}
        subtitle={rejectParsed ? `${rejectParsed.headline} ${rejectParsed.subline}`.trim() : undefined}
        onClose={() => setRejectTarget(null)}
        footer={
          <View style={styles.modalFooter}>
            <AppButton
              title="Hủy"
              variant="secondary"
              onPress={() => setRejectTarget(null)}
              style={styles.flex}
            />
            <AppButton
              title="Từ chối"
              variant="danger"
              isLoading={isRejecting}
              onPress={() => void handleSubmitReject()}
              style={styles.flex}
            />
          </View>
        }
      >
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
      </AppModal>

      {/* Modal Gửi Email */}
      <AppModal
        visible={Boolean(emailTarget)}
        title={`Gửi mail #${emailTarget?.id ?? ''}`}
        onClose={() => setEmailTarget(null)}
        footer={
          <View style={styles.modalFooter}>
            <AppButton
              title="Hủy"
              variant="secondary"
              onPress={() => setEmailTarget(null)}
              style={styles.flex}
            />
            <AppButton
              title="Gửi ngay"
              isLoading={isSendingEmail}
              onPress={() => void handleSubmitSendEmail()}
              style={styles.flex}
            />
          </View>
        }
      >
        <Text style={styles.modalLabel}>Người nhận *</Text>
        <TextInput
          value={emailRecipient}
          onChangeText={setEmailRecipient}
          keyboardType="email-address"
          autoCapitalize="none"
          placeholder="khachhang@doanhnghiep.vn"
          placeholderTextColor={COLORS.textMuted}
          style={styles.modalInput}
        />
        <Text style={styles.modalLabel}>Tiêu đề</Text>
        <TextInput
          value={emailSubject}
          onChangeText={setEmailSubject}
          style={styles.modalInput}
        />
        <Text style={styles.modalLabel}>Nội dung</Text>
        <TextInput
          value={emailBody}
          onChangeText={setEmailBody}
          multiline
          numberOfLines={5}
          textAlignVertical="top"
          style={[styles.modalInput, styles.modalTextarea]}
        />
      </AppModal>

      {/* Modal Xem nội dung Email Log */}
      <AppModal
        visible={Boolean(selectedLog)}
        title={compactEmailSubject(selectedLog?.subject)}
        subtitle={` Tới: ${selectedLog?.recipient || '—'}`.trim()}
        boxed
        onClose={() => setSelectedLog(null)}
        footer={
          <AppButton
            title="Đóng"
            variant="secondary"
            fullWidth
            onPress={() => setSelectedLog(null)}
          />
        }
      >
        <Text style={styles.modalContentText}>
          {(selectedLog?.content || 'Không có nội dung.').trim().replace(/\n{3,}/g, '\n\n')}
        </Text>
      </AppModal>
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
    paddingHorizontal: 6,
    paddingVertical: 8,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  tabBtnActive: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primaryAccent,
  },
  tabBtnText: { flexShrink: 1, fontSize: FONT_SIZE.sm, fontWeight: '700', color: COLORS.textMuted },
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
    minHeight: 38,
    paddingHorizontal: SPACING.md,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
  },
  searchInput: { flex: 1, fontSize: FONT_SIZE.sm, color: COLORS.textPrimary, paddingVertical: 5 },
  chipsRow: { flexDirection: 'row', gap: SPACING.sm },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 5,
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
  listContent: { padding: SPACING.lg, gap: SPACING.sm, paddingBottom: 32 },
  itemCard: { padding: SPACING.md, gap: 6 },
  itemTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  itemTopLeft: { flex: 1, flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  itemId: { fontSize: FONT_SIZE.xs, fontWeight: '800', color: COLORS.textSecondary },
  inlineDate: { fontSize: 11, color: COLORS.textMuted },
  itemRecipient: {
    flex: 1,
    flexShrink: 1,
    fontSize: FONT_SIZE.xs,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  itemTitle: { fontSize: FONT_SIZE.md, fontWeight: '700', color: COLORS.textPrimary },
  itemSub: { fontSize: FONT_SIZE.xs, color: COLORS.textMuted },
  rejectNoteBox: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.dangerBg,
    borderWidth: 1,
    borderColor: COLORS.dangerBorder,
  },
  rejectNoteText: { fontSize: FONT_SIZE.xs, color: COLORS.danger, fontWeight: '600' },
  cardActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  miniBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 6,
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
  modalContentText: { fontSize: FONT_SIZE.sm, color: COLORS.textPrimary, lineHeight: 20 },
  expandToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  expandToggleText: {
    fontSize: FONT_SIZE.xs,
    fontWeight: '700',
    color: COLORS.primary,
  },
  modalLabel: {
    fontSize: FONT_SIZE.xs,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  modalInput: {
    minHeight: 40,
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
  modalFooter: { flexDirection: 'row', gap: SPACING.sm },
});
