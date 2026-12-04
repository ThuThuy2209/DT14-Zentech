// src/services/legalService.ts
import { get, patch, post, type ApiResponse } from '../utils/request';

export interface LegalObligationTypeItem {
  id: number | string;
  typeName: string;
  description?: string | null;
  occurrenceType?: string | null;
  isActive: boolean;
}

export interface LegalObligationData {
  id: number;
  obligationName: string;
  obligationTypeId?: number | string | null;
  frequencyType?: string | null;
  description?: string | null;
  legalBasis?: string | null;
  sourceUrl?: string | null;
  applicability?: string | null;
  status: string;
  obligationType?: LegalObligationTypeItem | null;
}

export interface LegalObligationPeriodData {
  id: number;
  obligationId: number;
  periodName: string;
  startDate?: string | null;
  dueDate: string;
  completedDate?: string | null;
  status: string;
  computedStatus: string;
  daysRemaining: number;
  note?: string | null;
  obligation: LegalObligationData;
  evidenceDocument?: {
    id: number;
    documentName: string;
    filePath: string;
  } | null;
}

export interface CreateLegalObligationPayload {
  obligationName: string;
  obligationTypeId?: number;
  frequencyType?: string;
  description?: string;
  legalBasis?: string;
  periodName?: string;
  dueDate?: string;
  note?: string;
}

export const getLegalObligationTypes = async (): Promise<ApiResponse<LegalObligationTypeItem[]>> => {
  return get<LegalObligationTypeItem[]>('/legal-obligations/types');
};

export const getLegalObligationPeriods = async (params?: {
  status?: string;
  obligationTypeId?: number;
  month?: number;
  year?: number;
}): Promise<ApiResponse<LegalObligationPeriodData[]>> => {
  const query = new URLSearchParams();
  if (params?.status) query.set('status', params.status);
  if (params?.obligationTypeId) query.set('obligationTypeId', String(params.obligationTypeId));
  if (params?.month) query.set('month', String(params.month));
  if (params?.year) query.set('year', String(params.year));
  const qs = query.toString();
  return get<LegalObligationPeriodData[]>(`/legal-obligations/periods${qs ? `?${qs}` : ''}`);
};

export const createLegalObligation = async (
  payload: CreateLegalObligationPayload
): Promise<ApiResponse<LegalObligationData>> => {
  return post<LegalObligationData>('/legal-obligations', payload);
};

export const completeLegalObligationPeriod = async (
  periodId: number,
  payload?: { completedDate?: string; note?: string }
): Promise<ApiResponse<LegalObligationPeriodData>> => {
  return patch<LegalObligationPeriodData>(`/legal-obligations/periods/${periodId}/complete`, payload || {});
};