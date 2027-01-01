// src/components/mobile/MobileDashboardView/MobileDashboardView.tsx
import React from 'react';
import {
  ArrowLeftRight,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Receipt,
  Wallet,
} from 'lucide-react';
import type { ApprovalRequestItem } from '../../../services/approvalService';
import type { ExpenseStatistics } from '../../../services/financeService';
import type { PurchaseInvoiceItem } from '../../../services/invoiceService';
import type { LegalObligationPeriodData } from '../../../services/legalService';
import type {
  OverviewReportData,
  WeeklyFinancialSummaryResult,
} from '../../../services/reportService';
import type { DashboardPeriodPreset } from '../../../utils/dateVn';
import { formatCompactVND, formatVND } from '../../../utils/format';
import { getActiveTenantInfo } from '../../../utils/tenantContext';
import { Skeleton } from '../../common';
import { DashboardCharts } from '../../web/dashboard/DashboardCharts';
import { WeeklyAiSummaryCard } from '../../web/reports/WeeklyAiSummaryCard';
import './MobileDashboardView.css';

const PERIOD_PRESETS: { key: DashboardPeriodPreset; label: string }[] = [
  { key: 'week', label: 'Tuần này' },
  { key: 'month', label: 'Tháng này' },
  { key: 'quarter', label: 'Quý này' },
  { key: 'year', label: 'Năm nay' },
];

interface MobileDashboardViewProps {
  onNavigate?: (tab: string) => void;
  representativeName?: string;
  companyName?: string;
  currentYear?: number;
  selectedPeriod?: string;
  periodPreset?: DashboardPeriodPreset;
  onChangePeriodPreset?: (preset: DashboardPeriodPreset) => void;
  isLoading?: boolean;
  onRefresh?: () => void;
  onUploadInvoiceFile?: (file: File) => void | Promise<void>;
  isUploadingInvoice?: boolean;
  totalRevenue?: number;
  totalContractsCount?: number;
  totalBankBalance?: number;
  bankAccountsCount?: number;
  totalOverdueDebt?: number;
  overdueDebtCount?: number;
  needsReviewInvoices?: PurchaseInvoiceItem[];
  pendingApprovals?: ApprovalRequestItem[];
  pendingApprovalsCount?: number;
  totalCustomersCount?: number;
  expenseStats?: ExpenseStatistics | null;
  legalPeriods?: LegalObligationPeriodData[];
  overviewReport?: OverviewReportData | null;
  weeklySummary?: WeeklyFinancialSummaryResult | null;
  isLoadingWeeklySummary?: boolean;
  onRefreshWeeklySummary?: () => void;
}

export const MobileDashboardView: React.FC<MobileDashboardViewProps> = ({
  onNavigate,
  representativeName = 'Chủ doanh nghiệp',
  companyName,
  currentYear = new Date().getFullYear(),
  selectedPeriod,
  periodPreset,
  onChangePeriodPreset,
  isLoading = false,
  totalRevenue = 0,
  totalBankBalance = 0,
  bankAccountsCount = 0,
  totalOverdueDebt = 0,
  overdueDebtCount = 0,
  needsReviewInvoices = [],
  pendingApprovals = [],
  pendingApprovalsCount = 0,
  expenseStats = null,
  legalPeriods = [],
  overviewReport = null,
  weeklySummary = null,
  isLoadingWeeklySummary = false,
  onRefreshWeeklySummary,
}) => {
  const tenant = getActiveTenantInfo();
  const resolvedCompanyName = companyName || tenant.companyName || 'Doanh nghiệp OPC';
  const taxCode = tenant.taxCode;

  const currentQuarter = Math.floor(new Date().getMonth() / 3) + 1;
  const periodLabel = selectedPeriod || `Quý ${currentQuarter}/${currentYear}`;

  const overdueLegalCount = legalPeriods.filter((p) => p.computedStatus === 'OVERDUE').length;
  const upcomingLegalCount = legalPeriods.filter((p) => p.computedStatus === 'UPCOMING').length;
  const completedLegalCount = legalPeriods.filter((p) => p.computedStatus === 'COMPLETED').length;

  const pendingApprovalsTotal =
    overviewReport?.system.pendingApprovals ??
    (pendingApprovalsCount || pendingApprovals.length);
  const alertInvoicesCount = overviewReport
    ? (overviewReport.invoices.duplicatePurchaseCount || 0) +
      (overviewReport.invoices.mismatchedBuyerTaxCount || 0) +
      (overviewReport.invoices.ocrFailedPurchaseCount || 0)
    : needsReviewInvoices.length;
  const purchaseCount = overviewReport?.invoices.purchaseCount ?? needsReviewInvoices.length;

  const displayRevenue = overviewReport?.financial.totalRevenue ?? totalRevenue;
  const displayExpense = overviewReport?.financial.totalExpense ?? expenseStats?.totalAmount ?? 0;
  const displayOutstanding =
    overviewReport?.receivables.totalOutstanding ?? totalOverdueDebt;
  const displayOverdueDebt = overviewReport?.receivables.totalOverdue ?? totalOverdueDebt;
  const displayOverdueCount = overviewReport?.receivables.overdueCount ?? overdueDebtCount;

  const kpiCards = [
    {
      key: 'cash',
      label: 'Số dư khả dụng',
      value: formatCompactVND(totalBankBalance),
      sub: `${bankAccountsCount} tài khoản NH`,
      accentClass: 'mdv-kpi-card--green',
      iconClass: 'mdv-kpi-icon--green',
      Icon: Wallet,
      tab: 'bank-accounts',
    },
    {
      key: 'debt',
      label: 'Nợ quá hạn',
      value: formatCompactVND(displayOverdueDebt),
      sub: `${displayOverdueCount} khoản quá hạn`,
      accentClass: 'mdv-kpi-card--rose',
      iconClass: 'mdv-kpi-icon--rose',
      Icon: Clock,
      tab: 'debt-reminders',
    },
    {
      key: 'approvals',
      label: 'Chờ phê duyệt',
      value: `${pendingApprovalsTotal} hồ sơ`,
      sub: 'Chạm để xử lý',
      accentClass: 'mdv-kpi-card--amber',
      iconClass: 'mdv-kpi-icon--amber',
      Icon: CheckCircle2,
      tab: 'approvals',
    },
    {
      key: 'invoices',
      label: 'Cần kiểm tra',
      value: `${alertInvoicesCount} cảnh báo`,
      sub: `${purchaseCount} HĐ mua vào`,
      accentClass: 'mdv-kpi-card--blue',
      iconClass: 'mdv-kpi-icon--blue',
      Icon: Receipt,
      tab: 'invoices',
    },
  ];

  const quickActions = [
    {
      label: 'Thu/Chi',
      iconClass: 'mdv-action-icon--green',
      Icon: ArrowLeftRight,
      tab: 'cashflow-ledger',
    },
    {
      label: 'Công nợ',
      iconClass: 'mdv-action-icon--rose',
      Icon: Clock,
      tab: 'debt-reminders',
    },
    {
      label: 'Thuế & Pháp lý',
      iconClass: 'mdv-action-icon--amber',
      Icon: Calendar,
      tab: 'tax-calendar',
    },
    {
      label: 'Kinh doanh',
      iconClass: 'mdv-action-icon--blue',
      Icon: Briefcase,
      tab: 'customers',
    },
  ];

  const showSkeleton = isLoading && !overviewReport && totalRevenue === 0 && totalBankBalance === 0;

  return (
    <div className="mdv-wrap">
      {/* 1. Thẻ chào CEO giống app điện thoại */}
      <div className="mdv-welcome-card">
        <div className="mdv-welcome-top">
          <div className="min-w-0 flex-1">
            <h1 className="mdv-greeting">Xin chào, {representativeName}</h1>
            <p className="mdv-company">{resolvedCompanyName}</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate?.('tax-calendar')}
            className="mdv-period-pill"
          >
            <Calendar className="w-3.5 h-3.5 shrink-0" />
            <span>{periodLabel}</span>
          </button>
        </div>
        <div className="mdv-welcome-meta">
          <Building2 className="w-3.5 h-3.5 text-[#145a32] shrink-0" />
          <span>MST: {taxCode || 'Chưa cập nhật'}</span>
        </div>
      </div>

      {/* 2. Bộ lọc kỳ (Tuần / Tháng / Quý / Năm) giống web */}
      {periodPreset && onChangePeriodPreset && (
        <div className="mdv-period-bar" role="group" aria-label="Chọn kỳ thống kê">
          {PERIOD_PRESETS.map((preset) => (
            <button
              key={preset.key}
              type="button"
              onClick={() => onChangePeriodPreset(preset.key)}
              className={`mdv-period-btn ${
                periodPreset === preset.key ? 'mdv-period-btn--active' : ''
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>
      )}

      {/* 3. Biểu đồ tài chính đưa lên trên cùng giống web */}
      <div className="mdv-section-head">
        <span className="mdv-section-label">Biểu đồ tài chính</span>
      </div>
      <DashboardCharts
        currentYear={currentYear}
        totalRevenue={totalRevenue}
        totalOverdueDebt={totalOverdueDebt}
        expenseStats={expenseStats}
        overviewReport={overviewReport}
        onNavigate={onNavigate}
      />

      {/* 4. 4 thẻ KPI chính dạng lưới 2x2 ở dưới biểu đồ */}
      <div className="mdv-section-head">
        <span className="mdv-section-label">Chỉ số hôm nay</span>
      </div>
      <div className="mdv-kpi-grid">
        {kpiCards.map((kpi) => {
          const Icon = kpi.Icon;
          return (
            <button
              key={kpi.key}
              type="button"
              onClick={() => onNavigate?.(kpi.tab)}
              className={`mdv-kpi-card ${kpi.accentClass}`}
            >
              <span className={`mdv-kpi-icon ${kpi.iconClass}`}>
                <Icon className="w-4 h-4" />
              </span>
              <span className="mdv-kpi-label">{kpi.label}</span>
              <span className="mdv-kpi-val">
                {showSkeleton ? <Skeleton width="72%" height={20} /> : kpi.value}
              </span>
              <span className="mdv-kpi-sub">{kpi.sub}</span>
            </button>
          );
        })}
      </div>

      {/* 5. Tóm tắt Tài chính & Pháp lý */}
      <div className="mdv-card">
        <div className="mdv-card-head">
          <h2 className="mdv-card-title">Tài chính &amp; Pháp lý</h2>
          <span
            className={`mdv-kpi-pill ${
              overdueLegalCount > 0 ? 'mdv-kpi-pill--rose' : 'mdv-kpi-pill--emerald'
            }`}
          >
            {overdueLegalCount > 0 ? `${overdueLegalCount} quá hạn` : 'Đúng hạn'}
          </span>
        </div>

        <div className="mdv-summary-list">
          <div className="mdv-summary-row">
            <span className="mdv-summary-label">Doanh thu bán ra</span>
            <span className="mdv-summary-val mdv-summary-val--green">
              {formatVND(displayRevenue)}
            </span>
          </div>
          <div className="mdv-summary-row">
            <span className="mdv-summary-label">Tổng chi phí</span>
            <span className="mdv-summary-val">{formatVND(displayExpense)}</span>
          </div>
          <div className="mdv-summary-row">
            <span className="mdv-summary-label">Phải thu còn lại</span>
            <span className="mdv-summary-val">{formatVND(displayOutstanding)}</span>
          </div>
          <div className="mdv-summary-row mdv-summary-row--last">
            <span className="mdv-summary-label">Nghĩa vụ pháp lý</span>
            <span className="mdv-summary-val">
              {overviewReport?.legalObligations.upcomingCount ?? upcomingLegalCount} sắp tới •{' '}
              {overviewReport?.legalObligations.completedCount ?? completedLegalCount} xong
            </span>
          </div>
        </div>
      </div>

      {/* 6. Bản tin Giám đốc Tài chính AI (đồng bộ mục Tổng quan web) */}
      {onRefreshWeeklySummary && (
        <WeeklyAiSummaryCard
          summary={weeklySummary}
          isLoading={isLoadingWeeklySummary}
          onRefresh={onRefreshWeeklySummary}
          compact
        />
      )}

      {/* 7. Truy cập nhanh 2x2 */}
      <div className="mdv-section-head">
        <span className="mdv-section-label">Truy cập nhanh</span>
      </div>
      <div className="mdv-actions-grid">
        {quickActions.map((act) => {
          const Icon = act.Icon;
          return (
            <button
              key={act.label}
              type="button"
              onClick={() => onNavigate?.(act.tab)}
              className="mdv-action-tile"
            >
              <span className={`mdv-action-icon ${act.iconClass}`}>
                <Icon className="w-4 h-4" />
              </span>
              <span className="mdv-action-label">{act.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
