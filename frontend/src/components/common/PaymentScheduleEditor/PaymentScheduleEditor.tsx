// src/components/common/PaymentScheduleEditor/PaymentScheduleEditor.tsx
import React from 'react';
import { CalendarClock, AlertCircle, CheckCircle2 } from 'lucide-react';
import { formatVnDate } from '../../../utils/dateVn';
import { formatVND } from '../../../utils/format';
import {
  PAYMENT_SCHEDULE_OPTIONS,
  buildDefaultPaymentSchedule,
  computeInstallmentAmounts,
  sumPaymentPercentages,
  type PaymentInstallmentItem,
  type PaymentScheduleConfig,
  type PaymentScheduleMode,
} from '../../../utils/paymentSchedule';
import './PaymentScheduleEditor.css';

interface PaymentScheduleEditorProps {
  totalAmount: number;
  value: PaymentScheduleConfig;
  onChange: (next: PaymentScheduleConfig) => void;
}

export const PaymentScheduleEditor: React.FC<PaymentScheduleEditorProps> = ({
  totalAmount,
  value,
  onChange,
}) => {
  const totalPct = sumPaymentPercentages(value.items);
  const isValidPct = Math.abs(totalPct - 100) < 0.01;
  const amounts = computeInstallmentAmounts(totalAmount, value.items);

  const handleSelectCount = (nextCount: PaymentScheduleMode) => {
    onChange(buildDefaultPaymentSchedule(nextCount));
  };

  const handleUpdateItem = (
    key: string,
    patch: Partial<PaymentInstallmentItem>
  ) => {
    onChange({
      ...value,
      items: value.items.map((item) =>
        item.key === key ? { ...item, ...patch } : item
      ),
    });
  };

  return (
    <div className="pse-box">
      <div className="pse-head">
        <div className="pse-head-left">
          <CalendarClock className="w-4 h-4 text-[#197a42] shrink-0" />
          <h4 className="pse-title">Đợt thanh toán</h4>
          <span className="pse-temp-tag">Lưu tạm FE</span>
        </div>

        <select
          value={value.installmentCount}
          onChange={(e) =>
            handleSelectCount(Number(e.target.value) as PaymentScheduleMode)
          }
          className="pse-select"
          aria-label="Số đợt thanh toán"
        >
          {PAYMENT_SCHEDULE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <div className="pse-list">
        {value.items.map((item, idx) => (
          <div key={item.key} className="pse-row">
            <div className="pse-field pse-field--label">
              <label className="pse-label">Tên đợt</label>
              <input
                type="text"
                value={item.label}
                onChange={(e) =>
                  handleUpdateItem(item.key, { label: e.target.value })
                }
                placeholder={
                  value.installmentCount === 1
                    ? 'Thanh toán toàn bộ (1 lần)'
                    : `Đợt ${idx + 1}`
                }
                className="pse-input"
              />
            </div>

            <div className="pse-field pse-field--pct">
              <label className="pse-label">Tỷ lệ (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                step="any"
                value={item.percentage}
                onChange={(e) =>
                  handleUpdateItem(item.key, {
                    percentage: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className={`pse-input pse-input--num ${!isValidPct ? 'pse-input--warn' : ''}`}
              />
            </div>

            <div className="pse-field pse-field--amt">
              <label className="pse-label">Số tiền dự kiến</label>
              <div className="pse-amount-readout">
                {formatVND(amounts[idx] ?? 0)}
              </div>
            </div>

            <div className="pse-field pse-field--cond">
              <label className="pse-label">Điều kiện / Thời điểm</label>
              <input
                type="text"
                value={item.condition}
                onChange={(e) =>
                  handleUpdateItem(item.key, { condition: e.target.value })
                }
                placeholder="VD: Ngay khi ký hợp đồng"
                className="pse-input"
              />
            </div>

            <div className="pse-field pse-field--date">
              <label className="pse-label">Hạn dự kiến</label>
              <input
                type="date"
                value={item.dueDate}
                onChange={(e) =>
                  handleUpdateItem(item.key, { dueDate: e.target.value })
                }
                className="pse-input"
              />
            </div>
          </div>
        ))}
      </div>

      <div className={`pse-footer ${isValidPct ? 'pse-footer--ok' : 'pse-footer--warn'}`}>
        <div className="pse-footer-status">
          {isValidPct ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>Tổng tỷ lệ: {totalPct}% (Hợp lệ)</span>
            </>
          ) : (
            <>
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>Tổng tỷ lệ hiện tại là {totalPct}% — cần điều chỉnh đủ 100%.</span>
            </>
          )}
        </div>
        <span className="pse-footer-total">
          Tổng: <strong>{formatVND(Math.max(0, Math.round(totalAmount || 0)))}</strong>
        </span>
      </div>
    </div>
  );
};

interface PaymentScheduleTableProps {
  schedule: PaymentScheduleConfig;
  totalAmount: number;
  variant?: 'card' | 'doc';
}

export const PaymentScheduleTable: React.FC<PaymentScheduleTableProps> = ({
  schedule,
  totalAmount,
  variant = 'card',
}) => {
  const amounts = computeInstallmentAmounts(totalAmount, schedule.items);

  if (variant === 'doc') {
    return (
      <div className="pse-doc-wrap">
        <p className="pse-doc-heading">
          Tiến độ thanh toán dự kiến ({schedule.installmentCount === 1
            ? 'Thanh toán toàn bộ 1 lần'
            : `${schedule.installmentCount} đợt`}):
        </p>
        <table className="pse-doc-table">
          <thead>
            <tr>
              <th>Đợt</th>
              <th className="pse-center">Tỷ lệ</th>
              <th className="pse-right">Số tiền dự kiến</th>
              <th>Điều kiện / Thời điểm</th>
              <th className="pse-center">Hạn dự kiến</th>
            </tr>
          </thead>
          <tbody>
            {schedule.items.map((item, idx) => (
              <tr key={item.key}>
                <td className="pse-strong">{item.label || `Đợt ${idx + 1}`}</td>
                <td className="pse-center">{item.percentage}%</td>
                <td className="pse-right pse-strong">{formatVND(amounts[idx] ?? 0)}</td>
                <td>{item.condition || '—'}</td>
                <td className="pse-center">
                  {item.dueDate ? formatVnDate(item.dueDate) : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <div className="ctr-section-box">
      <div className="pse-card-head">
        <h4 className="ctr-section-title" style={{ margin: 0 }}>
          Đợt thanh toán ({schedule.installmentCount === 1
            ? 'Thanh toán toàn bộ 1 lần'
            : `${schedule.installmentCount} đợt`})
        </h4>
        <span className="pse-temp-tag">Lưu tạm FE</span>
      </div>

      <div className="opc-table-wrap">
        <table className="opc-table">
          <thead>
            <tr>
              <th>Đợt</th>
              <th className="opc-th-center">Tỷ lệ</th>
              <th className="opc-th-right">Số tiền dự kiến</th>
              <th>Điều kiện / Thời điểm</th>
              <th className="opc-th-center">Hạn dự kiến</th>
            </tr>
          </thead>
          <tbody>
            {schedule.items.map((item, idx) => (
              <tr key={item.key}>
                <td className="font-semibold text-slate-900">
                  {item.label || `Đợt ${idx + 1}`}
                </td>
                <td className="opc-td-center tabular-nums">{item.percentage}%</td>
                <td className="opc-td-right font-bold text-slate-900 tabular-nums opc-nowrap">
                  {formatVND(amounts[idx] ?? 0)}
                </td>
                <td>{item.condition || '—'}</td>
                <td className="opc-td-center opc-nowrap">
                  {item.dueDate ? formatVnDate(item.dueDate) : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
