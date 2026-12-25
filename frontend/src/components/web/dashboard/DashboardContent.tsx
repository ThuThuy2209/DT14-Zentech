// src/components/web/dashboard/DashboardContent.tsx
import React, { useEffect, useState } from 'react';
import {
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  RefreshCw,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { BankAccountItem, ExpenseStatistics } from '../../../services/financeService';
import type { PurchaseInvoiceItem } from '../../../services/invoiceService';
import type { LegalObligationPeriodData } from '../../../services/legalService';
import type { ApprovalRequestItem } from '../../../services/approvalService';
import type { ReportsBundle, ReportTabKey } from '../../../pages/reports/reports.types';
import type { DashboardPeriodPreset } from '../../../utils/dateVn';
import { formatCompactVND, formatVND } from '../../../utils/format';
import { formatVnDate, getDaysRemainingText, getQuarter } from '../../../utils/dateVn';
import { SkeletonChartGrid, SkeletonKpiGrid } from '../../common';
import { MobileDashboardView } from '../../mobile/MobileDashboardView/MobileDashboardView';
import { ReportsCharts } from '../reports/ReportsCharts';
import { WeeklyAiSummaryCard } from '../reports/WeeklyAiSummaryCard';
import './DashboardContent.css';

interface DashboardContentProps {
  onNavigate?: (tab: string) => void;
  representativeName: string;
  companyName?: string;
  currentYear: number;
  activeReportTab: ReportTabKey;
  onChangeReportTab: (tab: ReportTabKey) => void;
  periodPreset: DashboardPeriodPreset;
  onChangePeriodPreset: (preset: DashboardPeriodPreset) => void;
  periodLabel: string;
  isLoading: boolean;
  isTabLoading: boolean;
  isLoadingWeeklySummary: boolean;
  isExportingReport?: boolean;
  isUploadingInvoice?: boolean;
  onRefresh: () => void;
  onRefreshWeeklySummary: () => void;
  onExportReport?: () => void;
  onUploadInvoiceFile?: (file: File) => void | Promise<void>;
  showCalendar: boolean;
  onToggleCalendar: (value: boolean) => void;
  selectedPeriod: string;
  onChangePeriod: (period: string) => void;
  viewYear: number;
  viewMonth: number;
  currentMonth: number;
  currentDay: number;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onSelectToday: () => void;
  onSelectCurrentMonth: () => void;
  onSelectCurrentQuarter: () => void;
  selectedDay: number;
  onSelectDay: (day: number) => void;
  daysInMonth: number[];
  leadingEmptyDays: number;
  totalRevenue: number;
  totalContractsCount: number;
  totalBankBalance: number;
  bankAccounts: BankAccountItem[];
  totalOverdueDebt: number;
  overdueDebtCount?: number;
  needsReviewInvoices: PurchaseInvoiceItem[];
  pendingApprovals?: ApprovalRequestItem[];
  pendingApprovalsCount?: number;
  totalCustomersCount: number;
  expenseStats: ExpenseStatistics | null;
  legalPeriods: LegalObligationPeriodData[];
  reportBundle: ReportsBundle;
}

const PERIOD_PRESETS: { key: DashboardPeriodPreset; label: string }[] = [
  { key: 'week', label: 'Tuần này' },
  { key: 'month', label: 'Tháng này' },
  { key: 'quarter', label: 'Quý này' },
  { key: 'year', label: 'Năm nay' },
];

const DASHBOARD_TABS: { key: ReportTabKey; label: string }[] = [
  { key: 'OVERVIEW', label: 'Tổng quan & AI CFO' },
  { key: 'INVOICES', label: 'Hóa đơn ra / vào' },
  { key: 'RECEIVABLES', label: 'Công nợ phải thu' },
  { key: 'CONTRACTS', label: 'Hợp đồng kinh tế' },
  { key: 'LEGAL_OBLIGATIONS', label: 'Nghĩa vụ pháp lý' },
];

const EMPTY_TAB_MESSAGES: Record<Exclude<ReportTabKey, 'OVERVIEW'>, string> = {
  INVOICES: 'Chưa có dữ liệu hóa đơn bán ra hoặc mua vào trong kỳ đã chọn.',
  RECEIVABLES: 'Chưa có dữ liệu công nợ phải thu trong kỳ đã chọn.',
  CONTRACTS: 'Chưa có hợp đồng kinh tế nào trong kỳ đã chọn.',
  LEGAL_OBLIGATIONS: 'Chưa có kỳ nghĩa vụ pháp lý nào trong kỳ đã chọn.',
};

interface BalanceTooltipProps {
  active?: boolean;
  payload?: { value?: number; payload?: { label?: string; color?: string } }[];
}

const BalanceTooltip: React.FC<BalanceTooltipProps> = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const entry = payload[0];
  return (
    <div className="dashboard-balance-tooltip">
      <div className="dashboard-balance-tooltip-label">{entry.payload?.label || ''}</div>
      <div
        className="dashboard-balance-tooltip-val"
        style={{ color: entry.payload?.color || '#197a42' }}
      >
        {formatVND(Number(entry.value) || 0)}
      </div>
    </div>
  );
};

interface BarLabelProps {
  x?: number | string;
  y?: number | string;
  width?: number | string;
  height?: number | string;
  value?: number | string | boolean | null;
}

const renderBalanceBarLabel = (props: BarLabelProps) => {
  const num = Number(props.value);
  if (!Number.isFinite(num) || num === 0) return null;
  const x = Number(props.x) || 0;
  const y = Number(props.y) || 0;
  const width = Number(props.width) || 0;
  const height = Number(props.height) || 0;
  const cx = x + width / 2;
  const topEdge = Math.min(y, y + height);
  return (
    <text
      x={cx}
      y={topEdge - 8}
      textAnchor="middle"
      fill={num < 0 ? '#be123c' : '#334155'}
      fontSize={11}
      fontWeight={700}
    >
      {formatCompactVND(num)}
    </text>
  );
};

export const DashboardContent: React.FC<DashboardContentProps> = ({
  onNavigate,
  representativeName,
  companyName = 'Doanh nghiệp OPC',
  currentYear,
  activeReportTab,
  onChangeReportTab,
  periodPreset,
  onChangePeriodPreset,
  periodLabel,
  isLoading,
  isTabLoading,
  isLoadingWeeklySummary,
  isExportingReport = false,
  isUploadingInvoice = false,
  onRefresh,
  onRefreshWeeklySummary,
  onExportReport,
  onUploadInvoiceFile,
  showCalendar,
  onToggleCalendar,
  selectedPeriod,
  onChangePeriod,
  viewYear,
  viewMonth,
  currentMonth,
  currentDay,
  onPrevMonth,
  onNextMonth,
  onSelectToday,
  onSelectCurrentMonth,
  onSelectCurrentQuarter,
  selectedDay,
  onSelectDay,
  daysInMonth,
  leadingEmptyDays,
  totalRevenue,
  totalContractsCount,
  totalBankBalance,
  bankAccounts,
  totalOverdueDebt,
  overdueDebtCount = 0,
  needsReviewInvoices,
  pendingApprovals = [],
  pendingApprovalsCount = 0,
  totalCustomersCount,
  expenseStats,
  legalPeriods,
  reportBundle,
}) => {
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 767.98px)').matches : false
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 767.98px)');
    const handleChange = (e: MediaQueryListEvent) => setIsMobileViewport(e.matches);
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  const overview = reportBundle.overview;

  if (isMobileViewport) {
    return (
      <div className="space-y-5">
        <MobileDashboardView
          onNavigate={onNavigate}
          representativeName={representativeName}
          companyName={companyName}
          currentYear={currentYear}
          selectedPeriod={periodLabel}
          isLoading={isLoading}
          onRefresh={onRefresh}
          onUploadInvoiceFile={onUploadInvoiceFile}
          isUploadingInvoice={isUploadingInvoice}
          totalRevenue={totalRevenue}
          totalContractsCount={totalContractsCount}
          totalBankBalance={totalBankBalance}
          bankAccountsCount={bankAccounts.length}
          totalOverdueDebt={totalOverdueDebt}
          overdueDebtCount={overdueDebtCount}
          needsReviewInvoices={needsReviewInvoices}
          pendingApprovals={pendingApprovals}
          pendingApprovalsCount={pendingApprovalsCount}
          totalCustomersCount={totalCustomersCount}
          expenseStats={expenseStats}
          legalPeriods={legalPeriods}
          overviewReport={overview}
        />
      </div>
    );
  }

  const upcomingLegal = legalPeriods.filter((p) => p.computedStatus !== 'COMPLETED');
  const nearestLegal = upcomingLegal[0];

  const revenueVal = overview?.financial.totalRevenue ?? totalRevenue;
  const collectedVal = overview?.financial.totalCollected ?? 0;
  const purchaseCostVal = overview?.financial.totalPurchaseCost ?? 0;
  const operatingExpVal = overview?.financial.totalOperatingExpense ?? expenseStats?.totalAmount ?? 0;
  const totalExpenseVal = overview?.financial.totalExpense ?? purchaseCostVal + operatingExpVal;
  const profitVal = overview?.financial.estimatedProfit ?? revenueVal - totalExpenseVal;
  const contractsCount = overview?.contracts.totalCount ?? totalContractsCount;
  const contractsVal = overview?.contracts.totalValue ?? totalRevenue;
  const salesCount = overview?.invoices.salesCount ?? 0;
  const purchaseCount = overview?.invoices.purchaseCount ?? 0;
  const dupCount = overview?.invoices.duplicatePurchaseCount ?? 0;
  const mismatchCount = overview?.invoices.mismatchedBuyerTaxCount ?? 0;
  const totalOutstanding = overview?.receivables.totalOutstanding ?? totalOverdueDebt;
  const overdueLegalCount =
    overview?.legalObligations.overdueCount ??
    legalPeriods.filter((p) => p.computedStatus === 'OVERDUE').length;
  const legalTotalPeriods = overview?.legalObligations.totalPeriods ?? legalPeriods.length;
  const legalPendingCount =
    overview
      ? (overview.legalObligations.pendingCount || 0) +
        (overview.legalObligations.upcomingCount || 0)
      : legalPeriods.filter(
          (p) => p.computedStatus === 'PENDING' || p.computedStatus === 'UPCOMING'
        ).length;
  const pendingApprovalsTotal =
    overview?.system.pendingApprovals ?? (pendingApprovalsCount || pendingApprovals.length);

  const balanceBars = [
    { label: 'Doanh thu', value: revenueVal, color: '#197a42' },
    { label: 'Đã thu', value: collectedVal, color: '#229954' },
    { label: 'Chi mua vào', value: purchaseCostVal, color: '#b45309' },
    { label: 'Chi vận hành', value: operatingExpVal, color: '#64748b' },
    {
      label: 'Lợi nhuận',
      value: profitVal,
      color: profitVal >= 0 ? '#145a32' : '#be123c',
    },
  ];
  const hasBalanceData = balanceBars.some((item) => item.value !== 0);

  const subTabHasData =
    activeReportTab === 'INVOICES'
      ? !!reportBundle.invoices?.hasData
      : activeReportTab === 'RECEIVABLES'
        ? !!reportBundle.receivables?.hasData
        : activeReportTab === 'CONTRACTS'
          ? !!reportBundle.contracts?.hasData
          : activeReportTab === 'LEGAL_OBLIGATIONS'
            ? !!reportBundle.legal?.hasData
            : true;

  return (
    <div className="space-y-5">
      {/* Header + bộ lọc kỳ + nút thao tác */}
      <div className="dashboard-header">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-slate-900 uppercase">
            Xin chào, {representativeName}!
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {companyName} • Tổng quan Tài chính &amp; Báo cáo điều hành
          </p>
        </div>

        <div className="dashboard-header-actions">
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => onToggleCalendar(!showCalendar)}
              className={`flex items-center gap-2 px-3 py-2 border rounded-md text-xs font-semibold shadow-xs transition-all cursor-pointer whitespace-nowrap ${
                showCalendar
                  ? 'bg-[#e8f5ee] border-[#197a42] text-[#145a32] ring-2 ring-[#197a42]/10'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Calendar className="w-3.5 h-3.5 text-[#197a42] shrink-0" />
              <span>{selectedPeriod}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-400 ml-0.5 shrink-0 transition-transform duration-200 ${
                  showCalendar ? 'rotate-180 text-[#197a42]' : ''
                }`}
              />
            </button>

            {showCalendar && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => onToggleCalendar(false)} />
                <div className="dashboard-calendar-popover bg-white border border-slate-200 rounded-lg p-4 shadow-xl z-50 animate-in fade-in zoom-in-95 duration-150 space-y-4">
                  <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-md text-[11px] font-semibold text-slate-600 text-center">
                    <button
                      type="button"
                      onClick={onSelectToday}
                      className={`py-1 px-2 rounded transition-all cursor-pointer ${
                        selectedPeriod.startsWith('Hôm nay')
                          ? 'bg-white text-[#197a42] shadow-2xs font-bold'
                          : 'hover:bg-white hover:text-[#197a42]'
                      }`}
                    >
                      Hôm nay
                    </button>
                    <button
                      type="button"
                      onClick={onSelectCurrentMonth}
                      className={`py-1 px-2 rounded transition-all cursor-pointer ${
                        selectedPeriod.startsWith('Tháng')
                          ? 'bg-white text-[#197a42] shadow-2xs font-bold'
                          : 'hover:bg-white hover:text-[#197a42]'
                      }`}
                    >
                      Tháng {viewMonth}
                    </button>
                    <button
                      type="button"
                      onClick={onSelectCurrentQuarter}
                      className={`py-1 px-2 rounded transition-all cursor-pointer ${
                        selectedPeriod.startsWith('Quý')
                          ? 'bg-white text-[#197a42] shadow-2xs font-bold'
                          : 'hover:bg-white hover:text-[#197a42]'
                      }`}
                    >
                      Quý {getQuarter(viewMonth)}
                    </button>
                  </div>

                  <div className="flex items-center justify-between px-1">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={onPrevMonth}
                        className="p-1 rounded border border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer"
                        title="Tháng trước"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      <span className="text-sm font-bold text-slate-900 min-w-[105px] text-center">
                        Tháng {viewMonth}, {viewYear}
                      </span>
                      <button
                        type="button"
                        onClick={onNextMonth}
                        className="p-1 rounded border border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer"
                        title="Tháng sau"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                      Tài khóa Q{getQuarter(viewMonth)}
                    </span>
                  </div>

                  <div>
                    <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-slate-400 uppercase mb-2">
                      <span>T2</span>
                      <span>T3</span>
                      <span>T4</span>
                      <span>T5</span>
                      <span>T6</span>
                      <span>T7</span>
                      <span className="text-rose-500">CN</span>
                    </div>

                    <div className="grid grid-cols-7 gap-1 text-center text-xs">
                      {Array.from({ length: leadingEmptyDays }).map((_, i) => (
                        <div key={`empty-${i}`} className="h-8" />
                      ))}

                      {daysInMonth.map((day) => {
                        const isToday =
                          viewYear === currentYear &&
                          viewMonth === currentMonth &&
                          day === currentDay;
                        const isTaxDeadline = day === 20;
                        const isTNDNDeadline =
                          (viewMonth === 11 || [1, 4, 7, 10].includes(viewMonth)) && day === 30;
                        const isSelected = selectedDay === day;

                        return (
                          <button
                            key={day}
                            type="button"
                            onClick={() => {
                              onSelectDay(day);
                              onChangePeriod(`Ngày ${day}/${viewMonth}/${viewYear}`);
                              onToggleCalendar(false);
                            }}
                            className={`h-8 w-8 mx-auto rounded flex flex-col items-center justify-center font-semibold relative transition-all cursor-pointer ${
                              isSelected
                                ? 'bg-[#197a42] text-white shadow-sm font-bold'
                                : isToday
                                  ? 'bg-[#e8f5ee] text-[#145a32] font-bold border border-[#bce3cc]'
                                  : 'text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            <span>{day}</span>
                            {isTaxDeadline && !isSelected && (
                              <span
                                className="absolute bottom-1 w-1.5 h-1.5 bg-rose-500 rounded-sm"
                                title="Hạn nộp tờ khai thuế GTGT"
                              />
                            )}
                            {isTNDNDeadline && !isSelected && (
                              <span
                                className="absolute bottom-1 w-1.5 h-1.5 bg-amber-500 rounded-sm"
                                title={`Hạn tạm nộp thuế TNDN Q${getQuarter(viewMonth)}`}
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 space-y-1.5 text-[11px]">
                    <div className="flex items-center justify-between text-slate-600">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-sm bg-rose-500" />
                        <span>20/{viewMonth}: Hạn nộp thuế &amp; Đóng BHXH</span>
                      </div>
                      <span className="text-rose-600 font-bold">
                        {getDaysRemainingText(viewYear, viewMonth, 20)}
                      </span>
                    </div>

                    {(viewMonth === 11 || [1, 4, 7, 10].includes(viewMonth)) && (
                      <div className="flex items-center justify-between text-slate-600">
                        <div className="flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-sm bg-amber-500" />
                          <span>30/{viewMonth}: Hạn tạm nộp TNDN</span>
                        </div>
                        <span className="text-slate-500">
                          {getDaysRemainingText(viewYear, viewMonth, 30)}
                        </span>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      onToggleCalendar(false);
                      onNavigate?.('tax-calendar');
                    }}
                    className="w-full py-2 bg-slate-50 hover:bg-[#e8f5ee] text-[#145a32] border border-slate-200 hover:border-[#86c9a0] rounded-md text-xs font-bold transition-all text-center flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Mở Lịch Nghĩa Vụ Thuế Chi Tiết →</span>
                  </button>
                </div>
              </>
            )}
          </div>

          <div className="dashboard-period-group" role="group" aria-label="Chọn kỳ báo cáo">
            {PERIOD_PRESETS.map((preset) => (
              <button
                key={preset.key}
                type="button"
                onClick={() => onChangePeriodPreset(preset.key)}
                className={`dashboard-period-btn ${
                  periodPreset === preset.key ? 'dashboard-period-btn--active' : ''
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading || isTabLoading}
            className="flex items-center gap-1.5 px-3 py-2 bg-white border border-slate-200 rounded-md text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-xs transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
            title="Làm mới số liệu"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 text-slate-500 ${isLoading || isTabLoading ? 'animate-spin' : ''}`}
            />
            <span>Làm mới</span>
          </button>

          <button
            type="button"
            disabled={isExportingReport}
            onClick={onExportReport}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-[#197a42] hover:bg-[#145a32] text-white rounded-md text-xs font-semibold shadow-sm transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isExportingReport ? 'Đang xuất...' : 'Xuất Excel (.xlsx)'}</span>
          </button>
        </div>
      </div>

      {/* Thanh chuyển nhóm báo cáo ngay trong Tổng quan */}
      <div className="dashboard-subtabs" role="tablist" aria-label="Nhóm tổng quan và báo cáo">
        {DASHBOARD_TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={activeReportTab === tab.key}
            onClick={() => onChangeReportTab(tab.key)}
            className={`dashboard-subtab-btn ${
              activeReportTab === tab.key ? 'dashboard-subtab-btn--active' : ''
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: TỔNG QUAN & AI CFO */}
      {activeReportTab === 'OVERVIEW' && (
        <>
          {/* 1. Biểu đồ Cân đối Thu – Chi – Lợi nhuận ở trên cùng */}
          {isLoading && !overview ? (
            <SkeletonChartGrid count={1} />
          ) : (
            <div className="dashboard-balance-card">
              <div className="dashboard-balance-head">
                <h2 className="dashboard-balance-title">Cân đối Thu – Chi – Lợi nhuận</h2>
                <span className="dashboard-balance-chip">
                  {overview?.periodLabel || periodLabel}
                </span>
              </div>

              {hasBalanceData ? (
                <div className="dashboard-balance-canvas">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={balanceBars}
                      margin={{ top: 28, right: 16, left: 0, bottom: 8 }}
                      barCategoryGap="28%"
                    >
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                      <XAxis
                        dataKey="label"
                        tick={{ fill: '#475569', fontSize: 12, fontWeight: 600 }}
                        axisLine={{ stroke: '#cbd5e1' }}
                        tickLine={false}
                      />
                      <YAxis
                        tickFormatter={(v) => formatCompactVND(Number(v))}
                        tick={{ fill: '#64748b', fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                        width={62}
                      />
                      <ReferenceLine y={0} stroke="#cbd5e1" />
                      <Tooltip
                        content={<BalanceTooltip />}
                        cursor={{ fill: 'rgba(148, 163, 184, 0.12)' }}
                      />
                      <Bar dataKey="value" radius={[5, 5, 0, 0]} maxBarSize={56}>
                        {balanceBars.map((item) => (
                          <Cell key={item.label} fill={item.color} />
                        ))}
                        <LabelList dataKey="value" content={renderBalanceBarLabel} />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="dashboard-balance-empty">
                  Chưa có phát sinh thu chi trong kỳ {periodLabel}. Thử chuyển sang Quý này hoặc Năm nay.
                </div>
              )}
            </div>
          )}

          {/* 2. 4 khung số tiền ngay dưới biểu đồ */}
          {isLoading && !overview && totalRevenue === 0 && totalBankBalance === 0 ? (
            <SkeletonKpiGrid count={4} />
          ) : (
            <div className="dashboard-kpi-grid">
              <div
                onClick={() => onNavigate?.('contracts')}
                className="dashboard-kpi-card bg-white p-5 rounded-lg border border-slate-200 shadow-sm cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-slate-400 tracking-wider uppercase">
                    DOANH THU GHI NHẬN
                  </span>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-[#e8f5ee] text-[#145a32] whitespace-nowrap">
                    {contractsCount} HĐ
                  </span>
                </div>
                <div className="mt-3">
                  <span className="text-2xl font-extrabold text-slate-900 tracking-tight">
                    {formatVND(revenueVal)}
                  </span>
                  <p className="mt-2 text-xs text-slate-500">
                    Giá trị HĐ ký: {formatVND(contractsVal)}
                  </p>
                </div>
              </div>

              <div
                onClick={() => onNavigate?.('bank-reconcile')}
                className="dashboard-kpi-card bg-white p-5 rounded-lg border border-slate-200 shadow-sm cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-slate-400 tracking-wider uppercase">
                    TỔNG CHI (MUA VÀO + VẬN HÀNH)
                  </span>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-amber-50 text-amber-700 whitespace-nowrap">
                    Chi phí
                  </span>
                </div>
                <div className="mt-3">
                  <span className="text-2xl font-extrabold text-slate-900 tracking-tight">
                    {formatVND(totalExpenseVal)}
                  </span>
                  <p className="mt-2 text-xs text-slate-500">
                    Vận hành: {formatVND(operatingExpVal)} • Mua vào: {formatVND(purchaseCostVal)}
                  </p>
                </div>
              </div>

              <div
                onClick={() => onNavigate?.('bank-accounts')}
                className="dashboard-kpi-card bg-white p-5 rounded-lg border border-slate-200 shadow-sm cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-slate-400 tracking-wider uppercase">
                    LỢI NHUẬN ƯỚC TÍNH
                  </span>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700 whitespace-nowrap">
                    Hiệu quả
                  </span>
                </div>
                <div className="mt-3">
                  <span
                    className={`text-2xl font-extrabold tracking-tight ${
                      profitVal >= 0 ? 'text-[#047857]' : 'text-rose-600'
                    }`}
                  >
                    {formatVND(profitVal)}
                  </span>
                  <p className="mt-2 text-xs text-slate-500">
                    Số dư NH ({bankAccounts.length} TK): {formatVND(totalBankBalance)}
                  </p>
                </div>
              </div>

              <div
                onClick={() => onNavigate?.('tax-calendar')}
                className="dashboard-kpi-card bg-white p-5 rounded-lg border border-slate-200 shadow-sm cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-slate-400 tracking-wider uppercase">
                    CÔNG NỢ &amp; PHÁP LÝ
                  </span>
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded whitespace-nowrap ${
                      overdueLegalCount > 0
                        ? 'bg-rose-50 text-rose-700'
                        : 'bg-emerald-50 text-emerald-700'
                    }`}
                  >
                    {overdueLegalCount > 0 ? `${overdueLegalCount} quá hạn` : 'Đúng hạn'}
                  </span>
                </div>
                <div className="mt-3">
                  <span className="text-2xl font-extrabold text-slate-900 tracking-tight">
                    {formatVND(totalOutstanding)}
                  </span>
                  <p className="mt-2 text-xs text-slate-500 truncate">
                    {nearestLegal ? (
                      <>
                        Hạn gần nhất:{' '}
                        <span
                          className={
                            nearestLegal.computedStatus === 'OVERDUE'
                              ? 'text-rose-600 font-semibold'
                              : 'text-slate-700 font-semibold'
                          }
                        >
                          {formatVnDate(nearestLegal.dueDate)}
                        </span>{' '}
                        ({nearestLegal.obligation?.obligationName || nearestLegal.periodName})
                      </>
                    ) : (
                      'Không có kỳ nghĩa vụ sắp đến hạn'
                    )}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* 3. Dưới cùng chia 2 cột: Bản tin Giám đốc Tài chính AI (trái) & Tổng hợp nhanh toàn hệ thống (phải) */}
          <div className="dashboard-bottom-grid">
            <div className="dashboard-bottom-main">
              <WeeklyAiSummaryCard
                summary={reportBundle.weeklySummary}
                isLoading={isLoadingWeeklySummary}
                onRefresh={onRefreshWeeklySummary}
                compact
              />
            </div>

            <div className="dashboard-bottom-side">
              <div className="dashboard-summary-card">
                <h2 className="dashboard-summary-title">Tổng hợp nhanh toàn hệ thống</h2>

                <div className="dashboard-summary-list">
                  <div
                    onClick={() => onNavigate?.('invoices')}
                    className="dashboard-summary-row dashboard-summary-row--clickable"
                  >
                    <span className="dashboard-summary-label">
                      Hóa đơn bán ra ({salesCount})
                    </span>
                    <span className="dashboard-summary-val">
                      {formatVND(overview?.invoices.salesTotalAmount ?? 0)}
                    </span>
                  </div>

                  <div
                    onClick={() => onNavigate?.('invoices')}
                    className="dashboard-summary-row dashboard-summary-row--clickable"
                  >
                    <span className="dashboard-summary-label">
                      Hóa đơn mua vào ({purchaseCount})
                    </span>
                    <span className="dashboard-summary-val">
                      {formatVND(overview?.invoices.purchaseTotalAmount ?? 0)}
                    </span>
                  </div>

                  <div
                    onClick={() => onNavigate?.('invoices')}
                    className="dashboard-summary-row dashboard-summary-row--clickable"
                  >
                    <span className="dashboard-summary-label">Cảnh báo hóa đơn</span>
                    <span
                      className={`dashboard-summary-val ${
                        dupCount > 0 || mismatchCount > 0
                          ? 'dashboard-summary-val--rose'
                          : 'dashboard-summary-val--green'
                      }`}
                    >
                      {dupCount > 0 || mismatchCount > 0
                        ? `${dupCount} trùng • ${mismatchCount} sai MST`
                        : 'Không có lỗi'}
                    </span>
                  </div>

                  <div
                    onClick={() => onNavigate?.('tax-calendar')}
                    className="dashboard-summary-row dashboard-summary-row--clickable"
                  >
                    <span className="dashboard-summary-label">
                      Kỳ nghĩa vụ pháp lý ({legalTotalPeriods})
                    </span>
                    <span
                      className={`dashboard-summary-val ${
                        overdueLegalCount > 0 ? 'dashboard-summary-val--rose' : ''
                      }`}
                    >
                      {overdueLegalCount} quá hạn • {legalPendingCount} chờ
                    </span>
                  </div>

                  <div
                    onClick={() => onNavigate?.('approvals')}
                    className="dashboard-summary-row dashboard-summary-row--clickable"
                  >
                    <span className="dashboard-summary-label">Chờ phê duyệt</span>
                    <span
                      className={`dashboard-summary-val ${
                        pendingApprovalsTotal > 0
                          ? 'dashboard-summary-val--amber'
                          : 'dashboard-summary-val--green'
                      }`}
                    >
                      {pendingApprovalsTotal} hồ sơ
                    </span>
                  </div>

                  <div className="dashboard-summary-row">
                    <span className="dashboard-summary-label">Năng suất tự động hóa</span>
                    <span className="dashboard-summary-val dashboard-summary-val--green">
                      Tiết kiệm 2.8 ngày/tháng
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* TABS 2-5: Chỉ hiển thị 2 biểu đồ của từng nhóm như yêu cầu */}
      {activeReportTab !== 'OVERVIEW' && (
        <>
          <ReportsCharts
            activeTab={activeReportTab}
            data={reportBundle}
            isLoading={isTabLoading}
          />
          {!isTabLoading && !subTabHasData && (
            <div className="dashboard-tab-empty">
              {EMPTY_TAB_MESSAGES[activeReportTab]} Thử chuyển sang <strong>Quý này</strong> hoặc{' '}
              <strong>Năm nay</strong>.
            </div>
          )}
        </>
      )}
    </div>
  );
};
