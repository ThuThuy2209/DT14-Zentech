// src/screens/business/BusinessHubScreen.tsx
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
import {
  convertQuoteToContract,
  createCustomer,
  getContracts,
  getCustomers,
  getQuotes,
  sendQuoteEmail,
  signContractSandbox,
  type ContractItem,
  type CustomerItem,
  type QuotationItem,
} from '../../services/businessService';
import { COLORS } from '../../theme/colors';
import { FONT_SIZE, RADIUS, SPACING } from '../../theme/tokens';
import { formatVnDate } from '../../utils/dateVn';
import { formatVND } from '../../utils/format';

type BusinessTab = 'customers' | 'quotes' | 'contracts';

const getQuoteBadge = (status: string): { label: string; tone: BadgeTone } => {
  switch (status) {
    case 'ACCEPTED':
      return { label: 'Đã chấp nhận', tone: 'success' };
    case 'CONVERTED':
      return { label: 'Đã lên HĐ', tone: 'primary' };
    case 'SENT':
      return { label: 'Đã gửi', tone: 'info' };
    case 'REJECTED':
    case 'EXPIRED':
      return { label: status === 'REJECTED' ? 'Từ chối' : 'Hết hạn', tone: 'danger' };
    default:
      return { label: 'Bản nháp', tone: 'neutral' };
  }
};

const getContractBadge = (status: string): { label: string; tone: BadgeTone } => {
  switch (status) {
    case 'SIGNED':
      return { label: 'Đã ký số', tone: 'success' };
    case 'PENDING_SIGN':
    case 'SIGNING':
      return { label: 'Chờ ký số', tone: 'warning' };
    case 'REJECTED':
    case 'TERMINATED':
      return { label: status === 'REJECTED' ? 'Từ chối' : 'Đã hủy', tone: 'danger' };
    default:
      return { label: 'Bản nháp', tone: 'neutral' };
  }
};

export const BusinessHubScreen: React.FC = () => {
  const navigation = useNavigation();
  const [activeTab, setActiveTab] = useState<BusinessTab>('customers');
  const [search, setSearch] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [processingId, setProcessingId] = useState<number | null>(null);

  const [customers, setCustomers] = useState<CustomerItem[]>([]);
  const [quotes, setQuotes] = useState<QuotationItem[]>([]);
  const [contracts, setContracts] = useState<ContractItem[]>([]);

  // Modal tạo khách hàng mới
  const [showAddCustomer, setShowAddCustomer] = useState<boolean>(false);
  const [custName, setCustName] = useState<string>('');
  const [custTax, setCustTax] = useState<string>('');
  const [custContact, setCustContact] = useState<string>('');
  const [custPhone, setCustPhone] = useState<string>('');
  const [custEmail, setCustEmail] = useState<string>('');
  const [isSavingCustomer, setIsSavingCustomer] = useState<boolean>(false);

  const loadData = useCallback(
    async (isPull = false) => {
      if (!isPull) setIsLoading(true);
      try {
        const keyword = search.trim() || undefined;
        if (activeTab === 'customers') {
          const res = await getCustomers({ search: keyword, page: 1, limit: 50 });
          if (res.success && res.data) setCustomers(res.data.items || []);
        } else if (activeTab === 'quotes') {
          const res = await getQuotes({ search: keyword, page: 1, limit: 50 });
          if (res.success && res.data) setQuotes(res.data.items || []);
        } else {
          const res = await getContracts({ search: keyword, page: 1, limit: 50 });
          if (res.success && res.data) setContracts(res.data.items || []);
        }
      } finally {
        setIsLoading(false);
        setRefreshing(false);
      }
    },
    [activeTab, search]
  );

  useEffect(() => {
    const timer = setTimeout(() => void loadData(), 250);
    return () => clearTimeout(timer);
  }, [loadData]);

  const handleCreateCustomer = async () => {
    if (!custName.trim()) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập tên doanh nghiệp / khách hàng.');
      return;
    }
    setIsSavingCustomer(true);
    try {
      const res = await createCustomer({
        customerName: custName.trim(),
        taxCode: custTax.trim() || undefined,
        contactPerson: custContact.trim() || undefined,
        phone: custPhone.trim() || undefined,
        email: custEmail.trim() || undefined,
        status: 'ACTIVE',
      });
      if (res.success) {
        setShowAddCustomer(false);
        setCustName('');
        setCustTax('');
        setCustContact('');
        setCustPhone('');
        setCustEmail('');
        Alert.alert('Thành công', 'Đã thêm khách hàng mới vào danh bạ!');
        await loadData(true);
      } else {
        Alert.alert('Lỗi', res.message || 'Không thể tạo khách hàng.');
      }
    } finally {
      setIsSavingCustomer(false);
    }
  };

  const handleSendQuote = (item: QuotationItem) => {
    Alert.alert('Gửi báo giá qua Email?', `Gửi báo giá ${item.quotationCode} cho khách hàng?`, [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Gửi ngay',
        onPress: async () => {
          setProcessingId(item.id);
          try {
            const res = await sendQuoteEmail(item.id);
            if (res.success) {
              Alert.alert('Thành công', res.message || `Đã gửi báo giá ${item.quotationCode}!`);
              await loadData(true);
            } else {
              Alert.alert('Lỗi', res.message || 'Không thể gửi báo giá.');
            }
          } finally {
            setProcessingId(null);
          }
        },
      },
    ]);
  };

  const handleConvertQuote = (item: QuotationItem) => {
    Alert.alert(
      'Chuyển báo giá thành Hợp đồng?',
      `Tạo hợp đồng kinh tế mới từ báo giá ${item.quotationCode}?`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Tạo hợp đồng',
          onPress: async () => {
            setProcessingId(item.id);
            try {
              const res = await convertQuoteToContract(item.id);
              if (res.success) {
                Alert.alert(
                  'Thành công',
                  res.data?.contractCode
                    ? `Đã tạo hợp đồng ${res.data.contractCode}!`
                    : 'Đã chuyển đổi thành hợp đồng!'
                );
                setActiveTab('contracts');
              } else {
                Alert.alert('Lỗi', res.message || 'Không thể chuyển đổi báo giá.');
              }
            } finally {
              setProcessingId(null);
            }
          },
        },
      ]
    );
  };

  const handleSignContract = (item: ContractItem) => {
    Alert.alert(
      'Ký số hợp đồng Sandbox?',
      `Xác nhận ký số VNPT-CA Sandbox cho hợp đồng ${item.contractCode} (${formatVND(item.contractValue)})?`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Ký số ngay',
          onPress: async () => {
            setProcessingId(item.id);
            try {
              const res = await signContractSandbox(item.id);
              if (res.success) {
                Alert.alert('Ký số thành công', res.message || `Đã ký số hợp đồng ${item.contractCode}!`);
                await loadData(true);
              } else {
                Alert.alert('Lỗi', res.message || 'Không thể ký số hợp đồng.');
              }
            } finally {
              setProcessingId(null);
            }
          },
        },
      ]
    );
  };

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Kinh doanh OPC"
        subtitle="Khách hàng, Báo giá & Hợp đồng ký số"
        onPressBack={() => navigation.goBack()}
        rightSlot={
          activeTab === 'customers' ? (
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => setShowAddCustomer(true)}
              style={styles.addHeaderBtn}
            >
              <Ionicons name="add" size={16} color={COLORS.textInverse} />
              <Text style={styles.addHeaderText}>Thêm KH</Text>
            </TouchableOpacity>
          ) : undefined
        }
      />

      {/* 3 tab Kinh doanh */}
      <View style={styles.tabSwitch}>
        {(
          [
            { key: 'customers', label: 'Khách hàng', icon: 'people-outline' },
            { key: 'quotes', label: 'Báo giá', icon: 'document-text-outline' },
            { key: 'contracts', label: 'Hợp đồng', icon: 'create-outline' },
          ] as { key: BusinessTab; label: string; icon: keyof typeof Ionicons.glyphMap }[]
        ).map((t) => {
          const active = activeTab === t.key;
          return (
            <TouchableOpacity
              key={t.key}
              activeOpacity={0.8}
              onPress={() => {
                setActiveTab(t.key);
                setSearch('');
              }}
              style={[styles.tabBtn, active && styles.tabBtnActive]}
            >
              <Ionicons
                name={t.icon}
                size={14}
                color={active ? COLORS.primary : COLORS.textMuted}
              />
              <Text style={[styles.tabText, active && styles.tabTextActive]}>{t.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={styles.searchBar}>
        <View style={styles.searchWrap}>
          <Ionicons name="search-outline" size={16} color={COLORS.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder={
              activeTab === 'customers'
                ? 'Tìm tên khách hàng, MST, email...'
                : activeTab === 'quotes'
                  ? 'Tìm mã báo giá, khách hàng...'
                  : 'Tìm mã hợp đồng, tên hợp đồng...'
            }
            placeholderTextColor={COLORS.textMuted}
            style={styles.searchInput}
          />
          {Boolean(search) && (
            <TouchableOpacity onPress={() => setSearch('')} hitSlop={8}>
              <Ionicons name="close-circle" size={16} color={COLORS.textMuted} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {isLoading ? (
        <View style={styles.listContent}>
          {Array.from({ length: 4 }).map((_, idx) => (
            <AppCard key={`bsk-${idx}`} style={{ gap: 8 }}>
              <SkeletonBox width="45%" height={14} />
              <SkeletonBox width="85%" height={16} />
              <SkeletonBox width="60%" height={12} />
            </AppCard>
          ))}
        </View>
      ) : activeTab === 'customers' ? (
        <FlatList
          data={customers}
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
              icon="people-outline"
              title="Chưa có khách hàng nào"
              actionLabel="Thêm khách hàng mới"
              onAction={() => setShowAddCustomer(true)}
            />
          }
          renderItem={({ item }) => (
            <AppCard style={styles.itemCard}>
              <View style={styles.rowBetween}>
                <Text style={styles.itemTitle}>{item.customerName}</Text>
                <StatusBadge
                  label={item.status === 'ACTIVE' ? 'Hoạt động' : 'Ngừng'}
                  tone={item.status === 'ACTIVE' ? 'success' : 'neutral'}
                />
              </View>
              <Text style={styles.mutedSub}>
                MST: {item.taxCode || '—'}
                {item.contactPerson ? ` • LH: ${item.contactPerson}` : ''}
              </Text>
              {(item.phone || item.email) && (
                <Text style={styles.mutedSub}>
                  {[item.phone, item.email].filter(Boolean).join(' • ')}
                </Text>
              )}
              {item._count && (
                <Text style={styles.countMeta}>
                  {item._count.quotations} báo giá • {item._count.contracts} hợp đồng •{' '}
                  {item._count.salesInvoices} hóa đơn
                </Text>
              )}
            </AppCard>
          )}
        />
      ) : activeTab === 'quotes' ? (
        <FlatList
          data={quotes}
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
            <EmptyState icon="document-text-outline" title="Chưa có báo giá nào" />
          }
          renderItem={({ item }) => {
            const st = getQuoteBadge(item.status);
            return (
              <AppCard style={styles.itemCard}>
                <View style={styles.rowBetween}>
                  <Text style={styles.codeText}>{item.quotationCode}</Text>
                  <StatusBadge label={st.label} tone={st.tone} />
                </View>
                <Text style={styles.itemTitle}>
                  {item.customer?.customerName || `Khách hàng #${item.customerId}`}
                </Text>
                <View style={styles.rowBetween}>
                  <Text style={styles.mutedSub}>
                    Hiệu lực: {formatVnDate(item.validUntil || item.createdAt)}
                  </Text>
                  <Text style={styles.amountVal}>{formatVND(item.totalAmount)}</Text>
                </View>
                {(item.status === 'DRAFT' || item.status === 'SENT' || item.status === 'ACCEPTED') && (
                  <View style={styles.actionsRow}>
                    {(item.status === 'DRAFT' || item.status === 'SENT') && (
                      <TouchableOpacity
                        activeOpacity={0.8}
                        disabled={processingId === item.id}
                        onPress={() => handleSendQuote(item)}
                        style={[styles.miniBtn, styles.miniBtnSoft]}
                      >
                        <Ionicons name="mail-outline" size={14} color={COLORS.primary} />
                        <Text style={[styles.miniBtnText, { color: COLORS.primary }]}>Gửi Email</Text>
                      </TouchableOpacity>
                    )}
                    {item.status === 'ACCEPTED' && (
                      <TouchableOpacity
                        activeOpacity={0.8}
                        disabled={processingId === item.id}
                        onPress={() => handleConvertQuote(item)}
                        style={[styles.miniBtn, styles.miniBtnPrimary]}
                      >
                        <Ionicons name="document-outline" size={14} color={COLORS.textInverse} />
                        <Text style={styles.miniBtnTextLight}>Tạo hợp đồng</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                )}
              </AppCard>
            );
          }}
        />
      ) : (
        <FlatList
          data={contracts}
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
            <EmptyState icon="create-outline" title="Chưa có hợp đồng kinh tế nào" />
          }
          renderItem={({ item }) => {
            const st = getContractBadge(item.status);
            const canSign =
              item.status === 'DRAFT' ||
              item.status === 'PENDING_SIGN' ||
              item.status === 'SIGNING';

            return (
              <AppCard style={styles.itemCard}>
                <View style={styles.rowBetween}>
                  <Text style={styles.codeText}>{item.contractCode}</Text>
                  <StatusBadge label={st.label} tone={st.tone} />
                </View>
                <Text style={styles.itemTitle}>{item.contractName}</Text>
                <Text style={styles.mutedSub}>
                  {item.customer?.customerName || `Khách hàng #${item.customerId}`}
                </Text>
                <View style={styles.rowBetween}>
                  <Text style={styles.mutedSub}>Lập: {formatVnDate(item.createdAt)}</Text>
                  <Text style={styles.amountVal}>{formatVND(item.contractValue)}</Text>
                </View>
                {canSign && (
                  <View style={styles.actionsRow}>
                    <TouchableOpacity
                      activeOpacity={0.8}
                      disabled={processingId === item.id}
                      onPress={() => handleSignContract(item)}
                      style={[styles.miniBtn, styles.miniBtnPrimary]}
                    >
                      <Ionicons name="shield-checkmark-outline" size={14} color={COLORS.textInverse} />
                      <Text style={styles.miniBtnTextLight}>
                        {processingId === item.id ? 'Đang ký số...' : 'Duyệt & Ký số Sandbox'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </AppCard>
            );
          }}
        />
      )}

      {/* Modal thêm khách hàng nhanh */}
      <Modal
        visible={showAddCustomer}
        transparent
        animationType="fade"
        onRequestClose={() => setShowAddCustomer(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalBackdrop}
        >
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Thêm khách hàng mới</Text>
            <ScrollView contentContainerStyle={{ gap: 8 }}>
              <Text style={styles.modalLabel}>Tên công ty / Khách hàng *</Text>
              <TextInput
                value={custName}
                onChangeText={setCustName}
                placeholder="Ví dụ: Công ty TNHH ABC"
                style={styles.modalInput}
              />
              <Text style={styles.modalLabel}>Mã số thuế</Text>
              <TextInput
                value={custTax}
                onChangeText={setCustTax}
                placeholder="031xxxxxxx"
                style={styles.modalInput}
              />
              <Text style={styles.modalLabel}>Người liên hệ</Text>
              <TextInput
                value={custContact}
                onChangeText={setCustContact}
                placeholder="Họ và tên"
                style={styles.modalInput}
              />
              <Text style={styles.modalLabel}>Số điện thoại</Text>
              <TextInput
                value={custPhone}
                onChangeText={setCustPhone}
                keyboardType="phone-pad"
                style={styles.modalInput}
              />
              <Text style={styles.modalLabel}>Email</Text>
              <TextInput
                value={custEmail}
                onChangeText={setCustEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                style={styles.modalInput}
              />
            </ScrollView>
            <View style={styles.modalFooter}>
              <AppButton
                title="Hủy"
                variant="secondary"
                onPress={() => setShowAddCustomer(false)}
                style={styles.flex}
              />
              <AppButton
                title="Lưu khách hàng"
                isLoading={isSavingCustomer}
                onPress={() => void handleCreateCustomer()}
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 8,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  tabBtnActive: { backgroundColor: COLORS.primarySoft, borderColor: COLORS.primaryAccent },
  tabText: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textMuted },
  tabTextActive: { color: COLORS.primary },
  searchBar: {
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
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
  listContent: { padding: SPACING.lg, gap: SPACING.md, paddingBottom: 32 },
  itemCard: { padding: SPACING.md, gap: 6 },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  codeText: { fontSize: FONT_SIZE.xs, fontWeight: '800', color: COLORS.primary },
  itemTitle: { flex: 1, fontSize: FONT_SIZE.md, fontWeight: '700', color: COLORS.textPrimary },
  mutedSub: { fontSize: FONT_SIZE.xs, color: COLORS.textMuted },
  countMeta: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.primary,
    marginTop: 2,
  },
  amountVal: { fontSize: FONT_SIZE.md, fontWeight: '800', color: COLORS.primary },
  actionsRow: {
    flexDirection: 'row',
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
    maxHeight: '85%',
  },
  modalTitle: { fontSize: FONT_SIZE.lg, fontWeight: '800', color: COLORS.textPrimary },
  modalLabel: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textSecondary },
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
  modalFooter: { flexDirection: 'row', gap: SPACING.sm, marginTop: SPACING.sm },
});
