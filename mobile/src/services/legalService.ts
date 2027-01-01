// src/services/legalService.ts
import { del, get, patch, post, type ApiResponse } from '../utils/request';

export interface LegalObligationTypeItem {
  id: number | string;
  typeName: string;
  description?: string | null;
  occurrenceType?: string | null;
  isActive: boolean;
}

export interface LegalObligationPeriodData {
  id: number;
  obligationId: number;
  periodName: string;
  dueDate: string;
  completedDate?: string | null;
  status: string;
  computedStatus: string;
  daysRemaining: number;
  note?: string | null;
  obligation: {
    id: number;
    obligationName: string;
    frequencyType?: string | null;
    legalBasis?: string | null;
    obligationType?: {
      id: number | string;
      typeName: string;
    } | null;
  };
}

export interface CreateLegalObligationPayload {
  obligationName: string;
  obligationTypeId?: number;
  frequencyType?: string;
  legalBasis?: string;
  periodName?: string;
  startDate?: string;
  dueDate?: string;
  note?: string;
}

export interface UpdateObligationPeriodPayload {
  periodName?: string;
  dueDate?: string;
  status?: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'NOT_APPLICABLE';
  note?: string;
}

export async function getLegalObligationTypes(): Promise<ApiResponse<LegalObligationTypeItem[]>> {
  return get<LegalObligationTypeItem[]>('/legal-obligations/types');
}

export async function createLegalObligation(
  payload: CreateLegalObligationPayload
): Promise<ApiResponse<LegalObligationPeriodData>> {
  return post<LegalObligationPeriodData>('/legal-obligations', payload);
}

export async function getLegalObligationPeriods(params?: {
  status?: string;
  year?: number;
  month?: number;
}): Promise<ApiResponse<LegalObligationPeriodData[]>> {
  const query = new URLSearchParams();
  if (params?.status) query.append('status', params.status);
  if (params?.year) query.append('year', String(params.year));
  if (params?.month) query.append('month', String(params.month));
  const qs = query.toString();
  return get<LegalObligationPeriodData[]>(
    qs ? `/legal-obligations/periods?${qs}` : '/legal-obligations/periods'
  );
}

export async function updateLegalObligationPeriod(
  periodId: number,
  payload: UpdateObligationPeriodPayload
): Promise<ApiResponse<LegalObligationPeriodData>> {
  return patch<LegalObligationPeriodData>(`/legal-obligations/periods/${periodId}`, payload);
}

export async function completeLegalObligationPeriod(
  periodId: number,
  note?: string
): Promise<ApiResponse<LegalObligationPeriodData>> {
  return patch<LegalObligationPeriodData>(
    `/legal-obligations/periods/${periodId}/complete`,
    note ? { note } : {}
  );
}

export async function deleteLegalObligation(
  id: number
): Promise<ApiResponse<{ id: number }>> {
  return del<{ id: number }>(`/legal-obligations/${id}`);
}

export async function deleteLegalObligationPeriod(
  periodId: number
): Promise<ApiResponse<{ id: number }>> {
  return del<{ id: number }>(`/legal-obligations/periods/${periodId}`);
}
