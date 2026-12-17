// src/screens/business/BusinessHubScreen.tsx
import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  RefreshControl,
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
import {
  convertQuoteToContract,
  createCatalogService,
  createCustomer,
  deleteCatalogService,
  getCatalogServices,
  getContracts,
  getCustomers,
  getQuotes,
  sendQuoteEmail,
  signContractSandbox,
  toggleCatalogServiceStatus,
  updateCatalogService,
  type CatalogServiceItem,
  type ContractItem,
  type CustomerItem,
  type QuotationItem,
} from '../../services/businessService';
import { COLORS } from '../../theme/colors';
import { FONT_SIZE, RADIUS, SPACING } from '../../theme/tokens';
import { formatVnDate } from '../../utils/dateVn';
import { formatVND } from '../../utils/format';

type BusinessTab = 'customers' | 'services' | 'quotes' | 'contracts';
const UNIT_PRESETS = ['Gói', 'Tháng', 'Dự án', 'Giờ', 'Năm'];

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
      return { label: 'Chờ ký', tone: 'warning' };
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
  const [services, setServices] = useState<CatalogServiceItem[]>([]);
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

  // Modal thêm / sửa Dịch vụ & Đơn giá
  const [showServiceModal, setShowServiceModal] = useState<boolean>(false);
  const [editingService, setEditingService] = useState<CatalogServiceItem | null>(null);
  const [svcName, setSvcName] = useState<string>('');
  const [svcUnit, setSvcUnit] = useState<string>('Gói');
  const [svcPrice, setSvcPrice] = useState<string>('');
  const [svcDesc, setSvcDesc] = useState<string>('');
  const [isSavingService, setIsSavingService] = useState<boolean>(false);

  const loadData = useCallback(
    async (isPull = false) => {
      if (!isPull) setIsLoading(true);
      try {
        const keyword = search.trim() || undefined;
        if (activeTab === 'customers') {
          const res = await getCustomers({ search: keyword, page: 1, limit: 50 });
          if (res.success && res.data) setCustomers(res.data.items || []);
        } else if (activeTab === 'services') {
          const res = await getCatalogServices({ search: keyword, page: 1, limit: 50 });
          if (res.success && res.data) setServices(res.data.items || []);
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
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập tên khách hàng.');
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
        Alert.alert('Thành công', 'Đã thêm khách hàng mới!');
        await loadData(true);
      } else {
        Alert.alert('Lỗi', res.message || 'Không thể tạo khách hàng.');
      }
    } finally {
      setIsSavingCustomer(false);
    }
  };

  const openCreateService = () => {
    setEditingService(null);
    setSvcName('');
    setSvcUnit('Gói');
    setSvcPrice('');
    setSvcDesc('');
    setShowServiceModal(true);
  };

  const openEditService = (item: CatalogServiceItem) => {
    setEditingService(item);
    setSvcName(item.serviceName);
    setSvcUnit(item.unit || 'Gói');
    setSvcPrice(String(Math.round(Number(item.unitPrice) || 0)));
    setSvcDesc(item.description || '');
    setShowServiceModal(true);
  };

  const handleSaveService = async () => {
    if (!svcName.trim()) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập tên dịch vụ.');
      return;
    }
    const priceNum = Number(svcPrice);
    if (!Number.isFinite(priceNum) || priceNum < 0) {
      Alert.alert('Đơn giá chưa hợp lệ', 'Vui lòng nhập đơn giá hợp lệ.');
      return;
    }

    setIsSavingService(true);
    try {
      const payload = {
        serviceName: svcName.trim(),
        unit: svcUnit.trim() || 'Gói',
        unitPrice: priceNum,
        description: svcDesc.trim() || undefined,
      };
      const res = editingService
        ? await updateCatalogService(editingService.id, payload)
        : await createCatalogService({ ...payload, status: 'ACTIVE' });

      if (res.success) {
        setShowServiceModal(false);
        Alert.alert(
          'Thành công',
          editingService ? 'Đã cập nhật dịch vụ & đơn giá!' : 'Đã thêm dịch vụ mới!'
        );
        await loadData(true);
      } else {
        Alert.alert('Lỗi', res.message || 'Không thể lưu dịch vụ.');
      }
    } finally {
      setIsSavingService(false);
    }
  };

  const handleToggleServiceStatus = async (item: CatalogServiceItem) => {
    const nextStatus = item.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    setProcessingId(item.id);
    try {
      const res = await toggleCatalogServiceStatus(item.id, nextStatus);
      if (res.success) {
        await loadData(true);
      } else {
        Alert.alert('Lỗi', res.message || 'Không thể đổi trạng thái dịch vụ.');
      }
    } finally {
      setProcessingId(null);
    }
  };

  const handleDeleteService = (item: CatalogServiceItem) => {
    Alert.alert('Xóa dịch vụ?', item.serviceName, [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: async () => {
          setProcessingId(item.id);
          try {
            const res = await deleteCatalogService(item.id);
            if (res.success) {
              await loadData(true);
            } else {
              Alert.alert('Lỗi', res.message || 'Không thể xóa dịch vụ.');
            }
          } finally {
            setProcessingId(null);
          }
        },
      },
    ]);
  };

  const handleSendQuote = (item: QuotationItem) => {
    Alert.alert('Gửi báo giá?', `Gửi báo giá ${item.quotationCode} qua Email?`, [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Gửi ngay',
        onPress: async () => {
          setProcessingId(item.id);
          try {
            const res = await sendQuoteEmail(item.id);
            if (res.success) {
              Alert.alert('Thành công', res.message || `Đã gửi ${item.quotationCode}!`);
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
    Alert.alert('Tạo hợp đồng?', `Chuyển báo giá ${item.quotationCode} thành Hợp đồng?`, [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Tạo HĐ',
        onPress: async () => {
          setProcessingId(item.id);
          try {
            const res = await convertQuoteToContract(item.id);
            if (res.success) {
              Alert.alert(
                'Thành công',
                res.data?.contractCode
                  ? `Đã tạo hợp đồng ${res.data.contractCode}!`
                  : 'Đã chuyển thành hợp đồng!'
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
    ]);
  };

  const handleSignContract = (item: ContractItem) => {
    Alert.alert(
      'Ký số Sandbox?',
      `Ký số VNPT-CA cho hợp đồng ${item.contractCode} (${formatVND(item.contractValue)})?`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Ký ngay',
          onPress: async () => {
            setProcessingId(item.id);
            try {
              const res = await signContractSandbox(item.id);
              if (res.success) {
                Alert.alert('Thành công', res.message || `Đã ký số ${item.contractCode}!`);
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

  const headerAddButton =
    activeTab === 'customers' ? (
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={() => setShowAddCustomer(true)}
        style={styles.addHeaderBtn}
      >
        <Ionicons name="add" size={16} color={COLORS.textInverse} />
        <Text style={styles.addHeaderText}>Thêm</Text>
      </TouchableOpacity>
    ) : activeTab === 'services' ? (
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={openCreateService}
        style={styles.addHeaderBtn}
      >
        <Ionicons name="add" size={16} color={COLORS.textInverse} />
        <Text style={styles.addHeaderText}>Thêm</Text>
      </TouchableOpacity>
    ) : undefined;

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Kinh doanh"
        subtitle="Khách hàng, dịch vụ, báo giá & HĐ"
        onPressBack={() => navigation.goBack()}
        rightSlot={headerAddButton}
      />

      {/* 4 tab Kinh doanh: Khách hàng | Dịch vụ | Báo giá | Hợp đồng */}
      <View style={styles.tabSwitch}>
        {(
          [
            { key: 'customers', label: 'Khách hàng' },
            { key: 'services', label: 'Dịch vụ' },
            { key: 'quotes', label: 'Báo giá' },
            { key: 'contracts', label: 'Hợp đồng' },
          ] as { key: BusinessTab; label: string }[]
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
              <Text numberOfLines={1} style={[styles.tabText, active && styles.tabTextActive]}>
                {t.label}
              </Text>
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
                ? 'Tìm khách hàng, MST...'
                : activeTab === 'services'
                  ? 'Tìm tên dịch vụ...'
                  : activeTab === 'quotes'
                    ? 'Tìm mã báo giá, khách hàng...'
                    : 'Tìm mã hợp đồng...'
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
              title="Chưa có khách hàng"
              actionLabel="Thêm khách hàng"
              onAction={() => setShowAddCustomer(true)}
            />
          }
          renderItem={({ item }) => (
            <AppCard style={styles.itemCard}>
              <View style={styles.rowTop}>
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
                <Text style={styles.mutedSub} numberOfLines={1}>
                  {[item.phone, item.email].filter(Boolean).join(' • ')}
                </Text>
              )}
              {item._count && (
                <Text style={styles.countMeta}>
                  {item._count.quotations} báo giá • {item._count.contracts} HĐ •{' '}
                  {item._count.salesInvoices} hóa đơn
                </Text>
              )}
            </AppCard>
          )}
        />
      ) : activeTab === 'services' ? (
        <FlatList
          data={services}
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
              icon="pricetag-outline"
              title="Chưa có dịch vụ & đơn giá"
              actionLabel="Thêm dịch vụ"
              onAction={openCreateService}
            />
          }
          renderItem={({ item }) => {
            const isActive = item.status === 'ACTIVE';
            return (
              <AppCard style={styles.itemCard}>
                <View style={styles.rowTop}>
                  <Text style={styles.itemTitle}>{item.serviceName}</Text>
                  <StatusBadge
                    label={isActive ? 'Đang bán' : 'Ngừng'}
                    tone={isActive ? 'success' : 'neutral'}
                  />
                </View>

                <View style={styles.rowBetween}>
                  <Text style={styles.mutedSubFlex}>Đơn vị: {item.unit || 'Gói'}</Text>
                  <Text style={styles.amountVal}>{formatVND(Number(item.unitPrice) || 0)}</Text>
                </View>

                {Boolean(item.description) && (
                  <Text style={styles.mutedSub} numberOfLines={2}>
                    {item.description}
                  </Text>
                )}

                <View style={styles.actionsRow}>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => openEditService(item)}
                    style={[styles.miniBtn, styles.miniBtnSoft]}
                  >
                    <Ionicons name="create-outline" size={14} color={COLORS.primary} />
                    <Text style={[styles.miniBtnText, { color: COLORS.primary }]}>Sửa giá</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.8}
                    disabled={processingId === item.id}
                    onPress={() => void handleToggleServiceStatus(item)}
                    style={[styles.miniBtn, styles.miniBtnNeutral]}
                  >
                    <Ionicons
                      name={isActive ? 'pause-circle-outline' : 'play-circle-outline'}
                      size={14}
                      color={COLORS.textSecondary}
                    />
                    <Text style={[styles.miniBtnText, { color: COLORS.textSecondary }]}>
                      {isActive ? 'Tạm ngừng' : 'Kích hoạt'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.8}
                    disabled={processingId === item.id}
                    onPress={() => handleDeleteService(item)}
                    style={styles.iconDeleteBtn}
                  >
                    <Ionicons name="trash-outline" size={15} color={COLORS.danger} />
                  </TouchableOpacity>
                </View>
              </AppCard>
            );
          }}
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
                  <Text style={styles.codeText} numberOfLines={1}>
                    {item.quotationCode}
                  </Text>
                  <StatusBadge label={st.label} tone={st.tone} />
                </View>
                <Text style={styles.itemTitle}>
                  {item.customer?.customerName || `Khách hàng #${item.customerId}`}
                </Text>
                <View style={styles.rowBetween}>
                  <Text style={styles.mutedSubFlex}>
                    Hiệu lực: {formatVnDate(item.validUntil || item.createdAt)}
                  </Text>
                  <Text style={styles.amountVal}>{formatVND(item.totalAmount)}</Text>
                </View>
                {(item.status === 'DRAFT' ||
                  item.status === 'SENT' ||
                  item.status === 'ACCEPTED') && (
                  <View style={styles.actionsRow}>
                    {(item.status === 'DRAFT' || item.status === 'SENT') && (
                      <TouchableOpacity
                        activeOpacity={0.8}
                        disabled={processingId === item.id}
                        onPress={() => handleSendQuote(item)}
                        style={[styles.miniBtn, styles.miniBtnSoft]}
                      >
                        <Ionicons name="mail-outline" size={14} color={COLORS.primary} />
                        <Text style={[styles.miniBtnText, { color: COLORS.primary }]}>
                          Gửi mail
                        </Text>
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
            <EmptyState icon="create-outline" title="Chưa có hợp đồng kinh tế" />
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
                  <Text style={styles.codeText} numberOfLines={1}>
                    {item.contractCode}
                  </Text>
                  <StatusBadge label={st.label} tone={st.tone} />
                </View>
                <Text style={styles.itemTitle}>{item.contractName}</Text>
                <Text style={styles.mutedSub}>
                  {item.customer?.customerName || `Khách hàng #${item.customerId}`}
                </Text>
                <View style={styles.rowBetween}>
                  <Text style={styles.mutedSubFlex}>Lập: {formatVnDate(item.createdAt)}</Text>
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
                      <Ionicons
                        name="shield-checkmark-outline"
                        size={14}
                        color={COLORS.textInverse}
                      />
                      <Text style={styles.miniBtnTextLight}>
                        {processingId === item.id ? 'Đang ký...' : 'Ký số Sandbox'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </AppCard>
            );
          }}
        />
      )}

      {/* Modal thêm khách hàng */}
      <AppModal
        visible={showAddCustomer}
        title="Thêm khách hàng"
        onClose={() => setShowAddCustomer(false)}
        footer={
          <View style={styles.modalFooter}>
            <AppButton
              title="Hủy"
              variant="secondary"
              onPress={() => setShowAddCustomer(false)}
              style={styles.flex}
            />
            <AppButton
              title="Lưu"
              isLoading={isSavingCustomer}
              onPress={() => void handleCreateCustomer()}
              style={styles.flex}
            />
          </View>
        }
      >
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
      </AppModal>

      {/* Modal thêm / sửa Dịch vụ & Đơn giá */}
      <AppModal
        visible={showServiceModal}
        title={editingService ? 'Sửa dịch vụ & đơn giá' : 'Thêm dịch vụ mới'}
        onClose={() => setShowServiceModal(false)}
        footer={
          <View style={styles.modalFooter}>
            <AppButton
              title="Hủy"
              variant="secondary"
              onPress={() => setShowServiceModal(false)}
              style={styles.flex}
            />
            <AppButton
              title="Lưu"
              isLoading={isSavingService}
              onPress={() => void handleSaveService()}
              style={styles.flex}
            />
          </View>
        }
      >
        <Text style={styles.modalLabel}>Tên dịch vụ *</Text>
        <TextInput
          value={svcName}
          onChangeText={setSvcName}
          placeholder="Ví dụ: Triển khai phần mềm ERP"
          style={styles.modalInput}
        />

        <Text style={styles.modalLabel}>Đơn giá (VNĐ) *</Text>
        <TextInput
          value={svcPrice}
          onChangeText={setSvcPrice}
          keyboardType="numeric"
          placeholder="Ví dụ: 15000000"
          style={styles.modalInput}
        />

        <Text style={styles.modalLabel}>Đơn vị tính</Text>
        <View style={styles.unitChipsRow}>
          {UNIT_PRESETS.map((u) => {
            const active = svcUnit === u;
            return (
              <TouchableOpacity
                key={u}
                onPress={() => setSvcUnit(u)}
                style={[styles.unitChip, active && styles.unitChipActive]}
              >
                <Text style={[styles.unitChipText, active && styles.unitChipTextActive]}>
                  {u}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={styles.modalLabel}>Mô tả ngắn</Text>
        <TextInput
          value={svcDesc}
          onChangeText={setSvcDesc}
          multiline
          numberOfLines={3}
          textAlignVertical="top"
          placeholder="Phạm vi công việc..."
          style={[styles.modalInput, { minHeight: 72 }]}
        />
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
    gap: 3,
    paddingHorizontal: 9,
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
    paddingHorizontal: 4,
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
    minHeight: 38,
    paddingHorizontal: SPACING.md,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
  },
  searchInput: { flex: 1, fontSize: FONT_SIZE.sm, color: COLORS.textPrimary, paddingVertical: 5 },
  listContent: { padding: SPACING.lg, gap: SPACING.sm, paddingBottom: 32 },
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
  codeText: {
    flex: 1,
    flexShrink: 1,
    fontSize: FONT_SIZE.xs,
    fontWeight: '800',
    color: COLORS.primary,
  },
  itemTitle: {
    flex: 1,
    flexShrink: 1,
    fontSize: FONT_SIZE.md,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  mutedSub: { fontSize: FONT_SIZE.xs, color: COLORS.textMuted },
  mutedSubFlex: { flex: 1, flexShrink: 1, fontSize: FONT_SIZE.xs, color: COLORS.textMuted },
  countMeta: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.primary,
    marginTop: 2,
  },
  amountVal: { flexShrink: 0, fontSize: FONT_SIZE.md, fontWeight: '800', color: COLORS.primary },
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
  },
  miniBtnPrimary: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  miniBtnSoft: { backgroundColor: COLORS.primarySoft, borderColor: COLORS.primaryBorder },
  miniBtnNeutral: { backgroundColor: COLORS.surface, borderColor: COLORS.borderStrong },
  miniBtnText: { fontSize: FONT_SIZE.xs, fontWeight: '700' },
  miniBtnTextLight: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textInverse },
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
  unitChipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  unitChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
  },
  unitChipActive: { backgroundColor: COLORS.primarySoft, borderColor: COLORS.primaryAccent },
  unitChipText: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textSecondary },
  unitChipTextActive: { color: COLORS.primary },
  modalLabel: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textSecondary },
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
  modalFooter: { flexDirection: 'row', gap: SPACING.sm },
});
