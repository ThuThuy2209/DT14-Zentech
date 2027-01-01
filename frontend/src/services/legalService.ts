// src/services/legalService.ts
import { del, get, patch, post, type ApiResponse } from '../utils/request';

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
  periods?: LegalObligationPeriodData[];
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

export interface FilterLegalObligationParams {
  status?: string;
  applicability?: string;
  frequencyType?: string;
  obligationTypeId?: number;
  month?: number;
  year?: number;
}

export interface CreateLegalObligationPayload {
  obligationName: string;
  obligationTypeId?: number;
  frequencyType?: string;
  description?: string;
  legalBasis?: string;
  sourceUrl?: string;
  applicability?: 'APPLICABLE' | 'NOT_APPLICABLE' | 'NEEDS_VERIFICATION';
  periodName?: string;
  startDate?: string;
  dueDate?: string;
  note?: string;
}

export interface UpdateLegalObligationPayload {
  obligationName?: string;
  obligationTypeId?: number;
  frequencyType?: string;
  description?: string;
  legalBasis?: string;
  sourceUrl?: string;
  applicability?: 'APPLICABLE' | 'NOT_APPLICABLE' | 'NEEDS_VERIFICATION';
  status?: 'ACTIVE' | 'INACTIVE';
}

export interface CreateObligationPeriodPayload {
  periodName: string;
  startDate?: string;
  dueDate: string;
  note?: string;
}

export interface UpdateObligationPeriodPayload {
  periodName?: string;
  startDate?: string;
  dueDate?: string;
  status?: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'NOT_APPLICABLE';
  evidenceDocumentId?: number;
  note?: string;
}

const buildLegalQuery = (params?: FilterLegalObligationParams): string => {
  const query = new URLSearchParams();
  if (params?.status) query.set('status', params.status);
  if (params?.applicability) query.set('applicability', params.applicability);
  if (params?.frequencyType) query.set('frequencyType', params.frequencyType);
  if (params?.obligationTypeId) query.set('obligationTypeId', String(params.obligationTypeId));
  if (params?.month) query.set('month', String(params.month));
  if (params?.year) query.set('year', String(params.year));
  const qs = query.toString();
  return qs ? `?${qs}` : '';
};

export const getLegalObligationTypes = async (): Promise<ApiResponse<LegalObligationTypeItem[]>> => {
  return get<LegalObligationTypeItem[]>('/legal-obligations/types');
};

export const getLegalObligations = async (
  params?: FilterLegalObligationParams
): Promise<ApiResponse<LegalObligationData[]>> => {
  return get<LegalObligationData[]>(`/legal-obligations${buildLegalQuery(params)}`);
};

export const getLegalObligationPeriods = async (
  params?: FilterLegalObligationParams
): Promise<ApiResponse<LegalObligationPeriodData[]>> => {
  return get<LegalObligationPeriodData[]>(`/legal-obligations/periods${buildLegalQuery(params)}`);
};

export const createLegalObligation = async (
  payload: CreateLegalObligationPayload
): Promise<ApiResponse<LegalObligationData>> => {
  return post<LegalObligationData>('/legal-obligations', payload);
};

export const updateLegalObligation = async (
  id: number,
  payload: UpdateLegalObligationPayload
): Promise<ApiResponse<LegalObligationData>> => {
  return patch<LegalObligationData>(`/legal-obligations/${id}`, payload);
};

export const createLegalObligationPeriod = async (
  obligationId: number,
  payload: CreateObligationPeriodPayload
): Promise<ApiResponse<LegalObligationPeriodData>> => {
  return post<LegalObligationPeriodData>(`/legal-obligations/${obligationId}/periods`, payload);
};

export const updateLegalObligationPeriod = async (
  periodId: number,
  payload: UpdateObligationPeriodPayload
): Promise<ApiResponse<LegalObligationPeriodData>> => {
  return patch<LegalObligationPeriodData>(`/legal-obligations/periods/${periodId}`, payload);
};

export const completeLegalObligationPeriod = async (
  periodId: number,
  payload?: { completedDate?: string; evidenceDocumentId?: number; note?: string }
): Promise<ApiResponse<LegalObligationPeriodData>> => {
  return patch<LegalObligationPeriodData>(`/legal-obligations/periods/${periodId}/complete`, payload || {});
};

export const deleteLegalObligation = async (
  id: number
): Promise<ApiResponse<{ id: number }>> => {
  return del<{ id: number }>(`/legal-obligations/${id}`);
};

export const deleteLegalObligationPeriod = async (
  periodId: number
): Promise<ApiResponse<{ id: number }>> => {
  return del<{ id: number }>(`/legal-obligations/periods/${periodId}`);
};