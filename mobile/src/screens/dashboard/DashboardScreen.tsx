// src/screens/dashboard/DashboardScreen.tsx
import React, { useCallback, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  useFocusEffect,
  useNavigation,
  type CompositeNavigationProp,
} from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { DonutChartCard, VerticalBarChartCard } from '../../components/charts/MobileCharts';
import {
  AppCard,
  EmptyState,
  ScreenHeader,
  SkeletonBox,
  StatusBadge,
} from '../../components/common';
import { useAuth } from '../../context/AuthContext';
import { useBadges } from '../../context/BadgeContext';
import type { MainStackParamList, MainTabParamList } from '../../navigation/RootNavigator';
import { getApprovals, type ApprovalRequestItem } from '../../services/approvalService';
import {
  getBankAccounts,
  getOverviewReport,
  type OverviewReportData,
} from '../../services/dashboardService';
import { getExpenseStatistics, type ExpenseStatistics } from '../../services/financeService';
import { COLORS } from '../../theme/colors';
import { FONT_SIZE, RADIUS, SPACING } from '../../theme/tokens';
import { formatVnDate, getCurrentQuarter } from '../../utils/dateVn';
import { formatCompactVND, formatVND } from '../../utils/format';
import { setApiBaseUrlOverride } from '../../utils/storage';

type DashboardNav = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList, 'Dashboard'>,
  NativeStackNavigationProp<MainStackParamList>
>;

const CHART_PALETTE = ['#197A42', '#B45309', '#145A32', '#229954', '#64748B', '#BE123C'];

const getApprovalTypeLabel = (type: string): string => {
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

export const DashboardScreen: React.FC = () => {
  const navigation = useNavigation<DashboardNav>();
  const { user, company, refreshSession } = useAuth();
  const { unreadNotifications, setPendingApprovals, setUnreadNotifications } = useBadges();

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [overview, setOverview] = useState<OverviewReportData | null>(null);
  const [expenseStats, setExpenseStats] = useState<ExpenseStatistics | null>(null);
  const [totalBankBalance, setTotalBankBalance] = useState<number>(0);
  const [bankCount, setBankCount] = useState<number>(0);
  const [pendingList, setPendingList] = useState<ApprovalRequestItem[]>([]);
  const [errorMessage, setErrorMessage] = useState<string>('');

  const now = new Date();
  const currentYear = now.getFullYear();
  const periodLabel = `Quý ${getCurrentQuarter(now)}/${currentYear}`;
  const displayName = user?.fullName || user?.username || 'Anh Minh';

  const loadDashboard = useCallback(
    async (isPullRefresh = false) => {
      if (!isPullRefresh) setIsLoading(true);
      setErrorMessage('');
      try {
        const [overviewRes, bankRes, approvalRes, expStatRes] = await Promise.all([
          getOverviewReport(),
          getBankAccounts(),
          getApprovals({ status: 'PENDING', page: 1, limit: 4 }),
          getExpenseStatistics(currentYear),
        ]);

        if (overviewRes.success && overviewRes.data) {
          setOverview(overviewRes.data);
          setPendingApprovals(overviewRes.data.system.pendingApprovals || 0);
          setUnreadNotifications(overviewRes.data.system.unreadNotifications || 0);
        } else if (overviewRes.message) {
          setErrorMessage(overviewRes.message);
        }

        if (bankRes.success && bankRes.data) {
          const items = bankRes.data.items || [];
          setBankCount(items.length);
          setTotalBankBalance(
            items.reduce((sum, acc) => sum + (Number(acc.currentBalance) || 0), 0)
          );
        }

        if (approvalRes.success && approvalRes.data) {
          setPendingList(approvalRes.data.items || []);
          setPendingApprovals(
            Number(approvalRes.data.pendingCount ?? approvalRes.data.total ?? 0)
          );
        }

        if (expStatRes.success && expStatRes.data) {
          setExpenseStats(expStatRes.data);
        }
      } finally {
        setIsLoading(false);
        setRefreshing(false);
      }
    },
    [currentYear, setPendingApprovals, setUnreadNotifications]
  );

  useFocusEffect(
    useCallback(() => {
      void loadDashboard(overview !== null);
    }, [loadDashboard, overview])
  );

  const handlePullRefresh = async () => {
    setRefreshing(true);
    await Promise.all([refreshSession(), loadDashboard(true)]);
  };

  const invoiceAlertsCount =
    (overview?.invoices.duplicatePurchaseCount || 0) +
    (overview?.invoices.mismatchedBuyerTaxCount || 0);

  const revenueVal = overview?.financial.totalRevenue ?? 0;
  const collectedVal = overview?.financial.totalCollected ?? 0;
  const expenseVal = overview?.financial.totalExpense ?? expenseStats?.totalAmount ?? 0;
  const profitVal = overview?.financial.estimatedProfit ?? revenueVal - expenseVal;
  const debtVal = overview?.receivables.totalOutstanding ?? 0;

  const financialBars = [
    { label: 'Doanh thu', value: revenueVal, color: '#197A42' },
    { label: 'Đã thu', value: collectedVal, color: '#229954' },
    { label: 'Tổng chi', value: expenseVal, color: '#B45309' },
    {
      label: 'Lợi nhuận',
      value: profitVal,
      color: profitVal >= 0 ? '#145A32' : '#BE123C',
    },
    { label: 'Công nợ', value: debtVal, color: '#BE123C' },
  ];

  const expenseSlices = (expenseStats?.categoryBreakdown || [])
    .filter((c) => Number(c.amount) > 0)
    .map((cat, idx) => ({
      name: cat.category,
      value: Number(cat.amount) || 0,
      color: CHART_PALETTE[idx % CHART_PALETTE.length]!,
    }));

  const kpiCards = [
    {
      key: 'cash',
      label: 'Dòng tiền khả dụng',
      value: formatCompactVND(totalBankBalance),
      sub: `${bankCount} tài khoản ngân hàng`,
      icon: 'wallet-outline' as const,
      accent: COLORS.primary,
      bg: COLORS.primarySoft,
      onPress: () => navigation.navigate('Finance'),
    },
    {
      key: 'debt',
      label: 'Công nợ quá hạn',
      value: formatCompactVND(overview?.receivables.totalOverdue ?? 0),
      sub: `${overview?.receivables.overdueCount ?? 0} khoản quá hạn`,
      icon: 'time-outline' as const,
      accent: COLORS.danger,
      bg: COLORS.dangerBg,
      onPress: () => navigation.navigate('DebtReminders'),
    },
    {
      key: 'approvals',
      label: 'Chờ phê duyệt',
      value: `${overview?.system.pendingApprovals ?? pendingList.length} hồ sơ`,
      sub: 'Bấm để xử lý ngay',
      icon: 'checkmark-done-outline' as const,
      accent: COLORS.warning,
      bg: COLORS.warningBg,
      onPress: () => navigation.navigate('Approvals'),
    },
    {
      key: 'invoices',
      label: 'Hóa đơn cần kiểm tra',
      value: `${invoiceAlertsCount} cảnh báo`,
      sub: `Tổng ${overview?.invoices.purchaseCount ?? 0} HĐ mua vào`,
      icon: 'receipt-outline' as const,
      accent: COLORS.info,
      bg: COLORS.infoBg,
      onPress: () => navigation.navigate('Invoices'),
    },
  ];

  const showSkeleton = isLoading && !overview;

  return (
    <View style={styles.root}>
      <ScreenHeader
        showBrand
        subtitle={company?.companyName || 'Minh Software (OPC)'}
        onPressAvatar={() => navigation.navigate('Menu')}
        rightSlot={
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => navigation.navigate('Notifications')}
            style={styles.bellBtn}
            hitSlop={6}
          >
            <Ionicons name="notifications-outline" size={20} color={COLORS.textInverse} />
            {unreadNotifications > 0 && (
              <View style={styles.bellBadge}>
                <Text style={styles.bellBadgeText}>
                  {unreadNotifications > 99 ? '99+' : unreadNotifications}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        }
      />

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void handlePullRefresh()}
            tintColor={COLORS.primary}
            colors={[COLORS.primary]}
          />
        }
      >
        {/* Thẻ chào CEO & Kỳ hiện tại */}
        <AppCard style={styles.welcomeCard}>
          <View style={styles.welcomeTop}>
            <View style={styles.flexShrinkBox}>
              <Text style={styles.greeting}>Xin chào, {displayName}</Text>
              <Text style={styles.companyName} numberOfLines={2}>
                {company?.companyName || 'Công ty TNHH Một thành viên Minh Software'}
              </Text>
            </View>
            <StatusBadge label={periodLabel} tone="primary" />
          </View>
          <View style={styles.metaRow}>
            <Ionicons name="business-outline" size={14} color={COLORS.primary} />
            <Text style={styles.metaText} numberOfLines={1}>
              MST: {company?.taxCode || '0319002001'} • Dữ liệu đồng bộ trực tiếp
            </Text>
          </View>
        </AppCard>

        {Boolean(errorMessage) && (
          <View style={styles.errorBanner}>
            <View style={styles.errorTopRow}>
              <Ionicons name="alert-circle-outline" size={17} color={COLORS.danger} />
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
            <View style={styles.errorActionsRow}>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={async () => {
                  await setApiBaseUrlOverride('');
                  void loadDashboard(false);
                }}
                style={styles.errorActionBtn}
              >
                <Ionicons name="refresh-outline" size={14} color={COLORS.primary} />
                <Text style={styles.errorActionText}>Tự nhận IP mới &amp; Thử lại</Text>
              </TouchableOpacity>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => navigation.navigate('Menu')}
                style={styles.errorActionBtn}
              >
                <Ionicons name="server-outline" size={14} color={COLORS.textSecondary} />
                <Text style={[styles.errorActionText, { color: COLORS.textSecondary }]}>
                  Đổi IP thủ công
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* 4 thẻ KPI chính (2x2) */}
        <Text style={styles.sectionTitle}>Chỉ số vận hành hôm nay</Text>
        <View style={styles.kpiGrid}>
          {showSkeleton
            ? Array.from({ length: 4 }).map((_, idx) => (
                <AppCard key={`sk-${idx}`} style={styles.kpiCard}>
                  <SkeletonBox width={34} height={34} borderRadius={RADIUS.md} />
                  <SkeletonBox width="70%" height={12} style={{ marginTop: 10 }} />
                  <SkeletonBox width="85%" height={20} style={{ marginTop: 6 }} />
                  <SkeletonBox width="60%" height={11} style={{ marginTop: 6 }} />
                </AppCard>
              ))
            : kpiCards.map((kpi) => (
                <TouchableOpacity
                  key={kpi.key}
                  activeOpacity={0.82}
                  onPress={kpi.onPress}
                  style={styles.kpiTouch}
                >
                  <AppCard
                    style={[styles.kpiCard, { borderTopWidth: 3, borderTopColor: kpi.accent }]}
                  >
                    <View style={[styles.kpiIconBox, { backgroundColor: kpi.bg }]}>
                      <Ionicons name={kpi.icon} size={18} color={kpi.accent} />
                    </View>
                    <Text style={styles.kpiLabel} numberOfLines={1}>
                      {kpi.label}
                    </Text>
                    <Text style={styles.kpiValue} numberOfLines={1}>
                      {kpi.value}
                    </Text>
                    <Text style={styles.kpiSub} numberOfLines={1}>
                      {kpi.sub}
                    </Text>
                  </AppCard>
                </TouchableOpacity>
              ))}
        </View>

        {/* BIỂU ĐỒ THỐNG KÊ TỔNG QUAN (Đồng bộ với DashboardCharts trên Web) */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Biểu đồ phân tích tài chính</Text>
          <TouchableOpacity activeOpacity={0.75} onPress={() => navigation.navigate('Reports')}>
            <Text style={styles.linkText}>5 báo cáo chi tiết</Text>
          </TouchableOpacity>
        </View>

        {showSkeleton ? (
          <AppCard style={{ gap: 10 }}>
            <SkeletonBox width="65%" height={16} />
            <SkeletonBox width="100%" height={150} />
          </AppCard>
        ) : (
          <>
            <VerticalBarChartCard
              title="Toàn cảnh Tài chính & Dòng tiền"
              subtitle="Chạm vào từng cột để xem số tiền chi tiết"
              badgeLabel={periodLabel}
              items={financialBars}
              emptyMessage="Chưa có số liệu tài chính để hiển thị biểu đồ."
              metrics={[
                { label: 'Đã thực thu', value: formatCompactVND(collectedVal), tone: 'green' },
                { label: 'Tổng chi phí', value: formatCompactVND(expenseVal) },
                {
                  label: 'Lợi nhuận',
                  value: formatCompactVND(profitVal),
                  tone: profitVal >= 0 ? 'green' : 'rose',
                },
              ]}
              footerLink={{
                label: 'Mở Báo cáo & Biểu đồ thống kê',
                onPress: () => navigation.navigate('Reports'),
              }}
            />

            <DonutChartCard
              title={`Cơ cấu chi phí năm ${currentYear}`}
              subtitle="Tỷ trọng chi phí vận hành theo từng danh mục"
              badgeLabel={formatCompactVND(expenseStats?.totalAmount ?? 0)}
              centerLabel="Tổng chi"
              slices={expenseSlices}
              emptyMessage={`Chưa có khoản chi phí nào ghi nhận trong năm ${currentYear}.`}
              footerLink={{
                label: 'Xem chi tiết sổ chi phí',
                onPress: () => navigation.navigate('Finance'),
              }}
            />
          </>
        )}

        {/* Tóm tắt tài chính & nghĩa vụ pháp lý */}
        <AppCard style={styles.summaryCard}>
          <View style={styles.cardTitleRow}>
            <Text style={styles.cardTitle}>Tình hình tài chính &amp; Pháp lý</Text>
            <StatusBadge
              label={
                (overview?.legalObligations.overdueCount || 0) > 0
                  ? `${overview?.legalObligations.overdueCount} quá hạn`
                  : 'Đúng hạn'
              }
              tone={(overview?.legalObligations.overdueCount || 0) > 0 ? 'danger' : 'success'}
            />
          </View>

          {showSkeleton ? (
            <View style={{ gap: 10 }}>
              <SkeletonBox height={16} />
              <SkeletonBox height={16} />
              <SkeletonBox height={16} />
            </View>
          ) : (
            <View style={styles.summaryList}>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Tổng doanh thu bán ra</Text>
                <Text style={[styles.summaryVal, { color: COLORS.primary }]}>
                  {formatVND(overview?.financial.totalRevenue)}
                </Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Tổng chi phí vận hành &amp; mua vào</Text>
                <Text style={styles.summaryVal}>{formatVND(overview?.financial.totalExpense)}</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>
                  Phải thu còn lại ({overview?.receivables.totalInvoiced ? 'đang mở' : 'hiện tại'})
                </Text>
                <Text style={styles.summaryVal}>
                  {formatVND(overview?.receivables.totalOutstanding)}
                </Text>
              </View>
              <View style={[styles.summaryRow, styles.summaryRowLast]}>
                <Text style={styles.summaryLabel}>Nghĩa vụ pháp lý sắp tới / hoàn thành</Text>
                <Text style={styles.summaryVal}>
                  {overview?.legalObligations.upcomingCount ?? 0} sắp tới •{' '}
                  {overview?.legalObligations.completedCount ?? 0} xong
                </Text>
              </View>
            </View>
          )}
        </AppCard>

        {/* Thao tác nhanh */}
        <Text style={styles.sectionTitle}>Thao tác nhanh</Text>
        <View style={styles.actionsGrid}>
          {[
            {
              label: 'Báo cáo & Biểu đồ',
              icon: 'bar-chart-outline' as const,
              color: COLORS.primary,
              bg: COLORS.primarySoft,
              onPress: () => navigation.navigate('Reports'),
            },
            {
              label: 'Công nợ',
              icon: 'time-outline' as const,
              color: COLORS.danger,
              bg: COLORS.dangerBg,
              onPress: () => navigation.navigate('DebtReminders'),
            },
            {
              label: 'Pháp lý & Thuế',
              icon: 'calendar-outline' as const,
              color: COLORS.warning,
              bg: COLORS.warningBg,
              onPress: () => navigation.navigate('TaxCalendar'),
            },
            {
              label: 'Trợ lý OPC',
              icon: 'sparkles-outline' as const,
              color: COLORS.info,
              bg: COLORS.infoBg,
              onPress: () => navigation.navigate('Copilot'),
            },
          ].map((act) => (
            <TouchableOpacity
              key={act.label}
              activeOpacity={0.8}
              onPress={act.onPress}
              style={styles.actionTile}
            >
              <View style={[styles.actionIconBox, { backgroundColor: act.bg }]}>
                <Ionicons name={act.icon} size={18} color={act.color} />
              </View>
              <Text style={styles.actionLabel} numberOfLines={2}>
                {act.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Hồ sơ chờ phê duyệt mới nhất */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Chờ phê duyệt gần nhất</Text>
          <TouchableOpacity activeOpacity={0.75} onPress={() => navigation.navigate('Approvals')}>
            <Text style={styles.linkText}>Xem tất cả</Text>
          </TouchableOpacity>
        </View>

        {showSkeleton ? (
          <View style={{ gap: SPACING.sm }}>
            <AppCard>
              <SkeletonBox height={44} />
            </AppCard>
            <AppCard>
              <SkeletonBox height={44} />
            </AppCard>
          </View>
        ) : pendingList.length === 0 ? (
          <EmptyState
            icon="checkmark-circle-outline"
            title="Không có hồ sơ nào chờ duyệt"
            description="Mọi yêu cầu phê duyệt hiện tại đã được xử lý hoàn tất."
          />
        ) : (
          <View style={{ gap: SPACING.sm }}>
            {pendingList.map((item) => (
              <TouchableOpacity
                key={item.id}
                activeOpacity={0.8}
                onPress={() => navigation.navigate('Approvals')}
              >
                <AppCard style={styles.pendingCard}>
                  <View style={styles.pendingTop}>
                    <StatusBadge label={getApprovalTypeLabel(item.approvalType)} tone="info" />
                    <Text style={styles.pendingDate}>{formatVnDate(item.createdAt)}</Text>
                  </View>
                  <Text style={styles.pendingTitle} numberOfLines={2}>
                    #{item.id} • {item.title}
                  </Text>
                  <View style={styles.pendingFoot}>
                    <StatusBadge label="Chờ phê duyệt" tone="warning" />
                    <View style={styles.pendingGoRow}>
                      <Text style={styles.pendingGoText}>Xử lý</Text>
                      <Ionicons name="chevron-forward" size={14} color={COLORS.primary} />
                    </View>
                  </View>
                </AppCard>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  flexShrinkBox: { flex: 1, flexShrink: 1 },
  content: { padding: SPACING.lg, gap: SPACING.md, paddingBottom: 32 },
  bellBtn: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.md,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  bellBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.danger,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellBadgeText: {
    color: COLORS.textInverse,
    fontSize: 10,
    fontWeight: '800',
  },
  welcomeCard: {
    borderLeftWidth: 4,
    borderLeftColor: COLORS.primary,
  },
  welcomeTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  greeting: { fontSize: FONT_SIZE.lg, fontWeight: '800', color: COLORS.textPrimary },
  companyName: { fontSize: FONT_SIZE.sm, color: COLORS.textSecondary, marginTop: 2 },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: SPACING.md,
    paddingTop: SPACING.sm,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  metaText: { flex: 1, fontSize: FONT_SIZE.xs, color: COLORS.textMuted, fontWeight: '500' },
  errorBanner: {
    gap: 10,
    padding: SPACING.md,
    backgroundColor: COLORS.dangerBg,
    borderWidth: 1,
    borderColor: COLORS.dangerBorder,
    borderRadius: RADIUS.md,
  },
  errorTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  errorText: { flex: 1, fontSize: FONT_SIZE.xs, color: COLORS.danger, fontWeight: '600', lineHeight: 17 },
  errorActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  errorActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  errorActionText: {
    fontSize: FONT_SIZE.xs,
    fontWeight: '700',
    color: COLORS.primary,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 4,
  },
  sectionTitle: {
    flexShrink: 1,
    fontSize: FONT_SIZE.xs,
    fontWeight: '800',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginTop: 4,
  },
  linkText: { flexShrink: 0, fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.primary },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  kpiTouch: { width: '48%' },
  kpiCard: { width: '100%', padding: SPACING.md },
  kpiIconBox: {
    width: 34,
    height: 34,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  kpiLabel: { fontSize: FONT_SIZE.xs, color: COLORS.textMuted, fontWeight: '600' },
  kpiValue: {
    fontSize: FONT_SIZE.lg,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 3,
  },
  kpiSub: { fontSize: 11, color: COLORS.textMuted, marginTop: 3 },
  summaryCard: { gap: SPACING.md },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  cardTitle: {
    flex: 1,
    flexShrink: 1,
    fontSize: FONT_SIZE.md,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  summaryList: { gap: 10 },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  summaryRowLast: { paddingBottom: 0, borderBottomWidth: 0 },
  summaryLabel: { flex: 1, flexShrink: 1, fontSize: FONT_SIZE.sm, color: COLORS.textSecondary },
  summaryVal: {
    flexShrink: 0,
    fontSize: FONT_SIZE.sm,
    fontWeight: '700',
    color: COLORS.textPrimary,
    textAlign: 'right',
  },
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  actionTile: {
    width: '48%',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  actionIconBox: {
    width: 34,
    height: 34,
    borderRadius: RADIUS.md,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionLabel: {
    flex: 1,
    flexShrink: 1,
    fontSize: FONT_SIZE.xs,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  pendingCard: { padding: SPACING.md, gap: 8 },
  pendingTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  pendingDate: { flexShrink: 0, fontSize: FONT_SIZE.xs, color: COLORS.textMuted },
  pendingTitle: { fontSize: FONT_SIZE.md, fontWeight: '700', color: COLORS.textPrimary },
  pendingFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  pendingGoRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  pendingGoText: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.primary },
});
