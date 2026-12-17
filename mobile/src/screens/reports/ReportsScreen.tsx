// src/screens/reports/ReportsScreen.tsx
import React, { useCallback, useEffect, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import {
  DonutChartCard,
  HorizontalBarChartCard,
  VerticalBarChartCard,
} from '../../components/charts/MobileCharts';
import { WeeklyAiSummaryCard } from '../../components/charts/WeeklyAiSummaryCard';
import { AppCard, EmptyState, ScreenHeader, SkeletonBox } from '../../components/common';
import type { OverviewReportData } from '../../services/dashboardService';
import {
  getContractsReport,
  getInvoicesReport,
  getLegalObligationsReport,
  getReceivablesReport,
  getReportOverview,
  getWeeklySummaryReport,
  type ContractsReportData,
  type InvoicesReportData,
  type LegalObligationsReportData,
  type ReceivablesReportData,
  type ReportTabKey,
  type WeeklyFinancialSummaryResult,
} from '../../services/reportService';
import { COLORS } from '../../theme/colors';
import { FONT_SIZE, RADIUS, SPACING } from '../../theme/tokens';
import { formatCompactVND, formatVND } from '../../utils/format';

const REPORT_TABS: {
  key: ReportTabKey;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { key: 'OVERVIEW', label: 'Tổng quan', icon: 'pie-chart-outline' },
  { key: 'INVOICES', label: 'Hóa đơn', icon: 'receipt-outline' },
  { key: 'RECEIVABLES', label: 'Công nợ', icon: 'time-outline' },
  { key: 'CONTRACTS', label: 'Hợp đồng', icon: 'document-text-outline' },
  { key: 'LEGAL_OBLIGATIONS', label: 'Pháp lý', icon: 'shield-checkmark-outline' },
];

const CONTRACT_STATUS_META: Record<string, { label: string; color: string }> = {
  DRAFT: { label: 'Bản nháp', color: '#71717A' },
  PENDING_SIGN: { label: 'Chờ ký', color: '#B45309' },
  SIGNING: { label: 'Đang ký', color: '#229954' },
  SIGNED: { label: 'Đã ký', color: '#197A42' },
  COMPLETED: { label: 'Hoàn tất', color: '#145A32' },
  CANCELLED: { label: 'Đã hủy', color: '#BE123C' },
  REJECTED: { label: 'Từ chối', color: '#BE123C' },
  TERMINATED: { label: 'Chấm dứt', color: '#BE123C' },
};

export const ReportsScreen: React.FC = () => {
  const navigation = useNavigation();
  const [activeTab, setActiveTab] = useState<ReportTabKey>('OVERVIEW');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);

  const [overview, setOverview] = useState<OverviewReportData | null>(null);
  const [weeklySummary, setWeeklySummary] = useState<WeeklyFinancialSummaryResult | null>(null);
  const [isLoadingWeekly, setIsLoadingWeekly] = useState<boolean>(false);
  const [invoices, setInvoices] = useState<InvoicesReportData | null>(null);
  const [receivables, setReceivables] = useState<ReceivablesReportData | null>(null);
  const [contracts, setContracts] = useState<ContractsReportData | null>(null);
  const [legal, setLegal] = useState<LegalObligationsReportData | null>(null);

  const loadWeeklySummary = useCallback(async () => {
    setIsLoadingWeekly(true);
    try {
      const res = await getWeeklySummaryReport();
      if (res.success && res.data) {
        setWeeklySummary(res.data);
      }
    } finally {
      setIsLoadingWeekly(false);
    }
  }, []);

  const loadReports = useCallback(async (isPull = false) => {
    if (!isPull) setIsLoading(true);
    try {
      const [ovRes, invRes, recRes, conRes, legRes] = await Promise.all([
        getReportOverview(),
        getInvoicesReport(),
        getReceivablesReport(),
        getContractsReport(),
        getLegalObligationsReport(),
      ]);
      if (ovRes.success && ovRes.data) setOverview(ovRes.data);
      if (invRes.success && invRes.data) setInvoices(invRes.data);
      if (recRes.success && recRes.data) setReceivables(recRes.data);
      if (conRes.success && conRes.data) setContracts(conRes.data);
      if (legRes.success && legRes.data) setLegal(legRes.data);
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadReports();
    void loadWeeklySummary();
  }, [loadReports, loadWeeklySummary]);

  const renderTabBody = () => {
    if (isLoading) {
      return (
        <>
          <AppCard style={{ gap: 10 }}>
            <SkeletonBox width="60%" height={16} />
            <SkeletonBox width="100%" height={150} />
          </AppCard>
          <AppCard style={{ gap: 10 }}>
            <SkeletonBox width="55%" height={16} />
            <SkeletonBox width="100%" height={150} />
          </AppCard>
        </>
      );
    }

    if (activeTab === 'OVERVIEW') {
      if (!overview) {
        return <EmptyState icon="bar-chart-outline" title="Chưa có dữ liệu tổng quan" />;
      }
      const financeBars = [
        { label: 'Doanh thu', value: overview.financial.totalRevenue, color: '#197A42' },
        { label: 'Đã thu', value: overview.financial.totalCollected, color: '#229954' },
        { label: 'Mua vào', value: overview.financial.totalPurchaseCost, color: '#B45309' },
        { label: 'Vận hành', value: overview.financial.totalOperatingExpense, color: '#52525B' },
        {
          label: 'Lợi nhuận',
          value: overview.financial.estimatedProfit,
          color: overview.financial.estimatedProfit >= 0 ? '#145A32' : '#BE123C',
        },
      ];
      const receivableSlices = [
        { name: 'Đã thu đủ', value: overview.receivables.paidCount, color: '#10B981' },
        { name: 'Chưa đến hạn', value: overview.receivables.notDueCount, color: '#197A42' },
        { name: 'Sắp đến hạn', value: overview.receivables.dueSoonCount, color: '#F59E0B' },
        { name: 'Quá hạn', value: overview.receivables.overdueCount, color: '#E11D48' },
      ];
      const totalRecCount = receivableSlices.reduce((s, r) => s + r.value, 0);

      return (
        <>
          <View style={styles.kpiRow}>
            <KpiMini
              label="Doanh thu"
              value={formatCompactVND(overview.financial.totalRevenue)}
              color={COLORS.primary}
            />
            <KpiMini
              label="Tổng chi"
              value={formatCompactVND(overview.financial.totalExpense)}
              color={COLORS.warning}
            />
            <KpiMini
              label="Lợi nhuận"
              value={formatCompactVND(overview.financial.estimatedProfit)}
              color={overview.financial.estimatedProfit >= 0 ? COLORS.success : COLORS.danger}
            />
          </View>

          <VerticalBarChartCard
            title="Thu – Chi – Lợi nhuận"
            subtitle="Theo hóa đơn và sổ chi phí"
            badgeLabel={overview.periodLabel || 'Toàn kỳ'}
            items={financeBars}
            emptyMessage="Chưa có phát sinh thu chi."
          />

          <DonutChartCard
            title="Tình trạng Công nợ"
            subtitle="Theo nhóm tuổi nợ phải thu"
            badgeLabel={`${totalRecCount} khoản`}
            slices={receivableSlices}
            valueType="count"
            countUnit="khoản"
            emptyMessage="Chưa có khoản công nợ nào."
          />

          <WeeklyAiSummaryCard
            summary={weeklySummary}
            isLoading={isLoadingWeekly}
            onRefresh={() => void loadWeeklySummary()}
          />
        </>
      );
    }

    if (activeTab === 'INVOICES') {
      if (!invoices) {
        return <EmptyState icon="receipt-outline" title="Chưa có dữ liệu báo cáo hóa đơn" />;
      }
      const comparisonItems = [
        {
          label: 'Tiền hàng',
          value: invoices.summary.sales.subtotal,
          secondaryValue: invoices.summary.purchase.subtotal,
        },
        {
          label: 'Thuế GTGT',
          value: invoices.summary.sales.taxAmount,
          secondaryValue: invoices.summary.purchase.taxAmount,
        },
        {
          label: 'Tổng TT',
          value: invoices.summary.sales.totalAmount,
          secondaryValue: invoices.summary.purchase.totalAmount,
        },
      ];

      const pTotal = invoices.summary.purchase.count;
      const dup = invoices.summary.purchase.duplicateCount;
      const mis = invoices.summary.purchase.mismatchedTaxCount;
      const valid = Math.max(0, pTotal - dup - mis);

      const healthSlices = [
        { name: 'Hợp lệ', value: valid, color: '#10B981' },
        { name: 'Trùng số HĐ', value: dup, color: '#E11D48' },
        { name: 'Sai MST mua', value: mis, color: '#F59E0B' },
      ];

      return (
        <>
          <View style={styles.kpiRow}>
            <KpiMini
              label={`Bán ra (${invoices.summary.sales.count})`}
              value={formatCompactVND(invoices.summary.sales.totalAmount)}
              color={COLORS.primary}
            />
            <KpiMini
              label={`Mua vào (${pTotal})`}
              value={formatCompactVND(invoices.summary.purchase.totalAmount)}
              color={COLORS.warning}
            />
          </View>

          <VerticalBarChartCard
            title="Bán ra & Mua vào"
            subtitle="Tiền hàng, thuế GTGT và tổng thanh toán"
            badgeLabel={`${invoices.summary.sales.count} ra • ${pTotal} vào`}
            items={comparisonItems}
            seriesLegend={{
              primaryLabel: 'Bán ra',
              primaryColor: '#197A42',
              secondaryLabel: 'Mua vào',
              secondaryColor: '#B45309',
            }}
          />

          <DonutChartCard
            title="Kiểm soát HĐ Mua vào"
            subtitle="Hợp lệ, trùng số và sai MST"
            badgeLabel={`${pTotal} HĐ`}
            slices={healthSlices}
            valueType="count"
            countUnit="HĐ"
            emptyMessage="Chưa có hóa đơn mua vào."
          />
        </>
      );
    }

    if (activeTab === 'RECEIVABLES') {
      if (!receivables) {
        return <EmptyState icon="time-outline" title="Chưa có dữ liệu báo cáo công nợ" />;
      }
      const byCustomer = new Map<string, number>();
      (receivables.items || []).forEach((row) => {
        if (Number(row.outstandingAmount) > 0) {
          const name = row.customer?.customerName || row.invoiceNumber;
          byCustomer.set(name, (byCustomer.get(name) || 0) + Number(row.outstandingAmount));
        }
      });
      const topDebtors = Array.from(byCustomer.entries())
        .map(([label, value]) => ({ label, value, color: '#BE123C' }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 6);

      const agingSlices = [
        { name: 'Đã thu đủ', value: receivables.summary.paidCount, color: '#10B981' },
        { name: 'Chưa đến hạn', value: receivables.summary.notDueCount, color: '#197A42' },
        { name: 'Sắp đến hạn', value: receivables.summary.dueSoonCount, color: '#F59E0B' },
        { name: 'Quá hạn', value: receivables.summary.overdueCount, color: '#E11D48' },
      ];

      return (
        <>
          <View style={styles.kpiRow}>
            <KpiMini
              label="Đã thu"
              value={formatCompactVND(receivables.summary.totalCollected)}
              color={COLORS.success}
            />
            <KpiMini
              label="Còn phải thu"
              value={formatCompactVND(receivables.summary.totalOutstanding)}
              color={COLORS.primary}
            />
            <KpiMini
              label="Quá hạn"
              value={formatCompactVND(receivables.summary.totalOverdue)}
              color={COLORS.danger}
            />
          </View>

          <HorizontalBarChartCard
            title="Top Khách hàng còn nợ"
            subtitle="Xếp hạng theo dư nợ cao nhất"
            badgeLabel={formatCompactVND(receivables.summary.totalOutstanding)}
            items={topDebtors}
            emptyMessage="Toàn bộ công nợ đã thu đủ."
          />

          <DonutChartCard
            title="Phân loại Tuổi nợ"
            subtitle="Tỷ lệ theo tình trạng thanh toán"
            badgeLabel={`${receivables.summary.totalCount} khoản`}
            slices={agingSlices}
            valueType="count"
            countUnit="khoản"
          />
        </>
      );
    }

    if (activeTab === 'CONTRACTS') {
      if (!contracts) {
        return <EmptyState icon="document-text-outline" title="Chưa có dữ liệu hợp đồng" />;
      }
      const statusRows = Object.entries(contracts.summary.byStatus || {}).map(([st, info]) => {
        const meta = CONTRACT_STATUS_META[st] || { label: st, color: '#197A42' };
        return {
          label: meta.label,
          name: meta.label,
          value: Number(info.totalValue) || 0,
          count: Number(info.count) || 0,
          color: meta.color,
        };
      });

      return (
        <>
          <View style={styles.kpiRow}>
            <KpiMini
              label="Tổng số hợp đồng"
              value={`${contracts.summary.totalCount} HĐ`}
              color={COLORS.primary}
            />
            <KpiMini
              label="Tổng giá trị ký kết"
              value={formatCompactVND(contracts.summary.totalValue)}
              color={COLORS.primaryAccent}
            />
          </View>

          <VerticalBarChartCard
            title="Giá trị Hợp đồng"
            subtitle="Tổng hợp theo tiến độ ký kết"
            badgeLabel={formatCompactVND(contracts.summary.totalValue)}
            items={statusRows.map((r) => ({ label: r.label, value: r.value, color: r.color }))}
            emptyMessage="Chưa có hợp đồng kinh tế."
          />

          <DonutChartCard
            title="Số lượng Hợp đồng"
            subtitle="Phân bố theo trạng thái"
            badgeLabel={`${contracts.summary.totalCount} HĐ`}
            slices={statusRows.map((r) => ({ name: r.name, value: r.count, color: r.color }))}
            valueType="count"
            countUnit="HĐ"
            emptyMessage="Chưa có dữ liệu hợp đồng."
          />
        </>
      );
    }

    // LEGAL_OBLIGATIONS
    if (!legal) {
      return <EmptyState icon="shield-checkmark-outline" title="Chưa có dữ liệu pháp lý" />;
    }
    const legalRows = [
      { name: 'Hoàn thành', label: 'Xong', value: legal.summary.completedCount, color: '#10B981' },
      { name: 'Đang thực hiện', label: 'Đang làm', value: legal.summary.inProgressCount, color: '#197A42' },
      { name: 'Sắp đến hạn', label: 'Sắp hạn', value: legal.summary.upcomingCount, color: '#F59E0B' },
      { name: 'Chờ thực hiện', label: 'Chờ xử lý', value: legal.summary.pendingCount, color: '#64748B' },
      { name: 'Quá hạn', label: 'Quá hạn', value: legal.summary.overdueCount, color: '#E11D48' },
    ];
    const complianceRate =
      legal.summary.totalCount > 0
        ? Math.round((legal.summary.completedCount / legal.summary.totalCount) * 100)
        : 0;

    return (
      <>
        <View style={styles.kpiRow}>
          <KpiMini
            label="Tổng kỳ nghĩa vụ"
            value={`${legal.summary.totalCount} kỳ`}
            color={COLORS.primary}
          />
          <KpiMini
            label="Đã hoàn thành"
            value={`${complianceRate}%`}
            color={COLORS.success}
          />
          <KpiMini
            label="Quá hạn"
            value={`${legal.summary.overdueCount} kỳ`}
            color={COLORS.danger}
          />
        </View>

        <DonutChartCard
          title="Tuân thủ Pháp lý"
          subtitle="Thuế & bảo hiểm định kỳ"
          badgeLabel={`Xong ${complianceRate}%`}
          centerLabel="Tuân thủ"
          centerValue={`${complianceRate}%`}
          slices={legalRows.map((r) => ({ name: r.name, value: r.value, color: r.color }))}
          valueType="count"
          countUnit="kỳ"
          emptyMessage="Chưa có kỳ nghĩa vụ pháp lý."
        />

        <VerticalBarChartCard
          title="Kỳ nghĩa vụ theo trạng thái"
          subtitle="Theo dõi quá hạn và sắp đến hạn"
          badgeLabel={`${legal.summary.totalCount} kỳ`}
          items={legalRows.map((r) => ({ label: r.label, value: r.value, color: r.color }))}
          valueType="count"
          countUnit="kỳ"
        />
      </>
    );
  };

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Báo cáo & Biểu đồ"
        subtitle={overview?.periodLabel || `Năm tài chính ${new Date().getFullYear()}`}
        onPressBack={() => navigation.goBack()}
      />

      {/* Thanh 5 tab báo cáo cuộn ngang */}
      <View style={styles.tabBarWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabBarRow}
        >
          {REPORT_TABS.map((t) => {
            const active = activeTab === t.key;
            return (
              <TouchableOpacity
                key={t.key}
                activeOpacity={0.8}
                onPress={() => setActiveTab(t.key)}
                style={[styles.tabChip, active && styles.tabChipActive]}
              >
                <Ionicons
                  name={t.icon}
                  size={14}
                  color={active ? COLORS.primary : COLORS.textMuted}
                />
                <Text style={[styles.tabChipText, active && styles.tabChipTextActive]}>
                  {t.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void loadReports(true);
              void loadWeeklySummary();
            }}
            tintColor={COLORS.primary}
            colors={[COLORS.primary]}
          />
        }
      >
        {renderTabBody()}
      </ScrollView>
    </View>
  );
};

const KpiMini: React.FC<{ label: string; value: string; color: string }> = ({
  label,
  value,
  color,
}) => (
  <View style={[styles.kpiBox, { borderTopColor: color }]}>
    <Text style={styles.kpiLabel} numberOfLines={1}>
      {label}
    </Text>
    <Text style={[styles.kpiVal, { color }]} numberOfLines={1}>
      {value || formatVND(0)}
    </Text>
  </View>
);

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  tabBarWrap: {
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  tabBarRow: {
    flexDirection: 'row',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    gap: SPACING.sm,
  },
  tabChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
  },
  tabChipActive: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primaryAccent,
  },
  tabChipText: {
    fontSize: FONT_SIZE.xs,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  tabChipTextActive: {
    color: COLORS.primary,
  },
  content: {
    padding: SPACING.lg,
    gap: SPACING.md,
    paddingBottom: 36,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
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
  kpiLabel: {
    fontSize: 10.5,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  kpiVal: {
    fontSize: FONT_SIZE.sm,
    fontWeight: '800',
    marginTop: 3,
  },
});
