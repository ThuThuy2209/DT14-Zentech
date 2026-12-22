// src/pages/copilot/copilot.types.ts
import type { AiChatContextType } from '../../services/aiAssistantService';

export type { AiChatContextType };

export interface CopilotMessage {
  id: string;
  sender: 'user' | 'ai';
  time: string;
  text?: string;
  type?: 'text' | 'finance_summary' | 'tax_estimate';
  data?: unknown;
  source?: 'AI_SERVICE' | 'LOCAL_FALLBACK';
  sourceReference?: string | null;
  disclaimer?: string | null;
  interactionType?: string;
}

export interface HistorySession {
  id: string;
  title: string;
  date: string;
  updatedAt?: string;
  category: string;
  badgeColor: string;
  messageCount: number;
  preview: string;
  interactionIds?: number[];
  messages: CopilotMessage[];
}

export interface CopilotLiveSnapshot {
  companyName: string;
  representativeName: string;
  totalBankBalance: number;
  totalRevenue: number;
  totalExpenses: number;
  totalOverdueDebt: number;
  overdueCount: number;
  needsReviewInvoicesCount: number;
  totalContractsCount: number;
  topOverdueCustomer: string;
  topOverdueCode: string;
  topOverdueEmail: string;
  topOverdueAmount: number;
  topOverdueDays: number;
  taxPeriodName: string;
  taxableRevenue: number;
  outputVat: number;
  inputVat: number;
  vatPayable: number;
  vatCarriedForward: number;
  validInputInvoicesCount: number;
}
