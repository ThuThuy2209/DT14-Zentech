// src/components/web/tax-calendar/TaxCalendarModals.tsx
import React from 'react';
import { History } from 'lucide-react';
import type { FilingHistoryItem } from '../../../pages/tax-calendar/tax.types';
import './TaxCalendarModals.css';

interface TaxCalendarModalsProps {
  showHistoryModal: boolean;
  onCloseHistoryModal: () => void;
  filingHistory: FilingHistoryItem[];
}

export const TaxCalendarModals: React.FC<TaxCalendarModalsProps> = ({
  showHistoryModal,
  onCloseHistoryModal,
  filingHistory,
}) => {
  if (!showHistoryModal) return null;

  return (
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
  );
};
