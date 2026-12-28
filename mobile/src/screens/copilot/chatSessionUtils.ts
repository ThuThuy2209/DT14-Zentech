// src/screens/copilot/chatSessionUtils.ts
import type { AiInteractionItem } from '../../services/aiAssistantService';
import {
  getJsonStorage,
  getScopedStorageKey,
  removeStorageKey,
  setJsonStorage,
  STORAGE_KEYS,
} from '../../utils/storage';

export interface MobileChatMessage {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  time: string;
  source?: 'AI_SERVICE' | 'LOCAL_FALLBACK';
  sourceReference?: string | null;
  disclaimer?: string | null;
}

export interface MobileChatSession {
  id: string;
  title: string;
  category: string;
  updatedAt: string;
  preview: string;
  interactionIds: number[];
  messages: MobileChatMessage[];
}

const SESSION_GAP_MS = 20 * 60 * 1000;

export const CONTEXT_LABELS: Record<string, string> = {
  GENERAL: 'Hội thoại Gemini',
  LEGAL_TAX: 'Pháp lý & Thuế',
  ACCOUNTING: 'Kế toán TT133',
  DEBT: 'Công nợ',
  INVOICE: 'Hóa đơn',
};

export const formatTimeLabel = (iso?: string): string => {
  const d = iso ? new Date(iso) : new Date();
  if (Number.isNaN(d.getTime())) {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  }
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

export const getChatSessionsKey = (companyId?: number | null, userId?: number | null): string =>
  getScopedStorageKey(STORAGE_KEYS.GEMINI_CHAT_SESSIONS, companyId, userId);

export const loadStoredMobileSessions = async (
  storageKey: string = STORAGE_KEYS.GEMINI_CHAT_SESSIONS
): Promise<MobileChatSession[]> => {
  return getJsonStorage<MobileChatSession[]>(storageKey, []);
};

export const saveStoredMobileSessions = async (
  sessions: MobileChatSession[],
  storageKey: string = STORAGE_KEYS.GEMINI_CHAT_SESSIONS
): Promise<void> => {
  await setJsonStorage(storageKey, sessions.slice(0, 40));
};

export const clearStoredMobileSessions = async (
  storageKey: string = STORAGE_KEYS.GEMINI_CHAT_SESSIONS
): Promise<void> => {
  await removeStorageKey(storageKey);
};

export const mergeMobileSessions = (
  localSessions: MobileChatSession[],
  remoteItems: AiInteractionItem[]
): MobileChatSession[] => {
  const knownIds = new Set<number>();
  for (const s of localSessions) {
    for (const id of s.interactionIds) {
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

  const remoteSessions: MobileChatSession[] = [];
  let bucket: AiInteractionItem[] = [];

  const flushBucket = () => {
    if (bucket.length === 0) return;
    const first = bucket[0];
    const last = bucket[bucket.length - 1];
    const msgs: MobileChatMessage[] = [];
    const ids: number[] = [];

    for (const it of bucket) {
      ids.push(it.id);
      const t = formatTimeLabel(it.createdAt);
      msgs.push({
        id: `hist-u-${it.id}`,
        sender: 'user',
        text: it.inputContent,
        time: t,
      });
      msgs.push({
        id: `hist-a-${it.id}`,
        sender: 'ai',
        text: it.outputContent,
        time: t,
        sourceReference: it.sourceReference,
      });
    }

    const compactOut = last.outputContent.replace(/\s+/g, ' ').trim();
    remoteSessions.push({
      id: `remote-sess-${first.id}`,
      title:
        first.inputContent.length > 70
          ? `${first.inputContent.slice(0, 70)}...`
          : first.inputContent,
      category: CONTEXT_LABELS[last.interactionType] || 'Hội thoại Gemini',
      updatedAt: last.createdAt,
      preview: compactOut.length > 90 ? `${compactOut.slice(0, 90)}...` : compactOut,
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

  return [...localSessions, ...remoteSessions].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
};
