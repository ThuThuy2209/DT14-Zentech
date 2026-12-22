// src/components/mobile/MobileDashboardView/MobileDashboardView.tsx
import React from 'react';
import {
  BarChart3,
  Briefcase,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Receipt,
  Wallet,
} from 'lucide-react';
import type { ApprovalRequestItem } from '../../../services/approvalService';
import type { ExpenseStatistics } from '../../../services/financeService';
import type { PurchaseInvoiceItem } from '../../../services/invoiceService';
import type { LegalObligationPeriodData } from '../../../services/legalService';
import type { OverviewReportData } from '../../../services/reportService';
import { formatCompactVND, formatVND } from '../../../utils/format';
import { getActiveTenantInfo } from '../../../utils/tenantContext';
import { Skeleton } from '../../common';
import { DashboardCharts } from '../../web/dashboard/DashboardCharts';
import './MobileDashboardView.css';

interface MobileDashboardViewProps {
  onNavigate?: (tab: string) => void;
  representativeName?: string;
  companyName?: string;
  currentYear?: number;
  selectedPeriod?: string;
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
}

export const MobileDashboardView: React.FC<MobileDashboardViewProps> = ({
  onNavigate,
  representativeName = 'Chủ doanh nghiệp',
  companyName,
  currentYear = new Date().getFullYear(),
  selectedPeriod,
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
      (overviewReport.invoices.mismatchedBuyerTaxCount || 0)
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
      label: 'Báo cáo',
      iconClass: 'mdv-action-icon--green',
      Icon: BarChart3,
      tab: 'reports',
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

      {/* 2. 4 thẻ KPI chính dạng lưới 2x2 */}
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

      {/* 3. Biểu đồ tài chính */}
      <div className="mdv-section-head">
        <span className="mdv-section-label">Biểu đồ tài chính</span>
        <button
          type="button"
          onClick={() => onNavigate?.('reports')}
          className="mdv-link-btn"
        >
          Xem báo cáo
        </button>
      </div>
      <DashboardCharts
        currentYear={currentYear}
        totalRevenue={totalRevenue}
        totalOverdueDebt={totalOverdueDebt}
        expenseStats={expenseStats}
        overviewReport={overviewReport}
        onNavigate={onNavigate}
      />

      {/* 4. Tóm tắt Tài chính & Pháp lý */}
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

      {/* 5. Chỉ số năng suất OPC */}
      <div className="mdv-card">
        <div className="mdv-card-head">
          <span className="mdv-opc-label">CHỈ SỐ NĂNG SUẤT OPC</span>
          <span className="mdv-kpi-pill mdv-kpi-pill--emerald">Hiệu quả vận hành</span>
        </div>
        <div>
          <p className="mdv-opc-sub">Thời gian tiết kiệm nhờ tự động hóa</p>
          <div className="mdv-opc-number-row">
            <span className="mdv-opc-big">2.8</span>
            <span className="mdv-opc-unit">Ngày</span>
            <span className="mdv-opc-sub">tiết kiệm / tháng</span>
          </div>
        </div>
        <div>
          <div className="mdv-opc-progress-row">
            <span>Làm thủ tục hành chính</span>
            <span className="text-[#197a42]">Giảm 88%</span>
          </div>
          <div className="mdv-opc-progress-track">
            <div className="mdv-opc-progress-fill" />
          </div>
          <div className="mdv-opc-progress-meta">
            <span>Trước đây: 3.5 ngày</span>
            <span>Hiện tại: 4.5 giờ / tháng</span>
          </div>
        </div>
        <div className="mdv-opc-foot">
          <Check className="w-3.5 h-3.5" />
          <span>Đạt chuẩn quy trình vận hành OPC SmartOffice</span>
        </div>
      </div>

      {/* 6. Truy cập nhanh 2x2 */}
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
