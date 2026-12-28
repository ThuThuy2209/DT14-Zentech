// src/services/taxService.ts
import { get, post, type ApiResponse } from '../utils/request';

export type TaxPeriodType = 'QUARTER' | 'MONTH' | 'YEAR';

export interface TaxDeclarationIndicators {
  item21_noTransactions: boolean;
  item22_previousVatDeduction: number;
  item23_inputPreTaxAmount: number;
  item24_inputTaxAmount: number;
  item25_deductibleInputTax: number;
  item26_nonTaxableRevenue: number;
  item27_taxableRevenue: number;
  item28_taxableOutputTax: number;
  item34_totalRevenue: number;
  item35_totalOutputTax: number;
  item36_taxDifference: number;
  item40_taxPayable: number;
  item41_undeductedTax: number;
  item43_taxCarriedForward: number;
}

export interface TaxDeclarationAiSummary {
  source: 'AI_AGENT';
  executiveExplanation: string;
  warnings: string[];
  disclaimer?: string;
  auditExplanation?: string;
  aiInteractionId?: number;
}

export interface TaxDeclarationCalculationResult {
  periodName: string;
  startDate: string;
  endDate: string;
  company: {
    name: string;
    taxCode: string;
    address: string;
    representative: string;
  };
  indicators: TaxDeclarationIndicators;
  inputInvoicesSummary: {
    totalInvoicesCount: number;
    validInvoicesCount: number;
    invalidInvoicesCount: number;
  };
  outputInvoicesSummary: {
    totalInvoicesCount: number;
    totalAmount: number;
  };
  aiSummary?: TaxDeclarationAiSummary;
  aiInteractionId?: number;
}

export interface TaxDeclarationSummary {
  id: number;
  title: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | string;
  periodName: string;
  item40_taxPayable: number;
  item43_taxCarriedForward: number;
  validInvoicesCount: number;
  invalidInvoicesCount: number;
}

export interface TaxDeclarationDetail {
  id: number;
  title: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | string;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  rejectionReason?: string | null;
  calculation: TaxDeclarationCalculationResult;
}

export interface TaxDeclarationPayload {
  periodType?: TaxPeriodType;
  periodValue: number;
  year: number;
  item22PreviousDeduction?: number;
  notes?: string;
}

export interface GenerateTaxDeclarationResult {
  id: number;
  title: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | string;
  aiInteractionId?: number;
  calculation: TaxDeclarationCalculationResult;
}

export interface ApproveTaxDeclarationPayload {
  status: 'APPROVED' | 'REJECTED';
  rejectionReason?: string;
  notes?: string;
}

export async function previewTaxDeclaration(
  payload: TaxDeclarationPayload
): Promise<ApiResponse<TaxDeclarationCalculationResult>> {
  return post<TaxDeclarationCalculationResult>('/tax-declarations/preview', payload);
}

export async function generateTaxDeclaration(
  payload: TaxDeclarationPayload
): Promise<ApiResponse<GenerateTaxDeclarationResult>> {
  return post<GenerateTaxDeclarationResult>('/tax-declarations/generate', payload);
}

export async function getTaxDeclarations(params?: {
  year?: number;
}): Promise<ApiResponse<TaxDeclarationSummary[]>> {
  const qs = params?.year ? `?year=${params.year}` : '';
  return get<TaxDeclarationSummary[]>(`/tax-declarations${qs}`);
}

export async function getTaxDeclarationById(
  id: number
): Promise<ApiResponse<TaxDeclarationDetail>> {
  return get<TaxDeclarationDetail>(`/tax-declarations/${id}`);
}

export async function approveTaxDeclaration(
  id: number,
  payload: ApproveTaxDeclarationPayload
): Promise<ApiResponse<TaxDeclarationDetail>> {
  return post<TaxDeclarationDetail>(`/tax-declarations/${id}/approve`, payload);
}
