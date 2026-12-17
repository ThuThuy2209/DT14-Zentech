// src/components/web/copilot/CopilotContent.tsx
import React from 'react';
import {
  Sparkles,
  History,
  Settings,
  Trash2,
  Lock,
  Landmark,
  TrendingUp,
  AlertTriangle,
  Mail,
  FileSpreadsheet,
  FileText,
  ArrowRight,
  Copy,
  ThumbsUp,
  ThumbsDown,
  Check,
  BookOpen,
  Loader2,
} from 'lucide-react';
import { SkeletonCardList, UserAvatar } from '../../common';
import type {
  AiChatContextType,
  AiCopilotSettings,
  CopilotLiveSnapshot,
  CopilotMessage,
  CopilotSettingsTab,
  HistorySession,
} from '../../../pages/copilot/copilot.types';
import { formatVND } from '../../../utils/format';
import { CopilotModals } from './CopilotModals';
import './CopilotContent.css';

const CONTEXT_OPTIONS: { value: AiChatContextType; label: string }[] = [
  { value: 'GENERAL', label: 'Tổng quát' },
  { value: 'LEGAL_TAX', label: 'Pháp lý & Thuế' },
  { value: 'ACCOUNTING', label: 'Kế toán TT133' },
  { value: 'DEBT', label: 'Công nợ' },
  { value: 'INVOICE', label: 'Hóa đơn' },
];

interface CopilotContentProps {
  onNavigate?: (tab: string) => void;
  snapshot: CopilotLiveSnapshot;
  isLoadingSnapshot: boolean;
  isSendingMessage: boolean;
  contextType: AiChatContextType;
  onChangeContextType: (val: AiChatContextType) => void;
  sessionLabel: string;
  messages: CopilotMessage[];
  inputValue: string;
  onChangeInputValue: (val: string) => void;
  onSendMessage: (textToSend?: string) => void;
  onCopyMessage: (text?: string) => void;
  onClearChat: () => void;
  chatBottomRef: React.RefObject<HTMLDivElement | null>;
  quickPrompts: { label: string }[];
  emailStatus: 'draft' | 'sent';
  onSendEmailNow: () => void;
  onOpenEmailModal: () => void;
  historyCount: number;
  onOpenHistoryModal: () => void;
  onOpenSettingsModal: () => void;
  modalProps: {
    snapshot: CopilotLiveSnapshot;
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
    showEmailModal: boolean;
    onCloseEmailModal: () => void;
    onConfirmSendEmail: () => void;
  };
}

export const CopilotContent: React.FC<CopilotContentProps> = ({
  onNavigate,
  snapshot,
  isLoadingSnapshot,
  isSendingMessage,
  contextType,
  onChangeContextType,
  sessionLabel,
  messages,
  inputValue,
  onChangeInputValue,
  onSendMessage,
  onCopyMessage,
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
              <h2 className="cp-title">Trợ lý OPC SmartOffice</h2>
              <span className="cp-version-badge">Sổ sách thời gian thực</span>
            </div>
            <div className="cp-status-row">
              <span className="cp-online-dot animate-pulse" />
              <span className="cp-online-text">
                {isLoadingSnapshot
                  ? 'Đang đồng bộ số liệu sổ sách...'
                  : 'Trực tuyến & Đã đồng bộ dữ liệu sổ sách'}
              </span>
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
            <span>Cài đặt trợ lý</span>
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
          <span className="cp-session-pill">{sessionLabel}</span>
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
                <UserAvatar size="sm" />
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
                    {isLoadingSnapshot ? (
                      <SkeletonCardList count={3} />
                    ) : (
                      <>
                        <p className="cp-intro-text">
                          Dạ, chào {snapshot.representativeName}. Báo cáo tình hình tài chính hiện tại của{' '}
                          <strong className="text-[#145a32]">{snapshot.companyName}</strong> như sau:
                        </p>

                        <div className="cp-info-card cp-info-card--emerald">
                          <div className="cp-info-icon cp-info-icon--emerald">
                            <Landmark className="w-4 h-4" />
                          </div>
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
                          <div className="cp-info-icon cp-info-icon--blue">
                            <TrendingUp className="w-4 h-4" />
                          </div>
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
                          <div className="cp-info-icon cp-info-icon--rose">
                            <AlertTriangle className="w-4 h-4" />
                          </div>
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
                                  <Mail className="w-4 h-4 text-[#197a42] shrink-0" />
                                  <span className="cp-draft-title">
                                    Bản nháp Email nhắc nợ {snapshot.topOverdueCode}{' '}
                                    {snapshot.topOverdueEmail ? `gửi ${snapshot.topOverdueEmail}` : ''}
                                  </span>
                                </div>
                                <span className="cp-ai-draft-pill">Bản nháp đề xuất</span>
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
                                  {emailStatus === 'sent' && <Check className="w-3.5 h-3.5" />}
                                  <span>
                                    {emailStatus === 'sent'
                                      ? 'Đã phê duyệt & Gửi'
                                      : 'Phê duyệt & Gửi ngay'}
                                  </span>
                                </button>
                              </div>
                            </div>
                          </>
                        )}
                      </>
                    )}
                  </div>
                )}

                {msg.type === 'tax_estimate' && (
                  <div className="cp-stack-sm">
                    {isLoadingSnapshot ? (
                      <SkeletonCardList count={2} cols={2} />
                    ) : (
                      <>
                        <p className="cp-intro-text">
                          Dạ, dựa trên{' '}
                          <strong className="text-[#145a32]">
                            {snapshot.validInputInvoicesCount} hóa đơn đầu vào hợp lệ
                          </strong>{' '}
                          và doanh thu bán ra thực tế trong {snapshot.taxPeriodName}:
                        </p>

                        <div className="cp-tax-card">
                          <div className="cp-tax-grid">
                            <div className="cp-tax-box">
                              <div className="cp-tax-box-label">Doanh thu bán ra</div>
                              <div className="cp-tax-box-val">{formatVND(snapshot.taxableRevenue)}</div>
                              <div className="cp-tax-box-foot">
                                <span>Thuế GTGT đầu ra:</span>
                                <span className="font-semibold text-[#197a42]">
                                  {formatVND(snapshot.outputVat)}
                                </span>
                              </div>
                            </div>

                            <div className="cp-tax-box">
                              <div className="cp-tax-box-label">Thuế GTGT đầu vào khấu trừ</div>
                              <div className="cp-tax-box-val cp-tax-box-val--emerald">
                                {formatVND(snapshot.inputVat)}
                              </div>
                              <div className="cp-tax-box-foot">
                                <span>Khấu trừ từ:</span>
                                <span className="font-semibold text-slate-700">
                                  {snapshot.validInputInvoicesCount} hóa đơn mua vào
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="cp-tax-total-banner">
                            <div className="cp-tax-total-label">
                              <FileSpreadsheet className="w-4 h-4 text-[#197a42] shrink-0" />
                              <span>
                                {snapshot.vatPayable > 0
                                  ? `Thuế GTGT tạm tính ${snapshot.taxPeriodName} cần nộp:`
                                  : `Thuế GTGT khấu trừ chuyển kỳ sau (${snapshot.taxPeriodName}):`}
                              </span>
                            </div>
                            <div className="cp-tax-total-val">
                              {formatVND(
                                snapshot.vatPayable > 0
                                  ? snapshot.vatPayable
                                  : snapshot.vatCarriedForward
                              )}
                            </div>
                          </div>

                          <div className="pt-1">
                            <button
                              type="button"
                              onClick={() => onNavigate?.('tax-declarations')}
                              className="cp-tax-link-btn"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span>Xem chi tiết bảng tính nháp tờ khai {snapshot.taxPeriodName}</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                )}

                {(!msg.type || msg.type === 'text') && (
                  <div className="cp-text-bubble">
                    <div className="cp-text-content">{msg.text}</div>
                    {(msg.source || msg.sourceReference || msg.disclaimer) && (
                      <div className="cp-ai-citations">
                        <div className="cp-ai-citation-badges">
                          {msg.source && (
                            <span
                              className={`cp-source-tag ${
                                msg.source === 'AI_SERVICE'
                                  ? 'cp-source-tag--ai'
                                  : 'cp-source-tag--fallback'
                              }`}
                            >
                              {msg.source === 'AI_SERVICE' ? 'AI Gemini' : 'Phân tích dự phòng'}
                            </span>
                          )}
                          {msg.sourceReference && (
                            <span className="cp-ref-tag">
                              <BookOpen className="w-3 h-3" />
                              <span>{msg.sourceReference}</span>
                            </span>
                          )}
                        </div>
                        {msg.disclaimer && (
                          <div className="cp-ai-disclaimer">{msg.disclaimer}</div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <div className="cp-ai-feedback-row">
                  <span>{msg.time}</span>
                  <button
                    type="button"
                    onClick={() => onCopyMessage(msg.text)}
                    className="cp-feedback-btn"
                    title="Sao chép nội dung"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button type="button" className="cp-feedback-btn" title="Hữu ích">
                    <ThumbsUp className="w-3.5 h-3.5" />
                  </button>
                  <button type="button" className="cp-feedback-btn" title="Chưa hài lòng">
                    <ThumbsDown className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
        {isSendingMessage && (
          <div className="cp-ai-row">
            <div className="cp-ai-avatar">
              <Sparkles className="w-4 h-4 animate-pulse" />
            </div>
            <div className="cp-ai-col">
              <div className="cp-text-bubble cp-typing-bubble">
                <Loader2 className="w-4 h-4 animate-spin text-emerald-700" />
                <span>Trợ lý OPC đang tra cứu sổ sách và tổng hợp câu trả lời...</span>
              </div>
            </div>
          </div>
        )}
        <div ref={chatBottomRef} />
      </div>

      <div className="cp-composer">
        <div className="cp-context-bar">
          <span className="cp-prompts-label">Chủ đề:</span>
          {CONTEXT_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChangeContextType(opt.value)}
              disabled={isSendingMessage}
              className={`cp-context-chip ${
                contextType === opt.value ? 'cp-context-chip--active' : ''
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="cp-prompts-bar">
          <span className="cp-prompts-label">Gợi ý nhanh:</span>
          {quickPrompts.map((p, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => onSendMessage(p.label)}
              disabled={isSendingMessage}
              className="cp-prompt-chip"
            >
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
            placeholder="Hỏi trợ lý về thuế, hóa đơn, dòng tiền, công nợ..."
            className="cp-text-input"
            disabled={isSendingMessage}
          />

          <button
            type="button"
            onClick={() => onSendMessage()}
            className="cp-send-btn"
            disabled={!inputValue.trim() || isSendingMessage}
            title={isSendingMessage ? 'Đang xử lý...' : 'Gửi câu hỏi'}
          >
            {isSendingMessage ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
          </button>
        </div>

        <div className="cp-composer-foot">
          <span>Nhấn Enter để gửi câu hỏi</span>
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
