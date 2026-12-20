// src/components/web/tax-calendar/TaxCalendarModals.tsx
import React from 'react';
import { HeartPulse, Settings, CreditCard, QrCode, Check, History } from 'lucide-react';
import type { FilingHistoryItem, InsuranceConfig, InsuranceHistoryItem } from '../../../pages/tax-calendar/tax.types';
import { formatVND } from '../../../utils/format';
import { notifySuccess } from '../../../utils/notify';
import { getActiveTenantInfo } from '../../../utils/tenantContext';
import './TaxCalendarModals.css';

interface TaxCalendarModalsProps {
  companyName?: string;
  taxCode?: string;
  periodLabel?: string;
  showInsuranceModal: boolean;
  onCloseInsuranceModal: () => void;
  insuranceConfig: InsuranceConfig;
  onChangeInsuranceConfig: React.Dispatch<React.SetStateAction<InsuranceConfig>>;
  totalInsuranceAmount: number;
  insuranceHistory: InsuranceHistoryItem[];

  showPaymentModal: boolean;
  onClosePaymentModal: () => void;
  onMarkAsPaid: () => void;

  showHistoryModal: boolean;
  onCloseHistoryModal: () => void;
  filingHistory: FilingHistoryItem[];
}

export const TaxCalendarModals: React.FC<TaxCalendarModalsProps> = ({
  companyName,
  taxCode,
  periodLabel,
  showInsuranceModal,
  onCloseInsuranceModal,
  insuranceConfig,
  onChangeInsuranceConfig,
  totalInsuranceAmount,
  insuranceHistory,
  showPaymentModal,
  onClosePaymentModal,
  onMarkAsPaid,
  showHistoryModal,
  onCloseHistoryModal,
  filingHistory,
}) => {
  return (
    <>
      {showInsuranceModal && (
        <div className="tcm-overlay">
          <div className="tcm-dialog tcm-dialog--lg">
            <div className="tcm-header">
              <div className="tcm-header-left">
                <span className="tcm-icon-badge tcm-icon-badge--amber">
                  <HeartPulse className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="tcm-title">Quản lý &amp; Cài đặt Nhắc đóng Bảo hiểm (BHXH)</h3>
                </div>
              </div>
              <button type="button" onClick={onCloseInsuranceModal} className="tcm-close-btn">
                ✕
              </button>
            </div>

            <div className="tcm-panel">
              <h4 className="tcm-panel-heading">
                <Settings className="w-3.5 h-3.5 text-amber-600" />
                <span>Cấu hình quy tắc nhắc nhở thông minh</span>
              </h4>

              <div className="tcm-form-grid">
                <div>
                  <label className="tcm-label">Ngày hạn chót đóng BHXH hàng tháng:</label>
                  <select
                    value={insuranceConfig.deadlineDay}
                    onChange={(e) => onChangeInsuranceConfig((prev) => ({ ...prev, deadlineDay: Number(e.target.value) }))}
                    className="tcm-input"
                  >
                    <option value={20}>Ngày 20 hàng tháng (Cùng kỳ thuế TNCN &amp; Lương)</option>
                    <option value={25}>Ngày 25 hàng tháng</option>
                    <option value={30}>Ngày cuối cùng của tháng (30/31 hàng tháng)</option>
                  </select>
                </div>

                <div>
                  <label className="tcm-label">Khoảng thời gian nhắc nhở trước hạn:</label>
                  <select
                    value={insuranceConfig.remindDaysBefore}
                    onChange={(e) => onChangeInsuranceConfig((prev) => ({ ...prev, remindDaysBefore: Number(e.target.value) }))}
                    className="tcm-input"
                  >
                    <option value={3}>Nhắc trước từ 3 ngày cho đến ngày hạn (Mặc định chuẩn)</option>
                    <option value={5}>Nhắc trước từ 5 ngày cho đến ngày hạn</option>
                    <option value={7}>Nhắc trước từ 7 ngày cho đến ngày hạn</option>
                  </select>
                </div>

                <div>
                  <label className="tcm-label">Mức lương căn cứ đóng BHXH (VND):</label>
                  <input
                    type="number"
                    step={500000}
                    value={insuranceConfig.baseSalary}
                    onChange={(e) => onChangeInsuranceConfig((prev) => ({ ...prev, baseSalary: Number(e.target.value) }))}
                    className="tcm-input"
                  />
                  <span className="tcm-hint">Lương cơ sở hiện tại: {formatVND(insuranceConfig.baseSalary)}</span>
                </div>

                <div>
                  <label className="tcm-label">Số lao động đóng bảo hiểm:</label>
                  <input
                    type="number"
                    min={1}
                    value={insuranceConfig.employeesCount}
                    onChange={(e) => onChangeInsuranceConfig((prev) => ({ ...prev, employeesCount: Number(e.target.value) }))}
                    className="tcm-input"
                  />
                  <span className="tcm-hint">Tổng nộp hàng tháng: {formatVND(totalInsuranceAmount)}</span>
                </div>
              </div>

              <div className="tcm-checkbox-row">
                <label className="tcm-checkbox-label">
                  <input
                    type="checkbox"
                    checked={insuranceConfig.autoRemindEnabled}
                    onChange={(e) => onChangeInsuranceConfig((prev) => ({ ...prev, autoRemindEnabled: e.target.checked }))}
                    className="tcm-checkbox"
                  />
                  <span>Kích hoạt banner cảnh báo tự động trên hệ thống</span>
                </label>
                <label className="tcm-checkbox-label">
                  <input
                    type="checkbox"
                    checked={insuranceConfig.notifyEmail}
                    onChange={(e) => onChangeInsuranceConfig((prev) => ({ ...prev, notifyEmail: e.target.checked }))}
                    className="tcm-checkbox"
                  />
                  <span>Gửi email nhắc nhở cho Giám đốc Minh</span>
                </label>
              </div>
            </div>

            <div className="tcm-section">
              <h4 className="tcm-section-head">
                <span>Lịch sử đóng BHXH các kỳ gần nhất</span>
                <span className="tcm-section-note">Đã đối soát cổng Dịch vụ công BHXH</span>
              </h4>
              <div className="tcm-table-wrap">
                <table className="tcm-table">
                  <thead>
                    <tr>
                      <th>Kỳ đóng</th>
                      <th>Mã GD / Ngày nộp</th>
                      <th className="tcm-text-right">Số tiền nộp</th>
                      <th className="tcm-text-center">Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody>
                    {insuranceHistory.map((item) => (
                      <tr key={item.id}>
                        <td>
                          <span className="tcm-cell-strong">{item.period}</span>
                          <span className="tcm-cell-sub">{item.agency}</span>
                        </td>
                        <td>
                          <span className="tcm-cell-mono">{item.bankRef}</span>
                          <span className="tcm-cell-sub">{item.payDate}</span>
                        </td>
                        <td className="tcm-amount-cell">{item.amount}</td>
                        <td className="tcm-text-center">
                          <span className="tcm-status-badge tcm-status-badge--emerald">{item.status}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="tcm-footer">
              <span className="tcm-footer-note">
                Mã đơn vị: {insuranceConfig.unitCode} • Quản lý bởi BHXH TP. Hồ Chí Minh
              </span>
              <button
                type="button"
                onClick={() => {
                  onCloseInsuranceModal();
                  void notifySuccess('Đã lưu cấu hình nhắc nhở đóng bảo hiểm thành công!');
                }}
                className="tcm-btn tcm-btn--primary"
              >
                Lưu cấu hình
              </button>
            </div>
          </div>
        </div>
      )}

      {showPaymentModal && (
        <div className="tcm-overlay">
          <div className="tcm-dialog tcm-dialog--md">
            <div className="tcm-header">
              <div className="tcm-header-left">
                <span className="tcm-icon-badge tcm-icon-badge--amber">
                  <CreditCard className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="tcm-title">Lệnh chuyển khoản đóng tiền BHXH</h3>
                </div>
              </div>
              <button type="button" onClick={onClosePaymentModal} className="tcm-close-btn">
                ✕
              </button>
            </div>

            <div className="tcm-kv-list">
              {(() => {
                const tenant = getActiveTenantInfo();
                const displayCompany = companyName || tenant.companyName;
                const displayTaxCode = taxCode || tenant.taxCode || 'CHUA_CAP_MST';
                const displayPeriod =
                  periodLabel ||
                  `${String(new Date().getMonth() + 1).padStart(2, '0')}/${new Date().getFullYear()}`;
                return (
                  <>
                    <div className="tcm-kv-row">
                      <span className="tcm-kv-label">Đơn vị nộp:</span>
                      <span className="tcm-kv-value tcm-kv-value--bold">{displayCompany}</span>
                    </div>
                    <div className="tcm-kv-row">
                      <span className="tcm-kv-label">Mã số thuế &amp; Mã đơn vị BHXH:</span>
                      <span className="tcm-kv-value tcm-kv-value--bold">
                        {displayTaxCode} - {insuranceConfig.unitCode}
                      </span>
                    </div>
                    <div className="tcm-kv-row">
                      <span className="tcm-kv-label">Đơn vị nhận:</span>
                      <span className="tcm-kv-value">{insuranceConfig.agencyName}</span>
                    </div>
                    <div className="tcm-kv-row">
                      <span className="tcm-kv-label">Số tài khoản thụ hưởng:</span>
                      <span className="tcm-kv-value tcm-kv-value--blue-mono">0071000998877</span>
                    </div>
                    <div className="tcm-kv-row">
                      <span className="tcm-kv-label">Ngân hàng:</span>
                      <span className="tcm-kv-value">Vietcombank - CN TP. Hồ Chí Minh</span>
                    </div>
                    <div className="tcm-kv-row tcm-kv-row--divided">
                      <span className="tcm-kv-label">Nội dung chuyển khoản (Cú pháp chuẩn BHXH):</span>
                      <span className="tcm-kv-value tcm-kv-value--amber-mono">
                        NOP BHXH {displayPeriod} - MST {displayTaxCode} - MADV {insuranceConfig.unitCode}
                      </span>
                    </div>
                  </>
                );
              })()}
              <div className="tcm-kv-row tcm-kv-row--divided">
                <span className="tcm-kv-value tcm-kv-value--bold">Tổng số tiền thanh toán:</span>
                <span className="tcm-total-amount">{formatVND(totalInsuranceAmount)}</span>
              </div>
            </div>

            <div className="tcm-info-banner">
              <QrCode className="w-4 h-4 shrink-0 text-[#197a42]" />
              <span>Hệ thống tự động đồng bộ hạch toán sổ quỹ TK 3383 (Phải nộp BHXH) ngay sau khi bạn xác nhận.</span>
            </div>

            <div className="tcm-footer tcm-footer--end">
              <button type="button" onClick={onClosePaymentModal} className="tcm-btn tcm-btn--ghost">
                Hủy
              </button>
              <button type="button" onClick={onMarkAsPaid} className="tcm-btn tcm-btn--amber">
                <Check className="w-4 h-4" />
                <span>Xác nhận đã nộp tiền</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {showHistoryModal && (
        <div className="tcm-overlay">
          <div className="tcm-dialog tcm-dialog--lg">
            <div className="tcm-header">
              <div className="tcm-header-left">
                <span className="tcm-icon-badge tcm-icon-badge--blue">
                  <History className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="tcm-title">Lịch sử tờ khai thuế GTGT</h3>
                </div>
              </div>
              <button type="button" onClick={onCloseHistoryModal} className="tcm-close-btn">
                ✕
              </button>
            </div>

            <div className="tcm-table-wrap tcm-table-wrap--scroll">
              <table className="tcm-table">
                <thead>
                  <tr>
                    <th>Tờ khai &amp; Kỳ kê khai</th>
                    <th>Mã hồ sơ / Thời điểm</th>
                    <th className="tcm-text-right">Thuế phải nộp [40]</th>
                    <th className="tcm-text-center">Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {filingHistory.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="tcm-text-center py-6 text-xs text-slate-500">
                        Chưa có bản nháp tờ khai nào được lưu trong năm đã chọn.
                      </td>
                    </tr>
                  ) : (
                    filingHistory.map((item) => (
                      <tr key={item.id}>
                        <td>
                          <span className="tcm-cell-strong">{item.formName}</span>
                          <span className="tcm-cell-period">{item.period}</span>
                        </td>
                        <td>
                          <span className="tcm-cell-mono">{item.txnCode}</span>
                          <span className="tcm-cell-sub">{item.submitDate}</span>
                        </td>
                        <td className="tcm-amount-cell">{item.payableAmount}</td>
                        <td className="tcm-text-center">
                          <span className={`tcm-status-badge ${item.statusColor}`}>{item.status}</span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="tcm-footer">
              <span className="tcm-footer-note">
                Danh sách tổng hợp từ các bản nháp tờ khai đã lưu trong hệ thống
              </span>
              <button type="button" onClick={onCloseHistoryModal} className="tcm-btn tcm-btn--secondary">
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
