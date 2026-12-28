// src/screens/invoices/InvoicesScreen.tsx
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
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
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
import type { MainTabParamList } from '../../navigation/RootNavigator';
import {
  cancelSalesInvoice,
  confirmPurchaseInvoice,
  getPurchaseInvoices,
  getSalesInvoices,
  issueSalesInvoice,
  rejectPurchaseInvoice,
  syncDemoPurchaseInvoices,
  updatePurchaseInvoice,
  type PurchaseInvoiceItem,
  type SalesInvoiceItem,
} from '../../services/invoiceService';
import {
  getContracts,
  getCustomers,
  type ContractItem,
  type CustomerItem,
} from '../../services/businessService';
import { SalesInvoiceFormModal } from './SalesInvoiceFormModal';
import { COLORS } from '../../theme/colors';
import { FONT_SIZE, RADIUS, SPACING } from '../../theme/tokens';
import { formatVnDate } from '../../utils/dateVn';
import { formatVND } from '../../utils/format';

type MainMode = 'purchase' | 'sales';
type PurchaseTabFilter = 'ALL' | 'NEEDS_REVIEW' | 'VALID' | 'REJECTED';
type SalesStatusFilter = 'ALL' | 'DRAFT' | 'ISSUED' | 'PARTIALLY_PAID' | 'PAID';
type InvoicesNav = BottomTabNavigationProp<MainTabParamList, 'Invoices'>;

const isUnresolvedOcrFailure = (item: PurchaseInvoiceItem): boolean => {
  if (item.ocrStatus !== 'FAILED') return false;
  const supplier = (item.supplierName || '').trim();
  const hasPlaceholderSupplier = !supplier || /OCR lỗi|Chưa nhận diện được/i.test(supplier);
  return (
    !item.invoiceNumber?.trim() ||
    !item.buyerTaxCode?.trim() ||
    !item.sellerTaxCode?.trim() ||
    hasPlaceholderSupplier ||
    (Number(item.totalAmount) || 0) <= 0
  );
};

const getPurchaseStatusBadge = (
  item: PurchaseInvoiceItem
): { label: string; tone: BadgeTone } => {
  if (item.paymentStatus === 'REJECTED') {
    return { label: 'Đã từ chối', tone: 'danger' };
  }
  if (isUnresolvedOcrFailure(item)) {
    return { label: 'Lỗi OCR', tone: 'danger' };
  }
  if (item.duplicateStatus === 'DUPLICATE') {
    return { label: 'Trùng lặp', tone: 'danger' };
  }
  if (item.buyerTaxStatus === 'MISMATCHED') {
    return { label: 'Sai MST mua', tone: 'warning' };
  }
  if (item.paymentStatus === 'PAID') {
    return { label: 'Đã thanh toán', tone: 'success' };
  }
  return { label: 'Hợp lệ', tone: 'primary' };
};

const getSalesStatusBadge = (status: string): { label: string; tone: BadgeTone } => {
  switch (status) {
    case 'PAID':
      return { label: 'Đã thu đủ', tone: 'success' };
    case 'PARTIALLY_PAID':
      return { label: 'Thu một phần', tone: 'info' };
    case 'ISSUED':
      return { label: 'Đã phát hành', tone: 'primary' };
    case 'CANCELLED':
      return { label: 'Đã hủy', tone: 'danger' };
    default:
      return { label: 'Bản nháp', tone: 'neutral' };
  }
};

export const InvoicesScreen: React.FC = () => {
  const navigation = useNavigation<InvoicesNav>();
  const [mainMode, setMainMode] = useState<MainMode>('purchase');

  // Purchase state
  const [purchaseItems, setPurchaseItems] = useState<PurchaseInvoiceItem[]>([]);
  const [tabCounts, setTabCounts] = useState({ all: 0, needsReview: 0, valid: 0, rejected: 0 });
  const [purchaseTab, setPurchaseTab] = useState<PurchaseTabFilter>('ALL');
  const [purchaseSearch, setPurchaseSearch] = useState<string>('');
  const [isLoadingPurchase, setIsLoadingPurchase] = useState<boolean>(true);
  const [processingId, setProcessingId] = useState<number | null>(null);

  // Sales state
  const [salesItems, setSalesItems] = useState<SalesInvoiceItem[]>([]);
  const [salesTotal, setSalesTotal] = useState<number>(0);
  const [salesStatus, setSalesStatus] = useState<SalesStatusFilter>('ALL');
  const [salesSearch, setSalesSearch] = useState<string>('');
  const [isLoadingSales, setIsLoadingSales] = useState<boolean>(false);

  const [refreshing, setRefreshing] = useState<boolean>(false);

  // Modals
  const [detailPurchase, setDetailPurchase] = useState<PurchaseInvoiceItem | null>(null);
  const [detailSales, setDetailSales] = useState<SalesInvoiceItem | null>(null);

  const [editTarget, setEditTarget] = useState<PurchaseInvoiceItem | null>(null);
  const [editSupplier, setEditSupplier] = useState<string>('');
  const [editNumber, setEditNumber] = useState<string>('');
  const [editSellerTax, setEditSellerTax] = useState<string>('');
  const [editBuyerTax, setEditBuyerTax] = useState<string>('');
  const [editInvoiceDate, setEditInvoiceDate] = useState<string>('');
  const [editDueDate, setEditDueDate] = useState<string>('');
  const [editSubtotal, setEditSubtotal] = useState<string>('');
  const [editTaxAmount, setEditTaxAmount] = useState<string>('');
  const [editTotal, setEditTotal] = useState<string>('');
  const [isSavingEdit, setIsSavingEdit] = useState<boolean>(false);

  const [rejectTarget, setRejectTarget] = useState<PurchaseInvoiceItem | null>(null);
  const [rejectReason, setRejectReason] = useState<string>('');
  const [isRejecting, setIsRejecting] = useState<boolean>(false);
  const [isSyncingDemo, setIsSyncingDemo] = useState<boolean>(false);

  // Sales form modal & lookups
  const [salesFormOpen, setSalesFormOpen] = useState<boolean>(false);
  const [editingSales, setEditingSales] = useState<SalesInvoiceItem | null>(null);
  const [customers, setCustomers] = useState<CustomerItem[]>([]);
  const [contracts, setContracts] = useState<ContractItem[]>([]);

  const loadPurchase = useCallback(
    async (isPull = false) => {
      if (!isPull) setIsLoadingPurchase(true);
      try {
        const res = await getPurchaseInvoices({
          tab: purchaseTab,
          search: purchaseSearch.trim() || undefined,
          page: 1,
          limit: 100,
        });
        if (res.success && res.data) {
          setPurchaseItems(res.data.items || []);
          if (res.data.tabCounts) {
            setTabCounts(res.data.tabCounts);
          }
        }
      } finally {
        setIsLoadingPurchase(false);
        setRefreshing(false);
      }
    },
    [purchaseTab, purchaseSearch]
  );

  const loadSales = useCallback(
    async (isPull = false) => {
      if (!isPull) setIsLoadingSales(true);
      try {
        const res = await getSalesInvoices({
          page: 1,
          limit: 50,
          search: salesSearch.trim() || undefined,
          invoiceStatus: salesStatus === 'ALL' ? undefined : salesStatus,
        });
        if (res.success && res.data) {
          setSalesItems(res.data.items || []);
          setSalesTotal(res.data.total ?? res.data.items?.length ?? 0);
        }
      } finally {
        setIsLoadingSales(false);
        setRefreshing(false);
      }
    },
    [salesStatus, salesSearch]
  );

  const ensureSalesLookups = useCallback(async () => {
    if (customers.length > 0 && contracts.length > 0) return;
    const [custRes, contRes] = await Promise.all([
      getCustomers({ limit: 100 }),
      getContracts({ limit: 100 }),
    ]);
    if (custRes.success && custRes.data?.items) {
      setCustomers(custRes.data.items);
    }
    if (contRes.success && contRes.data?.items) {
      setContracts(contRes.data.items);
    }
  }, [customers.length, contracts.length]);

  const handleOpenCreateSales = async () => {
    await ensureSalesLookups();
    setEditingSales(null);
    setSalesFormOpen(true);
  };

  const handleOpenEditSales = async (item: SalesInvoiceItem) => {
    await ensureSalesLookups();
    setEditingSales(item);
    setSalesFormOpen(true);
  };

  const handleSyncDemoPurchase = () => {
    Alert.alert(
      'Đồng bộ hóa đơn mẫu?',
      'Thao tác này nạp dữ liệu hóa đơn mua vào mẫu từ hệ thống để kiểm thử OCR & đối chiếu MST.',
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Đồng bộ ngay',
          onPress: async () => {
            setIsSyncingDemo(true);
            try {
              const res = await syncDemoPurchaseInvoices();
              if (res.success) {
                Alert.alert('Thành công', res.message || 'Đã đồng bộ hóa đơn mua vào mẫu!');
                await loadPurchase(true);
              } else {
                Alert.alert('Lỗi', res.message || 'Không thể đồng bộ hóa đơn mẫu.');
              }
            } finally {
              setIsSyncingDemo(false);
            }
          },
        },
      ]
    );
  };

  useFocusEffect(
    useCallback(() => {
      if (mainMode === 'purchase') {
        void loadPurchase(purchaseItems.length > 0);
      } else {
        void loadSales(salesItems.length > 0);
      }
    }, [mainMode, loadPurchase, loadSales, purchaseItems.length, salesItems.length])
  );

  useEffect(() => {
    if (mainMode !== 'purchase') return;
    const timer = setTimeout(() => void loadPurchase(), 250);
    return () => clearTimeout(timer);
  }, [mainMode, purchaseTab, purchaseSearch, loadPurchase]);

  useEffect(() => {
    if (mainMode !== 'sales') return;
    const timer = setTimeout(() => void loadSales(), 250);
    return () => clearTimeout(timer);
  }, [mainMode, salesStatus, salesSearch, loadSales]);

  const handleOpenEdit = (item: PurchaseInvoiceItem) => {
    const toDateInput = (iso?: string | null) => (iso ? iso.slice(0, 10) : '');
    setEditTarget(item);
    setEditSupplier(item.supplierName || '');
    setEditNumber(item.invoiceNumber || '');
    setEditSellerTax(item.sellerTaxCode || '');
    setEditBuyerTax(item.buyerTaxCode || '');
    setEditInvoiceDate(toDateInput(item.invoiceDate));
    setEditDueDate(toDateInput(item.dueDate));
    setEditSubtotal(item.subtotal != null ? String(Math.round(Number(item.subtotal))) : '');
    setEditTaxAmount(item.taxAmount != null ? String(Math.round(Number(item.taxAmount))) : '');
    setEditTotal(String(Math.round(Number(item.totalAmount) || 0)));
  };

  const handleSaveEdit = async () => {
    if (!editTarget) return;
    if (!editSupplier.trim() || !editNumber.trim()) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập đầy đủ nhà cung cấp và số hóa đơn.');
      return;
    }
    setIsSavingEdit(true);
    try {
      const subVal = editSubtotal.trim() !== '' ? Number(editSubtotal) : undefined;
      const taxVal = editTaxAmount.trim() !== '' ? Number(editTaxAmount) : undefined;
      const res = await updatePurchaseInvoice(editTarget.id, {
        supplierName: editSupplier.trim(),
        invoiceNumber: editNumber.trim(),
        sellerTaxCode: editSellerTax.trim() || undefined,
        buyerTaxCode: editBuyerTax.trim() || undefined,
        invoiceDate: editInvoiceDate.trim() || undefined,
        dueDate: editDueDate.trim() || undefined,
        subtotal: subVal,
        taxAmount: taxVal,
        totalAmount: Number(editTotal) || 0,
      });
      if (res.success) {
        setEditTarget(null);
        Alert.alert('Thành công', 'Đã cập nhật thông tin hóa đơn đầu vào!');
        await loadPurchase(true);
      } else {
        Alert.alert('Lỗi', res.message || 'Không thể cập nhật hóa đơn.');
      }
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleConfirmPurchase = (item: PurchaseInvoiceItem) => {
    Alert.alert(
      'Xác nhận ghi sổ hóa đơn?',
      `Số HĐ: ${item.invoiceNumber}\nNCC: ${item.supplierName}\nTổng tiền: ${formatVND(item.totalAmount)}`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Xác nhận',
          onPress: async () => {
            setProcessingId(item.id);
            try {
              const res = await confirmPurchaseInvoice(item.id);
              if (res.success) {
                Alert.alert('Thành công', `Đã xác nhận hóa đơn ${item.invoiceNumber}!`);
                await loadPurchase(true);
              } else {
                Alert.alert('Lỗi', res.message || 'Không thể xác nhận hóa đơn.');
              }
            } finally {
              setProcessingId(null);
            }
          },
        },
      ]
    );
  };

  const handleSubmitReject = async () => {
    if (!rejectTarget) return;
    setIsRejecting(true);
    try {
      const res = await rejectPurchaseInvoice(
        rejectTarget.id,
        rejectReason.trim() || 'Hóa đơn trùng lặp hoặc sai thông tin thuế'
      );
      if (res.success) {
        setRejectTarget(null);
        setRejectReason('');
        Alert.alert('Đã từ chối', `Đã loại trừ hóa đơn ${rejectTarget.invoiceNumber}.`);
        await loadPurchase(true);
      } else {
        Alert.alert('Lỗi', res.message || 'Không thể từ chối hóa đơn.');
      }
    } finally {
      setIsRejecting(false);
    }
  };

  const handleIssueSales = (item: SalesInvoiceItem) => {
    Alert.alert('Phát hành hóa đơn bán ra?', `Phát hành hóa đơn ${item.invoiceNumber}?`, [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Phát hành',
        onPress: async () => {
          setProcessingId(item.id);
          try {
            const res = await issueSalesInvoice(item.id);
            if (res.success) {
              Alert.alert('Thành công', `Đã phát hành hóa đơn ${item.invoiceNumber}!`);
              await loadSales(true);
            } else {
              Alert.alert('Lỗi', res.message || 'Không thể phát hành hóa đơn.');
            }
          } finally {
            setProcessingId(null);
          }
        },
      },
    ]);
  };

  const handleCancelSales = (item: SalesInvoiceItem) => {
    Alert.alert('Hủy hóa đơn bán ra?', `Bạn chắc chắn muốn hủy hóa đơn ${item.invoiceNumber}?`, [
      { text: 'Không', style: 'cancel' },
      {
        text: 'Hủy hóa đơn',
        style: 'destructive',
        onPress: async () => {
          setProcessingId(item.id);
          try {
            const res = await cancelSalesInvoice(item.id);
            if (res.success) {
              Alert.alert('Đã hủy', `Hóa đơn ${item.invoiceNumber} đã được hủy.`);
              await loadSales(true);
            } else {
              Alert.alert('Lỗi', res.message || 'Không thể hủy hóa đơn.');
            }
          } finally {
            setProcessingId(null);
          }
        },
      },
    ]);
  };

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Hóa đơn"
        subtitle={
          mainMode === 'purchase'
            ? `${tabCounts.all} mua vào • ${tabCounts.needsReview} cần kiểm tra`
            : `${salesTotal} hóa đơn bán ra`
        }
      />

      {/* Tab Mua vào / Bán ra */}
      <View style={styles.modeSwitch}>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => setMainMode('purchase')}
          style={[styles.modeBtn, mainMode === 'purchase' && styles.modeBtnActive]}
        >
          <Ionicons
            name="download-outline"
            size={15}
            color={mainMode === 'purchase' ? COLORS.primary : COLORS.textMuted}
          />
          <Text
            numberOfLines={1}
            style={[styles.modeText, mainMode === 'purchase' && styles.modeTextActive]}
          >
            Mua vào ({tabCounts.all})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => setMainMode('sales')}
          style={[styles.modeBtn, mainMode === 'sales' && styles.modeBtnActive]}
        >
          <Ionicons
            name="share-outline"
            size={15}
            color={mainMode === 'sales' ? COLORS.primary : COLORS.textMuted}
          />
          <Text
            numberOfLines={1}
            style={[styles.modeText, mainMode === 'sales' && styles.modeTextActive]}
          >
            Bán ra
          </Text>
        </TouchableOpacity>
      </View>

      {mainMode === 'purchase' ? (
        <>
          <View style={styles.filterPanel}>
            <View style={styles.searchRow}>
              <View style={styles.searchWrap}>
                <Ionicons name="search-outline" size={16} color={COLORS.textMuted} />
                <TextInput
                  value={purchaseSearch}
                  onChangeText={setPurchaseSearch}
                  placeholder="Tìm số HĐ, NCC, MST..."
                  placeholderTextColor={COLORS.textMuted}
                  style={styles.searchInput}
                />
                {Boolean(purchaseSearch) && (
                  <TouchableOpacity onPress={() => setPurchaseSearch('')} hitSlop={8}>
                    <Ionicons name="close-circle" size={16} color={COLORS.textMuted} />
                  </TouchableOpacity>
                )}
              </View>

              <TouchableOpacity
                activeOpacity={0.8}
                disabled={isSyncingDemo}
                onPress={handleSyncDemoPurchase}
                style={styles.actionPillSoft}
              >
                <Ionicons name="cloud-download-outline" size={15} color={COLORS.primary} />
                <Text style={styles.actionPillSoftText} numberOfLines={1}>
                  {isSyncingDemo ? 'Đang đặt lại...' : 'Đặt lại 25 mẫu'}
                </Text>
              </TouchableOpacity>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipsRow}
            >
              {(
                [
                  { key: 'ALL', label: `Tất cả (${tabCounts.all})` },
                  { key: 'NEEDS_REVIEW', label: `Cần kiểm tra (${tabCounts.needsReview})` },
                  { key: 'VALID', label: `Hợp lệ (${tabCounts.valid})` },
                  { key: 'REJECTED', label: `Từ chối (${tabCounts.rejected})` },
                ] as { key: PurchaseTabFilter; label: string }[]
              ).map((chip) => {
                const active = purchaseTab === chip.key;
                return (
                  <TouchableOpacity
                    key={chip.key}
                    activeOpacity={0.8}
                    onPress={() => setPurchaseTab(chip.key)}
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

          {isLoadingPurchase ? (
            <View style={styles.listContent}>
              {Array.from({ length: 4 }).map((_, idx) => (
                <AppCard key={`psk-${idx}`} style={{ gap: 8 }}>
                  <SkeletonBox width="45%" height={14} />
                  <SkeletonBox width="85%" height={16} />
                  <SkeletonBox width="60%" height={14} />
                </AppCard>
              ))}
            </View>
          ) : (
            <FlatList
              data={purchaseItems}
              keyExtractor={(item) => String(item.id)}
              contentContainerStyle={styles.listContent}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={() => {
                    setRefreshing(true);
                    void loadPurchase(true);
                  }}
                  tintColor={COLORS.primary}
                  colors={[COLORS.primary]}
                />
              }
              ListEmptyComponent={
                <EmptyState
                  icon="receipt-outline"
                  title="Chưa có hóa đơn phù hợp"
                  description="Chạm mục Chụp HĐ để tải chứng từ mới."
                  actionLabel="Chụp hóa đơn"
                  onAction={() => navigation.navigate('Capture')}
                />
              }
              renderItem={({ item }) => {
                const badge = getPurchaseStatusBadge(item);
                const ocrFailed = isUnresolvedOcrFailure(item);
                const hasWarning =
                  item.duplicateStatus === 'DUPLICATE' ||
                  item.buyerTaxStatus === 'MISMATCHED' ||
                  ocrFailed;
                const isRejected = item.paymentStatus === 'REJECTED';

                return (
                  <AppCard style={[styles.itemCard, hasWarning && !isRejected && styles.cardWarn]}>
                    <View style={styles.itemTop}>
                      <Text style={styles.invCode} numberOfLines={1}>
                        {item.invoiceNumber ? `HĐ ${item.invoiceNumber}` : 'Chưa rõ số HĐ'}
                      </Text>
                      <StatusBadge label={badge.label} tone={badge.tone} />
                    </View>

                    <Text style={styles.supplierName} numberOfLines={2}>
                      {item.supplierName}
                    </Text>

                    <View style={styles.amountRow}>
                      <Text style={styles.dateMeta}>
                        Ngày lập: {formatVnDate(item.invoiceDate)}
                      </Text>
                      <Text style={styles.amountVal}>{formatVND(item.totalAmount)}</Text>
                    </View>

                    {hasWarning && !isRejected && (
                      <View style={styles.warnStrip}>
                        <Ionicons name="warning-outline" size={14} color={COLORS.danger} />
                        <Text style={styles.warnStripText}>
                          {ocrFailed
                            ? 'AI không phản hồi hoặc chưa đọc đủ dữ liệu hóa đơn. Vui lòng bấm Sửa để bổ sung tay trước khi xác nhận.'
                            : item.duplicateStatus === 'DUPLICATE'
                              ? 'Phát hiện trùng số hóa đơn và nhà cung cấp.'
                              : `MST người mua (${item.buyerTaxCode || 'trống'}) không khớp MST doanh nghiệp.`}
                        </Text>
                      </View>
                    )}

                    <View style={styles.actionsRow}>
                      <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => setDetailPurchase(item)}
                        style={styles.miniBtn}
                      >
                        <Ionicons name="eye-outline" size={14} color={COLORS.textSecondary} />
                        <Text style={styles.miniBtnText}>Chi tiết</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => handleOpenEdit(item)}
                        style={styles.miniBtn}
                      >
                        <Ionicons name="create-outline" size={14} color={COLORS.textSecondary} />
                        <Text style={styles.miniBtnText}>Sửa</Text>
                      </TouchableOpacity>

                      {isRejected && !hasWarning && (
                        <TouchableOpacity
                          activeOpacity={0.8}
                          disabled={processingId === item.id}
                          onPress={() => handleConfirmPurchase(item)}
                          style={[styles.miniBtn, styles.miniBtnPrimary]}
                        >
                          <Ionicons name="refresh-outline" size={14} color={COLORS.textInverse} />
                          <Text style={styles.miniBtnTextLight}>Khôi phục &amp; Hợp lệ</Text>
                        </TouchableOpacity>
                      )}

                      {!isRejected && item.paymentStatus !== 'PAID' && (
                        <TouchableOpacity
                          activeOpacity={0.8}
                          disabled={processingId === item.id || hasWarning}
                          onPress={() => handleConfirmPurchase(item)}
                          style={[
                            styles.miniBtn,
                            styles.miniBtnPrimary,
                            hasWarning && { opacity: 0.45 },
                          ]}
                        >
                          <Ionicons name="checkmark-outline" size={14} color={COLORS.textInverse} />
                          <Text style={styles.miniBtnTextLight}>
                            {hasWarning ? 'Cần sửa lỗi' : 'Xác nhận hợp lệ'}
                          </Text>
                        </TouchableOpacity>
                      )}

                      {!isRejected && (
                        <TouchableOpacity
                          activeOpacity={0.8}
                          onPress={() => {
                            setRejectTarget(item);
                            setRejectReason('');
                          }}
                          style={[styles.miniBtn, styles.miniBtnDanger]}
                        >
                          <Ionicons name="close-outline" size={14} color={COLORS.danger} />
                          <Text style={[styles.miniBtnText, { color: COLORS.danger }]}>Từ chối</Text>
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
            <View style={styles.searchRow}>
              <View style={styles.searchWrap}>
                <Ionicons name="search-outline" size={16} color={COLORS.textMuted} />
                <TextInput
                  value={salesSearch}
                  onChangeText={setSalesSearch}
                  placeholder="Tìm số hóa đơn, khách hàng..."
                  placeholderTextColor={COLORS.textMuted}
                  style={styles.searchInput}
                />
                {Boolean(salesSearch) && (
                  <TouchableOpacity onPress={() => setSalesSearch('')} hitSlop={8}>
                    <Ionicons name="close-circle" size={16} color={COLORS.textMuted} />
                  </TouchableOpacity>
                )}
              </View>

              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => void handleOpenCreateSales()}
                style={styles.actionPillPrimary}
              >
                <Ionicons name="add-outline" size={16} color={COLORS.textInverse} />
                <Text style={styles.actionPillPrimaryText} numberOfLines={1}>
                  Tạo HĐ
                </Text>
              </TouchableOpacity>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipsRow}
            >
              {(
                [
                  { key: 'ALL', label: 'Tất cả' },
                  { key: 'DRAFT', label: 'Bản nháp' },
                  { key: 'ISSUED', label: 'Đã phát hành' },
                  { key: 'PARTIALLY_PAID', label: 'Thu một phần' },
                  { key: 'PAID', label: 'Đã thu đủ' },
                ] as { key: SalesStatusFilter; label: string }[]
              ).map((chip) => {
                const active = salesStatus === chip.key;
                return (
                  <TouchableOpacity
                    key={chip.key}
                    activeOpacity={0.8}
                    onPress={() => setSalesStatus(chip.key)}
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

          {isLoadingSales ? (
            <View style={styles.listContent}>
              {Array.from({ length: 4 }).map((_, idx) => (
                <AppCard key={`ssk-${idx}`} style={{ gap: 8 }}>
                  <SkeletonBox width="45%" height={14} />
                  <SkeletonBox width="80%" height={16} />
                  <SkeletonBox width="55%" height={14} />
                </AppCard>
              ))}
            </View>
          ) : (
            <FlatList
              data={salesItems}
              keyExtractor={(item) => String(item.id)}
              contentContainerStyle={styles.listContent}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={() => {
                    setRefreshing(true);
                    void loadSales(true);
                  }}
                  tintColor={COLORS.primary}
                  colors={[COLORS.primary]}
                />
              }
              ListEmptyComponent={
                <EmptyState
                  icon="document-text-outline"
                  title="Chưa có hóa đơn bán ra nào"
                  description="Hóa đơn bán ra tạo từ hợp đồng hoặc biên bản nghiệm thu sẽ xuất hiện tại đây."
                />
              }
              renderItem={({ item }) => {
                const st = getSalesStatusBadge(item.invoiceStatus);
                return (
                  <AppCard style={styles.itemCard}>
                    <View style={styles.itemTop}>
                      <Text style={styles.invCode} numberOfLines={1}>
                        {item.invoiceNumber}
                      </Text>
                      <StatusBadge label={st.label} tone={st.tone} />
                    </View>

                    <Text style={styles.supplierName}>
                      {item.customer?.customerName || `Khách hàng #${item.customerId}`}
                    </Text>

                    <View style={styles.amountRow}>
                      <Text style={styles.dateMeta}>
                        Ngày lập: {formatVnDate(item.invoiceDate)}
                      </Text>
                      <Text style={styles.amountVal}>{formatVND(item.totalAmount)}</Text>
                    </View>

                    {Number(item.outstandingAmount) > 0 && (
                      <Text style={styles.debtText}>
                        Còn phải thu: {formatVND(item.outstandingAmount)}
                      </Text>
                    )}

                    <View style={styles.actionsRow}>
                      <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => setDetailSales(item)}
                        style={styles.miniBtn}
                      >
                        <Ionicons name="eye-outline" size={14} color={COLORS.textSecondary} />
                        <Text style={styles.miniBtnText}>Chi tiết</Text>
                      </TouchableOpacity>

                      {item.invoiceStatus === 'DRAFT' && (
                        <>
                          <TouchableOpacity
                            activeOpacity={0.8}
                            onPress={() => void handleOpenEditSales(item)}
                            style={styles.miniBtn}
                          >
                            <Ionicons name="create-outline" size={14} color={COLORS.textSecondary} />
                            <Text style={styles.miniBtnText}>Sửa</Text>
                          </TouchableOpacity>

                          <TouchableOpacity
                            activeOpacity={0.8}
                            disabled={processingId === item.id}
                            onPress={() => handleIssueSales(item)}
                            style={[styles.miniBtn, styles.miniBtnPrimary]}
                          >
                            <Ionicons name="send-outline" size={13} color={COLORS.textInverse} />
                            <Text style={styles.miniBtnTextLight}>Phát hành</Text>
                          </TouchableOpacity>
                        </>
                      )}

                      {item.invoiceStatus !== 'CANCELLED' && item.invoiceStatus !== 'PAID' && (
                        <TouchableOpacity
                          activeOpacity={0.8}
                          disabled={processingId === item.id}
                          onPress={() => handleCancelSales(item)}
                          style={[styles.miniBtn, styles.miniBtnDanger]}
                        >
                          <Ionicons name="close-outline" size={14} color={COLORS.danger} />
                          <Text style={[styles.miniBtnText, { color: COLORS.danger }]}>Hủy HĐ</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </AppCard>
                );
              }}
            />
          )}
        </>
      )}

      {/* Modal Chi tiết Hóa đơn mua vào (AppModal boxed - cuộn trọn vẹn không cắt chữ) */}
      <AppModal
        visible={Boolean(detailPurchase)}
        title={
          detailPurchase?.invoiceNumber
            ? `Hóa đơn ${detailPurchase.invoiceNumber}`
            : 'Chi tiết hóa đơn'
        }
        boxed
        onClose={() => setDetailPurchase(null)}
        footer={
          <AppButton
            title="Đóng"
            variant="secondary"
            fullWidth
            onPress={() => setDetailPurchase(null)}
          />
        }
      >
        {detailPurchase && isUnresolvedOcrFailure(detailPurchase) && (
          <View style={[styles.warnStrip, { marginBottom: 8 }]}>
            <Ionicons name="warning-outline" size={14} color={COLORS.danger} />
            <Text style={styles.warnStripText}>
              SỰ CỐ OCR: AI không phản hồi hoặc chưa đọc đủ dữ liệu hóa đơn. Vui lòng sửa bổ sung
              tay trước khi xác nhận.
            </Text>
          </View>
        )}
        <DetailRow label="Nhà cung cấp" value={detailPurchase?.supplierName} />
        <DetailRow label="MST người bán" value={detailPurchase?.sellerTaxCode || '—'} />
        <DetailRow label="MST người mua" value={detailPurchase?.buyerTaxCode || '—'} />
        <DetailRow label="Ngày lập" value={formatVnDate(detailPurchase?.invoiceDate)} />
        <DetailRow label="Hạn thanh toán" value={formatVnDate(detailPurchase?.dueDate)} />
        {detailPurchase?.subtotal != null && (
          <DetailRow label="Tiền trước thuế" value={formatVND(detailPurchase.subtotal)} />
        )}
        {detailPurchase?.taxAmount != null && (
          <DetailRow label="Thuế GTGT" value={formatVND(detailPurchase.taxAmount)} />
        )}
        <DetailRow label="Tổng tiền" value={formatVND(detailPurchase?.totalAmount)} strong />
        <DetailRow label="Trạng thái OCR" value={detailPurchase?.ocrStatus || '—'} />
        <DetailRow label="Kiểm tra trùng" value={detailPurchase?.duplicateStatus || '—'} />
        <DetailRow label="Đối chiếu MST mua" value={detailPurchase?.buyerTaxStatus || '—'} />
        <DetailRow
          label="Tệp chứng từ"
          value={detailPurchase?.document?.documentName || 'Không đính kèm'}
          isLast
        />
      </AppModal>

      {/* Modal Chi tiết Hóa đơn bán ra (AppModal boxed - cuộn trọn vẹn không cắt chữ) */}
      <AppModal
        visible={Boolean(detailSales)}
        title={`Hóa đơn ${detailSales?.invoiceNumber ?? ''}`}
        boxed
        onClose={() => setDetailSales(null)}
        footer={
          <AppButton
            title="Đóng"
            variant="secondary"
            fullWidth
            onPress={() => setDetailSales(null)}
          />
        }
      >
        <DetailRow label="Khách hàng" value={detailSales?.customer?.customerName || '—'} />
        <DetailRow label="MST khách hàng" value={detailSales?.customer?.taxCode || '—'} />
        <DetailRow label="Hợp đồng" value={detailSales?.contract?.contractCode || '—'} />
        <DetailRow label="Ngày lập" value={formatVnDate(detailSales?.invoiceDate)} />
        <DetailRow label="Hạn thanh toán" value={formatVnDate(detailSales?.dueDate)} />
        <DetailRow label="Tiền trước thuế" value={formatVND(detailSales?.subtotal)} />
        <DetailRow label="Thuế GTGT" value={formatVND(detailSales?.taxAmount)} />
        <DetailRow label="Tổng thanh toán" value={formatVND(detailSales?.totalAmount)} strong />
        <DetailRow label="Đã thu" value={formatVND(detailSales?.paidAmount)} />
        <DetailRow
          label="Còn phải thu"
          value={formatVND(detailSales?.outstandingAmount)}
          tone={Number(detailSales?.outstandingAmount) > 0 ? 'danger' : 'default'}
          isLast
        />
      </AppModal>

      {/* Modal Chỉnh sửa hóa đơn đầu vào */}
      <AppModal
        visible={Boolean(editTarget)}
        title="Sửa thông tin hóa đơn"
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
              onPress={() => void handleSaveEdit()}
              style={styles.flex}
            />
          </View>
        }
      >
        <Text style={styles.modalLabel}>Nhà cung cấp *</Text>
        <TextInput value={editSupplier} onChangeText={setEditSupplier} style={styles.modalInput} />
        <Text style={styles.modalLabel}>Số hóa đơn *</Text>
        <TextInput value={editNumber} onChangeText={setEditNumber} style={styles.modalInput} />
        <Text style={styles.modalLabel}>MST người bán</Text>
        <TextInput value={editSellerTax} onChangeText={setEditSellerTax} style={styles.modalInput} />
        <Text style={styles.modalLabel}>MST người mua</Text>
        <TextInput value={editBuyerTax} onChangeText={setEditBuyerTax} style={styles.modalInput} />
        <Text style={styles.modalLabel}>Ngày lập hóa đơn (YYYY-MM-DD)</Text>
        <TextInput
          value={editInvoiceDate}
          onChangeText={setEditInvoiceDate}
          placeholder="2026-12-24"
          placeholderTextColor={COLORS.textMuted}
          style={styles.modalInput}
        />
        <Text style={styles.modalLabel}>Hạn thanh toán (YYYY-MM-DD)</Text>
        <TextInput
          value={editDueDate}
          onChangeText={setEditDueDate}
          placeholder="2027-01-23"
          placeholderTextColor={COLORS.textMuted}
          style={styles.modalInput}
        />
        <Text style={styles.modalLabel}>Tiền trước thuế (VNĐ)</Text>
        <TextInput
          value={editSubtotal}
          onChangeText={(val) => {
            setEditSubtotal(val);
            if (val.trim() !== '' && Number.isFinite(Number(val))) {
              const tax = editTaxAmount.trim() !== '' ? Number(editTaxAmount) || 0 : 0;
              setEditTotal(String(Math.round(Number(val) + tax)));
            }
          }}
          keyboardType="numeric"
          style={styles.modalInput}
        />
        <Text style={styles.modalLabel}>Tiền thuế GTGT (VNĐ)</Text>
        <TextInput
          value={editTaxAmount}
          onChangeText={(val) => {
            setEditTaxAmount(val);
            if (
              val.trim() !== '' &&
              editSubtotal.trim() !== '' &&
              Number.isFinite(Number(val)) &&
              Number.isFinite(Number(editSubtotal))
            ) {
              setEditTotal(String(Math.round(Number(editSubtotal) + Number(val))));
            }
          }}
          keyboardType="numeric"
          style={styles.modalInput}
        />
        <Text style={styles.modalLabel}>Tổng tiền (VNĐ)</Text>
        <TextInput
          value={editTotal}
          onChangeText={setEditTotal}
          keyboardType="numeric"
          style={styles.modalInput}
        />
      </AppModal>

      {/* Modal Từ chối hóa đơn */}
      <AppModal
        visible={Boolean(rejectTarget)}
        title={`Từ chối hóa đơn #${rejectTarget?.invoiceNumber ?? ''}`}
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
        <Text style={styles.modalLabel}>Lý do từ chối</Text>
        <TextInput
          value={rejectReason}
          onChangeText={setRejectReason}
          multiline
          numberOfLines={3}
          textAlignVertical="top"
          placeholder="Ví dụ: Hóa đơn trùng lặp hoặc sai MST doanh nghiệp..."
          placeholderTextColor={COLORS.textMuted}
          style={[styles.modalInput, { minHeight: 86 }]}
        />
      </AppModal>

      <SalesInvoiceFormModal
        visible={salesFormOpen}
        editing={editingSales}
        customers={customers}
        contracts={contracts}
        onClose={() => setSalesFormOpen(false)}
        onSaved={() => void loadSales(true)}
      />
    </View>
  );
};

const DetailRow: React.FC<{
  label: string;
  value?: string | null;
  strong?: boolean;
  tone?: 'danger' | 'default';
  isLast?: boolean;
}> = ({ label, value, strong = false, tone = 'default', isLast = false }) => (
  <View style={[styles.detailRow, isLast && styles.detailRowLast]}>
    <Text style={styles.detailLabel}>{label}</Text>
    <Text
      style={[
        styles.detailVal,
        strong && { color: COLORS.primary, fontWeight: '800' },
        tone === 'danger' && { color: COLORS.danger, fontWeight: '800' },
      ]}
    >
      {value || '—'}
    </Text>
  </View>
);

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  flex: { flex: 1 },
  headerActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: RADIUS.md,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
  },
  headerActionText: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textInverse },
  modeSwitch: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    gap: SPACING.sm,
  },
  modeBtn: {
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
  modeBtnActive: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primaryAccent,
  },
  modeText: { flexShrink: 1, fontSize: FONT_SIZE.sm, fontWeight: '700', color: COLORS.textMuted },
  modeTextActive: { color: COLORS.primary },
  filterPanel: {
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    gap: SPACING.sm,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchWrap: {
    flex: 1,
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
  actionPillSoft: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 40,
    paddingHorizontal: 10,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    backgroundColor: COLORS.primarySoft,
  },
  actionPillSoftText: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.primary },
  actionPillPrimary: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primary,
  },
  actionPillPrimaryText: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textInverse },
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
  cardWarn: { borderLeftWidth: 4, borderLeftColor: COLORS.danger },
  itemTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  invCode: {
    flex: 1,
    flexShrink: 1,
    fontSize: FONT_SIZE.xs,
    fontWeight: '800',
    color: COLORS.primary,
  },
  supplierName: { fontSize: FONT_SIZE.md, fontWeight: '700', color: COLORS.textPrimary },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 2,
  },
  dateMeta: { flex: 1, flexShrink: 1, fontSize: FONT_SIZE.xs, color: COLORS.textMuted },
  amountVal: { flexShrink: 0, fontSize: FONT_SIZE.md, fontWeight: '800', color: COLORS.primary },
  debtText: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.danger },
  warnStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    padding: 8,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.dangerBg,
    borderWidth: 1,
    borderColor: COLORS.dangerBorder,
    marginTop: 2,
  },
  warnStripText: { flex: 1, fontSize: FONT_SIZE.xs, color: COLORS.danger, fontWeight: '600' },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  miniBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
  },
  miniBtnPrimary: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  miniBtnDanger: { backgroundColor: COLORS.dangerBg, borderColor: COLORS.dangerBorder },
  miniBtnText: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textPrimary },
  miniBtnTextLight: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textInverse },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  detailRowLast: {
    borderBottomWidth: 0,
    paddingBottom: 2,
  },
  detailLabel: {
    flexShrink: 0,
    maxWidth: '44%',
    fontSize: FONT_SIZE.xs,
    color: COLORS.textMuted,
    fontWeight: '600',
    lineHeight: 19,
  },
  detailVal: {
    flex: 1,
    flexShrink: 1,
    textAlign: 'right',
    fontSize: FONT_SIZE.sm,
    color: COLORS.textPrimary,
    fontWeight: '600',
    lineHeight: 20,
  },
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
  modalFooter: { flexDirection: 'row', gap: SPACING.sm },
});
