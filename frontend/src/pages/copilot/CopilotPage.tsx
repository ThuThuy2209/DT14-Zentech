// src/pages/copilot/CopilotPage.tsx
import React, { useState, useRef, useEffect } from 'react';
import { getCompany } from '../../services/authService';
import { getContracts } from '../../services/contractService';
import { getBankAccounts, getExpenseStatistics } from '../../services/financeService';
import { getPurchaseInvoices } from '../../services/invoiceService';
import { getReceivables, getReceivableSummary } from '../../services/receivableService';
import { formatVND } from '../../utils/format';
import { confirmAction, notifySuccess } from '../../utils/notify';
import type {
  AiCopilotSettings,
  CopilotLiveSnapshot,
  CopilotMessage,
  CopilotSettingsTab,
  HistorySession,
} from './copilot.types';
import { CopilotContent } from '../../components/web/copilot/CopilotContent';

interface CopilotPageProps {
  onNavigate?: (tab: string) => void;
}

const EMPTY_SNAPSHOT: CopilotLiveSnapshot = {
  companyName: 'Doanh nghiệp OPC',
  representativeName: 'Anh Minh',
  totalBankBalance: 0,
  totalRevenue: 0,
  totalExpenses: 0,
  totalOverdueDebt: 0,
  overdueCount: 0,
  needsReviewInvoicesCount: 0,
  totalContractsCount: 0,
  topOverdueCustomer: '',
  topOverdueCode: '',
  topOverdueEmail: '',
  topOverdueAmount: 0,
  topOverdueDays: 0,
};

const DEFAULT_AI_SETTINGS: AiCopilotSettings = {
  sourceInvoices: true,
  sourceBanking: true,
  sourceCustomers: true,
  sourceTaxReports: true,
  selectedModel: 'gemini-1.5-pro',
  temperature: 0.2,
  accountingStandard: 'TT133',
  maxTokens: 2048,
  anonymizePII: true,
  requireHITL: true,
  auditLogging: true,
};

const DEFAULT_MESSAGES: CopilotMessage[] = [
  { id: 'm1', sender: 'user', time: '09:15', text: 'Tóm tắt tình hình tài chính tuần này và kiểm tra công nợ giúp tôi.' },
  { id: 'm2', sender: 'ai', time: '09:16', type: 'finance_summary' },
  { id: 'm3', sender: 'user', time: '09:18', text: 'Thuế GTGT quý 4 này ước tính phải nộp bao nhiêu?' },
  { id: 'm4', sender: 'ai', time: '09:19', type: 'tax_estimate' },
];

const INITIAL_HISTORY: HistorySession[] = [
  {
    id: 'h1',
    title: 'Tóm tắt tình hình tài chính & kiểm tra công nợ hiện tại',
    date: 'Phiên mặc định',
    category: 'Tài chính',
    badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    messageCount: 4,
    preview: 'Tổng hợp số dư ngân hàng, doanh thu hợp đồng, công nợ và nghĩa vụ thuế...',
    messages: DEFAULT_MESSAGES,
  },
];

const QUICK_PROMPTS = [
  { label: 'Báo cáo dòng tiền tháng này', icon: '📊' },
  { label: 'Lọc các hóa đơn chưa có mã CQT', icon: '⚡' },
  { label: 'Kiểm tra rủi ro mã số thuế đối tác', icon: '🛡️' },
  { label: 'Top chi phí tuần', icon: '💰' },
];

export const CopilotPage: React.FC<CopilotPageProps> = ({ onNavigate }) => {
  const [inputValue, setInputValue] = useState('');
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [emailStatus, setEmailStatus] = useState<'draft' | 'sent'>('draft');
  const chatBottomRef = useRef<HTMLDivElement>(null);

  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [historySearch, setHistorySearch] = useState('');
  const [activeSettingsTab, setActiveSettingsTab] = useState<CopilotSettingsTab>('sources');
  const [saveSuccessMsg, setSaveSuccessMsg] = useState('');

  const [aiSettings, setAiSettings] = useState<AiCopilotSettings>(DEFAULT_AI_SETTINGS);
  const [messages, setMessages] = useState<CopilotMessage[]>(DEFAULT_MESSAGES);
  const [chatHistory, setChatHistory] = useState<HistorySession[]>(INITIAL_HISTORY);
  const [snapshot, setSnapshot] = useState<CopilotLiveSnapshot>(EMPTY_SNAPSHOT);

  useEffect(() => {
    const year = new Date().getFullYear();
    void Promise.allSettled([
      getCompany(),
      getBankAccounts(),
      getExpenseStatistics(year),
      getReceivableSummary(),
      getReceivables({ page: 1, limit: 20 }),
      getPurchaseInvoices({ tab: 'NEEDS_REVIEW', page: 1, limit: 1 }),
      getContracts({ page: 1, limit: 50 }),
    ]).then(
      ([compRes, bankRes, expRes, recSumRes, recListRes, invRes, ctrRes]) => {
        const next: CopilotLiveSnapshot = { ...EMPTY_SNAPSHOT };

        if (compRes.status === 'fulfilled' && compRes.value.success && compRes.value.data) {
          next.companyName = compRes.value.data.companyName || next.companyName;
          next.representativeName = compRes.value.data.representative || next.representativeName;
        }
        if (bankRes.status === 'fulfilled' && bankRes.value.success && bankRes.value.data) {
          next.totalBankBalance = (bankRes.value.data.items || []).reduce(
            (sum, acc) => sum + (Number(acc.currentBalance) || 0),
            0
          );
        }
        if (expRes.status === 'fulfilled' && expRes.value.success && expRes.value.data) {
          next.totalExpenses = Number(expRes.value.data.totalAmount) || 0;
        }
        if (recSumRes.status === 'fulfilled' && recSumRes.value.success && recSumRes.value.data) {
          next.totalOverdueDebt = Number(
            recSumRes.value.data.totalOverdue || recSumRes.value.data.totalOutstanding || 0
          );
          next.overdueCount = recSumRes.value.data.counts?.overdueCount ?? 0;
        }
        if (recListRes.status === 'fulfilled' && recListRes.value.success && recListRes.value.data) {
          const overdue = (recListRes.value.data.items || []).find(
            (r) => r.agingStatus === 'OVERDUE' || (r.overdueDays ?? 0) > 0
          );
          if (overdue) {
            next.topOverdueCustomer = overdue.customer?.customerName || '';
            next.topOverdueCode = overdue.contract?.contractCode || overdue.invoiceNumber;
            next.topOverdueEmail = overdue.customer?.email || '';
            next.topOverdueAmount = Number(overdue.outstandingAmount) || 0;
            next.topOverdueDays = overdue.overdueDays || 0;
          }
        }
        if (invRes.status === 'fulfilled' && invRes.value.success && invRes.value.data) {
          next.needsReviewInvoicesCount = invRes.value.data.total ?? 0;
        }
        if (ctrRes.status === 'fulfilled' && ctrRes.value.success && ctrRes.value.data) {
          const items = ctrRes.value.data.items || [];
          next.totalContractsCount = ctrRes.value.data.total ?? items.length;
          next.totalRevenue = items.reduce((s, c) => s + (Number(c.contractValue) || 0), 0);
        }

        setSnapshot(next);
      }
    );
  }, []);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = (textToSend?: string) => {
    const text = textToSend || inputValue.trim();
    if (!text) return;

    const currentTime = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    const userMessage: CopilotMessage = {
      id: Date.now().toString(),
      sender: 'user',
      time: currentTime,
      text,
    };

    setMessages((prev) => [...prev, userMessage]);
    if (!textToSend) setInputValue('');

    setTimeout(() => {
      let aiResponse: CopilotMessage;
      const lower = text.toLowerCase();
      const replyTime = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });

      if (lower.includes('dòng tiền') || lower.includes('chi phí')) {
        aiResponse = {
          id: (Date.now() + 1).toString(),
          sender: 'ai',
          time: replyTime,
          text: `Dạ ${snapshot.representativeName}, số dư ngân hàng khả dụng hiện tại của ${snapshot.companyName} là ${formatVND(snapshot.totalBankBalance)}. Tổng chi phí ghi nhận trong năm là ${formatVND(snapshot.totalExpenses)} và tổng doanh thu hợp đồng đạt ${formatVND(snapshot.totalRevenue)}.`,
        };
      } else if (lower.includes('mã cqt') || lower.includes('hóa đơn')) {
        aiResponse = {
          id: (Date.now() + 1).toString(),
          sender: 'ai',
          time: replyTime,
          text:
            snapshot.needsReviewInvoicesCount > 0
              ? `Hệ thống ghi nhận ${snapshot.needsReviewInvoicesCount} hóa đơn mua vào đang cần kiểm tra/duyệt (trùng số hoặc lệch MST). Anh có thể mở mục Hóa đơn & Chứng từ để xử lý ngay.`
              : 'Tất cả hóa đơn đầu vào hiện đã hợp lệ và không có chứng từ chờ duyệt.',
        };
      } else if (lower.includes('công nợ') || lower.includes('đối tác')) {
        aiResponse = {
          id: (Date.now() + 1).toString(),
          sender: 'ai',
          time: replyTime,
          text:
            snapshot.overdueCount > 0
              ? `Hiện có ${snapshot.overdueCount} khoản công nợ quá hạn với tổng giá trị ${formatVND(snapshot.totalOverdueDebt)}. Anh có thể duyệt gửi email nhắc nợ trong mục Công nợ & Nhắc nợ.`
              : 'Hiện không có khoản công nợ quá hạn nào cần xử lý.',
        };
      } else {
        aiResponse = {
          id: (Date.now() + 1).toString(),
          sender: 'ai',
          time: replyTime,
          text: `Đã ghi nhận yêu cầu: "${text}". Dữ liệu thực tế của ${snapshot.companyName} (${snapshot.totalContractsCount} hợp đồng, số dư ${formatVND(snapshot.totalBankBalance)}) đã được tổng hợp theo Thông tư 133.`,
        };
      }
      setMessages((prev) => [...prev, aiResponse]);
    }, 500);
  };

  const handleClearChat = async () => {
    const ok = await confirmAction({
      title: 'Xóa lịch sử đoạn chat?',
      text: 'Bạn có chắc muốn xóa lịch sử đoạn chat phiên làm việc hiện tại?',
      confirmText: 'Xóa lịch sử',
      isDanger: true,
    });
    if (ok) {
      setMessages([]);
      void notifySuccess('Đã xóa lịch sử đoạn chat hiện tại!');
    }
  };

  const handleLoadSession = (session: HistorySession) => {
    setMessages(session.messages);
    setShowHistoryModal(false);
  };

  const handleStartNewChat = () => {
    setMessages([
      {
        id: 'new-welcome',
        sender: 'ai',
        time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
        text: 'Chào anh Minh! Em là Trợ lý AI OPC SmartOffice. Phiên làm việc mới đã sẵn sàng, anh muốn em hỗ trợ đối soát sổ sách, dòng tiền hay rà soát thuế?',
      },
    ]);
    setShowHistoryModal(false);
  };

  const handleDeleteHistorySession = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setChatHistory((prev) => prev.filter((item) => item.id !== id));
  };

  const handleSaveSettings = () => {
    setSaveSuccessMsg('Đã lưu cấu hình AI Copilot thành công!');
    void notifySuccess('Đã lưu cấu hình AI Copilot thành công!');
    setTimeout(() => {
      setSaveSuccessMsg('');
      setShowSettingsModal(false);
    }, 1200);
  };

  const filteredHistory = chatHistory.filter(
    (item) =>
      item.title.toLowerCase().includes(historySearch.toLowerCase()) ||
      item.category.toLowerCase().includes(historySearch.toLowerCase())
  );

  return (
    <CopilotContent
      onNavigate={onNavigate}
      snapshot={snapshot}
      messages={messages}
      inputValue={inputValue}
      onChangeInputValue={setInputValue}
      onSendMessage={handleSendMessage}
      onClearChat={handleClearChat}
      chatBottomRef={chatBottomRef}
      quickPrompts={QUICK_PROMPTS}
      emailStatus={emailStatus}
      onSendEmailNow={() => {
        setEmailStatus('sent');
        void notifySuccess(
          `Đã gửi email nhắc nợ thành công${snapshot.topOverdueEmail ? ` tới ${snapshot.topOverdueEmail}` : ''}!`
        );
      }}
      onOpenEmailModal={() => setShowEmailModal(true)}
      historyCount={chatHistory.length}
      onOpenHistoryModal={() => setShowHistoryModal(true)}
      onOpenSettingsModal={() => setShowSettingsModal(true)}
      modalProps={{
        companyName: snapshot.companyName,
        totalBankBalance: snapshot.totalBankBalance,
        showHistoryModal,
        onCloseHistoryModal: () => setShowHistoryModal(false),
        historySearch,
        onChangeHistorySearch: setHistorySearch,
        filteredHistory,
        totalHistoryCount: chatHistory.length,
        onStartNewChat: handleStartNewChat,
        onLoadSession: handleLoadSession,
        onDeleteHistorySession: handleDeleteHistorySession,
        onClearAllHistory: async () => {
          const ok = await confirmAction({
            title: 'Xóa toàn bộ lịch sử?',
            text: 'Bạn có chắc muốn xóa toàn bộ lịch sử câu hỏi đã lưu?',
            confirmText: 'Xóa tất cả',
            isDanger: true,
          });
          if (ok) {
            setChatHistory([]);
            void notifySuccess('Đã xóa toàn bộ lịch sử câu hỏi!');
          }
        },
        showSettingsModal,
        onCloseSettingsModal: () => setShowSettingsModal(false),
        activeSettingsTab,
        onChangeSettingsTab: setActiveSettingsTab,
        aiSettings,
        onChangeAiSettings: setAiSettings,
        onResetAiSettings: () => setAiSettings(DEFAULT_AI_SETTINGS),
        onSaveAiSettings: handleSaveSettings,
        saveSuccessMsg,
        showEmailModal,
        onCloseEmailModal: () => setShowEmailModal(false),
        onConfirmSendEmail: () => {
          setShowEmailModal(false);
          setEmailStatus('sent');
          void notifySuccess('Đã cập nhật lời văn và gửi email nhắc nợ thành công!');
        },
      }}
    />
  );
};
