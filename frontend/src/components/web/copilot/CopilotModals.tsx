// src/components/web/copilot/CopilotModals.tsx
import React from 'react';
import {
  History,
  Settings,
  Trash2,
  Search,
  CheckCircle2,
  ShieldCheck,
  Database,
  Lock,
  Plus,
  Clock,
  X,
  Cpu,
  FileText,
  CreditCard,
  Users,
  RotateCcw,
} from 'lucide-react';
import type {
  AiCopilotSettings,
  CopilotSettingsTab,
  HistorySession,
} from '../../../pages/copilot/copilot.types';
import { formatVND } from '../../../utils/format';
import './CopilotModals.css';

interface CopilotModalsProps {
  companyName?: string;
  totalBankBalance?: number;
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
}

export const CopilotModals: React.FC<CopilotModalsProps> = ({
  companyName = 'Doanh nghiệp OPC',
  totalBankBalance = 0,
  showHistoryModal,
  onCloseHistoryModal,
  historySearch,
  onChangeHistorySearch,
  filteredHistory,
  totalHistoryCount,
  onStartNewChat,
  onLoadSession,
  onDeleteHistorySession,
  onClearAllHistory,
  showSettingsModal,
  onCloseSettingsModal,
  activeSettingsTab,
  onChangeSettingsTab,
  aiSettings,
  onChangeAiSettings,
  onResetAiSettings,
  onSaveAiSettings,
  saveSuccessMsg,
  showEmailModal,
  onCloseEmailModal,
  onConfirmSendEmail,
}) => {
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
                  <h3 className="cpm-title">Lịch sử câu hỏi &amp; Phiên làm việc</h3>
                  <p className="cpm-subtitle">
                    Tra cứu các câu hỏi tài chính &amp; thuế đã trao đổi với Trợ lý AI
                  </p>
                </div>
              </div>
              <div className="cpm-header-actions">
                <button type="button" onClick={onStartNewChat} className="cpm-new-chat-btn">
                  <Plus className="w-3.5 h-3.5" />
                  <span>Cuộc trò chuyện mới</span>
                </button>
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
                Tổng cộng <strong>{totalHistoryCount}</strong> phiên hội thoại đã được mã hóa lưu
                trữ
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

      {showSettingsModal && (
        <div className="cpm-overlay">
          <div className="cpm-dialog cpm-dialog--lg cpm-dialog--tall">
            <div className="cpm-header cpm-header--indigo">
              <div className="cpm-header-left">
                <div className="cpm-header-icon cpm-header-icon--indigo">
                  <Settings className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="cpm-title">Cài đặt dữ liệu &amp; Cấu hình AI Copilot</h3>
                  <p className="cpm-subtitle">
                    Kiểm soát nguồn dữ liệu sổ sách, mô hình suy luận và cơ chế bảo mật cho OPC
                  </p>
                </div>
              </div>
              <button type="button" onClick={onCloseSettingsModal} className="cpm-close-btn">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="cpm-tabs">
              <button
                type="button"
                onClick={() => onChangeSettingsTab('sources')}
                className={`cpm-tab-btn ${
                  activeSettingsTab === 'sources' ? 'cpm-tab-btn--active' : ''
                }`}
              >
                <Database className="w-3.5 h-3.5" />
                <span>Nguồn dữ liệu kết nối</span>
              </button>

              <button
                type="button"
                onClick={() => onChangeSettingsTab('model')}
                className={`cpm-tab-btn ${
                  activeSettingsTab === 'model' ? 'cpm-tab-btn--active' : ''
                }`}
              >
                <Cpu className="w-3.5 h-3.5" />
                <span>Mô hình &amp; Suy luận</span>
              </button>

              <button
                type="button"
                onClick={() => onChangeSettingsTab('privacy')}
                className={`cpm-tab-btn ${
                  activeSettingsTab === 'privacy' ? 'cpm-tab-btn--active' : ''
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Bảo mật &amp; HITL</span>
              </button>
            </div>

            <div className="cpm-settings-body">
              {activeSettingsTab === 'sources' && (
                <div className="cpm-stack">
                  <div className="cpm-zero-leak-note">
                    💡 <strong>Cơ chế Zero-Leakage:</strong> AI chỉ truy cập dữ liệu nội bộ của{' '}
                    <strong>{companyName}</strong> được cấp phép dưới đây để trả lời câu hỏi,
                    không sử dụng dữ liệu doanh nghiệp để đào tạo mô hình công cộng.
                  </div>

                  <div className="cpm-toggle-card">
                    <div className="cpm-toggle-left">
                      <div className="cpm-toggle-icon cpm-toggle-icon--blue">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="cpm-toggle-title">Hóa đơn điện tử GTGT &amp; Chứng từ OCR</p>
                        <p className="cpm-toggle-desc">
                          Đồng bộ 25 hóa đơn mẫu, tự động trích xuất mã số thuế, tiền trước thuế,
                          thuế suất 10%
                        </p>
                      </div>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer shrink-0 ml-3">
                      <input
                        type="checkbox"
                        checked={aiSettings.sourceInvoices}
                        onChange={(e) =>
                          onChangeAiSettings({ ...aiSettings, sourceInvoices: e.target.checked })
                        }
                        className="sr-only peer"
                      />
                      <div className="w-9 h-5 bg-slate-200 peer-focus:outline-hidden rounded-md peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded after:h-4 after:w-4 after:transition-all peer-checked:bg-[#197a42]" />
                    </label>
                  </div>

                  <div className="cpm-toggle-card">
                    <div className="cpm-toggle-left">
                      <div className="cpm-toggle-icon cpm-toggle-icon--emerald">
                        <CreditCard className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="cpm-toggle-title">
                          Tài khoản ngân hàng &amp; Dòng tiền thu chi
                        </p>
                        <p className="cpm-toggle-desc">
                          Số dư khả dụng hiện tại {formatVND(totalBankBalance)}, lịch sử giao dịch ngân hàng để phân tích dòng tiền
                        </p>
                      </div>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer shrink-0 ml-3">
                      <input
                        type="checkbox"
                        checked={aiSettings.sourceBanking}
                        onChange={(e) =>
                          onChangeAiSettings({ ...aiSettings, sourceBanking: e.target.checked })
                        }
                        className="sr-only peer"
                      />
                      <div className="w-9 h-5 bg-slate-200 peer-focus:outline-hidden rounded-md peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded after:h-4 after:w-4 after:transition-all peer-checked:bg-[#197a42]" />
                    </label>
                  </div>

                  <div className="cpm-toggle-card">
                    <div className="cpm-toggle-left">
                      <div className="cpm-toggle-icon cpm-toggle-icon--purple">
                        <Users className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="cpm-toggle-title">
                          Danh bạ khách hàng &amp; Hợp đồng công nợ
                        </p>
                        <p className="cpm-toggle-desc">
                          12 đối tác, thông tin thanh toán quá hạn (như Công ty CP ABC nợ 18 triệu)
                          để tự động soạn email đôn đốc
                        </p>
                      </div>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer shrink-0 ml-3">
                      <input
                        type="checkbox"
                        checked={aiSettings.sourceCustomers}
                        onChange={(e) =>
                          onChangeAiSettings({ ...aiSettings, sourceCustomers: e.target.checked })
                        }
                        className="sr-only peer"
                      />
                      <div className="w-9 h-5 bg-slate-200 peer-focus:outline-hidden rounded-md peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded after:h-4 after:w-4 after:transition-all peer-checked:bg-[#197a42]" />
                    </label>
                  </div>

                  <div className="cpm-toggle-card">
                    <div className="cpm-toggle-left">
                      <div className="cpm-toggle-icon cpm-toggle-icon--amber">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="cpm-toggle-title">
                          Tờ khai Mẫu 01/GTGT &amp; Lịch nộp thuế eTax
                        </p>
                        <p className="cpm-toggle-desc">
                          Dữ liệu tính nháp chỉ tiêu [23], [24], [32], [40] kết nối đồng bộ cổng Thuế
                          điện tử
                        </p>
                      </div>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer shrink-0 ml-3">
                      <input
                        type="checkbox"
                        checked={aiSettings.sourceTaxReports}
                        onChange={(e) =>
                          onChangeAiSettings({ ...aiSettings, sourceTaxReports: e.target.checked })
                        }
                        className="sr-only peer"
                      />
                      <div className="w-9 h-5 bg-slate-200 peer-focus:outline-hidden rounded-md peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded after:h-4 after:w-4 after:transition-all peer-checked:bg-[#197a42]" />
                    </label>
                  </div>
                </div>
              )}

              {activeSettingsTab === 'model' && (
                <div className="cpm-stack cpm-stack--lg">
                  <div>
                    <label className="cpm-field-label">Mô hình AI vận hành Copilot</label>
                    <select
                      value={aiSettings.selectedModel}
                      onChange={(e) =>
                        onChangeAiSettings({ ...aiSettings, selectedModel: e.target.value })
                      }
                      className="cpm-select"
                    >
                      <option value="gemini-1.5-pro">
                        Gemini 1.5 Pro • Fine-tuned Kế toán &amp; Thuế Việt Nam (Khuyên dùng cho
                        OPC)
                      </option>
                      <option value="gemini-1.5-flash">
                        Gemini 1.5 Flash • Tốc độ siêu tốc (Dành cho truy vấn nhanh)
                      </option>
                      <option value="deepseek-r1">
                        DeepSeek R1 • Chuyên sâu giải trình pháp lý &amp; kiểm toán
                      </option>
                    </select>
                  </div>

                  <div className="cpm-temp-card">
                    <div className="cpm-temp-head">
                      <span>Nhiệt độ sáng tạo (Temperature):</span>
                      <span className="cpm-temp-val">{aiSettings.temperature}</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.05"
                      value={aiSettings.temperature}
                      onChange={(e) =>
                        onChangeAiSettings({
                          ...aiSettings,
                          temperature: parseFloat(e.target.value),
                        })
                      }
                      className="cpm-temp-range"
                    />
                    <div className="cpm-temp-labels">
                      <span>0.0 (Chính xác cao cho kế toán &amp; thuế)</span>
                      <span>0.5 (Cân bằng)</span>
                      <span>1.0 (Sáng tạo văn phong)</span>
                    </div>
                  </div>

                  <div>
                    <label className="cpm-field-label">Chế độ kế toán &amp; Thuế áp dụng</label>
                    <div className="cpm-std-grid">
                      <div
                        onClick={() =>
                          onChangeAiSettings({ ...aiSettings, accountingStandard: 'TT133' })
                        }
                        className={`cpm-std-card ${
                          aiSettings.accountingStandard === 'TT133' ? 'cpm-std-card--active' : ''
                        }`}
                      >
                        <p className="font-bold">Thông tư 133/2016/TT-BTC</p>
                        <p className="cpm-std-sub">Dành cho Doanh nghiệp nhỏ và vừa (SME / OPC)</p>
                      </div>

                      <div
                        onClick={() =>
                          onChangeAiSettings({ ...aiSettings, accountingStandard: 'TT88' })
                        }
                        className={`cpm-std-card ${
                          aiSettings.accountingStandard === 'TT88' ? 'cpm-std-card--active' : ''
                        }`}
                      >
                        <p className="font-bold">Thông tư 88/2021/TT-BTC</p>
                        <p className="cpm-std-sub">Dành cho Hộ kinh doanh &amp; Cá nhân kinh doanh</p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeSettingsTab === 'privacy' && (
                <div className="cpm-stack">
                  <div className="cpm-toggle-card">
                    <div className="cpm-toggle-left">
                      <div className="cpm-toggle-icon cpm-toggle-icon--emerald">
                        <ShieldCheck className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="cpm-toggle-title">
                          Cơ chế Human-in-the-loop (Bắt buộc phê duyệt)
                        </p>
                        <p className="cpm-toggle-desc">
                          AI không bao giờ tự ý gửi email nhắc nợ hoặc xuất file XML thuế nếu chưa có
                          nút xác nhận từ Anh Minh
                        </p>
                      </div>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer shrink-0 ml-3">
                      <input
                        type="checkbox"
                        checked={aiSettings.requireHITL}
                        onChange={(e) =>
                          onChangeAiSettings({ ...aiSettings, requireHITL: e.target.checked })
                        }
                        className="sr-only peer"
                      />
                      <div className="w-9 h-5 bg-slate-200 peer-focus:outline-hidden rounded-md peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded after:h-4 after:w-4 after:transition-all peer-checked:bg-[#197a42]" />
                    </label>
                  </div>

                  <div className="cpm-toggle-card">
                    <div className="cpm-toggle-left">
                      <div className="cpm-toggle-icon cpm-toggle-icon--indigo">
                        <Lock className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="cpm-toggle-title">Ẩn danh thông tin nhạy cảm (PII Masking)</p>
                        <p className="cpm-toggle-desc">
                          Tự động che số CCCD, tài khoản cá nhân của chủ doanh nghiệp trước khi
                          chuyển dữ liệu vào Prompt suy luận
                        </p>
                      </div>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer shrink-0 ml-3">
                      <input
                        type="checkbox"
                        checked={aiSettings.anonymizePII}
                        onChange={(e) =>
                          onChangeAiSettings({ ...aiSettings, anonymizePII: e.target.checked })
                        }
                        className="sr-only peer"
                      />
                      <div className="w-9 h-5 bg-slate-200 peer-focus:outline-hidden rounded-md peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded after:h-4 after:w-4 after:transition-all peer-checked:bg-[#197a42]" />
                    </label>
                  </div>

                  <div className="cpm-toggle-card">
                    <div className="cpm-toggle-left">
                      <div className="cpm-toggle-icon cpm-toggle-icon--blue">
                        <Database className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="cpm-toggle-title">
                          Nhật ký kiểm toán quyết định AI (Audit Trail)
                        </p>
                        <p className="cpm-toggle-desc">
                          Lưu trữ dấu vết thời gian thực mọi phép tính toán thuế và đề xuất tài chính
                          phục vụ đối chiếu nội bộ
                        </p>
                      </div>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer shrink-0 ml-3">
                      <input
                        type="checkbox"
                        checked={aiSettings.auditLogging}
                        onChange={(e) =>
                          onChangeAiSettings({ ...aiSettings, auditLogging: e.target.checked })
                        }
                        className="sr-only peer"
                      />
                      <div className="w-9 h-5 bg-slate-200 peer-focus:outline-hidden rounded-md peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded after:h-4 after:w-4 after:transition-all peer-checked:bg-[#197a42]" />
                    </label>
                  </div>
                </div>
              )}
            </div>

            {saveSuccessMsg && (
              <div className="cpm-save-toast">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{saveSuccessMsg}</span>
              </div>
            )}

            <div className="cpm-footer">
              <button type="button" onClick={onResetAiSettings} className="cpm-btn-reset">
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Khôi phục mặc định</span>
              </button>

              <div className="cpm-footer-actions">
                <button type="button" onClick={onCloseSettingsModal} className="cpm-btn-outline">
                  Hủy bỏ
                </button>
                <button type="button" onClick={onSaveAiSettings} className="cpm-btn-primary">
                  Lưu cấu hình AI
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showEmailModal && (
        <div className="cpm-overlay">
          <div className="cpm-dialog cpm-dialog--md">
            <div className="cpm-header cpm-header--blue">
              <div className="cpm-header-left">
                <span className="text-xl">✉️</span>
                <h3 className="cpm-title">Chi tiết thư nhắc nợ đối tác</h3>
              </div>
              <button type="button" onClick={onCloseEmailModal} className="cpm-close-btn">
                ✕
              </button>
            </div>

            <div className="cpm-email-body">
              <div className="cpm-email-meta">
                <div>
                  <span className="cpm-email-meta-label">Người nhận (To):</span>
                  <div className="cpm-email-meta-val">ketoan@abc.com</div>
                </div>
                <div>
                  <span className="cpm-email-meta-label">Đồng gửi (CC):</span>
                  <div className="cpm-email-meta-val">giamdoc@abc.com; minh@minhsoftware.vn</div>
                </div>
              </div>

              <div>
                <label className="cpm-input-label">Tiêu đề thư:</label>
                <input
                  type="text"
                  defaultValue="[Minh Software] Nhắc thanh toán công nợ quá hạn hợp đồng HĐ-02"
                  className="cpm-text-input"
                />
              </div>

              <div>
                <label className="cpm-input-label">Nội dung thư điện tử:</label>
                <textarea
                  rows={6}
                  defaultValue={`Kính gửi Ban Giám đốc & Phòng Kế toán Công ty Cổ phần ABC,\n\nMinh Software xin gửi lời chào trân trọng và lời chúc sức khỏe đến Quý công ty.\n\nTheo điều khoản Hợp đồng HĐ-02 về dịch vụ Tư vấn & Triển khai hệ thống, đợt thanh toán số 2 với số tiền 18.000.000 đ (Mười tám triệu đồng chẵn) đã đến hạn vào ngày 15/10/2026 (hiện đã quá hạn 30 ngày).\n\nKính đề nghị Quý công ty thu xếp hoàn tất thanh toán trước ngày 20/11/2026.`}
                  className="cpm-textarea"
                />
              </div>

              <div className="cpm-hitl-banner">
                <span>🛡️</span>
                <span>
                  <strong>Cơ chế Human-in-the-loop:</strong> Trợ lý AI chỉ soạn thảo và đề xuất,
                  quyết định phát hành văn bản hoàn toàn do Anh Minh phê duyệt.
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
