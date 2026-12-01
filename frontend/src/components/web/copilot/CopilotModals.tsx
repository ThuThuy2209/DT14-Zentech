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
import './CopilotModals.css';

interface CopilotModalsProps {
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4">
          <div className="bg-white rounded-lg shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[85vh]">
            <div className="px-6 py-4 bg-gradient-to-r from-slate-50 to-blue-50/50 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center space-x-2.5">
                <div className="w-9 h-9 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
                  <History className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Lịch sử câu hỏi &amp; Phiên làm việc</h3>
                  <p className="text-[11px] text-slate-500">Tra cứu các câu hỏi tài chính &amp; thuế đã trao đổi với Trợ lý AI</p>
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={onStartNewChat}
                  className="flex items-center space-x-1 px-3 py-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Cuộc trò chuyện mới</span>
                </button>
                <button
                  type="button"
                  onClick={onCloseHistoryModal}
                  className="text-slate-400 hover:text-slate-600 p-1 text-lg font-bold rounded-lg cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-4 border-b border-slate-100 bg-white">
              <div className="relative flex items-center">
                <Search className="w-4 h-4 text-slate-400 absolute left-3" />
                <input
                  type="text"
                  value={historySearch}
                  onChange={(e) => onChangeHistorySearch(e.target.value)}
                  placeholder="Tìm kiếm câu hỏi cũ theo từ khóa (dòng tiền, thuế, hóa đơn, công nợ...)"
                  className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2.5 divide-y divide-slate-100">
              {filteredHistory.length === 0 ? (
                <div className="text-center py-12 text-slate-400">
                  <History className="w-10 h-10 mx-auto text-slate-300 mb-2" />
                  <p className="text-xs">Không tìm thấy phiên câu hỏi nào phù hợp</p>
                </div>
              ) : (
                filteredHistory.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => onLoadSession(item)}
                    className="pt-2.5 first:pt-0 group p-3 rounded-lg hover:bg-blue-50/50 border border-transparent hover:border-blue-100 transition-all cursor-pointer flex items-start justify-between gap-3"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center space-x-2 mb-1">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${item.badgeColor}`}>
                          {item.category}
                        </span>
                        <span className="text-[11px] text-slate-400 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {item.date}
                        </span>
                        <span className="text-[11px] text-slate-400">• {item.messageCount} tin nhắn</span>
                      </div>
                      <h4 className="text-xs font-bold text-slate-900 group-hover:text-blue-700 transition-colors truncate">
                        {item.title}
                      </h4>
                      <p className="text-[11px] text-slate-500 mt-1 line-clamp-1">{item.preview}</p>
                    </div>

                    <div className="flex items-center space-x-1 shrink-0 pt-1">
                      <button
                        type="button"
                        onClick={() => onLoadSession(item)}
                        className="px-2.5 py-1 text-[11px] font-semibold text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors"
                      >
                        Mở lại
                      </button>
                      <button
                        type="button"
                        onClick={(e) => onDeleteHistorySession(item.id, e)}
                        className="p-1 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors"
                        title="Xóa phiên này"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs">
              <span className="text-slate-500 text-[11px]">
                Tổng cộng <strong>{totalHistoryCount}</strong> phiên hội thoại đã được mã hóa lưu trữ
              </span>
              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={onClearAllHistory}
                  className="px-3 py-1.5 text-xs text-rose-600 hover:bg-rose-50 rounded-lg font-medium transition-colors"
                >
                  Xóa tất cả
                </button>
                <button
                  type="button"
                  onClick={onCloseHistoryModal}
                  className="px-4 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors"
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showSettingsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4">
          <div className="bg-white rounded-lg shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 bg-gradient-to-r from-slate-50 to-indigo-50/50 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center space-x-2.5">
                <div className="w-9 h-9 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center">
                  <Settings className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Cài đặt dữ liệu &amp; Cấu hình AI Copilot</h3>
                  <p className="text-[11px] text-slate-500">Kiểm soát nguồn dữ liệu sổ sách, mô hình suy luận và cơ chế bảo mật cho OPC</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onCloseSettingsModal}
                className="text-slate-400 hover:text-slate-600 p-1 text-lg font-bold rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex border-b border-slate-200 px-6 bg-slate-50/70 text-xs font-semibold">
              <button
                type="button"
                onClick={() => onChangeSettingsTab('sources')}
                className={`py-3 px-4 border-b-2 flex items-center space-x-2 transition-all cursor-pointer ${
                  activeSettingsTab === 'sources'
                    ? 'border-blue-600 text-blue-700 bg-white font-bold rounded-t-lg'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Database className="w-3.5 h-3.5" />
                <span>Nguồn dữ liệu kết nối</span>
              </button>

              <button
                type="button"
                onClick={() => onChangeSettingsTab('model')}
                className={`py-3 px-4 border-b-2 flex items-center space-x-2 transition-all cursor-pointer ${
                  activeSettingsTab === 'model'
                    ? 'border-blue-600 text-blue-700 bg-white font-bold rounded-t-lg'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Cpu className="w-3.5 h-3.5" />
                <span>Mô hình &amp; Suy luận</span>
              </button>

              <button
                type="button"
                onClick={() => onChangeSettingsTab('privacy')}
                className={`py-3 px-4 border-b-2 flex items-center space-x-2 transition-all cursor-pointer ${
                  activeSettingsTab === 'privacy'
                    ? 'border-blue-600 text-blue-700 bg-white font-bold rounded-t-lg'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Bảo mật &amp; HITL</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {activeSettingsTab === 'sources' && (
                <div className="space-y-3.5">
                  <div className="p-3 bg-blue-50/70 border border-blue-200 rounded-lg text-xs text-blue-900 leading-relaxed">
                    💡 <strong>Cơ chế Zero-Leakage:</strong> AI chỉ truy cập dữ liệu nội bộ của <strong>Minh Software</strong> được cấp phép dưới đây để trả lời câu hỏi, không sử dụng dữ liệu doanh nghiệp để đào tạo mô hình công cộng.
                  </div>

                  <div className="flex items-center justify-between p-3.5 bg-white border border-slate-200 rounded-lg hover:border-slate-300 transition-colors">
                    <div className="flex items-start space-x-3">
                      <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center shrink-0 mt-0.5">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-900">Hóa đơn điện tử GTGT &amp; Chứng từ OCR</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Đồng bộ 25 hóa đơn mẫu, tự động trích xuất mã số thuế, tiền trước thuế, thuế suất 10%
                        </p>
                      </div>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer shrink-0 ml-3">
                      <input
                        type="checkbox"
                        checked={aiSettings.sourceInvoices}
                        onChange={(e) => onChangeAiSettings({ ...aiSettings, sourceInvoices: e.target.checked })}
                        className="sr-only peer"
                      />
                      <div className="w-9 h-5 bg-slate-200 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
                    </label>
                  </div>

                  <div className="flex items-center justify-between p-3.5 bg-white border border-slate-200 rounded-lg hover:border-slate-300 transition-colors">
                    <div className="flex items-start space-x-3">
                      <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
                        <CreditCard className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-900">Tài khoản ngân hàng &amp; Dòng tiền thu chi</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Số dư khả dụng 142.000.000 đ, lịch sử giao dịch tuần để phân tích burn-rate và quỹ dự phòng
                        </p>
                      </div>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer shrink-0 ml-3">
                      <input
                        type="checkbox"
                        checked={aiSettings.sourceBanking}
                        onChange={(e) => onChangeAiSettings({ ...aiSettings, sourceBanking: e.target.checked })}
                        className="sr-only peer"
                      />
                      <div className="w-9 h-5 bg-slate-200 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
                    </label>
                  </div>

                  <div className="flex items-center justify-between p-3.5 bg-white border border-slate-200 rounded-lg hover:border-slate-300 transition-colors">
                    <div className="flex items-start space-x-3">
                      <div className="w-8 h-8 rounded-lg bg-purple-100 text-purple-700 flex items-center justify-center shrink-0 mt-0.5">
                        <Users className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-900">Danh bạ khách hàng &amp; Hợp đồng công nợ</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          12 đối tác, thông tin thanh toán quá hạn (như Công ty CP ABC nợ 18 triệu) để tự động soạn email đôn đốc
                        </p>
                      </div>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer shrink-0 ml-3">
                      <input
                        type="checkbox"
                        checked={aiSettings.sourceCustomers}
                        onChange={(e) => onChangeAiSettings({ ...aiSettings, sourceCustomers: e.target.checked })}
                        className="sr-only peer"
                      />
                      <div className="w-9 h-5 bg-slate-200 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
                    </label>
                  </div>

                  <div className="flex items-center justify-between p-3.5 bg-white border border-slate-200 rounded-lg hover:border-slate-300 transition-colors">
                    <div className="flex items-start space-x-3">
                      <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0 mt-0.5">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-900">Tờ khai Mẫu 01/GTGT &amp; Lịch nộp thuế eTax</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Dữ liệu tính nháp chỉ tiêu [23], [24], [32], [40] kết nối đồng bộ cổng Thuế điện tử
                        </p>
                      </div>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer shrink-0 ml-3">
                      <input
                        type="checkbox"
                        checked={aiSettings.sourceTaxReports}
                        onChange={(e) => onChangeAiSettings({ ...aiSettings, sourceTaxReports: e.target.checked })}
                        className="sr-only peer"
                      />
                      <div className="w-9 h-5 bg-slate-200 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
                    </label>
                  </div>
                </div>
              )}

              {activeSettingsTab === 'model' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1.5">Mô hình AI vận hành Copilot</label>
                    <select
                      value={aiSettings.selectedModel}
                      onChange={(e) => onChangeAiSettings({ ...aiSettings, selectedModel: e.target.value })}
                      className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-semibold text-slate-800 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    >
                      <option value="gemini-1.5-pro">Gemini 1.5 Pro • Fine-tuned Kế toán &amp; Thuế Việt Nam (Khuyên dùng cho OPC)</option>
                      <option value="gemini-1.5-flash">Gemini 1.5 Flash • Tốc độ siêu tốc (Dành cho truy vấn nhanh)</option>
                      <option value="deepseek-r1">DeepSeek R1 • Chuyên sâu giải trình pháp lý &amp; kiểm toán</option>
                    </select>
                  </div>

                  <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                      <span>Nhiệt độ sáng tạo (Temperature):</span>
                      <span className="font-mono text-blue-600 px-2 py-0.5 bg-blue-50 rounded-md border border-blue-200">
                        {aiSettings.temperature}
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.05"
                      value={aiSettings.temperature}
                      onChange={(e) => onChangeAiSettings({ ...aiSettings, temperature: parseFloat(e.target.value) })}
                      className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                    />
                    <div className="flex justify-between text-[10px] text-slate-400">
                      <span>0.0 (Chính xác cao cho kế toán &amp; thuế)</span>
                      <span>0.5 (Cân bằng)</span>
                      <span>1.0 (Sáng tạo văn phong)</span>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1.5">Chế độ kế toán &amp; Thuế áp dụng</label>
                    <div className="grid grid-cols-2 gap-3">
                      <div
                        onClick={() => onChangeAiSettings({ ...aiSettings, accountingStandard: 'TT133' })}
                        className={`p-3 rounded-lg border text-xs cursor-pointer transition-all ${
                          aiSettings.accountingStandard === 'TT133'
                            ? 'border-blue-600 bg-blue-50/70 text-blue-900 font-bold'
                            : 'border-slate-200 bg-white text-slate-600'
                        }`}
                      >
                        <p className="font-bold">Thông tư 133/2016/TT-BTC</p>
                        <p className="text-[10px] font-normal text-slate-500 mt-0.5">Dành cho Doanh nghiệp nhỏ và vừa (SME / OPC)</p>
                      </div>

                      <div
                        onClick={() => onChangeAiSettings({ ...aiSettings, accountingStandard: 'TT88' })}
                        className={`p-3 rounded-lg border text-xs cursor-pointer transition-all ${
                          aiSettings.accountingStandard === 'TT88'
                            ? 'border-blue-600 bg-blue-50/70 text-blue-900 font-bold'
                            : 'border-slate-200 bg-white text-slate-600'
                        }`}
                      >
                        <p className="font-bold">Thông tư 88/2021/TT-BTC</p>
                        <p className="text-[10px] font-normal text-slate-500 mt-0.5">Dành cho Hộ kinh doanh &amp; Cá nhân kinh doanh</p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeSettingsTab === 'privacy' && (
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between p-3.5 bg-white border border-slate-200 rounded-lg">
                    <div className="flex items-start space-x-3">
                      <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
                        <ShieldCheck className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-900">Cơ chế Human-in-the-loop (Bắt buộc phê duyệt)</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          AI không bao giờ tự ý gửi email nhắc nợ hoặc xuất file XML thuế nếu chưa có nút xác nhận từ Anh Minh
                        </p>
                      </div>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer shrink-0 ml-3">
                      <input
                        type="checkbox"
                        checked={aiSettings.requireHITL}
                        onChange={(e) => onChangeAiSettings({ ...aiSettings, requireHITL: e.target.checked })}
                        className="sr-only peer"
                      />
                      <div className="w-9 h-5 bg-slate-200 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
                    </label>
                  </div>

                  <div className="flex items-center justify-between p-3.5 bg-white border border-slate-200 rounded-lg">
                    <div className="flex items-start space-x-3">
                      <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0 mt-0.5">
                        <Lock className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-900">Ẩn danh thông tin nhạy cảm (PII Masking)</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Tự động che số CCCD, tài khoản cá nhân của chủ doanh nghiệp trước khi chuyển dữ liệu vào Prompt suy luận
                        </p>
                      </div>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer shrink-0 ml-3">
                      <input
                        type="checkbox"
                        checked={aiSettings.anonymizePII}
                        onChange={(e) => onChangeAiSettings({ ...aiSettings, anonymizePII: e.target.checked })}
                        className="sr-only peer"
                      />
                      <div className="w-9 h-5 bg-slate-200 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
                    </label>
                  </div>

                  <div className="flex items-center justify-between p-3.5 bg-white border border-slate-200 rounded-lg">
                    <div className="flex items-start space-x-3">
                      <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center shrink-0 mt-0.5">
                        <Database className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-900">Nhật ký kiểm toán quyết định AI (Audit Trail)</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Lưu trữ dấu vết thời gian thực mọi phép tính toán thuế và đề xuất tài chính phục vụ đối chiếu nội bộ
                        </p>
                      </div>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer shrink-0 ml-3">
                      <input
                        type="checkbox"
                        checked={aiSettings.auditLogging}
                        onChange={(e) => onChangeAiSettings({ ...aiSettings, auditLogging: e.target.checked })}
                        className="sr-only peer"
                      />
                      <div className="w-9 h-5 bg-slate-200 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
                    </label>
                  </div>
                </div>
              )}
            </div>

            {saveSuccessMsg && (
              <div className="mx-6 mb-2 p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 text-xs font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{saveSuccessMsg}</span>
              </div>
            )}

            <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={onResetAiSettings}
                className="flex items-center space-x-1.5 text-slate-500 hover:text-slate-800 font-medium cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Khôi phục mặc định</span>
              </button>

              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={onCloseSettingsModal}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                >
                  Hủy bỏ
                </button>
                <button
                  type="button"
                  onClick={onSaveAiSettings}
                  className="px-5 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs transition-colors cursor-pointer"
                >
                  Lưu cấu hình AI
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showEmailModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-lg shadow-2xl border border-slate-200 w-full max-w-xl overflow-hidden animate-fade-in">
            <div className="px-6 py-4 bg-gradient-to-r from-blue-50 to-indigo-50 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <span className="text-xl">✉️</span>
                <h3 className="text-base font-bold text-slate-900">Chi tiết thư nhắc nợ đối tác</h3>
              </div>
              <button
                onClick={onCloseEmailModal}
                className="text-slate-400 hover:text-slate-600 text-xl font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-4 bg-slate-50 p-3 rounded-lg border border-slate-200">
                <div>
                  <span className="text-slate-500 font-semibold">Người nhận (To):</span>
                  <div className="font-bold text-slate-800">ketoan@abc.com</div>
                </div>
                <div>
                  <span className="text-slate-500 font-semibold">Đồng gửi (CC):</span>
                  <div className="font-bold text-slate-800">giamdoc@abc.com; minh@minhsoftware.vn</div>
                </div>
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">Tiêu đề thư:</label>
                <input
                  type="text"
                  defaultValue="[Minh Software] Nhắc thanh toán công nợ quá hạn hợp đồng HĐ-02"
                  className="w-full p-2 bg-white border border-slate-300 rounded-lg text-slate-800 font-medium"
                />
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">Nội dung thư điện tử:</label>
                <textarea
                  rows={6}
                  defaultValue={`Kính gửi Ban Giám đốc & Phòng Kế toán Công ty Cổ phần ABC,\n\nMinh Software xin gửi lời chào trân trọng và lời chúc sức khỏe đến Quý công ty.\n\nTheo điều khoản Hợp đồng HĐ-02 về dịch vụ Tư vấn & Triển khai hệ thống, đợt thanh toán số 2 với số tiền 18.000.000 đ (Mười tám triệu đồng chẵn) đã đến hạn vào ngày 15/10/2026 (hiện đã quá hạn 30 ngày).\n\nKính đề nghị Quý công ty thu xếp hoàn tất thanh toán trước ngày 20/11/2026.`}
                  className="w-full p-3 bg-white border border-slate-300 rounded-lg text-slate-800 leading-relaxed font-sans"
                />
              </div>

              <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-[11px] text-blue-800 flex items-center space-x-2">
                <span>🛡️</span>
                <span><strong>Cơ chế Human-in-the-loop:</strong> Trợ lý AI chỉ soạn thảo và đề xuất, quyết định phát hành văn bản hoàn toàn do Anh Minh phê duyệt.</span>
              </div>
            </div>

            <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex justify-end space-x-2">
              <button
                type="button"
                onClick={onCloseEmailModal}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
              >
                Đóng
              </button>
              <button
                type="button"
                onClick={onConfirmSendEmail}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs transition-colors cursor-pointer"
              >
                Xác nhận &amp; Gửi thư
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
