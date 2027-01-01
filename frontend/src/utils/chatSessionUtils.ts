// src/utils/chatSessionUtils.ts
import type { AiInteractionItem } from '../services/aiAssistantService';
import type { CopilotMessage, HistorySession } from '../pages/copilot/copilot.types';
import { getTenantScopedKey } from './tenantContext';

const STORAGE_KEY = 'opc_gemini_chat_sessions_v1';
const HANDOFF_STORAGE_KEY = 'opc_gemini_active_handoff_v1';
const SESSION_GAP_MS = 20 * 60 * 1000;

const getScopedKey = () => getTenantScopedKey(STORAGE_KEY);
const getScopedHandoffKey = () => getTenantScopedKey(HANDOFF_STORAGE_KEY);

export interface ActiveChatHandoff {
  sessionId: string;
  messages: CopilotMessage[];
  draftInput?: string;
}

export function savePendingChatHandoff(handoff: ActiveChatHandoff): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(getScopedHandoffKey(), JSON.stringify(handoff));
  } catch {
    // Bỏ qua nếu bộ nhớ tạm đầy
  }
}

export function readPendingChatHandoff(): ActiveChatHandoff | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(getScopedHandoffKey());
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ActiveChatHandoff>;
    if (
      typeof parsed?.sessionId !== 'string' ||
      !Array.isArray(parsed?.messages) ||
      parsed.messages.length === 0
    ) {
      return null;
    }
    return {
      sessionId: parsed.sessionId,
      messages: parsed.messages,
      draftInput: typeof parsed.draftInput === 'string' ? parsed.draftInput : '',
    };
  } catch {
    return null;
  }
}

export function clearPendingChatHandoff(): void {
  if (typeof window === 'undefined') return;
  sessionStorage.removeItem(getScopedHandoffKey());
}

export const INTERACTION_META_MAP: Record<string, { label: string; badgeColor: string }> = {
  LEGAL_TAX: {
    label: 'Pháp lý & Thuế',
    badgeColor: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  ACCOUNTING: {
    label: 'Kế toán TT133',
    badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  DEBT: {
    label: 'Công nợ',
    badgeColor: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  INVOICE: {
    label: 'Hóa đơn',
    badgeColor: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  GENERAL: {
    label: 'Hội thoại Gemini',
    badgeColor: 'bg-slate-100 text-slate-700 border-slate-200',
  },
};

export function formatChatTimeShort(isoOrDate: string | Date): string {
  const date = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(date.getTime())) {
    return new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  }
  return date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
}

function formatDateLabel(isoOrDate: string): string {
  const dateObj = new Date(isoOrDate);
  if (Number.isNaN(dateObj.getTime())) return 'Vừa xong';
  return dateObj.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function loadStoredChatSessions(): HistorySession[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(getScopedKey());
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as HistorySession[]) : [];
  } catch {
    return [];
  }
}

export function saveStoredChatSessions(sessions: HistorySession[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(getScopedKey(), JSON.stringify(sessions.slice(0, 40)));
  } catch {
    // Bỏ qua nếu bộ nhớ đầy
  }
}

export function clearStoredChatSessions(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(getScopedKey());
}

/**
 * Gom nhóm các bản ghi tương tác từ Backend chưa thuộc phiên cục bộ thành từng cuộc trò chuyện theo khoảng thời gian.
 */
export function buildSessionListWithRemote(
  localSessions: HistorySession[],
  remoteItems: AiInteractionItem[],
  fallbackHistory: HistorySession[]
): HistorySession[] {
  const knownIds = new Set<number>();
  for (const s of localSessions) {
    for (const id of s.interactionIds ?? []) {
      knownIds.add(id);
    }
  }

  const untracked = remoteItems
    .filter(
      (it) =>
        it.interactionType !== 'WEEKLY_SUMMARY' &&
        it.interactionType !== 'TAX_DECLARATION_DRAFT' &&
        !knownIds.has(it.id),
    )
    .slice()
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

  const remoteSessions: HistorySession[] = [];
  let bucket: AiInteractionItem[] = [];

  const flushBucket = () => {
    if (bucket.length === 0) return;
    const first = bucket[0];
    const last = bucket[bucket.length - 1];
    const meta = INTERACTION_META_MAP[last.interactionType] ?? INTERACTION_META_MAP.GENERAL;
    const msgs: CopilotMessage[] = [];
    const ids: number[] = [];

    for (const it of bucket) {
      ids.push(it.id);
      const t = formatChatTimeShort(it.createdAt);
      msgs.push({
        id: `hist-u-${it.id}`,
        sender: 'user',
        time: t,
        text: it.inputContent,
      });
      msgs.push({
        id: `hist-a-${it.id}`,
        sender: 'ai',
        time: t,
        text: it.outputContent,
        sourceReference: it.sourceReference,
        interactionType: it.interactionType,
      });
    }

    const compactOut = last.outputContent.replace(/\s+/g, ' ').trim();
    remoteSessions.push({
      id: `remote-sess-${first.id}`,
      title:
        first.inputContent.length > 72
          ? `${first.inputContent.slice(0, 72)}...`
          : first.inputContent,
      date: formatDateLabel(last.createdAt),
      updatedAt: last.createdAt,
      category: meta.label,
      badgeColor: meta.badgeColor,
      messageCount: msgs.length,
      preview: compactOut.length > 96 ? `${compactOut.slice(0, 96)}...` : compactOut,
      interactionIds: ids,
      messages: msgs,
    });
    bucket = [];
  };

  for (const it of untracked) {
    if (bucket.length === 0) {
      bucket.push(it);
      continue;
    }
    const prevTime = new Date(bucket[bucket.length - 1].createdAt).getTime();
    const curTime = new Date(it.createdAt).getTime();
    if (curTime - prevTime <= SESSION_GAP_MS) {
      bucket.push(it);
    } else {
      flushBucket();
      bucket.push(it);
    }
  }
  flushBucket();

  const merged = [...localSessions, ...remoteSessions].sort((a, b) => {
    const ta = new Date(a.updatedAt || 0).getTime();
    const tb = new Date(b.updatedAt || 0).getTime();
    return tb - ta;
  });

  return [...merged, ...fallbackHistory];
}
