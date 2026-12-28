// src/screens/tax/TaxCalendarScreen.tsx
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
import {
  AppButton,
  AppCard,
  EmptyState,
  ScreenHeader,
  SkeletonBox,
  StatusBadge,
  type BadgeTone,
} from '../../components/common';
import { ApprovalStatus, LegalPeriodComputedStatus } from '../../constants/status';
import { useAuth } from '../../context/AuthContext';
import {
  completeLegalObligationPeriod,
  deleteLegalObligationPeriod,
  getLegalObligationPeriods,
  getLegalObligationTypes,
  type LegalObligationPeriodData,
  type LegalObligationTypeItem,
} from '../../services/legalService';
import {
  generateTaxDeclaration,
  getTaxDeclarationById,
  getTaxDeclarations,
  previewTaxDeclaration,
  type TaxDeclarationCalculationResult,
  type TaxDeclarationDetail,
  type TaxDeclarationSummary,
  type TaxPeriodType,
} from '../../services/taxService';
import { COLORS } from '../../theme/colors';
import { FONT_SIZE, RADIUS, SPACING } from '../../theme/tokens';
import { formatVnDate, getCurrentQuarter } from '../../utils/dateVn';
import { formatVND } from '../../utils/format';
import { getJsonStorage, getScopedStorageKey, setJsonStorage, STORAGE_KEYS } from '../../utils/storage';
import {
  BhxhConfigModal,
  BhxhPaymentModal,
  calcInsuranceAmounts,
  DEFAULT_INSURANCE_CONFIG,
  DEFAULT_INSURANCE_HISTORY,
  VatHistoryModal,
  type InsuranceConfig,
  type InsuranceHistoryItem,
} from './BhxhModals';
import { LegalCreateModal, PeriodUpdateModal, VatDraftDetailModal } from './TaxModals';

type TaxTab = 'legal' | 'vat';
type LegalFilter = '' | 'OVERDUE' | 'UPCOMING' | 'COMPLETED';

const getLegalStatusMeta = (status: string): { label: string; tone: BadgeTone } => {
  switch (status) {
    case LegalPeriodComputedStatus.OVERDUE:
      return { label: 'Quá hạn', tone: 'danger' };
    case LegalPeriodComputedStatus.UPCOMING:
      return { label: 'Sắp đến hạn', tone: 'warning' };
    case LegalPeriodComputedStatus.COMPLETED:
      return { label: 'Đã hoàn thành', tone: 'success' };
    case LegalPeriodComputedStatus.IN_PROGRESS:
      return { label: 'Đang thực hiện', tone: 'info' };
    default:
      return { label: 'Chưa đến hạn', tone: 'neutral' };
  }
};

export const TaxCalendarScreen: React.FC = () => {
  const navigation = useNavigation();
  const { user, company } = useAuth();
  const bhxhConfigKey = getScopedStorageKey(STORAGE_KEYS.INSURANCE_CONFIG, company?.id, user?.id);
  const bhxhHistoryKey = getScopedStorageKey(STORAGE_KEYS.INSURANCE_HISTORY, company?.id, user?.id);
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;

  const [activeTab, setActiveTab] = useState<TaxTab>('legal');
  const [legalFilter, setLegalFilter] = useState<LegalFilter>('');
  const [periods, setPeriods] = useState<LegalObligationPeriodData[]>([]);
  const [obligationTypes, setObligationTypes] = useState<LegalObligationTypeItem[]>([]);
  const [isLoadingLegal, setIsLoadingLegal] = useState<boolean>(true);
  const [completingId, setCompletingId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [createLegalOpen, setCreateLegalOpen] = useState<boolean>(false);
  const [updatePeriodTarget, setUpdatePeriodTarget] = useState<LegalObligationPeriodData | null>(
    null
  );

  const [taxPeriodType, setTaxPeriodType] = useState<TaxPeriodType>('QUARTER');
  const [selectedQuarter, setSelectedQuarter] = useState<number>(getCurrentQuarter(now));
  const [selectedTaxMonth, setSelectedTaxMonth] = useState<number>(currentMonth);
  const [taxYear, setTaxYear] = useState<number>(currentYear);
  const [item22Input, setItem22Input] = useState<string>('0');
  const [hasManualItem22, setHasManualItem22] = useState<boolean>(false);
  const [taxCalc, setTaxCalc] = useState<TaxDeclarationCalculationResult | null>(null);
  const [taxDrafts, setTaxDrafts] = useState<TaxDeclarationSummary[]>([]);
  const [approvedDraftId, setApprovedDraftId] = useState<number | null>(null);
  const [isLoadingVat, setIsLoadingVat] = useState<boolean>(false);
  const [isGeneratingDraft, setIsGeneratingDraft] = useState<boolean>(false);
  const [selectedDraftDetail, setSelectedDraftDetail] = useState<TaxDeclarationDetail | null>(null);
  const [loadingDraftId, setLoadingDraftId] = useState<number | null>(null);
  const [vatHistoryOpen, setVatHistoryOpen] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);

  // BHXH reminder & payment state
  const [bhxhConfig, setBhxhConfig] = useState<InsuranceConfig>(DEFAULT_INSURANCE_CONFIG);
  const [bhxhHistory, setBhxhHistory] = useState<InsuranceHistoryItem[]>(DEFAULT_INSURANCE_HISTORY);
  const [bhxhConfigOpen, setBhxhConfigOpen] = useState<boolean>(false);
  const [bhxhPaymentOpen, setBhxhPaymentOpen] = useState<boolean>(false);

  useEffect(() => {
    void Promise.all([
      getJsonStorage<InsuranceConfig>(bhxhConfigKey, DEFAULT_INSURANCE_CONFIG),
      getJsonStorage<InsuranceHistoryItem[]>(bhxhHistoryKey, DEFAULT_INSURANCE_HISTORY),
    ]).then(([cfg, hist]) => {
      setBhxhConfig(cfg);
      setBhxhHistory(hist);
    });
  }, [bhxhConfigKey, bhxhHistoryKey]);

  const { total: totalBhxhAmount } = calcInsuranceAmounts(bhxhConfig);
  const bhxhDeadlineDate = new Date(currentYear, currentMonth - 1, bhxhConfig.deadlineDay);
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const daysUntilBhxh = Math.round(
    (bhxhDeadlineDate.getTime() - startToday.getTime()) / (1000 * 60 * 60 * 24)
  );
  const isBhxhReminderUrgent =
    !bhxhConfig.isPaid &&
    bhxhConfig.autoRemindEnabled &&
    daysUntilBhxh >= 0 &&
    daysUntilBhxh <= bhxhConfig.remindDaysBefore;

  const handleSaveBhxhConfig = async () => {
    await setJsonStorage(bhxhConfigKey, bhxhConfig);
    setBhxhConfigOpen(false);
    Alert.alert('Thành công', 'Đã lưu cấu hình nhắc đóng BHXH!');
  };

  const handleMarkBhxhPaid = async () => {
    const mm = String(currentMonth).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const hh = String(now.getHours()).padStart(2, '0');
    const min = String(now.getMinutes()).padStart(2, '0');
    const paidDateStr = `${dd}/${mm}/${currentYear} ${hh}:${min}`;
    const nextCfg: InsuranceConfig = {
      ...bhxhConfig,
      isPaid: true,
      paidDate: paidDateStr,
    };
    const nextHist: InsuranceHistoryItem[] = [
      {
        id: `BH-${currentMonth}-${Date.now()}`,
        period: `Tháng ${mm}/${currentYear}`,
        amount: formatVND(totalBhxhAmount),
        payDate: paidDateStr,
        bankRef: `FT${String(Date.now()).slice(-10)}`,
        status: 'Đã đánh dấu nộp (chưa đồng bộ BHXH)',
        agency: bhxhConfig.agencyName || 'Chưa cấu hình',
      },
      ...bhxhHistory,
    ];
    setBhxhConfig(nextCfg);
    setBhxhHistory(nextHist);
    await Promise.all([
      setJsonStorage(bhxhConfigKey, nextCfg),
      setJsonStorage(bhxhHistoryKey, nextHist),
    ]);
    setBhxhPaymentOpen(false);
    Alert.alert(
      'Đã xác nhận nộp BHXH',
      `Đã ghi nhận nộp ${formatVND(totalBhxhAmount)} kỳ Tháng ${mm}/${currentYear}.`
    );
  };

  const loadLegal = useCallback(
    async (isPull = false) => {
      if (!isPull) setIsLoadingLegal(true);
      try {
        const res = await getLegalObligationPeriods({
          year: currentYear,
          status: legalFilter || undefined,
        });
        if (res.success && Array.isArray(res.data)) {
          setPeriods(res.data);
        }
      } finally {
        setIsLoadingLegal(false);
        setRefreshing(false);
      }
    },
    [currentYear, legalFilter]
  );

  const activePeriodValue = taxPeriodType === 'MONTH' ? selectedTaxMonth : selectedQuarter;
  const activePeriodLabel =
    taxPeriodType === 'MONTH'
      ? `Tháng ${selectedTaxMonth}/${taxYear}`
      : `Quý ${selectedQuarter}/${taxYear}`;

  const loadVat = useCallback(
    async (isPull = false, overrideItem22?: number) => {
      if (!isPull) setIsLoadingVat(true);
      try {
        const draftsRes = await getTaxDeclarations({ year: taxYear });
        const drafts =
          draftsRes.success && Array.isArray(draftsRes.data) ? draftsRes.data : [];
        setTaxDrafts(drafts);

        const approved = drafts.find(
          (d) => d.status === ApprovalStatus.APPROVED && d.periodName === activePeriodLabel
        );
        if (approved && overrideItem22 === undefined) {
          const detailRes = await getTaxDeclarationById(approved.id);
          if (detailRes.success && detailRes.data) {
            setTaxCalc(detailRes.data.calculation);
            setItem22Input(
              String(detailRes.data.calculation.indicators.item22_previousVatDeduction || 0)
            );
            setHasManualItem22(false);
            setApprovedDraftId(approved.id);
            return;
          }
        }

        setApprovedDraftId(null);
        const manualVal =
          overrideItem22 !== undefined
            ? overrideItem22
            : hasManualItem22
              ? Number(item22Input.replace(/[^\d]/g, '')) || 0
              : undefined;
        const previewRes = await previewTaxDeclaration({
          periodType: taxPeriodType,
          periodValue: activePeriodValue,
          year: taxYear,
          ...(manualVal !== undefined ? { item22PreviousDeduction: manualVal } : {}),
        });
        if (previewRes.success && previewRes.data) {
          setTaxCalc(previewRes.data);
          if (manualVal === undefined) {
            setItem22Input(String(previewRes.data.indicators.item22_previousVatDeduction || 0));
          }
        }
      } finally {
        setIsLoadingVat(false);
        setRefreshing(false);
      }
    },
    [taxPeriodType, activePeriodValue, activePeriodLabel, taxYear, item22Input, hasManualItem22]
  );

  useEffect(() => {
    if (activeTab === 'legal') {
      void loadLegal();
    } else {
      void loadVat();
    }
    // Chỉ tự tải lại khi chuyển tab hoặc đổi kỳ/năm; item22Input dùng nút "Tính lại"
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, taxPeriodType, selectedQuarter, selectedTaxMonth, taxYear, legalFilter]);

  const handleOpenCreateLegal = async () => {
    if (obligationTypes.length === 0) {
      const typesRes = await getLegalObligationTypes();
      if (typesRes.success && Array.isArray(typesRes.data)) {
        setObligationTypes(typesRes.data);
      }
    }
    setCreateLegalOpen(true);
  };

  const handleGenerateVatDraft = async () => {
    const manualVal = hasManualItem22 ? Number(item22Input.replace(/[^\d]/g, '')) || 0 : undefined;
    setIsGeneratingDraft(true);
    try {
      const res = await generateTaxDeclaration({
        periodType: taxPeriodType,
        periodValue: activePeriodValue,
        year: taxYear,
        ...(manualVal !== undefined ? { item22PreviousDeduction: manualVal } : {}),
      });
      if (res.success && res.data) {
        Alert.alert('Đã lập bản nháp', `Tạo ${res.data.title} thành công!`);
        setSelectedDraftDetail(res.data);
        await loadVat(true);
      } else {
        Alert.alert('Lỗi', res.message || 'Không thể lập bản nháp tờ khai thuế.');
      }
    } finally {
      setIsGeneratingDraft(false);
    }
  };

  const handleOpenDraftDetail = async (id: number) => {
    setLoadingDraftId(id);
    try {
      const res = await getTaxDeclarationById(id);
      if (res.success && res.data) {
        setSelectedDraftDetail(res.data);
      } else {
        Alert.alert('Lỗi', res.message || 'Không thể tải chi tiết tờ khai.');
      }
    } finally {
      setLoadingDraftId(null);
    }
  };

  const handleCompletePeriod = (item: LegalObligationPeriodData) => {
    Alert.alert(
      'Xác nhận hoàn thành nghĩa vụ?',
      `${item.obligation.obligationName}\nKỳ: ${item.periodName}`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Hoàn thành',
          onPress: async () => {
            setCompletingId(item.id);
            try {
              const res = await completeLegalObligationPeriod(item.id);
              if (res.success) {
                Alert.alert('Thành công', 'Đã đánh dấu hoàn thành kỳ nghĩa vụ pháp lý!');
                await loadLegal(true);
              } else {
                Alert.alert('Lỗi', res.message || 'Không thể cập nhật kỳ nghĩa vụ.');
              }
            } finally {
              setCompletingId(null);
            }
          },
        },
      ]
    );
  };

  const handleDeletePeriod = (item: LegalObligationPeriodData) => {
    Alert.alert(
      'Xóa kỳ nghĩa vụ pháp lý?',
      `${item.obligation.obligationName}\nKỳ: ${item.periodName}`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Xóa',
          style: 'destructive',
          onPress: async () => {
            setDeletingId(item.id);
            try {
              const res = await deleteLegalObligationPeriod(item.id);
              if (res.success) {
                Alert.alert('Thành công', 'Đã xóa kỳ nghĩa vụ pháp lý!');
                await loadLegal(true);
              } else {
                Alert.alert('Lỗi', res.message || 'Không thể xóa kỳ nghĩa vụ.');
              }
            } finally {
              setDeletingId(null);
            }
          },
        },
      ]
    );
  };

  const ind = taxCalc?.indicators;

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Pháp lý & Thuế"
        subtitle={`Năm ${currentYear} • Mẫu 01/GTGT`}
        onPressBack={() => navigation.goBack()}
      />

      <View style={styles.tabSwitch}>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => setActiveTab('legal')}
          style={[styles.tabBtn, activeTab === 'legal' && styles.tabBtnActive]}
        >
          <Ionicons
            name="calendar-outline"
            size={15}
            color={activeTab === 'legal' ? COLORS.primary : COLORS.textMuted}
          />
          <Text style={[styles.tabText, activeTab === 'legal' && styles.tabTextActive]}>
            Lịch pháp lý
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => setActiveTab('vat')}
          style={[styles.tabBtn, activeTab === 'vat' && styles.tabBtnActive]}
        >
          <Ionicons
            name="document-text-outline"
            size={15}
            color={activeTab === 'vat' ? COLORS.primary : COLORS.textMuted}
          />
          <Text style={[styles.tabText, activeTab === 'vat' && styles.tabTextActive]}>
            Tờ khai 01/GTGT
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
              if (activeTab === 'legal') void loadLegal(true);
              else void loadVat(true);
            }}
            tintColor={COLORS.primary}
            colors={[COLORS.primary]}
          />
        }
      >
        {activeTab === 'legal' ? (
          <>
            {/* Banner / Thẻ Nghĩa vụ Bảo hiểm (BHXH - BHYT - BHTN) */}
            {bhxhConfig.isPaid ? (
              <AppCard style={styles.bhxhPaidCard}>
                <View style={styles.rowBetween}>
                  <View style={styles.bhxhHeadLeft}>
                    <Ionicons name="checkmark-circle" size={18} color={COLORS.success} />
                    <Text style={[styles.bhxhTitle, { color: COLORS.success }]}>
                      Đã đóng BHXH Tháng {currentMonth}/{currentYear}
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => setBhxhConfigOpen(true)}>
                    <Text style={styles.linkBtnText}>Cấu hình</Text>
                  </TouchableOpacity>
                </View>
                <Text style={styles.mutedSub}>
                  Số tiền: {formatVND(totalBhxhAmount)} • Xác nhận lúc {bhxhConfig.paidDate || 'hôm nay'}
                </Text>
              </AppCard>
            ) : (
              <AppCard
                style={isBhxhReminderUrgent ? styles.bhxhUrgentCard : styles.bhxhInfoCard}
              >
                <View style={styles.rowBetween}>
                  <View style={styles.bhxhHeadLeft}>
                    <Ionicons
                      name={isBhxhReminderUrgent ? 'notifications' : 'heart-outline'}
                      size={17}
                      color={isBhxhReminderUrgent ? COLORS.warning : COLORS.primary}
                    />
                    <Text
                      style={[
                        styles.bhxhTitle,
                        isBhxhReminderUrgent && { color: COLORS.warning },
                      ]}
                    >
                      Nhắc đóng BHXH Tháng {currentMonth}/{currentYear}
                    </Text>
                  </View>
                  <StatusBadge
                    label={
                      daysUntilBhxh < 0
                        ? `Quá hạn ${Math.abs(daysUntilBhxh)} ngày`
                        : daysUntilBhxh === 0
                          ? 'Hạn hôm nay'
                          : `Còn ${daysUntilBhxh} ngày`
                    }
                    tone={daysUntilBhxh <= 3 ? 'warning' : 'info'}
                  />
                </View>
                <Text style={styles.bhxhDesc}>
                  Hạn ngày {bhxhConfig.deadlineDay}/{currentMonth}/{currentYear} • Dự kiến nộp{' '}
                  {formatVND(totalBhxhAmount)} ({bhxhConfig.employeesCount} nhân sự)
                </Text>
                <View style={styles.periodActionsRow}>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => setBhxhConfigOpen(true)}
                    style={styles.miniActionBtn}
                  >
                    <Ionicons name="settings-outline" size={14} color={COLORS.textSecondary} />
                    <Text style={styles.miniActionText}>Cấu hình &amp; Lịch sử</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => setBhxhPaymentOpen(true)}
                    style={[styles.miniActionBtn, styles.miniActionSoft]}
                  >
                    <Ionicons name="card-outline" size={14} color={COLORS.primary} />
                    <Text style={[styles.miniActionText, { color: COLORS.primary }]}>
                      Nộp tiền BHXH
                    </Text>
                  </TouchableOpacity>
                </View>
              </AppCard>
            )}

            <View style={styles.legalToolbar}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipsRow}
                style={styles.flex}
              >
                {(
                  [
                    { key: '', label: 'Tất cả' },
                    { key: 'OVERDUE', label: 'Quá hạn' },
                    { key: 'UPCOMING', label: 'Sắp đến hạn' },
                    { key: 'COMPLETED', label: 'Hoàn thành' },
                  ] as { key: LegalFilter; label: string }[]
                ).map((c) => {
                  const active = legalFilter === c.key;
                  return (
                    <TouchableOpacity
                      key={c.key || 'all'}
                      onPress={() => setLegalFilter(c.key)}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {c.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => void handleOpenCreateLegal()}
                style={styles.addBtn}
              >
                <Ionicons name="add-outline" size={16} color={COLORS.textInverse} />
                <Text style={styles.addBtnText}>Thêm mới</Text>
              </TouchableOpacity>
            </View>

            {isLoadingLegal ? (
              Array.from({ length: 3 }).map((_, idx) => (
                <AppCard key={`lsk-${idx}`} style={{ gap: 8 }}>
                  <SkeletonBox width="70%" height={15} />
                  <SkeletonBox width="45%" height={12} />
                </AppCard>
              ))
            ) : periods.length === 0 ? (
              <EmptyState
                icon="calendar-clear-outline"
                title="Không có kỳ nghĩa vụ pháp lý nào"
                description="Các nghĩa vụ thuế, BHXH và báo cáo định kỳ trong năm sẽ hiển thị ở đây."
              />
            ) : (
              periods.map((item) => {
                const st = getLegalStatusMeta(item.computedStatus);
                const isDone = item.computedStatus === LegalPeriodComputedStatus.COMPLETED;
                const remainingLabel = isDone
                  ? item.completedDate
                    ? `Xong ngày ${formatVnDate(item.completedDate)}`
                    : 'Đã hoàn thành'
                  : item.daysRemaining < 0
                    ? `Quá hạn ${Math.abs(item.daysRemaining)} ngày`
                    : item.daysRemaining === 0
                      ? 'Đến hạn hôm nay'
                      : `Còn ${item.daysRemaining} ngày`;

                return (
                  <AppCard
                    key={item.id}
                    style={[
                      styles.itemCard,
                      st.tone === 'danger' && { borderLeftWidth: 4, borderLeftColor: COLORS.danger },
                    ]}
                  >
                    <View style={styles.rowBetween}>
                      <Text style={styles.itemTitle} numberOfLines={2}>
                        {item.obligation.obligationName}
                      </Text>
                      <StatusBadge label={st.label} tone={st.tone} />
                    </View>
                    <Text style={styles.mutedSub}>
                      {item.periodName}
                      {item.obligation.obligationType?.typeName
                        ? ` • ${item.obligation.obligationType.typeName}`
                        : ''}
                    </Text>
                    <View style={styles.rowBetween}>
                      <Text style={styles.dueText}>Hạn chót: {formatVnDate(item.dueDate)}</Text>
                      <Text style={styles.remainingText}>{remainingLabel}</Text>
                    </View>
                    {Boolean(item.note) && <Text style={styles.mutedSub}>Ghi chú: {item.note}</Text>}
                    <View style={styles.periodActionsRow}>
                      <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => setUpdatePeriodTarget(item)}
                        style={styles.miniActionBtn}
                      >
                        <Ionicons name="create-outline" size={14} color={COLORS.textSecondary} />
                        <Text style={styles.miniActionText}>Cập nhật</Text>
                      </TouchableOpacity>

                      {!isDone && (
                        <TouchableOpacity
                          activeOpacity={0.8}
                          disabled={completingId === item.id}
                          onPress={() => handleCompletePeriod(item)}
                          style={[styles.miniActionBtn, styles.miniActionSoft]}
                        >
                          <Ionicons
                            name="checkmark-circle-outline"
                            size={15}
                            color={COLORS.primary}
                          />
                          <Text style={[styles.miniActionText, { color: COLORS.primary }]}>
                            {completingId === item.id ? 'Đang lưu...' : 'Hoàn thành'}
                          </Text>
                        </TouchableOpacity>
                      )}

                      <TouchableOpacity
                        activeOpacity={0.8}
                        disabled={deletingId === item.id}
                        onPress={() => handleDeletePeriod(item)}
                        style={[
                          styles.miniActionBtn,
                          { borderColor: COLORS.dangerBorder, backgroundColor: COLORS.dangerBg },
                        ]}
                      >
                        <Ionicons name="trash-outline" size={14} color={COLORS.danger} />
                        <Text style={[styles.miniActionText, { color: COLORS.danger }]}>
                          {deletingId === item.id ? '...' : 'Xóa'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </AppCard>
                );
              })
            )}
          </>
        ) : (
          <>
            {/* Chọn loại kỳ (Quý / Tháng) & Năm đồng bộ web */}
            <View style={styles.chipsRow}>
              {(
                [
                  { key: 'QUARTER', label: 'Theo Quý' },
                  { key: 'MONTH', label: 'Theo Tháng' },
                ] as { key: TaxPeriodType; label: string }[]
              ).map((pt) => {
                const active = taxPeriodType === pt.key;
                return (
                  <TouchableOpacity
                    key={pt.key}
                    onPress={() => {
                      setHasManualItem22(false);
                      setTaxPeriodType(pt.key);
                    }}
                    style={[styles.chip, styles.flex, active && styles.chipActive]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        { textAlign: 'center' },
                        active && styles.chipTextActive,
                      ]}
                    >
                      {pt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
              {[currentYear - 1, currentYear, currentYear + 1].map((yr) => {
                const active = taxYear === yr;
                return (
                  <TouchableOpacity
                    key={yr}
                    onPress={() => {
                      setHasManualItem22(false);
                      setTaxYear(yr);
                    }}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{yr}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Chọn Quý hoặc Tháng */}
            {taxPeriodType === 'QUARTER' ? (
              <View style={styles.chipsRow}>
                {[1, 2, 3, 4].map((q) => {
                  const active = selectedQuarter === q;
                  return (
                    <TouchableOpacity
                      key={q}
                      onPress={() => {
                        setHasManualItem22(false);
                        setSelectedQuarter(q);
                      }}
                      style={[styles.chip, styles.flex, active && styles.chipActive]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          { textAlign: 'center' },
                          active && styles.chipTextActive,
                        ]}
                      >
                        Quý {q}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ) : (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipsRow}
              >
                {Array.from({ length: 12 }, (_, idx) => idx + 1).map((m) => {
                  const active = selectedTaxMonth === m;
                  return (
                    <TouchableOpacity
                      key={m}
                      onPress={() => {
                        setHasManualItem22(false);
                        setSelectedTaxMonth(m);
                      }}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        Tháng {m}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}

            {/* Nhập chỉ tiêu [22] */}
            <AppCard style={styles.item22Card}>
              <Text style={styles.item22Label}>Thuế GTGT còn được khấu trừ kỳ trước [22] (đ)</Text>
              <View style={styles.item22Row}>
                <TextInput
                  value={item22Input}
                  onChangeText={(v) => {
                    setHasManualItem22(true);
                    setItem22Input(v.replace(/[^\d]/g, ''));
                  }}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor={COLORS.textMuted}
                  style={styles.item22Input}
                />
                <AppButton
                  title="Tính lại"
                  variant="secondary"
                  onPress={() => {
                    const num = Number(item22Input.replace(/[^\d]/g, '')) || 0;
                    void loadVat(false, hasManualItem22 ? num : undefined);
                  }}
                  style={styles.recalcBtn}
                />
              </View>
            </AppCard>

            <AppCard style={styles.vatCard}>
              <View style={styles.rowBetween}>
                <Text style={styles.vatTitle}>
                  Mẫu 01/GTGT • {taxCalc?.periodName || activePeriodLabel}
                </Text>
                <StatusBadge
                  label={approvedDraftId ? 'Đã duyệt' : 'Tính trực tiếp'}
                  tone={approvedDraftId ? 'success' : 'primary'}
                />
              </View>

              {isLoadingVat ? (
                <View style={{ gap: 10, marginTop: 8 }}>
                  <SkeletonBox height={18} />
                  <SkeletonBox height={18} />
                  <SkeletonBox height={18} />
                  <SkeletonBox height={22} />
                </View>
              ) : taxCalc ? (
                <View style={styles.vatTable}>
                  <VatRow code="[22]" label="Thuế GTGT kỳ trước chuyển sang" val={ind?.item22_previousVatDeduction} />
                  <VatRow code="[23]" label="Giá trị HHDV mua vào chưa thuế" val={ind?.item23_inputPreTaxAmount} />
                  <VatRow code="[24]" label="Thuế GTGT HHDV mua vào" val={ind?.item24_inputTaxAmount} />
                  <VatRow code="[25]" label="Thuế GTGT đầu vào được khấu trừ" val={ind?.item25_deductibleInputTax} highlight />
                  <VatRow code="[34]" label="Tổng doanh thu HHDV bán ra" val={ind?.item34_totalRevenue} />
                  <VatRow code="[35]" label="Tổng thuế GTGT bán ra" val={ind?.item35_totalOutputTax} />
                  <VatRow code="[36]" label="Thuế GTGT phát sinh trong kỳ" val={ind?.item36_taxDifference} />
                  <VatRow code="[40]" label="Thuế GTGT còn phải nộp trong kỳ" val={ind?.item40_taxPayable} highlight />
                  <VatRow code="[43]" label="Khấu trừ chuyển kỳ sau" val={ind?.item43_taxCarriedForward} highlight />

                  <Text style={styles.vatFootNote}>
                    Đối soát: {taxCalc.inputInvoicesSummary.validInvoicesCount} HĐ đầu vào hợp lệ •{' '}
                    {taxCalc.inputInvoicesSummary.invalidInvoicesCount} HĐ loại trừ •{' '}
                    {taxCalc.outputInvoicesSummary.totalInvoicesCount} HĐ bán ra.
                  </Text>

                  <AppButton
                    title="Lập bản nháp 01/GTGT"
                    isLoading={isGeneratingDraft}
                    onPress={() => void handleGenerateVatDraft()}
                    style={{ marginTop: 8 }}
                    leftIcon={
                      <Ionicons name="document-text-outline" size={16} color={COLORS.textInverse} />
                    }
                  />
                </View>
              ) : (
                <EmptyState icon="document-outline" title="Chưa có dữ liệu tờ khai thuế" />
              )}
            </AppCard>

            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>
                Bản nháp tờ khai năm {taxYear} ({taxDrafts.length})
              </Text>
              <TouchableOpacity activeOpacity={0.75} onPress={() => setVatHistoryOpen(true)}>
                <Text style={styles.linkBtnText}>Lịch sử nộp ({taxDrafts.length})</Text>
              </TouchableOpacity>
            </View>
            {taxDrafts.length === 0 ? (
              <EmptyState
                icon="folder-open-outline"
                title={`Chưa có bản nháp năm ${currentYear}`}
                description="Bản nháp đã lưu từ hệ thống sẽ đồng bộ tại đây."
              />
            ) : (
              taxDrafts.map((d) => (
                <AppCard key={d.id} style={styles.itemCard}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.itemTitle} numberOfLines={1}>
                      #{d.id} •{' '}
                      {(d.title || '')
                        .replace(/^Bản\s+nháp\s+Tờ\s+khai\s+thuế\s+GTGT\s+/i, 'Tờ khai GTGT ')
                        .replace(/\s*\(Mẫu\s*01\/GTGT\)/gi, '')}
                    </Text>
                    <StatusBadge
                      label={
                        d.status === ApprovalStatus.APPROVED
                          ? 'Đã duyệt'
                          : d.status === ApprovalStatus.REJECTED
                            ? 'Từ chối'
                            : 'Chờ duyệt'
                      }
                      tone={
                        d.status === ApprovalStatus.APPROVED
                          ? 'success'
                          : d.status === ApprovalStatus.REJECTED
                            ? 'danger'
                            : 'warning'
                      }
                    />
                  </View>
                  <Text style={styles.mutedSub}>
                    Phải nộp [40]: {formatVND(d.item40_taxPayable)} • Khấu trừ [43]:{' '}
                    {formatVND(d.item43_taxCarriedForward)}
                  </Text>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    disabled={loadingDraftId === d.id}
                    onPress={() => void handleOpenDraftDetail(d.id)}
                    style={[styles.miniActionBtn, styles.miniActionSoft, { marginTop: 4 }]}
                  >
                    <Ionicons name="eye-outline" size={14} color={COLORS.primary} />
                    <Text style={[styles.miniActionText, { color: COLORS.primary }]}>
                      {loadingDraftId === d.id
                        ? 'Đang tải...'
                        : d.status === ApprovalStatus.PENDING
                          ? 'Xem chi tiết & Phê duyệt'
                          : 'Xem chi tiết & Chia sẻ'}
                    </Text>
                  </TouchableOpacity>
                </AppCard>
              ))
            )}
          </>
        )}
      </ScrollView>

      <LegalCreateModal
        visible={createLegalOpen}
        types={obligationTypes}
        onClose={() => setCreateLegalOpen(false)}
        onCreated={() => void loadLegal(true)}
      />

      <PeriodUpdateModal
        target={updatePeriodTarget}
        onClose={() => setUpdatePeriodTarget(null)}
        onUpdated={() => void loadLegal(true)}
      />

      <VatDraftDetailModal
        draft={selectedDraftDetail}
        onClose={() => setSelectedDraftDetail(null)}
        onApproved={() => void loadVat(true)}
      />

      <BhxhConfigModal
        visible={bhxhConfigOpen}
        config={bhxhConfig}
        history={bhxhHistory}
        onChangeConfig={setBhxhConfig}
        onSave={() => void handleSaveBhxhConfig()}
        onOpenPayment={() => setBhxhPaymentOpen(true)}
        onClose={() => setBhxhConfigOpen(false)}
      />

      <BhxhPaymentModal
        visible={bhxhPaymentOpen}
        config={bhxhConfig}
        companyName={company?.companyName || 'Doanh nghiệp OPC'}
        taxCode={company?.taxCode || 'CHUA_CAP_MST'}
        month={currentMonth}
        year={currentYear}
        onConfirmPaid={() => void handleMarkBhxhPaid()}
        onClose={() => setBhxhPaymentOpen(false)}
      />

      <VatHistoryModal
        visible={vatHistoryOpen}
        drafts={taxDrafts}
        onSelectDraft={(id) => void handleOpenDraftDetail(id)}
        onClose={() => setVatHistoryOpen(false)}
      />
    </View>
  );
};

const VatRow: React.FC<{ code: string; label: string; val?: number; highlight?: boolean }> = ({
  code,
  label,
  val,
  highlight = false,
}) => (
  <View style={[styles.vatRow, highlight && styles.vatRowHighlight]}>
    <Text style={styles.vatCode}>{code}</Text>
    <Text style={[styles.vatLabel, highlight && { fontWeight: '700', color: COLORS.textPrimary }]}>
      {label}
    </Text>
    <Text style={[styles.vatVal, highlight && { color: COLORS.primary, fontWeight: '800' }]}>
      {formatVND(val)}
    </Text>
  </View>
);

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
  },
  tabBtnActive: { backgroundColor: COLORS.primarySoft, borderColor: COLORS.primaryAccent },
  tabText: { fontSize: FONT_SIZE.sm, fontWeight: '700', color: COLORS.textMuted },
  tabTextActive: { color: COLORS.primary },
  content: { padding: SPACING.lg, gap: SPACING.md, paddingBottom: 32 },
  chipsRow: { flexDirection: 'row', gap: SPACING.sm },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
  },
  chipActive: { backgroundColor: COLORS.primarySoft, borderColor: COLORS.primaryAccent },
  chipText: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textSecondary },
  chipTextActive: { color: COLORS.primary },
  sectionTitle: {
    fontSize: FONT_SIZE.xs,
    fontWeight: '800',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginTop: 4,
  },
  itemCard: { padding: SPACING.md, gap: 6 },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  itemTitle: { flex: 1, fontSize: FONT_SIZE.md, fontWeight: '700', color: COLORS.textPrimary },
  mutedSub: { fontSize: FONT_SIZE.xs, color: COLORS.textMuted },
  remainingText: { flexShrink: 0, fontSize: FONT_SIZE.xs, color: COLORS.textMuted },
  dueText: {
    flex: 1,
    flexShrink: 1,
    fontSize: FONT_SIZE.xs,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  doneBtn: { marginTop: 4, minHeight: 38, paddingVertical: 6 },
  vatCard: { gap: SPACING.sm },
  vatTitle: { fontSize: FONT_SIZE.md, fontWeight: '800', color: COLORS.textPrimary, flex: 1 },
  vatTable: { marginTop: 4 },
  vatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  vatRowHighlight: { backgroundColor: COLORS.primarySoft, borderRadius: RADIUS.sm },
  vatCode: { width: 34, fontSize: FONT_SIZE.xs, fontWeight: '800', color: COLORS.primary },
  vatLabel: { flex: 1, fontSize: FONT_SIZE.xs, color: COLORS.textSecondary },
  vatVal: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textPrimary },
  vatFootNote: { fontSize: 11, color: COLORS.textMuted, marginTop: 10 },
  legalToolbar: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  addBtn: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primary,
  },
  addBtnText: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textInverse },
  periodActionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 6,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  miniActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
  },
  miniActionSoft: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primaryBorder,
  },
  miniActionText: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textSecondary },
  item22Card: { padding: SPACING.md, gap: 6 },
  item22Label: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textSecondary },
  item22Row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  item22Input: {
    flex: 1,
    minHeight: 40,
    paddingHorizontal: SPACING.md,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.md,
    fontSize: FONT_SIZE.sm,
    color: COLORS.textPrimary,
    fontWeight: '700',
  },
  recalcBtn: { minHeight: 40, paddingHorizontal: 12 },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 4,
  },
  linkBtnText: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.primary },
  bhxhInfoCard: { padding: SPACING.md, gap: 6, borderLeftWidth: 4, borderLeftColor: COLORS.primary },
  bhxhUrgentCard: {
    padding: SPACING.md,
    gap: 6,
    backgroundColor: COLORS.warningBg,
    borderColor: COLORS.warningBorder,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.warning,
  },
  bhxhPaidCard: {
    padding: SPACING.md,
    gap: 6,
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primaryBorder,
  },
  bhxhHeadLeft: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
  bhxhTitle: { fontSize: FONT_SIZE.sm, fontWeight: '800', color: COLORS.textPrimary, flexShrink: 1 },
  bhxhDesc: { fontSize: FONT_SIZE.xs, color: COLORS.textSecondary, lineHeight: 17 },
});
