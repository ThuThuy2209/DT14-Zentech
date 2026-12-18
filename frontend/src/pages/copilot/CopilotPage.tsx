// src/pages/copilot/CopilotPage.tsx
import React, { useState, useRef, useEffect } from 'react';
import {
  chatWithAiAssistant,
  clearAiChatHistory,
  deleteAiInteraction,
  getAiInteractions,
  type ChatHistoryItem,
} from '../../services/aiAssistantService';
import {
  buildSessionListWithRemote,
  clearStoredChatSessions,
  formatChatTimeShort,
  INTERACTION_META_MAP,
  loadStoredChatSessions,
  saveStoredChatSessions,
} from '../../utils/chatSessionUtils';
import { getCompany } from '../../services/authService';
import { getContracts } from '../../services/contractService';
import { getBankAccounts, getExpenseStatistics } from '../../services/financeService';
import { getPurchaseInvoices } from '../../services/invoiceService';
import { getReceivables, getReceivableSummary } from '../../services/receivableService';
import { previewTaxDeclaration } from '../../services/taxService';
import { getQuarter } from '../../utils/dateVn';
import { formatVND } from '../../utils/format';
import { confirmAction, notifyError, notifySuccess } from '../../utils/notify';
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
  representativeName: 'Nguyễn Văn Minh',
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
  const [isSendingMessage, setIsSendingMessage] = useState<boolean>(false);
  const [activeSessionId, setActiveSessionId] = useState<string>(() => `sess-${Date.now()}`);
  const [messages, setMessages] = useState<CopilotMessage[]>(DEFAULT_MESSAGES);
  const [chatHistory, setChatHistory] = useState<HistorySession[]>(() => {
    const stored = loadStoredChatSessions();
    return stored.length > 0 ? [...stored, ...INITIAL_HISTORY] : INITIAL_HISTORY;
  });
  const [snapshot, setSnapshot] = useState<CopilotLiveSnapshot>(EMPTY_SNAPSHOT);
  const [isLoadingSnapshot, setIsLoadingSnapshot] = useState<boolean>(true);

  const loadInteractions = async () => {
    const res = await getAiInteractions({ page: 1, limit: 60 });
    if (res.success && res.data?.items) {
      const stored = loadStoredChatSessions();
      setChatHistory(buildSessionListWithRemote(stored, res.data.items, INITIAL_HISTORY));
    }
  };

  useEffect(() => {
    void loadInteractions();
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

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend ?? inputValue).trim();
    if (!text || isSendingMessage) return;

    if (text.length < 2) {
      void notifyError('Vui lòng nhập câu hỏi tối thiểu 2 ký tự.');
      return;
    }

    const currentTime = formatChatTimeShort(new Date());
    const userMessage: CopilotMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      time: currentTime,
      text,
    };

    const historyPayload: ChatHistoryItem[] = messages
      .filter((m) => m.text && m.text.trim().length > 0 && (!m.type || m.type === 'text'))
      .slice(-18)
      .map((m) => ({
        role: m.sender === 'user' ? 'user' : 'model',
        content: m.text!.trim(),
      }));

    setMessages((prev) => [...prev, userMessage]);
    if (!textToSend) setInputValue('');
    setIsSendingMessage(true);

    try {
      const res = await chatWithAiAssistant({
        message: text,
        history: historyPayload,
        contextType: 'GENERAL',
      });

      if (res.success && res.data) {
        const replyIso = res.data.createdAt || new Date().toISOString();
        const replyTime = formatChatTimeShort(replyIso);
        const aiResponse: CopilotMessage = {
          id: `ai-${res.data.interactionId || Date.now()}`,
          sender: 'ai',
          time: replyTime,
          text: res.data.reply,
          source: res.data.source,
          sourceReference: res.data.sourceReference,
          disclaimer: res.data.disclaimer,
          interactionType: res.data.interactionType,
        };
        setMessages((prev) => [...prev, aiResponse]);

        const meta =
          INTERACTION_META_MAP[res.data.interactionType || 'GENERAL'] ??
          INTERACTION_META_MAP.GENERAL;
        const compactOut = res.data.reply.replace(/\s+/g, ' ').trim();
        const dateLabel = new Date(replyIso).toLocaleString('vi-VN', {
          day: '2-digit',
          month: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
        });

        setChatHistory((prev) => {
          const existing = prev.find((s) => s.id === activeSessionId);
          const nextMsgs = existing
            ? [...existing.messages, userMessage, aiResponse]
            : [userMessage, aiResponse];
          const nextIds = existing ? [...(existing.interactionIds ?? [])] : [];
          if (res.data?.interactionId && !nextIds.includes(res.data.interactionId)) {
            nextIds.push(res.data.interactionId);
          }

          const updatedSession: HistorySession = {
            id: activeSessionId,
            title:
              existing?.title ||
              (text.length > 72 ? `${text.slice(0, 72)}...` : text),
            date: dateLabel,
            updatedAt: replyIso,
            category: meta.label,
            badgeColor: meta.badgeColor,
            messageCount: nextMsgs.length,
            preview: compactOut.length > 96 ? `${compactOut.slice(0, 96)}...` : compactOut,
            interactionIds: nextIds,
            messages: nextMsgs,
          };

          const rest = prev.filter((s) => s.id !== activeSessionId);
          const nextList = [updatedSession, ...rest];
          saveStoredChatSessions(nextList.filter((s) => s.id !== 'h1'));
          return nextList;
        });
      } else {
        const errMsg = res.message || 'Không thể kết nối Trợ lý Gemini lúc này.';
        void notifyError(errMsg);
        setMessages((prev) => [
          ...prev,
          {
            id: `ai-err-${Date.now()}`,
            sender: 'ai',
            time: formatChatTimeShort(new Date()),
            text: `Xin lỗi, hệ thống chưa xử lý được câu hỏi này (${errMsg}). Vui lòng thử lại sau.`,
          },
        ]);
      }
    } finally {
      setIsSendingMessage(false);
    }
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
    setActiveSessionId(session.id === 'h1' ? `sess-${Date.now()}` : session.id);
    setMessages(session.messages);
    setShowHistoryModal(false);
  };

  const handleStartNewChat = () => {
    setActiveSessionId(`sess-${Date.now()}`);
    setMessages([
      {
        id: 'new-welcome',
        sender: 'ai',
        time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
        text: `Chào ${snapshot.representativeName}! Em là Trợ lý Gemini của OPC SmartOffice. Phiên làm việc mới đã sẵn sàng, anh muốn em hỗ trợ đối soát sổ sách, dòng tiền hay rà soát thuế?`,
      },
    ]);
    setShowHistoryModal(false);
  };

  const handleDeleteHistorySession = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const ok = await confirmAction({
      title: 'Xóa phiên hội thoại này?',
      text: 'Toàn bộ cuộc trò chuyện trong phiên này sẽ bị xóa khỏi lịch sử.',
      confirmText: 'Xóa phiên',
      isDanger: true,
    });
    if (!ok) return;

    const target = chatHistory.find((item) => item.id === id);
    const idsToDelete = target?.interactionIds ?? [];
    if (idsToDelete.length > 0) {
      await Promise.allSettled(idsToDelete.map((itemId) => deleteAiInteraction(itemId)));
    } else {
      const numericId = Number(id);
      if (id !== 'h1' && Number.isFinite(numericId)) {
        const res = await deleteAiInteraction(numericId);
        if (!res.success) {
          void notifyError(res.message || 'Không thể xóa phiên hội thoại này.');
          return;
        }
      }
    }

    setChatHistory((prev) => {
      const next = prev.filter((item) => item.id !== id);
      saveStoredChatSessions(next.filter((s) => s.id !== 'h1'));
      return next;
    });
    if (activeSessionId === id) {
      handleStartNewChat();
    }
    void notifySuccess('Đã xóa phiên hội thoại!');
  };

  const handleSaveSettings = () => {
    void notifySuccess('Đã lưu cấu hình Gemini thành công!');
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
      isSendingMessage={isSendingMessage}
      sessionLabel={`Hôm nay • Phiên làm việc ${CURRENT_PERIOD_LABEL}`}
      messages={messages}
      inputValue={inputValue}
      onChangeInputValue={setInputValue}
      onSendMessage={(text) => void handleSendMessage(text)}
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
            text: 'Bạn có chắc muốn xóa toàn bộ lịch sử câu hỏi đã lưu trên hệ thống?',
            confirmText: 'Xóa tất cả',
            isDanger: true,
          });
          if (!ok) return;
          const res = await clearAiChatHistory();
          if (!res.success) {
            void notifyError(res.message || 'Không thể xóa toàn bộ lịch sử.');
            return;
          }
          clearStoredChatSessions();
          setChatHistory(INITIAL_HISTORY);
          handleStartNewChat();
          void notifySuccess('Đã xóa toàn bộ lịch sử câu hỏi!');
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
