// src/components/common/OpcAssistantButton/OpcAssistantWidget.tsx
import React, { useEffect, useRef, useState } from 'react';
import { Bot, Loader2, Maximize2, RotateCcw, Send, X } from 'lucide-react';
import {
  chatWithAiAssistant,
  type ChatHistoryItem,
} from '../../../services/aiAssistantService';
import {
  formatChatTimeShort,
  INTERACTION_META_MAP,
  loadStoredChatSessions,
  savePendingChatHandoff,
  saveStoredChatSessions,
} from '../../../utils/chatSessionUtils';
import { getActiveTenantInfo, TENANT_UPDATED_EVENT } from '../../../utils/tenantContext';
import type { CopilotMessage, HistorySession } from '../../../pages/copilot/copilot.types';
import { OpcAssistantButton } from './OpcAssistantButton';
import './OpcAssistantWidget.css';

interface OpcAssistantWidgetProps {
  onOpenFullPage?: () => void;
}

const QUICK_PROMPTS = [
  'Tóm tắt dòng tiền tháng này',
  'Hóa đơn nào cần duyệt?',
  'Hạn nộp thuế sắp tới',
];

function createWelcomeMessage(representativeName: string): CopilotMessage {
  return {
    id: `widget-welcome-${Date.now()}`,
    sender: 'ai',
    time: formatChatTimeShort(new Date()),
    text: `Chào ${representativeName}! Em là Trợ lý Gemini của OPC SmartOffice. Anh/chị cần hỗ trợ kiểm tra hóa đơn, công nợ hay hạn thuế?`,
  };
}

export const OpcAssistantWidget: React.FC<OpcAssistantWidgetProps> = ({
  onOpenFullPage,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [tenant, setTenant] = useState(() => getActiveTenantInfo());
  const [sessionId, setSessionId] = useState(() => `sess-${Date.now()}`);
  const [messages, setMessages] = useState<CopilotMessage[]>(() => [
    createWelcomeMessage(getActiveTenantInfo().representative),
  ]);
  const [inputValue, setInputValue] = useState('');
  const [isSending, setIsSending] = useState(false);
  const bodyEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const syncTenant = () => {
      const nextTenant = getActiveTenantInfo();
      setTenant((prev) => {
        if (prev.scopeSuffix !== nextTenant.scopeSuffix) {
          setSessionId(`sess-${Date.now()}`);
          setMessages([createWelcomeMessage(nextTenant.representative)]);
        }
        return nextTenant;
      });
    };
    window.addEventListener(TENANT_UPDATED_EVENT, syncTenant);
    window.addEventListener('storage', syncTenant);
    return () => {
      window.removeEventListener(TENANT_UPDATED_EVENT, syncTenant);
      window.removeEventListener('storage', syncTenant);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    bodyEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    inputRef.current?.focus();
  }, [isOpen, messages, isSending]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  const handleStartNewChat = () => {
    setSessionId(`sess-${Date.now()}`);
    setMessages([createWelcomeMessage(tenant.representative)]);
    setInputValue('');
  };

  const handleSend = async (rawText?: string) => {
    const text = (rawText ?? inputValue).trim();
    if (!text || text.length < 2 || isSending) return;

    const userMsg: CopilotMessage = {
      id: `widget-u-${Date.now()}`,
      sender: 'user',
      time: formatChatTimeShort(new Date()),
      text,
    };

    const historyPayload: ChatHistoryItem[] = messages
      .filter((m) => m.text && m.text.trim().length > 0 && (!m.type || m.type === 'text'))
      .slice(-18)
      .map((m) => ({
        role: m.sender === 'user' ? 'user' : 'model',
        content: m.text!.trim(),
      }));

    setMessages((prev) => [...prev, userMsg]);
    if (!rawText) setInputValue('');
    setIsSending(true);

    try {
      const res = await chatWithAiAssistant({
        message: text,
        history: historyPayload,
        contextType: 'GENERAL',
      });

      if (res.success && res.data) {
        const replyIso = res.data.createdAt || new Date().toISOString();
        const aiMsg: CopilotMessage = {
          id: `widget-a-${res.data.interactionId || Date.now()}`,
          sender: 'ai',
          time: formatChatTimeShort(replyIso),
          text: res.data.reply,
          source: res.data.source,
          sourceReference: res.data.sourceReference,
          disclaimer: res.data.disclaimer,
          interactionType: res.data.interactionType,
        };
        setMessages((prev) => [...prev, aiMsg]);

        // Đồng bộ phiên hội thoại vào lịch sử chung của trang Trợ lý Gemini
        const stored = loadStoredChatSessions();
        const existing = stored.find((s) => s.id === sessionId);
        const nextMsgs = existing
          ? [...existing.messages, userMsg, aiMsg]
          : [userMsg, aiMsg];
        const nextIds = existing ? [...(existing.interactionIds ?? [])] : [];
        if (res.data.interactionId && !nextIds.includes(res.data.interactionId)) {
          nextIds.push(res.data.interactionId);
        }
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
        const updatedSession: HistorySession = {
          id: sessionId,
          title:
            existing?.title || (text.length > 72 ? `${text.slice(0, 72)}...` : text),
          date: dateLabel,
          updatedAt: replyIso,
          category: meta.label,
          badgeColor: meta.badgeColor,
          messageCount: nextMsgs.length,
          preview: compactOut.length > 96 ? `${compactOut.slice(0, 96)}...` : compactOut,
          interactionIds: nextIds,
          messages: nextMsgs,
        };
        saveStoredChatSessions([
          updatedSession,
          ...stored.filter((s) => s.id !== sessionId),
        ]);
      } else {
        const errMsg = res.message || 'Không thể kết nối Trợ lý Gemini lúc này.';
        setMessages((prev) => [
          ...prev,
          {
            id: `widget-err-${Date.now()}`,
            sender: 'ai',
            time: formatChatTimeShort(new Date()),
            text: `Xin lỗi, hệ thống chưa xử lý được câu hỏi này (${errMsg}).`,
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `widget-err-${Date.now()}`,
          sender: 'ai',
          time: formatChatTimeShort(new Date()),
          text: 'Không thể kết nối máy chủ trợ lý AI. Vui lòng thử lại sau.',
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  const hasUserMessages = messages.some((m) => m.sender === 'user');

  if (!isOpen) {
    return (
      <OpcAssistantButton
        onClick={() => setIsOpen(true)}
        title="Trò chuyện với Trợ lý AI Gemini"
      />
    );
  }

  return (
    <section
      className="opc-chat-widget"
      role="dialog"
      aria-label="Khung chat Trợ lý AI Gemini"
    >
      <header className="opc-chat-header">
        <div className="opc-chat-header-left">
          <span className="opc-chat-avatar" aria-hidden="true">
            <Bot className="w-4 h-4" />
            <span className="opc-chat-online-dot" />
          </span>
          <div className="opc-chat-title-wrap">
            <h3 className="opc-chat-title">Trợ lý Gemini</h3>
            <p className="opc-chat-status">Sẵn sàng hỗ trợ</p>
          </div>
        </div>

        <div className="opc-chat-header-actions">
          <button
            type="button"
            onClick={handleStartNewChat}
            className="opc-chat-icon-btn"
            title="Cuộc trò chuyện mới"
            aria-label="Cuộc trò chuyện mới"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          {onOpenFullPage && (
            <button
              type="button"
              onClick={() => {
                savePendingChatHandoff({
                  sessionId,
                  messages,
                  draftInput: inputValue,
                });
                setIsOpen(false);
                onOpenFullPage();
              }}
              className="opc-chat-icon-btn"
              title="Mở trang Trợ lý đầy đủ"
              aria-label="Mở trang Trợ lý đầy đủ"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            className="opc-chat-icon-btn"
            title="Đóng khung chat"
            aria-label="Đóng khung chat"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      <div className="opc-chat-body">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`opc-chat-msg-row ${
              msg.sender === 'user' ? 'opc-chat-msg-row--user' : 'opc-chat-msg-row--ai'
            }`}
          >
            <div
              className={`opc-chat-bubble ${
                msg.sender === 'user' ? 'opc-chat-bubble--user' : 'opc-chat-bubble--ai'
              }`}
            >
              {msg.text}
            </div>
            {msg.sender === 'ai' && msg.disclaimer && (
              <div className="opc-chat-disclaimer">{msg.disclaimer}</div>
            )}
            <span className="opc-chat-time">{msg.time}</span>
          </div>
        ))}

        {!hasUserMessages && (
          <div className="opc-chat-prompts">
            {QUICK_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={isSending}
                onClick={() => void handleSend(prompt)}
                className="opc-chat-prompt-chip"
              >
                {prompt}
              </button>
            ))}
          </div>
        )}

        {isSending && (
          <div className="opc-chat-msg-row opc-chat-msg-row--ai">
            <div className="opc-chat-bubble opc-chat-bubble--ai opc-chat-bubble--typing">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#197a42]" />
              <span>Đang trả lời...</span>
            </div>
          </div>
        )}

        <div ref={bodyEndRef} />
      </div>

      <form
        className="opc-chat-footer"
        onSubmit={(e) => {
          e.preventDefault();
          void handleSend();
        }}
      >
        <input
          ref={inputRef}
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          disabled={isSending}
          placeholder="Nhập câu hỏi cho Trợ lý Gemini..."
          className="opc-chat-input"
          aria-label="Nhập câu hỏi"
        />
        <button
          type="submit"
          disabled={isSending || inputValue.trim().length < 2}
          className="opc-chat-send-btn"
          aria-label="Gửi tin nhắn"
          title="Gửi tin nhắn"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </section>
  );
};
