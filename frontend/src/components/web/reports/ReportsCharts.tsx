// src/components/web/reports/ReportsCharts.tsx
import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ReportsBundle, ReportTabKey } from '../../../pages/reports/reports.types';
import { formatCompactVND, formatVND } from '../../../utils/format';
import { SkeletonChartGrid } from '../../common';
import './ReportsCharts.css';

interface ReportsChartsProps {
  activeTab: ReportTabKey;
  data: ReportsBundle;
  isLoading: boolean;
}

interface TooltipItem {
  name?: string;
  value?: number;
  color?: string;
  payload?: { label?: string; name?: string; unit?: string };
}

const CONTRACT_STATUS_LABELS: Record<string, { label: string; color: string }> = {
  DRAFT: { label: 'Bản nháp', color: '#71717a' },
  PENDING_SIGN: { label: 'Chờ ký số', color: '#b45309' },
  SIGNING: { label: 'Đang ký', color: '#229954' },
  SIGNED: { label: 'Đã ký', color: '#197a42' },
  COMPLETED: { label: 'Hoàn tất', color: '#145a32' },
  CANCELLED: { label: 'Đã hủy', color: '#be123c' },
};

const CurrencyTooltip: React.FC<{
  active?: boolean;
  payload?: TooltipItem[];
  label?: string;
}> = ({ active, payload, label }) => {
  if (!active || !payload || payload.length === 0) return null;
  const header = label || payload[0].payload?.label || payload[0].payload?.name || '';
  return (
    <div className="rep-chart-tooltip">
      {header && <div className="rep-chart-tooltip-title">{header}</div>}
      {payload.map((entry, idx) => (
        <div key={`${entry.name || idx}`} className="rep-chart-tooltip-line">
          <span style={{ color: entry.color || '#197a42' }}>{entry.name || 'Giá trị'}:</span>
          <span>{formatVND(Number(entry.value) || 0)}</span>
        </div>
      ))}
    </div>
  );
};

const CountTooltip: React.FC<{
  active?: boolean;
  payload?: TooltipItem[];
  label?: string;
  unit?: string;
}> = ({ active, payload, label, unit = 'mục' }) => {
  if (!active || !payload || payload.length === 0) return null;
  const entry = payload[0];
  const header = label || entry.payload?.name || entry.name || '';
  return (
    <div className="rep-chart-tooltip">
      {header && <div className="rep-chart-tooltip-title">{header}</div>}
      <div className="rep-chart-tooltip-line">
        <span>Số lượng:</span>
        <span>
          {Number(entry.value) || 0} {entry.payload?.unit || unit}
        </span>
      </div>
    </div>
  );
};

export const ReportsCharts: React.FC<ReportsChartsProps> = ({ activeTab, data, isLoading }) => {
  if (isLoading) {
    return <SkeletonChartGrid count={2} />;
  }

  if (activeTab === 'OVERVIEW') {
    const overview = data.overview;
    if (!overview) return null;

    const financialData = [
      { label: 'Doanh thu', value: overview.financial.totalRevenue, color: '#197a42' },
      { label: 'Đã thu', value: overview.financial.totalCollected, color: '#229954' },
      { label: 'Chi mua vào', value: overview.financial.totalPurchaseCost, color: '#b45309' },
      { label: 'Chi vận hành', value: overview.financial.totalOperatingExpense, color: '#52525b' },
      {
        label: 'Lợi nhuận',
        value: overview.financial.estimatedProfit,
        color: overview.financial.estimatedProfit >= 0 ? '#145a32' : '#be123c',
      },
    ];
    const hasFinanceBars = financialData.some((item) => item.value !== 0);

    const receivableSlices = [
      { name: 'Đã thu đủ', value: overview.receivables.paidCount, color: '#10b981', unit: 'khoản' },
      { name: 'Chưa đến hạn', value: overview.receivables.notDueCount, color: '#197a42', unit: 'khoản' },
      { name: 'Sắp đến hạn', value: overview.receivables.dueSoonCount, color: '#f59e0b', unit: 'khoản' },
      { name: 'Quá hạn', value: overview.receivables.overdueCount, color: '#e11d48', unit: 'khoản' },
    ];
    const activeReceivableSlices = receivableSlices.filter((s) => s.value > 0);
    const totalReceivableCount = receivableSlices.reduce((sum, s) => sum + s.value, 0);

    return (
      <div className="rep-charts-grid">
        <div className="rep-chart-col-7">
          <div className="rep-chart-card">
            <div className="rep-chart-head">
              <div>
                <h3 className="rep-chart-title">Biểu đồ Cân đối Thu – Chi – Lợi nhuận</h3>
                <p className="rep-chart-sub">Số liệu thực tế theo kỳ lọc đang chọn</p>
              </div>
              <span className="rep-chart-chip">{overview.periodLabel || 'Toàn thời gian'}</span>
            </div>

            {hasFinanceBars ? (
              <div className="rep-chart-box">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={financialData}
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
                    <Tooltip
                      content={<CurrencyTooltip />}
                      cursor={{ fill: 'rgba(148, 163, 184, 0.12)' }}
                    />
                    <Bar dataKey="value" name="Số tiền" radius={[4, 4, 0, 0]} maxBarSize={44}>
                      {financialData.map((item) => (
                        <Cell key={item.label} fill={item.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="rep-chart-empty">Chưa có phát sinh thu chi trong kỳ báo cáo này.</div>
            )}
          </div>
        </div>

        <div className="rep-chart-col-5">
          <div className="rep-chart-card">
            <div className="rep-chart-head">
              <div>
                <h3 className="rep-chart-title">Phân bổ Tình trạng Công nợ</h3>
                <p className="rep-chart-sub">Theo nhóm tuổi nợ phải thu</p>
              </div>
              <span className="rep-chart-chip">{totalReceivableCount} khoản</span>
            </div>

            {activeReceivableSlices.length > 0 ? (
              <>
                <div className="rep-chart-box--compact">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={activeReceivableSlices}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={48}
                        outerRadius={76}
                        paddingAngle={2}
                        strokeWidth={0}
                      >
                        {activeReceivableSlices.map((s) => (
                          <Cell key={s.name} fill={s.color} />
                        ))}
                      </Pie>
                      <Tooltip content={<CountTooltip unit="khoản" />} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="rep-chart-legend">
                  {receivableSlices.map((s) => (
                    <div key={s.name} className="rep-chart-legend-item">
                      <div className="rep-chart-legend-left">
                        <span className="rep-chart-dot" style={{ backgroundColor: s.color }} />
                        <span className="rep-chart-legend-name">{s.name}</span>
                      </div>
                      <span className="rep-chart-legend-num">{s.value}</span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="rep-chart-empty">Chưa có khoản công nợ nào trong kỳ này.</div>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (activeTab === 'INVOICES') {
    const invoices = data.invoices;
    if (isLoading || !invoices?.hasData) return null;

    const comparisonData = [
      {
        label: 'Tiền hàng',
        sales: invoices.summary.sales.subtotal,
        purchase: invoices.summary.purchase.subtotal,
      },
      {
        label: 'Thuế GTGT',
        sales: invoices.summary.sales.taxAmount,
        purchase: invoices.summary.purchase.taxAmount,
      },
      {
        label: 'Tổng thanh toán',
        sales: invoices.summary.sales.totalAmount,
        purchase: invoices.summary.purchase.totalAmount,
      },
    ];

    const purchaseTotal = invoices.summary.purchase.count;
    const dupCount = invoices.summary.purchase.duplicateCount;
    const mismatchCount = invoices.summary.purchase.mismatchedTaxCount;
    const validPurchaseCount = Math.max(0, purchaseTotal - dupCount - mismatchCount);

    const purchaseHealth = [
      { name: 'Hợp lệ', value: validPurchaseCount, color: '#10b981', unit: 'HĐ' },
      { name: 'Trùng số HĐ', value: dupCount, color: '#e11d48', unit: 'HĐ' },
      { name: 'Sai MST mua', value: mismatchCount, color: '#f59e0b', unit: 'HĐ' },
    ];
    const activeHealth = purchaseHealth.filter((item) => item.value > 0);

    return (
      <div className="rep-charts-grid">
        <div className="rep-chart-col-7">
          <div className="rep-chart-card">
            <div className="rep-chart-head">
              <div>
                <h3 className="rep-chart-title">So sánh Hóa đơn Bán ra &amp; Mua vào</h3>
                <p className="rep-chart-sub">Đối chiếu tiền hàng, thuế GTGT và tổng thanh toán</p>
              </div>
              <span className="rep-chart-chip">
                {invoices.summary.sales.count} ra • {invoices.summary.purchase.count} vào
              </span>
            </div>
            <div className="rep-chart-box">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={comparisonData}
                  margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
                  barGap={6}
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
                  <Tooltip
                    content={<CurrencyTooltip />}
                    cursor={{ fill: 'rgba(148, 163, 184, 0.12)' }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="sales" name="Bán ra" fill="#197a42" radius={[4, 4, 0, 0]} maxBarSize={36} />
                  <Bar dataKey="purchase" name="Mua vào" fill="#b45309" radius={[4, 4, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="rep-chart-col-5">
          <div className="rep-chart-card">
            <div className="rep-chart-head">
              <div>
                <h3 className="rep-chart-title">Kiểm soát Hóa đơn Mua vào</h3>
                <p className="rep-chart-sub">Phân loại chứng từ hợp lệ và bất thường</p>
              </div>
              <span className="rep-chart-chip">{purchaseTotal} hóa đơn</span>
            </div>

            {activeHealth.length > 0 ? (
              <>
                <div className="rep-chart-box--compact">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={activeHealth}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={48}
                        outerRadius={76}
                        paddingAngle={2}
                        strokeWidth={0}
                      >
                        {activeHealth.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip content={<CountTooltip unit="hóa đơn" />} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="rep-chart-legend">
                  {purchaseHealth.map((item) => (
                    <div key={item.name} className="rep-chart-legend-item">
                      <div className="rep-chart-legend-left">
                        <span className="rep-chart-dot" style={{ backgroundColor: item.color }} />
                        <span className="rep-chart-legend-name">{item.name}</span>
                      </div>
                      <span className="rep-chart-legend-num">{item.value}</span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="rep-chart-empty">Chưa có hóa đơn mua vào trong kỳ này.</div>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (activeTab === 'RECEIVABLES') {
    const receivables = data.receivables;
    if (isLoading || !receivables?.hasData) return null;

    const byCustomer = new Map<string, number>();
    receivables.items.forEach((row) => {
      if (row.outstandingAmount > 0) {
        const name = row.customer?.customerName || row.invoiceNumber;
        byCustomer.set(name, (byCustomer.get(name) || 0) + Number(row.outstandingAmount));
      }
    });

    const topDebtors = Array.from(byCustomer.entries())
      .map(([name, value]) => ({
        label: name.length > 22 ? `${name.slice(0, 22)}…` : name,
        fullName: name,
        value,
      }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);

    const agingSlices = [
      { name: 'Đã thu đủ', value: receivables.summary.paidCount, color: '#10b981', unit: 'khoản' },
      { name: 'Chưa đến hạn', value: receivables.summary.notDueCount, color: '#197a42', unit: 'khoản' },
      { name: 'Sắp đến hạn', value: receivables.summary.dueSoonCount, color: '#f59e0b', unit: 'khoản' },
      { name: 'Quá hạn', value: receivables.summary.overdueCount, color: '#e11d48', unit: 'khoản' },
    ];
    const activeAging = agingSlices.filter((s) => s.value > 0);

    return (
      <div className="rep-charts-grid">
        <div className="rep-chart-col-7">
          <div className="rep-chart-card">
            <div className="rep-chart-head">
              <div>
                <h3 className="rep-chart-title">Top Khách hàng còn Công nợ phải thu</h3>
                <p className="rep-chart-sub">Xếp hạng theo số tiền còn phải thu cao nhất</p>
              </div>
              <span className="rep-chart-chip">
                Còn nợ: {formatVND(receivables.summary.totalOutstanding)}
              </span>
            </div>

            {topDebtors.length > 0 ? (
              <div className="rep-chart-box">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={topDebtors}
                    layout="vertical"
                    margin={{ top: 4, right: 16, left: 8, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                    <XAxis
                      type="number"
                      tickFormatter={(v) => formatCompactVND(Number(v))}
                      tick={{ fill: '#64748b', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="label"
                      tick={{ fill: '#334155', fontSize: 11, fontWeight: 600 }}
                      axisLine={false}
                      tickLine={false}
                      width={135}
                    />
                    <Tooltip
                      content={<CurrencyTooltip />}
                      cursor={{ fill: 'rgba(148, 163, 184, 0.12)' }}
                    />
                    <Bar dataKey="value" name="Còn phải thu" fill="#be123c" radius={[0, 4, 4, 0]} maxBarSize={26} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="rep-chart-empty">Toàn bộ công nợ trong kỳ đã được thanh toán đủ.</div>
            )}
          </div>
        </div>

        <div className="rep-chart-col-5">
          <div className="rep-chart-card">
            <div className="rep-chart-head">
              <div>
                <h3 className="rep-chart-title">Phân loại Tuổi nợ</h3>
                <p className="rep-chart-sub">Tỷ lệ số khoản theo tình trạng thanh toán</p>
              </div>
              <span className="rep-chart-chip">{receivables.summary.totalCount} khoản</span>
            </div>

            {activeAging.length > 0 ? (
              <>
                <div className="rep-chart-box--compact">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={activeAging}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={48}
                        outerRadius={76}
                        paddingAngle={2}
                        strokeWidth={0}
                      >
                        {activeAging.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip content={<CountTooltip unit="khoản" />} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="rep-chart-legend">
                  {agingSlices.map((s) => (
                    <div key={s.name} className="rep-chart-legend-item">
                      <div className="rep-chart-legend-left">
                        <span className="rep-chart-dot" style={{ backgroundColor: s.color }} />
                        <span className="rep-chart-legend-name">{s.name}</span>
                      </div>
                      <span className="rep-chart-legend-num">{s.value}</span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="rep-chart-empty">Chưa có dữ liệu tuổi nợ.</div>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (activeTab === 'CONTRACTS') {
    const contracts = data.contracts;
    if (isLoading || !contracts?.hasData) return null;

    const statusRows = Object.entries(contracts.summary.byStatus || {}).map(([status, info]) => {
      const meta = CONTRACT_STATUS_LABELS[status] || { label: status, color: '#197a42' };
      return {
        status,
        label: meta.label,
        name: meta.label,
        value: Number(info.totalValue) || 0,
        count: Number(info.count) || 0,
        color: meta.color,
        unit: 'HĐ',
      };
    });

    if (statusRows.length === 0) return null;

    return (
      <div className="rep-charts-grid">
        <div className="rep-chart-col-7">
          <div className="rep-chart-card">
            <div className="rep-chart-head">
              <div>
                <h3 className="rep-chart-title">Giá trị Hợp đồng theo Trạng thái</h3>
                <p className="rep-chart-sub">Tổng hợp giá trị kinh tế theo tiến độ ký kết</p>
              </div>
              <span className="rep-chart-chip">{formatVND(contracts.summary.totalValue)}</span>
            </div>
            <div className="rep-chart-box">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={statusRows}
                  margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
                  barCategoryGap="28%"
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
                  <Tooltip
                    content={<CurrencyTooltip />}
                    cursor={{ fill: 'rgba(148, 163, 184, 0.12)' }}
                  />
                  <Bar dataKey="value" name="Giá trị HĐ" radius={[4, 4, 0, 0]} maxBarSize={44}>
                    {statusRows.map((entry) => (
                      <Cell key={entry.status} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="rep-chart-col-5">
          <div className="rep-chart-card">
            <div className="rep-chart-head">
              <div>
                <h3 className="rep-chart-title">Tỷ trọng Số lượng Hợp đồng</h3>
                <p className="rep-chart-sub">Phân bố số hợp đồng theo trạng thái</p>
              </div>
              <span className="rep-chart-chip">{contracts.summary.totalCount} HĐ</span>
            </div>
            <div className="rep-chart-box--compact">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusRows}
                    dataKey="count"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={76}
                    paddingAngle={2}
                    strokeWidth={0}
                  >
                    {statusRows.map((entry) => (
                      <Cell key={entry.status} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip content={<CountTooltip unit="hợp đồng" />} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="rep-chart-legend">
              {statusRows.map((row) => (
                <div key={row.status} className="rep-chart-legend-item">
                  <div className="rep-chart-legend-left">
                    <span className="rep-chart-dot" style={{ backgroundColor: row.color }} />
                    <span className="rep-chart-legend-name">{row.label}</span>
                  </div>
                  <span className="rep-chart-legend-num">{row.count}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // LEGAL_OBLIGATIONS
  const legal = data.legal;
  if (isLoading || !legal?.hasData) return null;

  const legalRows = [
    { name: 'Hoàn thành', label: 'Hoàn thành', value: legal.summary.completedCount, color: '#10b981', unit: 'kỳ' },
    { name: 'Đang thực hiện', label: 'Đang làm', value: legal.summary.inProgressCount, color: '#197a42', unit: 'kỳ' },
    { name: 'Sắp đến hạn', label: 'Sắp hạn', value: legal.summary.upcomingCount, color: '#f59e0b', unit: 'kỳ' },
    { name: 'Chờ thực hiện', label: 'Chờ xử lý', value: legal.summary.pendingCount, color: '#64748b', unit: 'kỳ' },
    { name: 'Quá hạn', label: 'Quá hạn', value: legal.summary.overdueCount, color: '#e11d48', unit: 'kỳ' },
  ];
  const activeLegalSlices = legalRows.filter((item) => item.value > 0);
  const complianceRate =
    legal.summary.totalCount > 0
      ? Math.round((legal.summary.completedCount / legal.summary.totalCount) * 100)
      : 0;

  return (
    <div className="rep-charts-grid">
      <div className="rep-chart-col-6">
        <div className="rep-chart-card">
          <div className="rep-chart-head">
            <div>
              <h3 className="rep-chart-title">Tỷ lệ Tuân thủ Nghĩa vụ Pháp lý</h3>
              <p className="rep-chart-sub">Phân bổ các kỳ nghĩa vụ thuế &amp; bảo hiểm</p>
            </div>
            <span className="rep-chart-chip rep-chart-chip--green">
              Hoàn thành {complianceRate}%
            </span>
          </div>

          {activeLegalSlices.length > 0 ? (
            <>
              <div className="rep-chart-box--compact">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={activeLegalSlices}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={76}
                      paddingAngle={2}
                      strokeWidth={0}
                    >
                      {activeLegalSlices.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip content={<CountTooltip unit="kỳ" />} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="rep-chart-legend">
                {legalRows.map((row) => (
                  <div key={row.name} className="rep-chart-legend-item">
                    <div className="rep-chart-legend-left">
                      <span className="rep-chart-dot" style={{ backgroundColor: row.color }} />
                      <span className="rep-chart-legend-name">{row.name}</span>
                    </div>
                    <span className="rep-chart-legend-num">{row.value}</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="rep-chart-empty">Chưa có kỳ nghĩa vụ pháp lý trong kỳ lọc.</div>
          )}
        </div>
      </div>

      <div className="rep-chart-col-6">
        <div className="rep-chart-card">
          <div className="rep-chart-head">
            <div>
              <h3 className="rep-chart-title">Số lượng Kỳ nghĩa vụ theo Trạng thái</h3>
              <p className="rep-chart-sub">Theo dõi nhanh các kỳ quá hạn và sắp đến hạn</p>
            </div>
            <span className="rep-chart-chip">{legal.summary.totalCount} kỳ</span>
          </div>

          <div className="rep-chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={legalRows}
                margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
                barCategoryGap="28%"
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#475569', fontSize: 11, fontWeight: 600 }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={36}
                />
                <Tooltip
                  content={<CountTooltip unit="kỳ" />}
                  cursor={{ fill: 'rgba(148, 163, 184, 0.12)' }}
                />
                <Bar dataKey="value" name="Số kỳ" radius={[4, 4, 0, 0]} maxBarSize={42}>
                  {legalRows.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
