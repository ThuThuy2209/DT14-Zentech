// src/pages/copilot/CopilotPage.tsx
import React, { useState, useRef, useEffect } from 'react';
import { getCompany } from '../../services/authService';
import { getContracts } from '../../services/contractService';
import { getBankAccounts, getExpenseStatistics } from '../../services/financeService';
import { getPurchaseInvoices } from '../../services/invoiceService';
import { getReceivables, getReceivableSummary } from '../../services/receivableService';
import { previewTaxDeclaration } from '../../services/taxService';
import { getQuarter } from '../../utils/dateVn';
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

const NOW = new Date();
const CURRENT_YEAR = NOW.getFullYear();
const CURRENT_QUARTER = getQuarter(NOW.getMonth() + 1);
const CURRENT_PERIOD_LABEL = `Quý ${CURRENT_QUARTER}/${CURRENT_YEAR}`;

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
  taxPeriodName: CURRENT_PERIOD_LABEL,
  taxableRevenue: 0,
  outputVat: 0,
  inputVat: 0,
  vatPayable: 0,
  vatCarriedForward: 0,
  validInputInvoicesCount: 0,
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
  { id: 'm1', sender: 'user', time: '09:15', text: 'Tóm tắt tình hình tài chính hiện tại và kiểm tra công nợ giúp tôi.' },
  { id: 'm2', sender: 'ai', time: '09:16', type: 'finance_summary' },
  { id: 'm3', sender: 'user', time: '09:18', text: `Thuế GTGT ${CURRENT_PERIOD_LABEL} này ước tính phải nộp bao nhiêu?` },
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
  { label: 'Báo cáo dòng tiền tháng này' },
  { label: 'Lọc các hóa đơn cần kiểm tra' },
  { label: 'Kiểm tra công nợ đối tác quá hạn' },
  { label: 'Tổng hợp chi phí trong năm' },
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

  const [aiSettings, setAiSettings] = useState<AiCopilotSettings>(DEFAULT_AI_SETTINGS);
  const [messages, setMessages] = useState<CopilotMessage[]>(DEFAULT_MESSAGES);
  const [chatHistory, setChatHistory] = useState<HistorySession[]>(INITIAL_HISTORY);
  const [snapshot, setSnapshot] = useState<CopilotLiveSnapshot>(EMPTY_SNAPSHOT);
  const [isLoadingSnapshot, setIsLoadingSnapshot] = useState<boolean>(true);

  useEffect(() => {
    setIsLoadingSnapshot(true);
    void Promise.allSettled([
      getCompany(),
      getBankAccounts(),
      getExpenseStatistics(CURRENT_YEAR),
      getReceivableSummary(),
      getReceivables({ page: 1, limit: 20 }),
      getPurchaseInvoices({ tab: 'NEEDS_REVIEW', page: 1, limit: 1 }),
      getContracts({ page: 1, limit: 50 }),
      previewTaxDeclaration({
        periodType: 'QUARTER',
        periodValue: CURRENT_QUARTER,
        year: CURRENT_YEAR,
      }),
    ])
      .then(([compRes, bankRes, expRes, recSumRes, recListRes, invRes, ctrRes, taxRes]) => {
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
        if (taxRes.status === 'fulfilled' && taxRes.value.success && taxRes.value.data) {
          const calc = taxRes.value.data;
          next.taxPeriodName = calc.periodName || CURRENT_PERIOD_LABEL;
          next.taxableRevenue = Number(calc.indicators?.item34_totalRevenue) || 0;
          next.outputVat = Number(calc.indicators?.item35_totalOutputTax) || 0;
          next.inputVat = Number(calc.indicators?.item25_deductibleInputTax) || 0;
          next.vatPayable = Number(calc.indicators?.item40_taxPayable) || 0;
          next.vatCarriedForward = Number(calc.indicators?.item43_taxCarriedForward) || 0;
          next.validInputInvoicesCount = calc.inputInvoicesSummary?.validInvoicesCount ?? 0;
        }

        setSnapshot(next);
      })
      .finally(() => {
        setIsLoadingSnapshot(false);
      });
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
      } else if (lower.includes('thuế') || lower.includes('gtgt')) {
        aiResponse = {
          id: (Date.now() + 1).toString(),
          sender: 'ai',
          time: replyTime,
          text: `Kỳ ${snapshot.taxPeriodName}: Doanh thu bán ra ${formatVND(snapshot.taxableRevenue)}, thuế GTGT đầu ra ${formatVND(snapshot.outputVat)}, thuế GTGT đầu vào khấu trừ ${formatVND(snapshot.inputVat)}. Số thuế GTGT phải nộp tạm tính: ${formatVND(snapshot.vatPayable)} (chuyển kỳ sau: ${formatVND(snapshot.vatCarriedForward)}).`,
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
    }, 450);
  };

  const handleCopyMessage = (text?: string) => {
    const content = text?.trim() || `Tóm tắt tài chính ${snapshot.companyName}: Số dư ${formatVND(snapshot.totalBankBalance)}, công nợ quá hạn ${formatVND(snapshot.totalOverdueDebt)}.`;
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(content).then(() => {
        void notifySuccess('Đã sao chép nội dung vào khay nhớ tạm!');
      });
    } else {
      void notifySuccess('Đã sao chép nội dung!');
    }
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
        text: `Chào ${snapshot.representativeName}! Em là Trợ lý OPC SmartOffice. Phiên làm việc mới đã sẵn sàng, anh muốn em hỗ trợ đối soát sổ sách, dòng tiền hay rà soát thuế?`,
      },
    ]);
    setShowHistoryModal(false);
  };

  const handleDeleteHistorySession = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const ok = await confirmAction({
      title: 'Xóa phiên hội thoại này?',
      text: 'Phiên hội thoại sẽ bị xóa khỏi danh sách lịch sử hiện tại.',
      confirmText: 'Xóa phiên',
      isDanger: true,
    });
    if (!ok) return;
    setChatHistory((prev) => prev.filter((item) => item.id !== id));
    void notifySuccess('Đã xóa phiên hội thoại!');
  };

  const handleSaveSettings = () => {
    void notifySuccess('Đã lưu cấu hình trợ lý thành công!');
    setShowSettingsModal(false);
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
      isLoadingSnapshot={isLoadingSnapshot}
      sessionLabel={`Hôm nay • Phiên làm việc ${CURRENT_PERIOD_LABEL}`}
      messages={messages}
      inputValue={inputValue}
      onChangeInputValue={setInputValue}
      onSendMessage={handleSendMessage}
      onCopyMessage={handleCopyMessage}
      onClearChat={() => void handleClearChat()}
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
        snapshot,
        showHistoryModal,
        onCloseHistoryModal: () => setShowHistoryModal(false),
        historySearch,
        onChangeHistorySearch: setHistorySearch,
        filteredHistory,
        totalHistoryCount: chatHistory.length,
        onStartNewChat: handleStartNewChat,
        onLoadSession: handleLoadSession,
        onDeleteHistorySession: (id, e) => void handleDeleteHistorySession(id, e),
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
        onResetAiSettings: () => {
          setAiSettings(DEFAULT_AI_SETTINGS);
          void notifySuccess('Đã khôi phục cấu hình mặc định!');
        },
        onSaveAiSettings: handleSaveSettings,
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
