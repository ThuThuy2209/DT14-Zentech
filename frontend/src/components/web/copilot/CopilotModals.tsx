// src/components/web/copilot/CopilotModals.tsx
import React from 'react';
import {
  History,
  Trash2,
  Search,
  ShieldCheck,
  Clock,
  X,
  Mail,
} from 'lucide-react';
import type {
  CopilotLiveSnapshot,
  HistorySession,
} from '../../../pages/copilot/copilot.types';
import { formatVND } from '../../../utils/format';
import './CopilotModals.css';

interface CopilotModalsProps {
  snapshot: CopilotLiveSnapshot;
  showHistoryModal: boolean;
  onCloseHistoryModal: () => void;
  historySearch: string;
  onChangeHistorySearch: (val: string) => void;
  filteredHistory: HistorySession[];
  totalHistoryCount: number;
  onLoadSession: (session: HistorySession) => void;
  onDeleteHistorySession: (id: string, e: React.MouseEvent) => void;
  onClearAllHistory: () => void;

  showEmailModal: boolean;
  onCloseEmailModal: () => void;
  onConfirmSendEmail: () => void;
}

export const CopilotModals: React.FC<CopilotModalsProps> = ({
  snapshot,
  showHistoryModal,
  onCloseHistoryModal,
  historySearch,
  onChangeHistorySearch,
  filteredHistory,
  totalHistoryCount,
  onLoadSession,
  onDeleteHistorySession,
  onClearAllHistory,
  showEmailModal,
  onCloseEmailModal,
  onConfirmSendEmail,
}) => {
  const overdueCustomer = snapshot.topOverdueCustomer || 'Quý đối tác';
  const overdueCode = snapshot.topOverdueCode || 'HĐ hiện hành';
  const overdueEmail = snapshot.topOverdueEmail || 'ketoan@doitac.vn';
  const overdueDaysText = snapshot.topOverdueDays ? ` (quá hạn ${snapshot.topOverdueDays} ngày)` : '';

  return (
    <>
      {showHistoryModal && (
        <div className="cpm-overlay">
          <div className="cpm-dialog cpm-dialog--lg">
            <div className="cpm-header">
              <div className="cpm-header-left">
                <div className="cpm-header-icon cpm-header-icon--blue">
                  <History className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="cpm-title">Lịch sử câu hỏi</h3>
                </div>
              </div>
              <div className="cpm-header-actions">
                <button type="button" onClick={onCloseHistoryModal} className="cpm-close-btn">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="cpm-search-bar">
              <div className="cpm-search-wrap">
                <Search className="cpm-search-icon" />
                <input
                  type="text"
                  value={historySearch}
                  onChange={(e) => onChangeHistorySearch(e.target.value)}
                  placeholder="Tìm kiếm câu hỏi cũ theo từ khóa (dòng tiền, thuế, hóa đơn, công nợ...)"
                  className="cpm-search-input"
                />
              </div>
            </div>

            <div className="cpm-history-body divide-y divide-slate-100">
              {filteredHistory.length === 0 ? (
                <div className="cpm-history-empty">
                  <History className="w-10 h-10 mx-auto text-slate-300 mb-2" />
                  <p>Không tìm thấy phiên câu hỏi nào phù hợp</p>
                </div>
              ) : (
                filteredHistory.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => onLoadSession(item)}
                    className="cpm-history-item group"
                  >
                    <div className="cpm-history-main">
                      <div className="cpm-history-meta">
                        <span className={`cpm-history-badge ${item.badgeColor}`}>
                          {item.category}
                        </span>
                        <span className="cpm-history-date">
                          <Clock className="w-3 h-3" />
                          {item.date}
                        </span>
                        <span className="cpm-history-msg-count">
                          • {item.messageCount} tin nhắn
                        </span>
                      </div>
                      <h4 className="cpm-history-title">{item.title}</h4>
                      <p className="cpm-history-preview">{item.preview}</p>
                    </div>

                    <div className="cpm-history-actions">
                      <button
                        type="button"
                        onClick={() => onLoadSession(item)}
                        className="cpm-open-btn"
                      >
                        Mở lại
                      </button>
                      <button
                        type="button"
                        onClick={(e) => onDeleteHistorySession(item.id, e)}
                        className="cpm-trash-btn"
                        title="Xóa phiên này"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="cpm-footer">
              <span className="cpm-footer-note">
                Tổng cộng <strong>{totalHistoryCount}</strong> phiên hội thoại đã được lưu trữ
              </span>
              <div className="cpm-footer-actions">
                <button type="button" onClick={onClearAllHistory} className="cpm-btn-danger-ghost">
                  Xóa tất cả
                </button>
                <button type="button" onClick={onCloseHistoryModal} className="cpm-btn-outline">
                  Đóng
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showEmailModal && (
        <div className="cpm-overlay">
          <div className="cpm-dialog cpm-dialog--md" key={overdueCode}>
            <div className="cpm-header cpm-header--blue">
              <div className="cpm-header-left">
                <div className="cpm-header-icon cpm-header-icon--blue">
                  <Mail className="w-4 h-4" />
                </div>
                <h3 className="cpm-title">Chi tiết thư nhắc nợ đối tác</h3>
              </div>
              <button type="button" onClick={onCloseEmailModal} className="cpm-close-btn">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="cpm-email-body">
              <div className="cpm-email-meta">
                <div>
                  <span className="cpm-email-meta-label">Người nhận (To):</span>
                  <div className="cpm-email-meta-val">{overdueEmail}</div>
                </div>
                <div>
                  <span className="cpm-email-meta-label">Đối tác:</span>
                  <div className="cpm-email-meta-val">{overdueCustomer}</div>
                </div>
              </div>

              <div>
                <label className="cpm-input-label">Tiêu đề thư:</label>
                <input
                  type="text"
                  defaultValue={`[${snapshot.companyName}] Nhắc thanh toán công nợ quá hạn (${overdueCode})`}
                  className="cpm-text-input"
                />
              </div>

              <div>
                <label className="cpm-input-label">Nội dung thư điện tử:</label>
                <textarea
                  rows={6}
                  defaultValue={`Kính gửi Ban Giám đốc & Phòng Kế toán ${overdueCustomer},\n\n${snapshot.companyName} xin gửi lời chào trân trọng đến Quý công ty.\n\nTheo thông tin đối soát công nợ của chứng từ/hợp đồng ${overdueCode}, khoản thanh toán với số tiền ${formatVND(snapshot.topOverdueAmount)} đã đến hạn${overdueDaysText}.\n\nKính đề nghị Quý công ty thu xếp hoàn tất thanh toán trong thời gian sớm nhất. Trân trọng cảm ơn!`}
                  className="cpm-textarea"
                />
              </div>

              <div className="cpm-hitl-banner">
                <ShieldCheck className="w-4 h-4 text-[#197a42] shrink-0" />
                <span>
                  <strong>Quy trình kiểm soát &amp; phê duyệt:</strong> Nội dung thư chỉ được phát hành
                  khi có xác nhận trực tiếp từ {snapshot.representativeName}.
                </span>
              </div>
            </div>

            <div className="cpm-footer cpm-footer--end">
              <button type="button" onClick={onCloseEmailModal} className="cpm-btn-ghost">
                Đóng
              </button>
              <button type="button" onClick={onConfirmSendEmail} className="cpm-btn-primary">
                Xác nhận &amp; Gửi thư
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
