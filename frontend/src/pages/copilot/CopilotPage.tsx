// src/pages/copilot/CopilotPage.tsx
import React, { useState, useRef, useEffect } from 'react';
import type {
  AiCopilotSettings,
  CopilotMessage,
  CopilotSettingsTab,
  HistorySession,
} from './copilot.types';
import { CopilotContent } from '../../components/web/copilot/CopilotContent';

interface CopilotPageProps {
  onNavigate?: (tab: string) => void;
}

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
    title: 'Tóm tắt tình hình tài chính tuần và kiểm tra công nợ',
    date: 'Hôm nay, 09:15',
    category: 'Tài chính',
    badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    messageCount: 4,
    preview: 'Dòng tiền khả dụng: 142.000.000 đ. Đủ chi trả vận hành trong 4 tháng tới...',
    messages: DEFAULT_MESSAGES,
  },
  {
    id: 'h2',
    title: 'Ước tính thuế GTGT Quý 4/2026 theo Mẫu 01/GTGT',
    date: 'Hôm nay, 09:18',
    category: 'Thuế eTax',
    badgeColor: 'bg-blue-50 text-blue-700 border-blue-200',
    messageCount: 2,
    preview: 'Ước tính số thuế phát sinh Quý 4 khoảng 3.500.000 đ từ 23 hóa đơn hợp lệ...',
    messages: [
      { id: 'h2-1', sender: 'user', time: '09:18', text: 'Thuế GTGT quý 4 này ước tính phải nộp bao nhiêu?' },
      { id: 'h2-2', sender: 'ai', time: '09:19', type: 'tax_estimate' },
    ],
  },
  {
    id: 'h3',
    title: 'Phân tích biên lợi nhuận hợp đồng Công ty Hoàng Gia',
    date: 'Hôm qua, 15:30',
    category: 'Hợp đồng',
    badgeColor: 'bg-purple-50 text-purple-700 border-purple-200',
    messageCount: 2,
    preview: 'Hợp đồng thiết kế website 8.800.000 đ đạt tỷ suất lợi nhuận ròng 68%...',
    messages: [
      { id: 'h3-1', sender: 'user', time: '15:30', text: 'Phân tích biên lợi nhuận hợp đồng Công ty Hoàng Gia giúp tôi.' },
      {
        id: 'h3-2',
        sender: 'ai',
        time: '15:31',
        text: 'Dạ anh Minh, Hợp đồng Hoàng Gia (8.800.000 đ đã VAT) có chi phí máy chủ và nhân sự trực tiếp là 2.800.000 đ. Lợi nhuận gộp đạt 5.200.000 đ (biên lợi nhuận 65%), cao hơn trung bình ngành 12%.',
      },
    ],
  },
  {
    id: 'h4',
    title: 'Rà soát 25 hóa đơn đầu vào quý 3 tìm lỗi rủi ro',
    date: '14/11/2026',
    category: 'Hóa đơn',
    badgeColor: 'bg-amber-50 text-amber-700 border-amber-200',
    messageCount: 2,
    preview: 'Phát hiện 1 hóa đơn nghi vấn trùng số từ NCC máy chủ và 1 hóa đơn sai MST...',
    messages: [
      { id: 'h4-1', sender: 'user', time: '10:05', text: 'Rà soát 25 hóa đơn đầu vào xem có hóa đơn nào bị rủi ro thuế không?' },
      {
        id: 'h4-2',
        sender: 'ai',
        time: '10:06',
        text: 'Hệ thống đã quét 25 hóa đơn: 23 hóa đơn hợp lệ. Phát hiện hóa đơn #000001 NCC máy chủ nghi vấn trùng số khấu trừ và hóa đơn #000025 sai lệch MST bên mua. Đã gắn cờ Cần duyệt.',
      },
    ],
  },
  {
    id: 'h5',
    title: 'Soạn thảo email đôn đốc công nợ đối tác ABC (18 triệu)',
    date: '12/11/2026',
    category: 'Công nợ',
    badgeColor: 'bg-rose-50 text-rose-700 border-rose-200',
    messageCount: 2,
    preview: 'Đã tạo bản thảo email nhắc nợ quá hạn 30 ngày với văn phong lịch sự, kiên quyết...',
    messages: [
      { id: 'h5-1', sender: 'user', time: '14:20', text: 'Soạn giúp tôi email đôn đốc công nợ Công ty ABC số tiền 18 triệu.' },
      {
        id: 'h5-2',
        sender: 'ai',
        time: '14:21',
        text: 'Dạ, em đã tạo sẵn thư nhắc nợ HĐ-02 gửi đến ketoan@abc.com, số tiền 18.000.000 đ, gia hạn trước ngày 20/11. Anh có thể xem lại và duyệt phát hành ngay.',
      },
    ],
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
          text: 'Dạ anh Minh, tổng dòng tiền khả dụng hiện tại là 142.000.000 đ. Chi phí vận hành tháng 11 ước tính 35.000.000 đ, tỷ lệ an toàn vốn đạt 4.0 tháng dự phòng.',
        };
      } else if (lower.includes('mã cqt') || lower.includes('hóa đơn')) {
        aiResponse = {
          id: (Date.now() + 1).toString(),
          sender: 'ai',
          time: replyTime,
          text: 'Hệ thống đã rà soát 25 hóa đơn: Có 23 hóa đơn đã được cấp mã CQT hợp lệ. Riêng hóa đơn #000001 NCC máy chủ đang chờ giải trình trùng số và hóa đơn #000025 lệch mã số thuế.',
        };
      } else {
        aiResponse = {
          id: (Date.now() + 1).toString(),
          sender: 'ai',
          time: replyTime,
          text: `Dạ em đã ghi nhận yêu cầu: "${text}". Dữ liệu kế toán thời gian thực của Minh Software đang được đồng bộ và phản hồi ngay theo chuẩn Thông tư 133.`,
        };
      }
      setMessages((prev) => [...prev, aiResponse]);
    }, 700);
  };

  const handleClearChat = () => {
    if (window.confirm('Bạn có chắc muốn xóa lịch sử đoạn chat phiên làm việc hiện tại?')) {
      setMessages([]);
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
        alert('Đã gửi email nhắc nợ thành công tới ketoan@abc.com!');
      }}
      onOpenEmailModal={() => setShowEmailModal(true)}
      historyCount={chatHistory.length}
      onOpenHistoryModal={() => setShowHistoryModal(true)}
      onOpenSettingsModal={() => setShowSettingsModal(true)}
      modalProps={{
        showHistoryModal,
        onCloseHistoryModal: () => setShowHistoryModal(false),
        historySearch,
        onChangeHistorySearch: setHistorySearch,
        filteredHistory,
        totalHistoryCount: chatHistory.length,
        onStartNewChat: handleStartNewChat,
        onLoadSession: handleLoadSession,
        onDeleteHistorySession: handleDeleteHistorySession,
        onClearAllHistory: () => {
          if (window.confirm('Bạn có chắc muốn xóa toàn bộ lịch sử câu hỏi?')) {
            setChatHistory([]);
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
          alert('Đã cập nhật lời văn và gửi email nhắc nợ thành công!');
        },
      }}
    />
  );
};
