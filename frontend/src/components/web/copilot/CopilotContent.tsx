// src/components/web/copilot/CopilotContent.tsx
import React from 'react';
import { Sparkles, History, Settings, Trash2, Lock } from 'lucide-react';
import type {
  AiCopilotSettings,
  CopilotMessage,
  CopilotSettingsTab,
  HistorySession,
} from '../../../pages/copilot/copilot.types';
import { CopilotModals } from './CopilotModals';
import './CopilotContent.css';

interface CopilotContentProps {
  onNavigate?: (tab: string) => void;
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
    <div className="flex flex-col h-[calc(100vh-80px)] bg-slate-50 text-slate-800">
      <div className="bg-white border-b border-slate-200 px-6 py-3.5 flex items-center justify-between shadow-xs shrink-0">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-lg bg-gradient-to-tr from-blue-600 via-indigo-600 to-violet-500 flex items-center justify-center text-white shadow-md shadow-indigo-100">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h2 className="text-base font-bold text-slate-900 tracking-tight">Trợ lý AI OPC SmartOffice (OPC Copilot)</h2>
              <span className="text-[10px] font-semibold bg-violet-100 text-violet-700 px-2 py-0.5 rounded-md border border-violet-200 uppercase tracking-wider">
                v2.4 PRO
              </span>
            </div>
            <div className="flex items-center space-x-2 text-xs text-slate-500 mt-0.5">
              <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              <span className="text-emerald-600 font-medium">Trực tuyến &amp; Kết nối dữ liệu sổ sách thời gian thực</span>
              <span>•</span>
              <span>Đồng bộ 3 phút trước</span>
            </div>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <button
            type="button"
            onClick={onOpenHistoryModal}
            className="flex items-center space-x-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer border border-slate-200"
          >
            <History className="w-4 h-4 text-slate-500" />
            <span>Lịch sử câu hỏi</span>
            <span className="ml-1 px-1.5 py-0.2 bg-slate-200 text-slate-600 text-[10px] rounded-md font-bold">
              {historyCount}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenSettingsModal}
            className="flex items-center space-x-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer border border-slate-200"
          >
            <Settings className="w-4 h-4 text-slate-500" />
            <span>Cài đặt dữ liệu AI</span>
          </button>

          <button
            type="button"
            onClick={onClearChat}
            className="flex items-center space-x-1.5 px-3 py-1.5 text-xs font-medium text-rose-600 bg-rose-50 hover:bg-rose-100 rounded-lg transition-colors border border-rose-200 cursor-pointer"
          >
            <Trash2 className="w-4 h-4 text-rose-500" />
            <span>Xóa đoạn chat</span>
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
        <div className="flex items-center justify-center">
          <span className="bg-slate-200/80 text-slate-600 text-[11px] font-bold px-3 py-1 rounded-md uppercase tracking-wider">
            Hôm nay • Phiên làm việc tài khóa Q4
          </span>
        </div>

        {messages.map((msg) => {
          if (msg.sender === 'user') {
            return (
              <div key={msg.id} className="flex justify-end items-end space-x-2">
                <div className="flex flex-col items-end max-w-xl">
                  <div className="bg-blue-600 text-white px-4 py-2.5 rounded-lg rounded-tr-none shadow-xs text-sm font-medium leading-relaxed">
                    {msg.text}
                  </div>
                  <div className="flex items-center space-x-1 text-[11px] text-slate-400 mt-1 mr-1">
                    <span>{msg.time}</span>
                    <span className="text-blue-500 font-bold">✓✓</span>
                  </div>
                </div>
                <div className="w-8 h-8 rounded-full bg-blue-100 border border-blue-300 flex items-center justify-center shrink-0 text-xs font-bold text-blue-700">
                  AM
                </div>
              </div>
            );
          }

          return (
            <div key={msg.id} className="flex items-start space-x-3 max-w-3xl">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white shrink-0 shadow-xs mt-0.5">
                <Sparkles className="w-4 h-4" />
              </div>

              <div className="flex-1 space-y-3">
                {msg.type === 'finance_summary' && (
                  <div className="space-y-3">
                    <p className="text-sm text-slate-800">
                      Dạ, chào anh Minh. Báo cáo tình hình tài chính tuần này của <strong className="text-blue-700">Minh Software</strong> như sau:
                    </p>

                    <div className="bg-emerald-50/70 border border-emerald-200 rounded-lg p-3.5 flex items-start space-x-3">
                      <div className="w-8 h-8 rounded-lg bg-emerald-500 text-white flex items-center justify-center shrink-0 text-sm">🏛️</div>
                      <div>
                        <div className="text-sm font-bold text-emerald-950">
                          Dòng tiền khả dụng: <span className="text-emerald-700 text-base">142.000.000 đ</span>
                        </div>
                        <p className="text-xs text-emerald-800 mt-0.5">
                          Trạng thái an toàn, đủ chi trả vận hành trong 4 tháng tới (Burn rate ~35tr/tháng).
                        </p>
                      </div>
                    </div>

                    <div className="bg-blue-50/70 border border-blue-200 rounded-lg p-3.5 flex items-start space-x-3">
                      <div className="w-8 h-8 rounded-lg bg-blue-500 text-white flex items-center justify-center shrink-0 text-sm">📈</div>
                      <div>
                        <div className="text-sm font-bold text-blue-950">
                          Doanh thu ghi nhận tuần: <span className="text-blue-700 text-base">25.000.000 đ</span>
                        </div>
                        <p className="text-xs text-blue-800 mt-0.5">
                          Ghi nhận từ 2 hợp đồng phát triển phần mềm vừa hoàn tất sprint nghiệm thu.
                        </p>
                      </div>
                    </div>

                    <div className="bg-rose-50/70 border border-rose-200 rounded-lg p-3.5 flex items-start space-x-3">
                      <div className="w-8 h-8 rounded-lg bg-rose-500 text-white flex items-center justify-center shrink-0 text-sm">⚠️</div>
                      <div>
                        <div className="text-sm font-bold text-rose-950">
                          Cảnh báo nợ quá hạn: <span className="text-rose-700">Công ty CP ABC</span>
                        </div>
                        <p className="text-xs text-rose-800 mt-0.5">
                          Còn nợ <strong className="text-rose-900 font-bold">18.000.000 đ</strong> đã quá hạn <strong>30 ngày</strong> (Hợp đồng HĐ-02).
                        </p>
                      </div>
                    </div>

                    <p className="text-sm text-slate-800 pt-1">
                      Em đã tự động soạn sẵn bản nháp email nhắc nợ lịch sự nhưng kiên quyết theo quy định, anh xem và duyệt nhé:
                    </p>

                    <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-xs space-y-3">
                      <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                        <div className="flex items-center space-x-2">
                          <span className="text-blue-600">✉️</span>
                          <span className="text-xs font-bold text-slate-900">Bản nháp Email nhắc nợ HĐ-02 gửi ketoan@abc.com</span>
                        </div>
                        <span className="text-[10px] font-bold bg-violet-100 text-violet-700 px-2 py-0.5 rounded-md">AI Draft</span>
                      </div>
                      <div className="text-[11px] text-slate-500">Mẫu: Đối soát công nợ chuẩn thông lệ doanh nghiệp</div>
                      <div className="bg-slate-50 border border-slate-100 rounded-lg p-3 text-xs text-slate-700 italic leading-relaxed">
                        &quot;Kính gửi Ban Kế toán Công ty CP ABC, Minh Software xin gửi thông báo đối soát công nợ kỳ hạn tháng 10/2026 với số tiền <strong>18.000.000 đ</strong> đã đến hạn theo điều khoản Mục 4.2 HĐ-02. Kính đề nghị Quý công ty thu xếp thanh toán trước ngày 20/11 để tránh gián đoạn dịch vụ...&quot;
                      </div>

                      <div className="flex items-center justify-end space-x-2 pt-1">
                        <button
                          type="button"
                          onClick={onOpenEmailModal}
                          className="flex items-center space-x-1 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors border border-slate-200 cursor-pointer"
                        >
                          <span>Xem &amp; Chỉnh sửa lời văn</span>
                        </button>

                        <button
                          type="button"
                          onClick={onSendEmailNow}
                          className={`flex items-center space-x-1 px-3.5 py-1.5 text-xs font-semibold text-white rounded-lg shadow-xs transition-colors cursor-pointer ${
                            emailStatus === 'sent' ? 'bg-emerald-600' : 'bg-blue-600 hover:bg-blue-700'
                          }`}
                        >
                          <span>{emailStatus === 'sent' ? '✓ Đã phê duyệt & Gửi' : 'Phê duyệt & Gửi ngay'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {msg.type === 'tax_estimate' && (
                  <div className="space-y-3">
                    <p className="text-sm text-slate-800">
                      Dạ, dựa trên <strong className="text-blue-700">23 hóa đơn hợp lệ</strong> đã duyệt và doanh thu bán ra thực tế trong quý:
                    </p>

                    <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-xs space-y-3.5">
                      <div className="grid grid-cols-2 gap-4">
                        <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
                          <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Doanh thu chịu thuế bán ra</div>
                          <div className="text-base font-bold text-slate-900 mt-1">120.000.000 đ</div>
                          <div className="flex items-center justify-between text-xs text-slate-500 mt-1 pt-1 border-t border-slate-200/60">
                            <span>Thuế GTGT đầu ra (10%):</span>
                            <span className="font-semibold text-blue-600">12.000.000 đ</span>
                          </div>
                        </div>

                        <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
                          <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Thuế GTGT đầu vào hợp lệ</div>
                          <div className="text-base font-bold text-emerald-700 mt-1">8.500.000 đ</div>
                          <div className="flex items-center justify-between text-xs text-slate-500 mt-1 pt-1 border-t border-slate-200/60">
                            <span>Khấu trừ từ:</span>
                            <span className="font-semibold text-slate-700">23 hóa đơn mua vào</span>
                          </div>
                        </div>
                      </div>

                      <div className="bg-blue-50/80 border border-blue-200 rounded-lg p-3.5 flex items-center justify-between">
                        <div className="flex items-center space-x-2 text-sm font-bold text-slate-900">
                          <span className="text-blue-600 text-base">📑</span>
                          <span>Số tiền thuế GTGT tạm tính Quý 4 cần nộp:</span>
                        </div>
                        <div className="text-xl font-black text-blue-700 tracking-tight">3.500.000 đ</div>
                      </div>

                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() => onNavigate?.('tax-calendar')}
                          className="w-full flex items-center justify-center space-x-2 py-2 px-3 text-xs font-semibold text-blue-700 bg-blue-50/60 hover:bg-blue-100/80 border border-blue-200 rounded-lg transition-colors cursor-pointer"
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
                  <div className="bg-white border border-slate-200 rounded-lg rounded-tl-none p-3.5 shadow-xs text-sm text-slate-800 leading-relaxed">
                    {msg.text}
                  </div>
                )}

                <div className="flex items-center space-x-3 text-[11px] text-slate-400 pl-1">
                  <span>{msg.time}</span>
                  <button type="button" className="hover:text-slate-600 cursor-pointer" title="Sao chép">📋</button>
                  <button type="button" className="hover:text-slate-600 cursor-pointer" title="Hữu ích">👍</button>
                  <button type="button" className="hover:text-slate-600 cursor-pointer" title="Chưa hài lòng">👎</button>
                </div>
              </div>
            </div>
          );
        })}
        <div ref={chatBottomRef} />
      </div>

      <div className="bg-white border-t border-slate-200 px-6 py-3 space-y-3 shrink-0">
        <div className="flex items-center space-x-2 overflow-x-auto pb-1 text-xs text-slate-600 scrollbar-none">
          <span className="text-slate-400 font-medium whitespace-nowrap text-[11px]">Gợi ý nhanh:</span>
          {quickPrompts.map((p, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => onSendMessage(p.label)}
              className="flex items-center space-x-1.5 px-3 py-1 bg-slate-50 hover:bg-blue-50 hover:text-blue-700 border border-slate-200 hover:border-blue-300 rounded-md text-slate-700 text-xs whitespace-nowrap transition-all shadow-2xs cursor-pointer"
            >
              <span>{p.icon}</span>
              <span>{p.label}</span>
            </button>
          ))}
        </div>

        <div className="relative flex items-center bg-slate-50 border border-slate-300 rounded-lg focus-within:ring-2 focus-within:ring-blue-500 focus-within:border-transparent px-3 py-2 shadow-inner">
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
            className="flex-1 bg-transparent border-none focus:outline-hidden px-3 text-sm text-slate-800 placeholder-slate-400"
          />

          <button
            type="button"
            onClick={() => onSendMessage()}
            className="ml-2 w-8 h-8 rounded-lg bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center transition-colors shadow-xs disabled:opacity-40 cursor-pointer"
            disabled={!inputValue.trim()}
          >
            <Sparkles className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center justify-between text-[11px] text-slate-400 px-1">
          <span>Nhấn Enter để gửi tin nhắn cho AI Copilot</span>
          <span className="flex items-center space-x-1">
            <Lock className="w-3 h-3 text-emerald-600" />
            <span className="text-emerald-700 font-medium">Dữ liệu tài chính mã hóa bảo mật chuẩn OPC SmartOffice</span>
          </span>
        </div>
      </div>

      <CopilotModals {...modalProps} />
    </div>
  );
};
