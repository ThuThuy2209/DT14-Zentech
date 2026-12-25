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
  employerAmount?: number;
  employeeAmount?: number;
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
  employerAmount = 0,
  employeeAmount = 0,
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
                  <h3 className="tcm-title">Ước tính &amp; Nhắc nhở Bảo hiểm (BHXH)</h3>
                </div>
              </div>
              <button type="button" onClick={onCloseInsuranceModal} className="tcm-close-btn">
                ✕
              </button>
            </div>

            <div className="tcm-panel">
              <h4 className="tcm-panel-heading">
                <Settings className="w-3.5 h-3.5 text-amber-600" />
                <span>Thông số ước tính BHXH (lưu tạm trong phiên làm việc)</span>
              </h4>

              <div className="tcm-form-grid">
                <div>
                  <label className="tcm-label">Ngày hạn chót đóng BHXH hàng tháng:</label>
                  <select
                    value={insuranceConfig.deadlineDay}
                    onChange={(e) => onChangeInsuranceConfig((prev) => ({ ...prev, deadlineDay: Number(e.target.value) }))}
                    className="tcm-input"
                  >
                    <option value={20}>Ngày 20 hàng tháng</option>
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
                    <option value={3}>Nhắc trước 3 ngày</option>
                    <option value={5}>Nhắc trước 5 ngày</option>
                    <option value={7}>Nhắc trước 7 ngày</option>
                  </select>
                </div>

                <div>
                  <label className="tcm-label">Mức lương căn cứ đóng BHXH (VND):</label>
                  <input
                    type="number"
                    min={0}
                    step={500000}
                    value={insuranceConfig.baseSalary}
                    onChange={(e) => onChangeInsuranceConfig((prev) => ({ ...prev, baseSalary: Math.max(0, Number(e.target.value) || 0) }))}
                    className="tcm-input"
                  />
                  <span className="tcm-hint">Lương căn cứ: {formatVND(insuranceConfig.baseSalary)}</span>
                </div>

                <div>
                  <label className="tcm-label">Số lao động đóng bảo hiểm:</label>
                  <input
                    type="number"
                    min={0}
                    value={insuranceConfig.employeesCount}
                    onChange={(e) => onChangeInsuranceConfig((prev) => ({ ...prev, employeesCount: Math.max(0, Number(e.target.value) || 0) }))}
                    className="tcm-input"
                  />
                  <span className="tcm-hint">
                    Tổng ước tính: {formatVND(totalInsuranceAmount)} (DN: {formatVND(employerAmount)} | NLĐ: {formatVND(employeeAmount)})
                  </span>
                </div>

                <div>
                  <label className="tcm-label">Mã đơn vị BHXH:</label>
                  <input
                    type="text"
                    value={insuranceConfig.unitCode}
                    placeholder="Chưa cấu hình"
                    onChange={(e) => onChangeInsuranceConfig((prev) => ({ ...prev, unitCode: e.target.value }))}
                    className="tcm-input"
                  />
                </div>

                <div>
                  <label className="tcm-label">Cơ quan quản lý BHXH:</label>
                  <input
                    type="text"
                    value={insuranceConfig.agencyName}
                    placeholder="Chưa cấu hình"
                    onChange={(e) => onChangeInsuranceConfig((prev) => ({ ...prev, agencyName: e.target.value }))}
                    className="tcm-input"
                  />
                </div>

                <div>
                  <label className="tcm-label">Tài khoản thụ hưởng BHXH:</label>
                  <input
                    type="text"
                    value={insuranceConfig.bankAccount}
                    placeholder="Số TK - Ngân hàng (chưa cấu hình)"
                    onChange={(e) => onChangeInsuranceConfig((prev) => ({ ...prev, bankAccount: e.target.value }))}
                    className="tcm-input"
                  />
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
                  <span>Hiện banner nhắc tạm khi đã nhập mức lương &amp; số lao động</span>
                </label>
              </div>
            </div>

            <div className="tcm-section">
              <h4 className="tcm-section-head">
                <span>Lịch sử đóng BHXH các kỳ gần nhất</span>
                <span className="tcm-section-note">Chưa đồng bộ cổng BHXH</span>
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
                    {insuranceHistory.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="tcm-text-center py-6 text-xs text-slate-500">
                          Chưa có dữ liệu lịch sử đóng BHXH.
                        </td>
                      </tr>
                    ) : (
                      insuranceHistory.map((item) => (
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
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="tcm-footer">
              <span className="tcm-footer-note">
                Mã đơn vị: {insuranceConfig.unitCode || 'Chưa cấu hình'} • {insuranceConfig.agencyName || 'Chưa cấu hình cơ quan BHXH'} • Chỉ lưu tạm trong phiên hiện tại.
              </span>
              <button
                type="button"
                onClick={() => {
                  onCloseInsuranceModal();
                  void notifySuccess('Đã cập nhật thông số BHXH tạm cho phiên làm việc hiện tại!');
                }}
                className="tcm-btn tcm-btn--primary"
              >
                Lưu tạm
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
                        {displayTaxCode}
                        {insuranceConfig.unitCode ? ` - ${insuranceConfig.unitCode}` : ''}
                      </span>
                    </div>
                    <div className="tcm-kv-row">
                      <span className="tcm-kv-label">Đơn vị nhận:</span>
                      <span className="tcm-kv-value">{insuranceConfig.agencyName || 'Chưa cấu hình'}</span>
                    </div>
                    <div className="tcm-kv-row">
                      <span className="tcm-kv-label">Tài khoản thụ hưởng:</span>
                      <span className="tcm-kv-value tcm-kv-value--blue-mono">
                        {insuranceConfig.bankAccount || 'Chưa cấu hình'}
                      </span>
                    </div>
                    <div className="tcm-kv-row tcm-kv-row--divided">
                      <span className="tcm-kv-label">Nội dung chuyển khoản tham khảo:</span>
                      <span className="tcm-kv-value tcm-kv-value--amber-mono">
                        NOP BHXH {displayPeriod} - MST {displayTaxCode}
                        {insuranceConfig.unitCode ? ` - MADV ${insuranceConfig.unitCode}` : ''}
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
              <span>Thao tác này chỉ đánh dấu tạm trên phiên làm việc hiện tại, chưa ghi nhận vào sổ quỹ TK 3383 hoặc DB.</span>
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
