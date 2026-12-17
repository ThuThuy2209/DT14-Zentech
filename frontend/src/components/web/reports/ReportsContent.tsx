// src/components/web/reports/ReportsContent.tsx
import React from 'react';
import {
  BarChart3,
  Download,
  FileSpreadsheet,
  FileText,
  RefreshCw,
  Scale,
  Wallet,
  FileSignature,
} from 'lucide-react';
import type {
  InvoiceReportScope,
} from '../../../services/reportService';
import type {
  ReportsBundle,
  ReportsFilterState,
  ReportTabKey,
} from '../../../pages/reports/reports.types';
import { formatVND } from '../../../utils/format';
import { formatVnDate } from '../../../utils/dateVn';
import {
  Button,
  SkeletonCardList,
  SkeletonKpiGrid,
  SkeletonTableRows,
} from '../../common';
import { ReportsCharts } from './ReportsCharts';
import { WeeklyAiSummaryCard } from './WeeklyAiSummaryCard';
import './ReportsContent.css';

interface ReportsContentProps {
  activeTab: ReportTabKey;
  onChangeTab: (tab: ReportTabKey) => void;
  filters: ReportsFilterState;
  onChangeFilters: (next: ReportsFilterState) => void;
  onApplyPreset: (preset: 'month' | 'quarter' | 'year' | 'all') => void;
  onRefresh: () => void;
  onRefreshWeeklySummary: () => void;
  onExportExcel: () => void;
  isLoading: boolean;
  isLoadingWeeklySummary: boolean;
  isExporting: boolean;
  errorMessage: string | null;
  data: ReportsBundle;
  onBackToDashboard?: () => void;
}

const REPORT_STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Nháp',
  ISSUED: 'Đã phát hành',
  PAID: 'Đã thanh toán',
  PARTIAL: 'Thanh toán một phần',
  UNPAID: 'Chưa thanh toán',
  CANCELLED: 'Đã hủy',
  OVERDUE: 'Quá hạn',
  DUE_SOON: 'Sắp đến hạn',
  NOT_DUE: 'Trong hạn',
  PENDING_SIGN: 'Chờ ký',
  SIGNING: 'Đang ký',
  SIGNED: 'Đã ký',
  ACTIVE: 'Đang hiệu lực',
  COMPLETED: 'Hoàn thành',
  UPCOMING: 'Sắp đến hạn',
  PENDING: 'Chờ thực hiện',
  IN_PROGRESS: 'Đang thực hiện',
  NEEDS_VERIFICATION: 'Cần xác minh',
};

const getStatusLabel = (status?: string | null): string => {
  if (!status) return '—';
  return REPORT_STATUS_LABELS[status] || status;
};

const REPORT_TABS: {
  key: ReportTabKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { key: 'OVERVIEW', label: 'Tổng quan tài chính', icon: BarChart3 },
  { key: 'INVOICES', label: 'Hóa đơn ra / vào', icon: FileText },
  { key: 'RECEIVABLES', label: 'Công nợ phải thu', icon: Wallet },
  { key: 'CONTRACTS', label: 'Hợp đồng kinh tế', icon: FileSignature },
  { key: 'LEGAL_OBLIGATIONS', label: 'Nghĩa vụ pháp lý', icon: Scale },
];

export const ReportsContent: React.FC<ReportsContentProps> = ({
  activeTab,
  onChangeTab,
  filters,
  onChangeFilters,
  onApplyPreset,
  onRefresh,
  onRefreshWeeklySummary,
  onExportExcel,
  isLoading,
  isLoadingWeeklySummary,
  isExporting,
  errorMessage,
  data,
  onBackToDashboard,
}) => {
  const overview = data.overview;
  const invoices = data.invoices;
  const receivables = data.receivables;
  const contracts = data.contracts;
  const legal = data.legal;

  return (
    <div className="rep-page">
      <div className="rep-header">
        <div>
          <div className="rep-breadcrumb">
            TỔNG QUAN / <span className="rep-breadcrumb-curr">Báo cáo &amp; Thống kê</span>
          </div>
          <h1 className="rep-title">Báo cáo Tài chính &amp; Vận hành</h1>
          <p className="rep-subtitle">
            Tổng hợp số liệu doanh thu, hóa đơn, công nợ, hợp đồng, nghĩa vụ pháp lý và xuất Excel
            nhiều sheet
          </p>
        </div>

        <div className="rep-header-actions">
          {onBackToDashboard && (
            <Button variant="secondary" onClick={onBackToDashboard}>
              ← Về Tổng quan
            </Button>
          )}
          <Button variant="secondary" onClick={onRefresh} disabled={isLoading}>
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Làm mới</span>
          </Button>
          <Button variant="primary" onClick={onExportExcel} isLoading={isExporting}>
            {!isExporting && <Download className="w-4 h-4" />}
            <span>{isExporting ? 'Đang xuất Excel...' : 'Xuất Excel (.xlsx)'}</span>
          </Button>
        </div>
      </div>

      {errorMessage && <div className="rep-error">{errorMessage}</div>}

      <div className="rep-filter-card">
        <div className="rep-tabs">
          {REPORT_TABS.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => onChangeTab(tab.key)}
                className={`rep-tab-btn ${activeTab === tab.key ? 'rep-tab-btn--active' : ''}`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="rep-filter-row">
          <div className="rep-filter-inputs">
            <div className="rep-field">
              <label className="rep-label">Từ ngày</label>
              <input
                type="date"
                value={filters.fromDate}
                onChange={(e) => onChangeFilters({ ...filters, fromDate: e.target.value })}
                className="rep-input"
              />
            </div>

            <div className="rep-field">
              <label className="rep-label">Đến ngày</label>
              <input
                type="date"
                value={filters.toDate}
                onChange={(e) => onChangeFilters({ ...filters, toDate: e.target.value })}
                className="rep-input"
              />
            </div>

            {activeTab === 'INVOICES' && (
              <div className="rep-field">
                <label className="rep-label">Loại hóa đơn</label>
                <select
                  value={filters.invoiceType}
                  onChange={(e) =>
                    onChangeFilters({
                      ...filters,
                      invoiceType: e.target.value as InvoiceReportScope,
                    })
                  }
                  className="rep-input"
                >
                  <option value="ALL">Tất cả (Bán ra &amp; Mua vào)</option>
                  <option value="SALES">Chỉ hóa đơn bán ra</option>
                  <option value="PURCHASE">Chỉ hóa đơn mua vào</option>
                </select>
              </div>
            )}

            {activeTab === 'RECEIVABLES' && (
              <div className="rep-field">
                <label className="rep-label">Tuổi nợ</label>
                <select
                  value={filters.status}
                  onChange={(e) => onChangeFilters({ ...filters, status: e.target.value })}
                  className="rep-input"
                >
                  <option value="">Tất cả trạng thái</option>
                  <option value="OVERDUE">Quá hạn (OVERDUE)</option>
                  <option value="DUE_SOON">Sắp đến hạn (DUE_SOON)</option>
                  <option value="NOT_DUE">Chưa đến hạn (NOT_DUE)</option>
                  <option value="PAID">Đã thanh toán (PAID)</option>
                </select>
              </div>
            )}

            {activeTab === 'CONTRACTS' && (
              <div className="rep-field">
                <label className="rep-label">Trạng thái HĐ</label>
                <select
                  value={filters.status}
                  onChange={(e) => onChangeFilters({ ...filters, status: e.target.value })}
                  className="rep-input"
                >
                  <option value="">Tất cả trạng thái</option>
                  <option value="DRAFT">Nháp (DRAFT)</option>
                  <option value="PENDING_SIGN">Chờ ký (PENDING_SIGN)</option>
                  <option value="SIGNING">Đang ký (SIGNING)</option>
                  <option value="SIGNED">Đã ký (SIGNED)</option>
                </select>
              </div>
            )}

            {activeTab === 'LEGAL_OBLIGATIONS' && (
              <div className="rep-field">
                <label className="rep-label">Trạng thái pháp lý</label>
                <select
                  value={filters.status}
                  onChange={(e) => onChangeFilters({ ...filters, status: e.target.value })}
                  className="rep-input"
                >
                  <option value="">Tất cả trạng thái</option>
                  <option value="OVERDUE">Quá hạn</option>
                  <option value="UPCOMING">Sắp đến hạn</option>
                  <option value="PENDING">Chờ thực hiện</option>
                  <option value="COMPLETED">Hoàn thành</option>
                </select>
              </div>
            )}
          </div>

          <div className="rep-presets">
            <button type="button" onClick={() => onApplyPreset('month')} className="rep-preset-btn">
              Tháng này
            </button>
            <button type="button" onClick={() => onApplyPreset('quarter')} className="rep-preset-btn">
              Quý này
            </button>
            <button type="button" onClick={() => onApplyPreset('year')} className="rep-preset-btn">
              Năm nay
            </button>
            <button type="button" onClick={() => onApplyPreset('all')} className="rep-preset-btn">
              Toàn thời gian
            </button>
          </div>
        </div>
      </div>

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'OVERVIEW' && (
        <>
          {isLoading && !overview ? (
            <SkeletonKpiGrid count={4} />
          ) : (
          <div className="rep-kpi-grid">
            <div className="rep-kpi-card rep-kpi-card--blue">
              <div className="rep-kpi-label">Doanh thu ghi nhận</div>
              <div className="rep-kpi-val">
                {formatVND(overview?.financial.totalRevenue ?? 0)}
              </div>
              <div className="rep-kpi-sub">
                Đã thu: {formatVND(overview?.financial.totalCollected ?? 0)}
              </div>
            </div>

            <div className="rep-kpi-card rep-kpi-card--amber">
              <div className="rep-kpi-label">Tổng chi phí (Mua vào + Vận hành)</div>
              <div className="rep-kpi-val">
                {formatVND(overview?.financial.totalExpense ?? 0)}
              </div>
              <div className="rep-kpi-sub">
                Vận hành: {formatVND(overview?.financial.totalOperatingExpense ?? 0)}
              </div>
            </div>

            <div className="rep-kpi-card rep-kpi-card--green">
              <div className="rep-kpi-label">Lợi nhuận ước tính</div>
              <div className="rep-kpi-val rep-kpi-val--green">
                {formatVND(overview?.financial.estimatedProfit ?? 0)}
              </div>
              <div className="rep-kpi-sub">
                {overview?.contracts.totalCount ?? 0} hợp đồng (
                {formatVND(overview?.contracts.totalValue ?? 0)})
              </div>
            </div>

            <div className="rep-kpi-card rep-kpi-card--rose">
              <div className="rep-kpi-label">Công nợ phải thu / Quá hạn</div>
              <div className="rep-kpi-val rep-kpi-val--rose">
                {formatVND(overview?.receivables.totalOutstanding ?? 0)}
              </div>
              <div className="rep-kpi-sub">
                Quá hạn: {overview?.receivables.overdueCount ?? 0} khoản (
                {formatVND(overview?.receivables.totalOverdue ?? 0)})
              </div>
            </div>
          </div>
          )}

          <WeeklyAiSummaryCard
            summary={data.weeklySummary}
            isLoading={isLoadingWeeklySummary}
            onRefresh={onRefreshWeeklySummary}
          />

          <ReportsCharts activeTab="OVERVIEW" data={data} isLoading={isLoading} />

          <div className="rep-card">
            <div className="rep-card-head">
              <h2 className="rep-card-title">Chi tiết Tổng hợp Toàn hệ thống</h2>
              <span className="rep-period-chip">
                Kỳ báo cáo: {overview?.periodLabel || 'Toàn thời gian'}
              </span>
            </div>

            {isLoading && !overview ? (
              <div className="p-4">
                <SkeletonCardList count={2} cols={2} />
              </div>
            ) : (
              <div className="rep-overview-grid">
                <div className="rep-stat-panel">
                  <h3 className="rep-stat-panel-title">Hóa đơn Bán ra &amp; Mua vào</h3>
                  <div className="rep-stat-row">
                    <span>Hóa đơn bán ra ({overview?.invoices.salesCount ?? 0})</span>
                    <span className="rep-stat-num">
                      {formatVND(overview?.invoices.salesTotalAmount ?? 0)}
                    </span>
                  </div>
                  <div className="rep-stat-row">
                    <span>Hóa đơn mua vào ({overview?.invoices.purchaseCount ?? 0})</span>
                    <span className="rep-stat-num">
                      {formatVND(overview?.invoices.purchaseTotalAmount ?? 0)}
                    </span>
                  </div>
                  <div className="rep-stat-row">
                    <span>Hóa đơn trùng số / Sai MST</span>
                    <span className="rep-stat-num">
                      {overview?.invoices.duplicatePurchaseCount ?? 0} trùng •{' '}
                      {overview?.invoices.mismatchedBuyerTaxCount ?? 0} sai MST
                    </span>
                  </div>
                </div>

                <div className="rep-stat-panel">
                  <h3 className="rep-stat-panel-title">Nghĩa vụ Pháp lý &amp; Phê duyệt</h3>
                  <div className="rep-stat-row">
                    <span>Tổng kỳ nghĩa vụ pháp lý</span>
                    <span className="rep-stat-num">
                      {overview?.legalObligations.totalPeriods ?? 0} kỳ
                    </span>
                  </div>
                  <div className="rep-stat-row">
                    <span>Quá hạn / Sắp đến hạn</span>
                    <span className="rep-stat-num">
                      {overview?.legalObligations.overdueCount ?? 0} quá hạn •{' '}
                      {overview?.legalObligations.upcomingCount ?? 0} sắp tới
                    </span>
                  </div>
                  <div className="rep-stat-row">
                    <span>Đã hoàn thành / Chờ phê duyệt</span>
                    <span className="rep-stat-num">
                      {overview?.legalObligations.completedCount ?? 0} hoàn thành •{' '}
                      {overview?.system.pendingApprovals ?? 0} chờ duyệt
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* Biểu đồ trực quan theo từng nhóm báo cáo */}
      {activeTab !== 'OVERVIEW' && (
        <ReportsCharts activeTab={activeTab} data={data} isLoading={isLoading} />
      )}

      {/* TAB 2: INVOICES */}
      {activeTab === 'INVOICES' && (
        <div className="rep-card">
          <div className="rep-card-head">
            <h2 className="rep-card-title">
              Báo cáo Hóa đơn ({invoices?.summary.sales.count ?? 0} bán ra •{' '}
              {invoices?.summary.purchase.count ?? 0} mua vào)
            </h2>
            <span className="rep-period-chip">
              Kỳ: {invoices?.periodLabel || 'Toàn thời gian'}
            </span>
          </div>

          {!isLoading && !invoices?.hasData ? (
            <div className="rep-empty">Không có hóa đơn nào trong khoảng thời gian đã chọn.</div>
          ) : (
            <div className="rep-table-wrap">
              <table className="rep-table">
                <thead className="rep-thead">
                  <tr>
                    <th>Loại</th>
                    <th>Số hóa đơn</th>
                    <th>Đối tác</th>
                    <th>Ngày lập</th>
                    <th className="rep-text-right">Tổng tiền</th>
                    <th className="rep-text-center">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="rep-tbody">
                  {isLoading ? (
                    <SkeletonTableRows rows={5} cols={6} />
                  ) : (
                    <>
                      {invoices?.salesInvoices.map((inv) => (
                    <tr key={`sale-${inv.id}`}>
                      <td>
                        <span className="rep-badge rep-badge--blue">Bán ra</span>
                      </td>
                      <td className="font-bold whitespace-nowrap">{inv.invoiceNumber}</td>
                      <td>{inv.customer?.customerName || '—'}</td>
                      <td className="whitespace-nowrap">{formatVnDate(inv.invoiceDate)}</td>
                      <td className="rep-text-right font-bold">
                        {formatVND(Number(inv.totalAmount))}
                      </td>
                      <td className="rep-text-center">
                        <span className="rep-badge rep-badge--green">
                          {getStatusLabel(inv.invoiceStatus)}
                        </span>
                      </td>
                    </tr>
                  ))}
                      {invoices?.purchaseInvoices.map((inv) => (
                        <tr key={`pur-${inv.id}`}>
                          <td>
                            <span className="rep-badge rep-badge--amber">Mua vào</span>
                          </td>
                          <td className="font-bold whitespace-nowrap">{inv.invoiceNumber}</td>
                          <td>{inv.supplierName}</td>
                          <td className="whitespace-nowrap">{formatVnDate(inv.invoiceDate)}</td>
                          <td className="rep-text-right font-bold">
                            {formatVND(Number(inv.totalAmount))}
                          </td>
                          <td className="rep-text-center">
                            <span
                              className={`rep-badge ${
                                inv.duplicateStatus === 'DUPLICATE' || inv.buyerTaxStatus === 'MISMATCHED'
                                  ? 'rep-badge--rose'
                                  : 'rep-badge--green'
                              }`}
                            >
                              {getStatusLabel(inv.paymentStatus)}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: RECEIVABLES */}
      {activeTab === 'RECEIVABLES' && (
        <div className="rep-card">
          <div className="rep-card-head">
            <h2 className="rep-card-title">
              Báo cáo Công nợ phải thu ({receivables?.summary.totalCount ?? 0} khoản • Còn nợ{' '}
              {formatVND(receivables?.summary.totalOutstanding ?? 0)})
            </h2>
            <span className="rep-period-chip">
              Kỳ: {receivables?.periodLabel || 'Toàn thời gian'}
            </span>
          </div>

          {!isLoading && !receivables?.hasData ? (
            <div className="rep-empty">Không có dữ liệu công nợ trong khoảng thời gian đã chọn.</div>
          ) : (
            <div className="rep-table-wrap">
              <table className="rep-table">
                <thead className="rep-thead">
                  <tr>
                    <th>Số HĐ / Hóa đơn</th>
                    <th>Khách hàng</th>
                    <th>Hạn thanh toán</th>
                    <th className="rep-text-right">Tổng tiền</th>
                    <th className="rep-text-right">Đã thu</th>
                    <th className="rep-text-right">Còn nợ</th>
                    <th className="rep-text-center">Tuổi nợ</th>
                  </tr>
                </thead>
                <tbody className="rep-tbody">
                  {isLoading ? (
                    <SkeletonTableRows rows={5} cols={7} />
                  ) : (
                    receivables?.items.map((row) => (
                    <tr key={row.id}>
                      <td className="font-bold whitespace-nowrap">
                        {row.invoiceNumber}
                        {row.contract?.contractCode ? ` (${row.contract.contractCode})` : ''}
                      </td>
                      <td>{row.customer?.customerName || '—'}</td>
                      <td className="whitespace-nowrap">{formatVnDate(row.dueDate || row.invoiceDate)}</td>
                      <td className="rep-text-right">{formatVND(row.totalAmount)}</td>
                      <td className="rep-text-right">{formatVND(row.paidAmount)}</td>
                      <td className="rep-text-right font-bold">{formatVND(row.outstandingAmount)}</td>
                      <td className="rep-text-center">
                        <span
                          className={`rep-badge ${
                            row.agingStatus === 'OVERDUE'
                              ? 'rep-badge--rose'
                              : row.agingStatus === 'PAID'
                                ? 'rep-badge--green'
                                : 'rep-badge--amber'
                          }`}
                        >
                          {row.agingStatus === 'OVERDUE'
                            ? `Quá hạn ${row.overdueDays} ngày`
                            : getStatusLabel(row.agingStatus)}
                        </span>
                      </td>
                    </tr>
                  ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: CONTRACTS */}
      {activeTab === 'CONTRACTS' && (
        <div className="rep-card">
          <div className="rep-card-head">
            <h2 className="rep-card-title">
              Báo cáo Hợp đồng ({contracts?.summary.totalCount ?? 0} HĐ • Tổng giá trị{' '}
              {formatVND(contracts?.summary.totalValue ?? 0)})
            </h2>
            <span className="rep-period-chip">
              Kỳ: {contracts?.periodLabel || 'Toàn thời gian'}
            </span>
          </div>

          {!isLoading && !contracts?.hasData ? (
            <div className="rep-empty">Không có hợp đồng nào trong khoảng thời gian đã chọn.</div>
          ) : (
            <div className="rep-table-wrap">
              <table className="rep-table">
                <thead className="rep-thead">
                  <tr>
                    <th>Mã HĐ</th>
                    <th>Tên hợp đồng</th>
                    <th>Khách hàng</th>
                    <th className="rep-text-right">Giá trị</th>
                    <th className="rep-text-center">Nghiệm thu</th>
                    <th className="rep-text-center">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="rep-tbody">
                  {isLoading ? (
                    <SkeletonTableRows rows={5} cols={6} />
                  ) : (
                    contracts?.items.map((c) => (
                      <tr key={c.id}>
                        <td className="font-bold whitespace-nowrap">{c.contractCode}</td>
                        <td>{c.contractName}</td>
                        <td>{c.customer?.customerName || '—'}</td>
                        <td className="rep-text-right font-bold">{formatVND(c.contractValue)}</td>
                        <td className="rep-text-center whitespace-nowrap">{c.acceptanceCount} biên bản</td>
                        <td className="rep-text-center">
                          <span className="rep-badge rep-badge--blue">{getStatusLabel(c.status)}</span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: LEGAL OBLIGATIONS */}
      {activeTab === 'LEGAL_OBLIGATIONS' && (
        <div className="rep-card">
          <div className="rep-card-head">
            <h2 className="rep-card-title">
              Báo cáo Nghĩa vụ pháp lý ({legal?.summary.totalCount ?? 0} kỳ •{' '}
              {legal?.summary.overdueCount ?? 0} quá hạn • {legal?.summary.completedCount ?? 0} hoàn
              thành)
            </h2>
            <span className="rep-period-chip">Kỳ: {legal?.periodLabel || 'Toàn thời gian'}</span>
          </div>

          {!isLoading && !legal?.hasData ? (
            <div className="rep-empty">
              Không có kỳ nghĩa vụ pháp lý nào trong khoảng thời gian đã chọn.
            </div>
          ) : (
            <div className="rep-table-wrap">
              <table className="rep-table">
                <thead className="rep-thead">
                  <tr>
                    <th>Nghĩa vụ pháp lý</th>
                    <th>Kỳ</th>
                    <th>Hạn chót</th>
                    <th>Minh chứng</th>
                    <th className="rep-text-center">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="rep-tbody">
                  {isLoading ? (
                    <SkeletonTableRows rows={5} cols={5} />
                  ) : (
                    legal?.items.map((p) => (
                      <tr key={p.id}>
                        <td className="font-bold">{p.obligationName}</td>
                        <td className="whitespace-nowrap">{p.periodName}</td>
                        <td className="whitespace-nowrap">{formatVnDate(p.dueDate)}</td>
                        <td>{p.evidenceDocument?.documentName || 'Chưa đính kèm'}</td>
                        <td className="rep-text-center">
                          <span
                            className={`rep-badge ${
                              p.computedStatus === 'OVERDUE'
                                ? 'rep-badge--rose'
                                : p.computedStatus === 'COMPLETED'
                                  ? 'rep-badge--green'
                                  : 'rep-badge--amber'
                            }`}
                          >
                            {getStatusLabel(p.computedStatus)}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <div className="text-right text-[11px] text-slate-400 flex items-center justify-end gap-1.5">
        <FileSpreadsheet className="w-3.5 h-3.5" />
        <span>Bấm &quot;Xuất Excel (.xlsx)&quot; để tải file báo cáo đa sheet định dạng chuẩn.</span>
      </div>
    </div>
  );
};
