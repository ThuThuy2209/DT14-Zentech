// src/components/web/dashboard/DashboardCharts.tsx
import React from 'react';
import { ArrowRight } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ExpenseStatistics } from '../../../services/financeService';
import type { OverviewReportData } from '../../../services/reportService';
import { formatCompactVND, formatVND } from '../../../utils/format';
import './DashboardCharts.css';

interface DashboardChartsProps {
  currentYear: number;
  totalRevenue: number;
  totalOverdueDebt: number;
  expenseStats: ExpenseStatistics | null;
  overviewReport: OverviewReportData | null;
  onNavigate?: (tab: string) => void;
}

interface TooltipPayloadEntry {
  name?: string;
  value?: number;
  payload?: { label?: string; name?: string; percentText?: string };
}

const CHART_PALETTE = ['#197a42', '#b45309', '#145a32', '#229954', '#64748b', '#be123c'];

const VndTooltip: React.FC<{
  active?: boolean;
  payload?: TooltipPayloadEntry[];
  label?: string;
}> = ({ active, payload, label }) => {
  if (!active || !payload || payload.length === 0) return null;
  const entry = payload[0];
  const title = label || entry.payload?.label || entry.payload?.name || entry.name || '';
  return (
    <div className="dash-chart-tooltip">
      <div className="dash-chart-tooltip-label">{title}</div>
      <div className="dash-chart-tooltip-val">
        {formatVND(Number(entry.value) || 0)}
        {entry.payload?.percentText ? ` (${entry.payload.percentText})` : ''}
      </div>
    </div>
  );
};

export const DashboardCharts: React.FC<DashboardChartsProps> = ({
  currentYear,
  totalRevenue,
  totalOverdueDebt,
  expenseStats,
  overviewReport,
  onNavigate,
}) => {
  const revenueVal = overviewReport ? overviewReport.financial.totalRevenue : totalRevenue;
  const collectedVal = overviewReport ? overviewReport.financial.totalCollected : 0;
  const expenseVal = overviewReport
    ? overviewReport.financial.totalExpense
    : expenseStats?.totalAmount || 0;
  const profitVal = overviewReport
    ? overviewReport.financial.estimatedProfit
    : revenueVal - expenseVal;
  const debtVal = overviewReport ? overviewReport.receivables.totalOutstanding : totalOverdueDebt;

  const financialBars = [
    { label: 'Doanh thu', value: revenueVal, color: '#197a42' },
    { label: 'Đã thu', value: collectedVal, color: '#229954' },
    { label: 'Tổng chi', value: expenseVal, color: '#b45309' },
    {
      label: 'Lợi nhuận',
      value: profitVal,
      color: profitVal >= 0 ? '#145a32' : '#be123c',
    },
    { label: 'Công nợ', value: debtVal, color: '#be123c' },
  ];

  const hasFinancialData = financialBars.some((item) => item.value !== 0);

  const totalExp = expenseStats?.totalAmount || 0;
  const categoryItems = (expenseStats?.categoryBreakdown || []).filter((c) => c.amount > 0);
  const expensePieData = categoryItems.map((cat, idx) => {
    const pct = totalExp > 0 ? Math.round((cat.amount / totalExp) * 100) : 0;
    return {
      name: cat.category,
      value: cat.amount,
      pct,
      percentText: `${pct}%`,
      color: CHART_PALETTE[idx % CHART_PALETTE.length],
    };
  });

  return (
    <div className="dash-charts-grid">
      {/* Cột trái: Biểu đồ cột Toàn cảnh tài chính */}
      <div className="dash-chart-col-main">
        <div className="dash-chart-card">
          <div className="dash-chart-head">
            <div>
              <h2 className="dash-chart-title">Toàn cảnh Tài chính &amp; Dòng tiền</h2>
              <p className="dash-chart-sub">
                Đối chiếu doanh thu, tiền đã thu, chi phí, lợi nhuận ước tính và công nợ phải thu
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate?.('reports')}
              className="dash-chart-link"
            >
              <span>Báo cáo chi tiết</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {hasFinancialData ? (
            <div className="dash-chart-canvas">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={financialBars}
                  margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
                  barCategoryGap="24%"
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#475569', fontSize: 11, fontWeight: 600 }}
                    axisLine={{ stroke: '#cbd5e1' }}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={(v) => formatCompactVND(Number(v))}
                    tick={{ fill: '#64748b', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={58}
                  />
                  <Tooltip content={<VndTooltip />} cursor={{ fill: 'rgba(148, 163, 184, 0.12)' }} />
                  <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={44}>
                    {financialBars.map((entry) => (
                      <Cell key={entry.label} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="dash-chart-empty">
              Chưa có số liệu tài chính để hiển thị biểu đồ. Dữ liệu sẽ tự cập nhật khi phát sinh
              hóa đơn, hợp đồng hoặc chi phí.
            </div>
          )}

          <div className="dash-chart-metrics">
            <div className="dash-chart-metric-item">
              <div className="dash-chart-metric-label">Đã thực thu</div>
              <div className="dash-chart-metric-val dash-chart-metric-val--green">
                {formatVND(collectedVal)}
              </div>
            </div>
            <div className="dash-chart-metric-item">
              <div className="dash-chart-metric-label">Tổng chi phí</div>
              <div className="dash-chart-metric-val">{formatVND(expenseVal)}</div>
            </div>
            <div className="dash-chart-metric-item">
              <div className="dash-chart-metric-label">Lợi nhuận ước tính</div>
              <div
                className={`dash-chart-metric-val ${
                  profitVal >= 0 ? 'dash-chart-metric-val--green' : 'dash-chart-metric-val--rose'
                }`}
              >
                {formatVND(profitVal)}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Cột phải: Biểu đồ Donut Cơ cấu chi phí */}
      <div className="dash-chart-col-side">
        <div className="dash-chart-card">
          <div className="dash-chart-head">
            <div>
              <h2 className="dash-chart-title">Cơ cấu chi phí năm {currentYear}</h2>
              <p className="dash-chart-sub">Tỷ trọng chi phí theo từng danh mục</p>
            </div>
            <span className="dash-chart-total">{formatVND(totalExp)}</span>
          </div>

          {expensePieData.length > 0 && totalExp > 0 ? (
            <div className="dash-chart-donut-wrap">
              <div className="dash-chart-donut-box">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={expensePieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={76}
                      paddingAngle={2}
                      strokeWidth={0}
                    >
                      {expensePieData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip content={<VndTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="dash-chart-legend">
                {expensePieData.slice(0, 4).map((item) => (
                  <div key={item.name} className="dash-chart-legend-row">
                    <div className="dash-chart-legend-left">
                      <span
                        className="dash-chart-dot"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="dash-chart-legend-label" title={item.name}>
                        {item.name}
                      </span>
                    </div>
                    <div className="dash-chart-legend-val">
                      {formatVND(item.value)}
                      <span className="dash-chart-legend-pct">({item.pct}%)</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="dash-chart-empty">
              Chưa có khoản chi phí nào ghi nhận trong năm {currentYear}.
            </div>
          )}

          <div className="dash-chart-footer">
            <button
              type="button"
              onClick={() => onNavigate?.('expenses')}
              className="dash-chart-link"
            >
              <span>Xem chi tiết sổ chi phí</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
