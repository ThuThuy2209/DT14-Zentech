// src/services/legalService.ts
import { get, patch, type ApiResponse } from '../utils/request';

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

export async function completeLegalObligationPeriod(
  periodId: number,
  note?: string
): Promise<ApiResponse<LegalObligationPeriodData>> {
  return patch<LegalObligationPeriodData>(
    `/legal-obligations/periods/${periodId}/complete`,
    note ? { note } : {}
  );
}
