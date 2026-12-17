import { del, get, post, type ApiResponse } from '../utils/request';

export type AiChatContextType =
  | 'GENERAL'
  | 'LEGAL_TAX'
  | 'ACCOUNTING'
  | 'DEBT'
  | 'INVOICE';

export interface ChatHistoryItem {
  role: 'user' | 'model';
  content: string;
}

export interface ChatAssistantPayload {
  message: string;
  history?: ChatHistoryItem[];
  contextType?: AiChatContextType;
}

export interface AiChatResponse {
  interactionId: number;
  source: 'AI_SERVICE' | 'LOCAL_FALLBACK';
  reply: string;
  sourceReference?: string | null;
  disclaimer?: string | null;
  interactionType: string;
  createdAt: string;
  fallbackReason?: string;
}

export interface AiInteractionItem {
  id: number;
  userId: number;
  interactionType: string;
  inputContent: string;
  outputContent: string;
  sourceReference?: string | null;
  status: string;
  createdAt: string;
}

export interface AiInteractionsFilter {
  page?: number;
  limit?: number;
  interactionType?: string;
  fromDate?: string;
  toDate?: string;
}

export interface AiInteractionsListResponse {
  items: AiInteractionItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

function buildInteractionsQuery(params?: AiInteractionsFilter): string {
  if (!params) return '';
  const search = new URLSearchParams();
  if (params.page !== undefined) search.set('page', String(params.page));
  if (params.limit !== undefined) search.set('limit', String(params.limit));
  if (params.interactionType) search.set('interactionType', params.interactionType);
  if (params.fromDate) search.set('fromDate', params.fromDate);
  if (params.toDate) search.set('toDate', params.toDate);
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

export async function chatWithAiAssistant(
  payload: ChatAssistantPayload
): Promise<ApiResponse<AiChatResponse>> {
  return post<AiChatResponse>('/ai-assistant/chat', payload);
}

export async function getAiInteractions(
  params?: AiInteractionsFilter
): Promise<ApiResponse<AiInteractionsListResponse>> {
  return get<AiInteractionsListResponse>(
    `/ai-assistant/interactions${buildInteractionsQuery(params)}`
  );
}

export async function clearAiChatHistory(): Promise<
  ApiResponse<{ deletedCount: number }>
> {
  return del<{ deletedCount: number }>('/ai-assistant/interactions');
}

export async function deleteAiInteraction(
  id: number
): Promise<ApiResponse<{ deletedId: number }>> {
  return del<{ deletedId: number }>(`/ai-assistant/interactions/${id}`);
}
