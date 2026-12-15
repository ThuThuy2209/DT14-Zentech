// src/components/web/copilot/CopilotContent.tsx
import React from 'react';
import { Sparkles, History, Settings, Trash2, Lock } from 'lucide-react';
import type {
  AiCopilotSettings,
  CopilotLiveSnapshot,
  CopilotMessage,
  CopilotSettingsTab,
  HistorySession,
} from '../../../pages/copilot/copilot.types';
import { formatVND } from '../../../utils/format';
import { CopilotModals } from './CopilotModals';
import './CopilotContent.css';

interface CopilotContentProps {
  onNavigate?: (tab: string) => void;
  snapshot: CopilotLiveSnapshot;
  messages: CopilotMessage[];
  inputValue: string;
  onChangeInputValue: (val: string) => void;
  onSendMessage: (textToSend?: string) => void;
  onClearChat: () => void;
  chatBottomRef: React.RefObject<HTMLDivElement | null>;
  quickPrompts: { label: string; icon: string }[];
  emailStatus: 'draft' | 'sent';
  onSendEmailNow: () => void;
  onOpenEmailModal: () => void;
  historyCount: number;
  onOpenHistoryModal: () => void;
  onOpenSettingsModal: () => void;
  modalProps: {
    companyName: string;
    totalBankBalance: number;
    showHistoryModal: boolean;
    onCloseHistoryModal: () => void;
    historySearch: string;
    onChangeHistorySearch: (val: string) => void;
    filteredHistory: HistorySession[];
    totalHistoryCount: number;
    onStartNewChat: () => void;
    onLoadSession: (session: HistorySession) => void;
    onDeleteHistorySession: (id: string, e: React.MouseEvent) => void;
    onClearAllHistory: () => void;
    showSettingsModal: boolean;
    onCloseSettingsModal: () => void;
    activeSettingsTab: CopilotSettingsTab;
    onChangeSettingsTab: (tab: CopilotSettingsTab) => void;
    aiSettings: AiCopilotSettings;
    onChangeAiSettings: (settings: AiCopilotSettings) => void;
    onResetAiSettings: () => void;
    onSaveAiSettings: () => void;
    saveSuccessMsg: string;
    showEmailModal: boolean;
    onCloseEmailModal: () => void;
    onConfirmSendEmail: () => void;
  };
}

export const CopilotContent: React.FC<CopilotContentProps> = ({
  onNavigate,
  snapshot,
  messages,
  inputValue,
  onChangeInputValue,
  onSendMessage,
  onClearChat,
  chatBottomRef,
  quickPrompts,
  emailStatus,
  onSendEmailNow,
  onOpenEmailModal,
  historyCount,
  onOpenHistoryModal,
  onOpenSettingsModal,
  modalProps,
}) => {
  return (
    <div className="cp-shell">
      <div className="cp-header">
        <div className="cp-brand">
          <div className="cp-brand-icon">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <div className="cp-title-row">
              <h2 className="cp-title">Trợ lý AI OPC SmartOffice (OPC Copilot)</h2>
              <span className="cp-version-badge">v2.4 PRO</span>
            </div>
            <div className="cp-status-row">
              <span className="cp-online-dot animate-pulse" />
              <span className="cp-online-text">
                Trực tuyến &amp; Kết nối dữ liệu sổ sách thời gian thực
              </span>
              <span>•</span>
              <span>Đồng bộ 3 phút trước</span>
            </div>
          </div>
        </div>

        <div className="cp-header-actions">
          <button type="button" onClick={onOpenHistoryModal} className="cp-header-btn">
            <History className="w-4 h-4 text-slate-500" />
            <span>Lịch sử câu hỏi</span>
            <span className="cp-history-count">{historyCount}</span>
          </button>

          <button type="button" onClick={onOpenSettingsModal} className="cp-header-btn">
            <Settings className="w-4 h-4 text-slate-500" />
            <span>Cài đặt dữ liệu AI</span>
          </button>

          <button
            type="button"
            onClick={onClearChat}
            className="cp-header-btn cp-header-btn--danger"
          >
            <Trash2 className="w-4 h-4 text-rose-500" />
            <span>Xóa đoạn chat</span>
          </button>
        </div>
      </div>

      <div className="cp-messages-area">
        <div className="cp-session-divider">
          <span className="cp-session-pill">Hôm nay • Phiên làm việc tài khóa Q4</span>
        </div>

        {messages.map((msg) => {
          if (msg.sender === 'user') {
            return (
              <div key={msg.id} className="cp-user-row">
                <div className="cp-user-col">
                  <div className="cp-user-bubble">{msg.text}</div>
                  <div className="cp-user-meta">
                    <span>{msg.time}</span>
                    <span className="cp-read-tick">✓✓</span>
                  </div>
                </div>
                <div className="cp-user-avatar">AM</div>
              </div>
            );
          }

          return (
            <div key={msg.id} className="cp-ai-row">
              <div className="cp-ai-avatar">
                <Sparkles className="w-4 h-4" />
              </div>

              <div className="cp-ai-col">
                {msg.type === 'finance_summary' && (
                  <div className="cp-stack-sm">
                    <p className="cp-intro-text">
                      Dạ, chào {snapshot.representativeName}. Báo cáo tình hình tài chính hiện tại của{' '}
                      <strong className="text-[#145a32]">{snapshot.companyName}</strong> như sau:
                    </p>

                    <div className="cp-info-card cp-info-card--emerald">
                      <div className="cp-info-icon cp-info-icon--emerald">🏛️</div>
                      <div>
                        <div className="cp-info-title--emerald">
                          Dòng tiền khả dụng:{' '}
                          <span className="cp-info-val--emerald">
                            {formatVND(snapshot.totalBankBalance)}
                          </span>
                        </div>
                        <p className="cp-info-sub--emerald">
                          Tổng chi phí đã ghi nhận trong năm: {formatVND(snapshot.totalExpenses)}.
                        </p>
                      </div>
                    </div>

                    <div className="cp-info-card cp-info-card--blue">
                      <div className="cp-info-icon cp-info-icon--blue">📈</div>
                      <div>
                        <div className="cp-info-title--blue">
                          Tổng giá trị hợp đồng:{' '}
                          <span className="cp-info-val--blue">{formatVND(snapshot.totalRevenue)}</span>
                        </div>
                        <p className="cp-info-sub--blue">
                          Tổng hợp từ {snapshot.totalContractsCount} hợp đồng đang quản lý trên hệ thống.
                        </p>
                      </div>
                    </div>

                    <div className="cp-info-card cp-info-card--rose">
                      <div className="cp-info-icon cp-info-icon--rose">⚠️</div>
                      <div>
                        <div className="cp-info-title--rose">
                          Cảnh báo công nợ quá hạn:{' '}
                          <span className="cp-info-val--rose">
                            {snapshot.overdueCount > 0
                              ? `${snapshot.overdueCount} khoản (${formatVND(snapshot.totalOverdueDebt)})`
                              : 'Không có nợ quá hạn'}
                          </span>
                        </div>
                        <p className="cp-info-sub--rose">
                          {snapshot.topOverdueCustomer
                            ? `Đối tác quá hạn nổi bật: ${snapshot.topOverdueCustomer} (${snapshot.topOverdueCode}) — còn nợ ${formatVND(snapshot.topOverdueAmount)}${snapshot.topOverdueDays ? ` quá hạn ${snapshot.topOverdueDays} ngày` : ''}.`
                            : 'Các khoản phải thu hiện đang trong hạn thanh toán.'}
                        </p>
                      </div>
                    </div>

                    {snapshot.topOverdueCustomer && (
                      <>
                        <p className="cp-intro-text pt-1">
                          Em đã soạn sẵn bản nháp email nhắc nợ theo dữ liệu thực tế, anh kiểm tra trước khi gửi nhé:
                        </p>

                        <div className="cp-draft-card">
                          <div className="cp-draft-head">
                            <div className="cp-draft-title-row">
                              <span className="text-[#197a42]">✉️</span>
                              <span className="cp-draft-title">
                                Bản nháp Email nhắc nợ {snapshot.topOverdueCode}{' '}
                                {snapshot.topOverdueEmail ? `gửi ${snapshot.topOverdueEmail}` : ''}
                              </span>
                            </div>
                            <span className="cp-ai-draft-pill">AI Draft</span>
                          </div>
                          <div className="cp-draft-template-note">
                            Mẫu: Đối soát công nợ chuẩn thông lệ doanh nghiệp
                          </div>
                          <div className="cp-draft-preview">
                            &quot;Kính gửi Ban Kế toán {snapshot.topOverdueCustomer}, {snapshot.companyName} xin gửi thông báo đối soát công nợ số tiền{' '}
                            <strong>{formatVND(snapshot.topOverdueAmount)}</strong> theo {snapshot.topOverdueCode}. Kính đề nghị Quý công ty sắp xếp thanh toán sớm...&quot;
                          </div>

                          <div className="cp-draft-actions">
                            <button type="button" onClick={onOpenEmailModal} className="cp-btn-secondary">
                              <span>Xem &amp; Chỉnh sửa lời văn</span>
                            </button>

                            <button
                              type="button"
                              onClick={onSendEmailNow}
                              className={`cp-btn-primary ${
                                emailStatus === 'sent' ? 'cp-btn-primary--sent' : ''
                              }`}
                            >
                              <span>
                                {emailStatus === 'sent'
                                  ? '✓ Đã phê duyệt & Gửi'
                                  : 'Phê duyệt & Gửi ngay'}
                              </span>
                            </button>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                )}

                {msg.type === 'tax_estimate' && (
                  <div className="cp-stack-sm">
                    <p className="cp-intro-text">
                      Dạ, dựa trên <strong className="text-[#145a32]">23 hóa đơn hợp lệ</strong> đã
                      duyệt và doanh thu bán ra thực tế trong quý:
                    </p>

                    <div className="cp-tax-card">
                      <div className="cp-tax-grid">
                        <div className="cp-tax-box">
                          <div className="cp-tax-box-label">Doanh thu chịu thuế bán ra</div>
                          <div className="cp-tax-box-val">120.000.000 đ</div>
                          <div className="cp-tax-box-foot">
                            <span>Thuế GTGT đầu ra (10%):</span>
                            <span className="font-semibold text-[#197a42]">12.000.000 đ</span>
                          </div>
                        </div>

                        <div className="cp-tax-box">
                          <div className="cp-tax-box-label">Thuế GTGT đầu vào hợp lệ</div>
                          <div className="cp-tax-box-val cp-tax-box-val--emerald">8.500.000 đ</div>
                          <div className="cp-tax-box-foot">
                            <span>Khấu trừ từ:</span>
                            <span className="font-semibold text-slate-700">23 hóa đơn mua vào</span>
                          </div>
                        </div>
                      </div>

                      <div className="cp-tax-total-banner">
                        <div className="cp-tax-total-label">
                          <span className="text-[#197a42] text-base">📑</span>
                          <span>Số tiền thuế GTGT tạm tính Quý 4 cần nộp:</span>
                        </div>
                        <div className="cp-tax-total-val">3.500.000 đ</div>
                      </div>

                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() => onNavigate?.('tax-calendar')}
                          className="cp-tax-link-btn"
                        >
                          <span>📄</span>
                          <span>Xem chi tiết bảng tính nháp tờ khai Quý 4</span>
                          <span>→</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {(!msg.type || msg.type === 'text') && (
                  <div className="cp-text-bubble">{msg.text}</div>
                )}

                <div className="cp-ai-feedback-row">
                  <span>{msg.time}</span>
                  <button type="button" className="cp-feedback-btn" title="Sao chép">
                    📋
                  </button>
                  <button type="button" className="cp-feedback-btn" title="Hữu ích">
                    👍
                  </button>
                  <button type="button" className="cp-feedback-btn" title="Chưa hài lòng">
                    👎
                  </button>
                </div>
              </div>
            </div>
          );
        })}
        <div ref={chatBottomRef} />
      </div>

      <div className="cp-composer">
        <div className="cp-prompts-bar">
          <span className="cp-prompts-label">Gợi ý nhanh:</span>
          {quickPrompts.map((p, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => onSendMessage(p.label)}
              className="cp-prompt-chip"
            >
              <span>{p.icon}</span>
              <span>{p.label}</span>
            </button>
          ))}
        </div>

        <div className="cp-input-box">
          <input
            type="text"
            value={inputValue}
            onChange={(e) => onChangeInputValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                onSendMessage();
              }
            }}
            placeholder="Hỏi trợ lý AI về thuế, hóa đơn, dòng tiền, công nợ..."
            className="cp-text-input"
          />

          <button
            type="button"
            onClick={() => onSendMessage()}
            className="cp-send-btn"
            disabled={!inputValue.trim()}
          >
            <Sparkles className="w-4 h-4" />
          </button>
        </div>

        <div className="cp-composer-foot">
          <span>Nhấn Enter để gửi tin nhắn cho AI Copilot</span>
          <span className="cp-security-note">
            <Lock className="w-3 h-3 text-emerald-600" />
            <span className="cp-security-text">
              Dữ liệu tài chính mã hóa bảo mật chuẩn OPC SmartOffice
            </span>
          </span>
        </div>
      </div>

      <CopilotModals {...modalProps} />
    </div>
  );
};
