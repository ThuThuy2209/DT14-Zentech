// src/screens/emails/EmailsScreen.tsx
import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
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
import {
  getApprovalEmailLogs,
  type ApprovalEmailLogItem,
} from '../../services/approvalService';
import {
  connectEmailAccount,
  deleteEmailAccount,
  disconnectEmailAccount,
  getEmailAccounts,
  getEmailMessageDetail,
  getEmailMessages,
  importAttachmentAsInvoice,
  saveAttachmentAsDocument,
  syncEmailAccount,
  testEmailConnection,
  updateEmailMessageCategory,
  type EmailAccountItem,
  type EmailCategoryType,
  type EmailMessageDetail,
  type EmailMessageItem,
  type EmailProviderType,
} from '../../services/emailService';
import { COLORS } from '../../theme/colors';
import { FONT_SIZE, RADIUS, SPACING } from '../../theme/tokens';
import { formatVnDateTime } from '../../utils/dateVn';
import { formatVND } from '../../utils/format';

type MainTab = 'inbox' | 'sent-logs';
type CategoryFilter = 'ALL' | EmailCategoryType;
type EmailLogFilter = 'ALL' | 'SENT' | 'PENDING' | 'FAILED';

const getEmailLogBadge = (status?: string): { label: string; tone: BadgeTone } => {
  switch (status) {
    case 'SENT':
      return { label: 'Đã gửi', tone: 'success' };
    case 'FAILED':
      return { label: 'Lỗi gửi', tone: 'danger' };
    default:
      return { label: 'Chờ gửi', tone: 'warning' };
  }
};

const CATEGORY_TABS: { key: CategoryFilter; label: string }[] = [
  { key: 'ALL', label: 'Tất cả' },
  { key: 'INVOICE', label: 'Hóa đơn' },
  { key: 'CUSTOMER', label: 'Khách hàng' },
  { key: 'CONTRACT', label: 'Hợp đồng' },
  { key: 'OTHER', label: 'Khác' },
];

const CATEGORY_META: Record<string, { label: string; tone: BadgeTone }> = {
  INVOICE: { label: 'Hóa đơn', tone: 'success' },
  CUSTOMER: { label: 'Khách hàng', tone: 'info' },
  CONTRACT: { label: 'Hợp đồng', tone: 'warning' },
  OTHER: { label: 'Khác', tone: 'neutral' },
};

const ACCOUNT_CONN_META: Record<string, { label: string; tone: BadgeTone }> = {
  CONNECTED: { label: 'Đã kết nối', tone: 'success' },
  ERROR: { label: 'Lỗi IMAP', tone: 'danger' },
  DISCONNECTED: { label: 'Đã ngắt', tone: 'neutral' },
};

const OCR_EXTS = new Set(['.pdf', '.png', '.jpg', '.jpeg']);

const isOcrSupported = (fileName: string): boolean => {
  const idx = fileName.lastIndexOf('.');
  if (idx < 0) return false;
  return OCR_EXTS.has(fileName.slice(idx).toLowerCase());
};

const formatFileBytes = (bytes?: number | null): string => {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

export const EmailsScreen: React.FC = () => {
  const navigation = useNavigation();

  const [mainTab, setMainTab] = useState<MainTab>('inbox');
  const [accounts, setAccounts] = useState<EmailAccountItem[]>([]);
  const [messages, setMessages] = useState<EmailMessageItem[]>([]);
  const [totalMessages, setTotalMessages] = useState<number>(0);

  // Nhật ký gửi Email (chuyển từ Phê duyệt sang)
  const [emailLogs, setEmailLogs] = useState<ApprovalEmailLogItem[]>([]);
  const [totalEmailLogs, setTotalEmailLogs] = useState<number>(0);
  const [emailLogFilter, setEmailLogFilter] = useState<EmailLogFilter>('ALL');
  const [logSearch, setLogSearch] = useState<string>('');
  const [isLoadingLogs, setIsLoadingLogs] = useState<boolean>(false);
  const [selectedLog, setSelectedLog] = useState<ApprovalEmailLogItem | null>(null);

  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('ALL');
  const [search, setSearch] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);

  // Account actions
  const [testingAccountId, setTestingAccountId] = useState<number | null>(null);
  const [syncingAccountId, setSyncingAccountId] = useState<number | null>(null);
  const [accountModalOpen, setAccountModalOpen] = useState<boolean>(false);
  const [editingAccount, setEditingAccount] = useState<EmailAccountItem | null>(null);
  const [isSavingAccount, setIsSavingAccount] = useState<boolean>(false);
  const [formEmail, setFormEmail] = useState<string>('');
  const [formProvider, setFormProvider] = useState<EmailProviderType>('GMAIL');
  const [formPassword, setFormPassword] = useState<string>('');
  const [formHost, setFormHost] = useState<string>('imap.gmail.com');
  const [formPort, setFormPort] = useState<string>('993');
  const [formSecure, setFormSecure] = useState<boolean>(true);

  // Message detail modal
  const [detailModalOpen, setDetailModalOpen] = useState<boolean>(false);
  const [isLoadingDetail, setIsLoadingDetail] = useState<boolean>(false);
  const [detailMessage, setDetailMessage] = useState<EmailMessageDetail | null>(null);
  const [updatingCategory, setUpdatingCategory] = useState<boolean>(false);
  const [savingAttId, setSavingAttId] = useState<number | null>(null);
  const [importingAttId, setImportingAttId] = useState<number | null>(null);

  const loadData = useCallback(
    async (isPull = false) => {
      if (!isPull) setIsLoading(true);
      try {
        const [accRes, msgRes] = await Promise.all([
          getEmailAccounts(),
          getEmailMessages({
            page: 1,
            limit: 30,
            category: categoryFilter === 'ALL' ? undefined : categoryFilter,
            search: search.trim() || undefined,
          }),
        ]);
        if (accRes.success && Array.isArray(accRes.data)) {
          setAccounts(accRes.data);
        }
        if (msgRes.success && msgRes.data) {
          setMessages(msgRes.data.items || []);
          setTotalMessages(msgRes.data.total || 0);
        }
      } finally {
        setIsLoading(false);
        setRefreshing(false);
      }
    },
    [categoryFilter, search]
  );

  const loadEmailLogs = useCallback(
    async (isPull = false) => {
      if (!isPull) setIsLoadingLogs(true);
      try {
        const res = await getApprovalEmailLogs({
          page: 1,
          limit: 50,
          sendStatus: emailLogFilter === 'ALL' ? undefined : emailLogFilter,
          search: logSearch.trim() || undefined,
        });
        if (res.success && res.data) {
          setEmailLogs(res.data.items || []);
          setTotalEmailLogs(res.data.total || res.data.items?.length || 0);
        }
      } finally {
        setIsLoadingLogs(false);
        setRefreshing(false);
      }
    },
    [emailLogFilter, logSearch]
  );

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    void loadEmailLogs();
  }, [loadEmailLogs]);

  const openConnectModal = (acc?: EmailAccountItem) => {
    if (acc) {
      const prov =
        acc.provider === 'OUTLOOK' || acc.provider === 'CUSTOM' ? acc.provider : 'GMAIL';
      setEditingAccount(acc);
      setFormEmail(acc.emailAddress);
      setFormProvider(prov);
      setFormPassword('');
      setFormHost(
        prov === 'GMAIL'
          ? 'imap.gmail.com'
          : prov === 'OUTLOOK'
            ? 'outlook.office365.com'
            : ''
      );
      setFormPort('993');
      setFormSecure(true);
    } else {
      setEditingAccount(null);
      setFormEmail('');
      setFormProvider('GMAIL');
      setFormPassword('');
      setFormHost('imap.gmail.com');
      setFormPort('993');
      setFormSecure(true);
    }
    setAccountModalOpen(true);
  };

  const handleSaveAccount = async () => {
    if (formProvider === 'CUSTOM' && !formHost.trim()) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập máy chủ IMAP (Host).');
      return;
    }

    setIsSavingAccount(true);
    try {
      const res = await connectEmailAccount({
        emailAddress: formEmail.trim() || undefined,
        provider: formProvider,
        password: formPassword.trim() || undefined,
        imapHost: formProvider === 'CUSTOM' ? formHost.trim() || undefined : undefined,
        imapPort:
          formProvider === 'CUSTOM' && formPort ? Number(formPort) || 993 : undefined,
        imapSecure: formProvider === 'CUSTOM' ? formSecure : undefined,
      });

      if (res.success && res.data) {
        Alert.alert(
          res.data.connected ? 'Kết nối thành công' : 'Đã lưu cấu hình',
          res.message || 'Cập nhật tài khoản hộp thư hoàn tất.'
        );
        setAccountModalOpen(false);
        await loadData();
      } else {
        Alert.alert('Lỗi', res.message || 'Không thể kết nối hộp thư.');
      }
    } finally {
      setIsSavingAccount(false);
    }
  };

  const handleTestAccount = async (acc: EmailAccountItem) => {
    setTestingAccountId(acc.id);
    try {
      const res = await testEmailConnection(acc.id);
      if (res.success) {
        const stats = res.data?.mailboxStats;
        Alert.alert(
          'Kết nối ổn định',
          stats
            ? `${acc.emailAddress}: ${stats.totalMessages} thư (${stats.unseenMessages} chưa đọc).`
            : res.message || 'Kết nối IMAP hoạt động bình thường.'
        );
      } else {
        Alert.alert('Lỗi kết nối', res.message || 'Không thể kiểm tra kết nối IMAP.');
      }
      await loadData();
    } finally {
      setTestingAccountId(null);
    }
  };

  const handleSyncAccount = async (acc: EmailAccountItem) => {
    setSyncingAccountId(acc.id);
    try {
      const res = await syncEmailAccount(acc.id, { mailbox: 'INBOX', limit: 20 });
      if (res.success && res.data) {
        Alert.alert(
          'Đồng bộ hoàn tất',
          `Quét ${res.data.scannedCount} thư, thêm mới ${res.data.newlySyncedCount} thư từ ${res.data.emailAddress}.`
        );
        await loadData();
      } else {
        Alert.alert('Lỗi đồng bộ', res.message || 'Không thể đồng bộ hộp thư.');
      }
    } finally {
      setSyncingAccountId(null);
    }
  };

  const handleDisconnectAccount = (acc: EmailAccountItem) => {
    Alert.alert(
      'Ngắt kết nối hộp thư?',
      `Xóa mật khẩu đã lưu của ${acc.emailAddress}? Email đã đồng bộ vẫn được giữ lại.`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Ngắt kết nối',
          style: 'destructive',
          onPress: async () => {
            const res = await disconnectEmailAccount(acc.id);
            if (res.success) {
              Alert.alert('Hoàn tất', `Đã ngắt kết nối ${acc.emailAddress}.`);
              await loadData();
            } else {
              Alert.alert('Lỗi', res.message || 'Không thể ngắt kết nối.');
            }
          },
        },
      ]
    );
  };

  const handleDeleteAccount = (acc: EmailAccountItem) => {
    Alert.alert('Xóa tài khoản email?', `Xóa cấu hình ${acc.emailAddress}?`, [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: async () => {
          const res = await deleteEmailAccount(acc.id);
          if (res.success) {
            Alert.alert('Đã xóa', 'Đã xóa cấu hình hộp thư.');
            await loadData();
          } else {
            Alert.alert('Lỗi', res.message || 'Không thể xóa tài khoản.');
          }
        },
      },
    ]);
  };

  const handleOpenMessage = async (msg: EmailMessageItem) => {
    setDetailModalOpen(true);
    setDetailMessage(msg);
    setIsLoadingDetail(true);
    try {
      const res = await getEmailMessageDetail(msg.id);
      if (res.success && res.data) {
        setDetailMessage(res.data);
      }
    } finally {
      setIsLoadingDetail(false);
    }
  };

  const handleChangeCategory = async (category: EmailCategoryType) => {
    if (!detailMessage || detailMessage.category === category) return;
    setUpdatingCategory(true);
    try {
      const res = await updateEmailMessageCategory(detailMessage.id, category);
      if (res.success) {
        setDetailMessage((prev) => (prev ? { ...prev, category } : prev));
        setMessages((prev) =>
          prev.map((m) => (m.id === detailMessage.id ? { ...m, category } : m))
        );
      } else {
        Alert.alert('Lỗi', res.message || 'Không thể đổi phân loại email.');
      }
    } finally {
      setUpdatingCategory(false);
    }
  };

  const handleSaveDoc = async (attachmentId: number) => {
    setSavingAttId(attachmentId);
    try {
      const res = await saveAttachmentAsDocument(attachmentId);
      if (res.success) {
        Alert.alert('Đã lưu', 'Đã lưu tệp đính kèm vào Kho tài liệu!');
        if (detailMessage) {
          const d = await getEmailMessageDetail(detailMessage.id);
          if (d.success && d.data) setDetailMessage(d.data);
        }
      } else {
        Alert.alert('Lỗi', res.message || 'Không thể lưu tệp vào Kho tài liệu.');
      }
    } finally {
      setSavingAttId(null);
    }
  };

  const handleImportInvoice = (attachmentId: number) => {
    Alert.alert(
      'Đẩy tệp sang OCR Hóa đơn?',
      'Hệ thống sẽ trích xuất OCR tệp đính kèm này vào mục Hóa đơn mua vào.',
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Chạy OCR',
          onPress: async () => {
            setImportingAttId(attachmentId);
            try {
              const res = await importAttachmentAsInvoice(attachmentId);
              if (res.success) {
                const invNo = res.data?.invoice?.invoiceNumber;
                Alert.alert(
                  'Thành công',
                  invNo
                    ? `Đã tạo Hóa đơn mua vào #${invNo}!`
                    : 'Đã bóc tách và tạo Hóa đơn mua vào từ email!'
                );
                if (detailMessage) {
                  const d = await getEmailMessageDetail(detailMessage.id);
                  if (d.success && d.data) setDetailMessage(d.data);
                }
                await loadData(true);
              } else {
                Alert.alert('Lỗi OCR', res.message || 'Không thể bóc tách hóa đơn.');
              }
            } finally {
              setImportingAttId(null);
            }
          },
        },
      ]
    );
  };

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Hộp thư Email"
        subtitle={
          mainTab === 'inbox'
            ? `${totalMessages} email đã đồng bộ`
            : `${totalEmailLogs} lượt gửi email`
        }
        onPressBack={() => navigation.goBack()}
        rightSlot={
          mainTab === 'inbox' ? (
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => openConnectModal()}
              style={styles.headerAddBtn}
            >
              <Ionicons name="add" size={20} color={COLORS.textInverse} />
            </TouchableOpacity>
          ) : undefined
        }
      />

      {/* Tab Hộp thư đến / Nhật ký gửi Email */}
      <View style={styles.tabSwitch}>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => setMainTab('inbox')}
          style={[styles.tabBtn, mainTab === 'inbox' && styles.tabBtnActive]}
        >
          <Ionicons
            name="mail-outline"
            size={15}
            color={mainTab === 'inbox' ? COLORS.primary : COLORS.textMuted}
          />
          <Text
            numberOfLines={1}
            style={[styles.tabBtnText, mainTab === 'inbox' && styles.tabBtnTextActive]}
          >
            Hộp thư đến
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => setMainTab('sent-logs')}
          style={[styles.tabBtn, mainTab === 'sent-logs' && styles.tabBtnActive]}
        >
          <Ionicons
            name="send-outline"
            size={15}
            color={mainTab === 'sent-logs' ? COLORS.primary : COLORS.textMuted}
          />
          <Text
            numberOfLines={1}
            style={[styles.tabBtnText, mainTab === 'sent-logs' && styles.tabBtnTextActive]}
          >
            Nhật ký gửi ({totalEmailLogs})
          </Text>
        </TouchableOpacity>
      </View>

      {mainTab === 'inbox' ? (
      <FlatList
        data={isLoading ? [] : messages}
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
        ListHeaderComponent={
          <View style={styles.headerBlocks}>
            <AppCard style={styles.accountsCard}>
              <View style={styles.accSectionHead}>
                <Text style={styles.sectionTitle}>Tài khoản IMAP ({accounts.length})</Text>
                <TouchableOpacity onPress={() => openConnectModal()}>
                  <Text style={styles.linkText}>+ Kết nối</Text>
                </TouchableOpacity>
              </View>

              {isLoading && accounts.length === 0 ? (
                <SkeletonBox width="100%" height={56} />
              ) : accounts.length === 0 ? (
                <Text style={styles.mutedSmall}>
                  Chưa có hộp thư kết nối. Chạm “+ Kết nối” để cấu hình tài khoản dùng chung cho nhận (IMAP) &amp; gửi (SMTP).
                </Text>
              ) : (
                accounts.map((acc) => {
                  const conn = ACCOUNT_CONN_META[acc.connectionStatus] ?? ACCOUNT_CONN_META.DISCONNECTED;
                  const msgCount = acc._count?.messages ?? 0;
                  return (
                    <View key={acc.id} style={styles.accountBox}>
                      <View style={styles.accountTop}>
                        <View style={styles.flex1}>
                          <Text style={styles.accountEmail} numberOfLines={1}>
                            {acc.emailAddress}
                          </Text>
                          <Text style={styles.accountMeta}>
                            {acc.provider} • {msgCount} thư
                          </Text>
                        </View>
                        <StatusBadge label={conn.label} tone={conn.tone} />
                      </View>

                      <View style={styles.accBtnRow}>
                        <TouchableOpacity
                          disabled={!acc.hasCredentials || syncingAccountId === acc.id}
                          onPress={() => void handleSyncAccount(acc)}
                          style={[
                            styles.miniBtn,
                            styles.miniBtnPrimary,
                            (!acc.hasCredentials || syncingAccountId === acc.id) && { opacity: 0.45 },
                          ]}
                        >
                          <Ionicons name="sync" size={13} color={COLORS.primary} />
                          <Text style={styles.miniBtnPrimaryText}>
                            {syncingAccountId === acc.id ? 'Đang kéo...' : 'Đồng bộ'}
                          </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          disabled={!acc.hasCredentials || testingAccountId === acc.id}
                          onPress={() => void handleTestAccount(acc)}
                          style={[
                            styles.miniBtn,
                            (!acc.hasCredentials || testingAccountId === acc.id) && { opacity: 0.45 },
                          ]}
                        >
                          <Text style={styles.miniBtnText}>
                            {testingAccountId === acc.id ? 'Đang thử...' : 'Kiểm tra'}
                          </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          onPress={() => openConnectModal(acc)}
                          style={styles.miniBtn}
                        >
                          <Text style={styles.miniBtnText}>Cấu hình</Text>
                        </TouchableOpacity>

                        {acc.hasCredentials && (
                          <TouchableOpacity
                            onPress={() => handleDisconnectAccount(acc)}
                            style={[styles.miniBtn, styles.miniBtnWarn]}
                          >
                            <Text style={styles.miniBtnWarnText}>Ngắt</Text>
                          </TouchableOpacity>
                        )}

                        {msgCount === 0 && (
                          <TouchableOpacity
                            onPress={() => handleDeleteAccount(acc)}
                            style={[styles.miniBtn, styles.miniBtnDanger]}
                          >
                            <Text style={styles.miniBtnDangerText}>Xóa</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    </View>
                  );
                })
              )}
            </AppCard>

            <View style={styles.searchWrap}>
              <Ionicons name="search" size={16} color={COLORS.textMuted} />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Tìm người gửi, tiêu đề, nội dung..."
                placeholderTextColor={COLORS.textMuted}
                style={styles.searchInput}
              />
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterRow}
            >
              {CATEGORY_TABS.map((tab) => {
                const active = categoryFilter === tab.key;
                return (
                  <TouchableOpacity
                    key={tab.key}
                    onPress={() => setCategoryFilter(tab.key)}
                    style={[styles.filterChip, active && styles.filterChipActive]}
                  >
                    <Text style={[styles.filterText, active && styles.filterTextActive]}>
                      {tab.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        }
        renderItem={({ item }) => {
          const cat = CATEGORY_META[item.category] ?? CATEGORY_META.OTHER;
          const attCount = item.attachments?.length ?? 0;
          return (
            <TouchableOpacity activeOpacity={0.82} onPress={() => void handleOpenMessage(item)}>
              <AppCard style={styles.msgCard}>
                <View style={styles.msgTop}>
                  <Text style={styles.msgSender} numberOfLines={1}>
                    {item.sender}
                  </Text>
                  <Text style={styles.msgTime}>{formatVnDateTime(item.receivedAt)}</Text>
                </View>

                <Text style={styles.msgSubject} numberOfLines={1}>
                  {item.subject || '(Không có tiêu đề)'}
                </Text>
                <Text style={styles.msgSnippet} numberOfLines={2}>
                  {(item.body || '').replace(/\s+/g, ' ').trim() || 'Không có nội dung'}
                </Text>

                <View style={styles.msgBottom}>
                  <StatusBadge label={cat.label} tone={cat.tone} />
                  <View style={styles.msgFlags}>
                    {attCount > 0 && (
                      <View style={styles.attBadge}>
                        <Ionicons name="attach" size={12} color={COLORS.textSecondary} />
                        <Text style={styles.attBadgeText}>{attCount} tệp</Text>
                      </View>
                    )}
                    {(item._count?.purchaseInvoices ?? 0) > 0 && (
                      <StatusBadge label="Đã tạo HĐ" tone="success" />
                    )}
                  </View>
                </View>
              </AppCard>
            </TouchableOpacity>
          );
        }}
        ListEmptyComponent={
          isLoading ? (
            <View style={{ gap: 10 }}>
              <SkeletonBox width="100%" height={90} />
              <SkeletonBox width="100%" height={90} />
            </View>
          ) : (
            <EmptyState
              icon="mail-open-outline"
              title="Chưa có email nào"
              description="Hãy kết nối hộp thư IMAP và chạm “Đồng bộ” để tải thư về."
            />
          )
        }
      />
      ) : (
      <FlatList
        data={isLoadingLogs ? [] : emailLogs}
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
        ListHeaderComponent={
          <View style={styles.headerBlocks}>
            <View style={styles.searchWrap}>
              <Ionicons name="search-outline" size={16} color={COLORS.textMuted} />
              <TextInput
                value={logSearch}
                onChangeText={setLogSearch}
                placeholder="Tìm email người nhận, tiêu đề..."
                placeholderTextColor={COLORS.textMuted}
                style={styles.searchInput}
              />
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterRow}
            >
              {(
                [
                  { key: 'ALL', label: 'Tất cả' },
                  { key: 'SENT', label: 'Đã gửi' },
                  { key: 'PENDING', label: 'Chờ gửi' },
                  { key: 'FAILED', label: 'Lỗi gửi' },
                ] as { key: EmailLogFilter; label: string }[]
              ).map((tab) => {
                const active = emailLogFilter === tab.key;
                return (
                  <TouchableOpacity
                    key={tab.key}
                    onPress={() => setEmailLogFilter(tab.key)}
                    style={[styles.filterChip, active && styles.filterChipActive]}
                  >
                    <Text style={[styles.filterText, active && styles.filterTextActive]}>
                      {tab.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        }
        renderItem={({ item, index }) => {
          const st = getEmailLogBadge(item.sendStatus);
          const timeStamp = item.sentAt || item.createdAt;
          return (
            <TouchableOpacity activeOpacity={0.82} onPress={() => setSelectedLog(item)}>
              <AppCard style={styles.msgCard}>
                <View style={styles.msgTop}>
                  <Text style={styles.msgSender} numberOfLines={1}>
                    #{index + 1} • {item.recipient || 'Chưa có email'}
                  </Text>
                  <StatusBadge label={st.label} tone={st.tone} />
                </View>
                <Text style={styles.msgSubject} numberOfLines={1}>
                  {item.subject || '(Không có tiêu đề)'}
                </Text>
                {Boolean(timeStamp) && (
                  <Text style={styles.msgTime}>{formatVnDateTime(timeStamp)}</Text>
                )}
              </AppCard>
            </TouchableOpacity>
          );
        }}
        ListEmptyComponent={
          isLoadingLogs ? (
            <View style={{ gap: 10 }}>
              <SkeletonBox width="100%" height={78} />
              <SkeletonBox width="100%" height={78} />
            </View>
          ) : (
            <EmptyState
              icon="mail-open-outline"
              title="Chưa có nhật ký gửi email"
              description="Email gửi từ hồ sơ đã duyệt sẽ hiển thị tại đây."
            />
          )
        }
      />
      )}

      {/* Modal Kết nối / Cấu hình IMAP */}
      <AppModal
        visible={accountModalOpen}
        title={editingAccount ? 'Cấu hình hộp thư IMAP' : 'Kết nối hộp thư IMAP'}
        subtitle="Có thể bỏ trống Email/Mật khẩu để dùng mặc định từ máy chủ (.env)."
        onClose={() => setAccountModalOpen(false)}
        footer={
          <View style={styles.modalFooterRow}>
            <AppButton
              title="Hủy"
              variant="secondary"
              onPress={() => setAccountModalOpen(false)}
              style={styles.flex1}
            />
            <AppButton
              title={editingAccount ? 'Lưu & Kiểm tra' : 'Kết nối'}
              isLoading={isSavingAccount}
              onPress={() => void handleSaveAccount()}
              style={styles.flex1}
            />
          </View>
        }
      >
        <Text style={styles.fieldLabel}>Nhà cung cấp</Text>
        <View style={styles.providerRow}>
          {(['GMAIL', 'OUTLOOK', 'CUSTOM'] as EmailProviderType[]).map((p) => {
            const active = formProvider === p;
            return (
              <TouchableOpacity
                key={p}
                onPress={() => {
                  setFormProvider(p);
                  setFormHost(
                    p === 'GMAIL'
                      ? 'imap.gmail.com'
                      : p === 'OUTLOOK'
                        ? 'outlook.office365.com'
                        : formHost
                  );
                }}
                style={[styles.filterChip, active && styles.filterChipActive]}
              >
                <Text style={[styles.filterText, active && styles.filterTextActive]}>{p}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={styles.fieldLabel}>Địa chỉ Email</Text>
        <TextInput
          value={formEmail}
          onChangeText={setFormEmail}
          placeholder="ketoan@congty.vn (hoặc bỏ trống)"
          placeholderTextColor={COLORS.textMuted}
          autoCapitalize="none"
          keyboardType="email-address"
          style={styles.input}
        />

        <Text style={styles.fieldLabel}>Mật khẩu ứng dụng (App Password)</Text>
        <TextInput
          value={formPassword}
          onChangeText={setFormPassword}
          placeholder={editingAccount ? 'Để trống để giữ mật khẩu cũ' : 'App Password'}
          placeholderTextColor={COLORS.textMuted}
          secureTextEntry
          style={styles.input}
        />

        {formProvider === 'CUSTOM' && (
          <>
            <Text style={styles.fieldLabel}>Máy chủ IMAP (Host) *</Text>
            <TextInput
              value={formHost}
              onChangeText={setFormHost}
              placeholder="imap.domain.vn"
              placeholderTextColor={COLORS.textMuted}
              autoCapitalize="none"
              style={styles.input}
            />

            <Text style={styles.fieldLabel}>Cổng IMAP</Text>
            <TextInput
              value={formPort}
              onChangeText={setFormPort}
              keyboardType="numeric"
              style={styles.input}
            />

            <View style={styles.switchRow}>
              <Text style={styles.fieldLabel}>Dùng SSL/TLS (993)</Text>
              <Switch
                value={formSecure}
                onValueChange={setFormSecure}
                trackColor={{ false: COLORS.borderStrong, true: COLORS.primaryBorder }}
                thumbColor={formSecure ? COLORS.primary : COLORS.surface}
              />
            </View>
          </>
        )}
      </AppModal>

      {/* Modal Chi tiết Email & Xử lý tệp đính kèm */}
      <AppModal
        visible={detailModalOpen}
        title={detailMessage?.subject || '(Không có tiêu đề)'}
        subtitle={detailMessage ? `${detailMessage.sender} • ${formatVnDateTime(detailMessage.receivedAt)}` : ''}
        onClose={() => setDetailModalOpen(false)}
        footer={
          <AppButton
            title="Đóng"
            variant="secondary"
            fullWidth
            onPress={() => setDetailModalOpen(false)}
          />
        }
      >
        {isLoadingDetail && !detailMessage ? (
          <SkeletonBox width="100%" height={120} />
        ) : detailMessage ? (
          <View style={styles.detailBody}>
            <Text style={styles.fieldLabel}>Phân loại nghiệp vụ</Text>
            <View style={styles.providerRow}>
              {(['INVOICE', 'CUSTOMER', 'CONTRACT', 'OTHER'] as EmailCategoryType[]).map((cat) => {
                const active = detailMessage.category === cat;
                return (
                  <TouchableOpacity
                    key={cat}
                    disabled={updatingCategory}
                    onPress={() => void handleChangeCategory(cat)}
                    style={[styles.filterChip, active && styles.filterChipActive]}
                  >
                    <Text style={[styles.filterText, active && styles.filterTextActive]}>
                      {CATEGORY_META[cat]?.label || cat}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {(detailMessage.purchaseInvoices?.length ?? 0) > 0 && (
              <View style={styles.linkedBanner}>
                {detailMessage.purchaseInvoices!.map((inv) => (
                  <Text key={inv.id} style={styles.linkedText}>
                    • Đã tạo HĐ mua #{inv.invoiceNumber || inv.id} (
                    {formatVND(Number(inv.totalAmount) || 0)})
                  </Text>
                ))}
              </View>
            )}

            <Text style={styles.fieldLabel}>Nội dung email</Text>
            <View style={styles.emailBodyBox}>
              <Text style={styles.emailBodyText}>
                {detailMessage.body?.trim() || '(Email không có nội dung văn bản)'}
              </Text>
            </View>

            <Text style={styles.fieldLabel}>
              Tệp đính kèm ({detailMessage.attachments?.length ?? 0})
            </Text>
            {!detailMessage.attachments || detailMessage.attachments.length === 0 ? (
              <Text style={styles.mutedSmall}>Không có tệp đính kèm.</Text>
            ) : (
              detailMessage.attachments.map((att) => (
                <View key={att.id} style={styles.attCard}>
                  <Text style={styles.attName} numberOfLines={2}>
                    {att.fileName}
                  </Text>
                  <Text style={styles.attMeta}>
                    {att.fileType || 'Tệp'} • {formatFileBytes(att.fileSize)}
                  </Text>

                  <View style={styles.accBtnRow}>
                    <AppButton
                      title="Lưu tài liệu"
                      variant="secondary"
                      isLoading={savingAttId === att.id}
                      onPress={() => void handleSaveDoc(att.id)}
                      style={styles.flex1}
                    />
                    <AppButton
                      title="Đẩy OCR HĐ"
                      isLoading={importingAttId === att.id}
                      disabled={!isOcrSupported(att.fileName)}
                      onPress={() => handleImportInvoice(att.id)}
                      style={styles.flex1}
                    />
                  </View>
                </View>
              ))
            )}
          </View>
        ) : null}
      </AppModal>

      {/* Modal Xem nội dung Nhật ký gửi Email */}
      <AppModal
        visible={Boolean(selectedLog)}
        title={selectedLog?.subject || 'Nội dung Email đã gửi'}
        subtitle={selectedLog ? `Tới: ${selectedLog.recipient || '—'}` : undefined}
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
        <View style={styles.emailBodyBox}>
          <Text style={styles.emailBodyText}>
            {(selectedLog?.content || 'Không có nội dung.').trim().replace(/\n{3,}/g, '\n\n')}
          </Text>
        </View>
      </AppModal>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  flex1: { flex: 1 },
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
    borderColor: COLORS.primaryBorder,
    backgroundColor: COLORS.primarySoft,
  },
  tabBtnText: {
    fontSize: FONT_SIZE.xs,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  tabBtnTextActive: {
    color: COLORS.primary,
  },
  headerAddBtn: {
    width: 34,
    height: 34,
    borderRadius: RADIUS.md,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: { padding: SPACING.lg, gap: SPACING.md, paddingBottom: 36 },
  headerBlocks: { gap: SPACING.md, marginBottom: 4 },
  accountsCard: { gap: SPACING.sm },
  accSectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: { fontSize: FONT_SIZE.sm, fontWeight: '800', color: COLORS.textPrimary },
  linkText: { fontSize: FONT_SIZE.xs, fontWeight: '800', color: COLORS.primary },
  mutedSmall: { fontSize: FONT_SIZE.xs, color: COLORS.textMuted, lineHeight: 16 },
  accountBox: {
    padding: SPACING.sm,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
    gap: 8,
  },
  accountTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  accountEmail: { fontSize: FONT_SIZE.sm, fontWeight: '700', color: COLORS.textPrimary },
  accountMeta: { fontSize: 11, color: COLORS.textMuted, marginTop: 1 },
  accBtnRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  miniBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
  },
  miniBtnPrimary: {
    borderColor: COLORS.primaryBorder,
    backgroundColor: COLORS.primarySoft,
  },
  miniBtnWarn: {
    borderColor: COLORS.warningBorder,
    backgroundColor: COLORS.warningBg,
  },
  miniBtnDanger: {
    borderColor: COLORS.dangerBorder,
    backgroundColor: COLORS.dangerBg,
  },
  miniBtnText: { fontSize: 11, fontWeight: '700', color: COLORS.textSecondary },
  miniBtnPrimaryText: { fontSize: 11, fontWeight: '700', color: COLORS.primary },
  miniBtnWarnText: { fontSize: 11, fontWeight: '700', color: COLORS.warning },
  miniBtnDangerText: { fontSize: 11, fontWeight: '700', color: COLORS.danger },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 40,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
  },
  searchInput: { flex: 1, fontSize: FONT_SIZE.sm, color: COLORS.textPrimary },
  filterRow: { flexDirection: 'row', gap: 8 },
  filterChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
  },
  filterChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  filterText: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textSecondary },
  filterTextActive: { color: COLORS.textInverse },
  msgCard: { gap: 6 },
  msgTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  msgSender: { flex: 1, fontSize: FONT_SIZE.xs, fontWeight: '800', color: COLORS.textPrimary },
  msgTime: { fontSize: 10.5, color: COLORS.textMuted },
  msgSubject: { fontSize: FONT_SIZE.sm, fontWeight: '700', color: COLORS.textPrimary },
  msgSnippet: { fontSize: FONT_SIZE.xs, color: COLORS.textSecondary, lineHeight: 16 },
  msgBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
    gap: 8,
  },
  msgFlags: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  attBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceMuted,
  },
  attBadgeText: { fontSize: 11, fontWeight: '600', color: COLORS.textSecondary },
  modalFooterRow: { flexDirection: 'row', gap: 8 },
  fieldLabel: {
    fontSize: FONT_SIZE.xs,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  providerRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  input: {
    minHeight: 40,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surfaceMuted,
    fontSize: FONT_SIZE.sm,
    color: COLORS.textPrimary,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  detailBody: { gap: SPACING.sm },
  linkedBanner: {
    padding: SPACING.sm,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.successBg,
    borderWidth: 1,
    borderColor: COLORS.successBorder,
  },
  linkedText: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.success },
  emailBodyBox: {
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  emailBodyText: { fontSize: FONT_SIZE.xs, color: COLORS.textPrimary, lineHeight: 19 },
  attCard: {
    padding: SPACING.sm,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    gap: 6,
  },
  attName: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textPrimary },
  attMeta: { fontSize: 11, color: COLORS.textMuted },
});
