// src/services/taxService.ts
import { API_BASE_URL } from '../constants/api';
import { type ApprovalStatusType } from '../constants/status.constant';
import { get, post, type ApiResponse } from '../utils/request';
import { getAccessToken } from '../utils/authStorage';

export type TaxPeriodType = 'QUARTER' | 'MONTH' | 'YEAR';
export type TaxDeclarationStatus = ApprovalStatusType;

export interface TaxDeclarationPayload {
  periodType?: TaxPeriodType;
  periodValue: number;
  year: number;
  item22PreviousDeduction?: number;
  notes?: string;
}

export interface TaxDeclarationIndicators {
  item21_noTransactions: boolean;
  item22_previousVatDeduction: number;
  item23_inputPreTaxAmount: number;
  item23a_importPreTaxAmount: number;
  item24_inputTaxAmount: number;
  item24a_importTaxAmount: number;
  item25_deductibleInputTax: number;
  item26_nonTaxableRevenue: number;
  item27_taxableRevenue: number;
  item28_taxableOutputTax: number;
  item29_zeroTaxRevenue: number;
  item30_fivePercentRevenue: number;
  item31_fivePercentTax: number;
  item32_tenPercentRevenue: number;
  item33_tenPercentTax: number;
  item32a_notCalculatedTaxRevenue: number;
  item34_totalRevenue: number;
  item35_totalOutputTax: number;
  item36_taxDifference: number;
  item37_decreaseAdjustment: number;
  item38_increaseAdjustment: number;
  item39a_transferredDeductibleTax: number;
  item40a_businessTaxPayable: number;
  item40b_investmentOffsetTax: number;
  item40_taxPayable: number;
  item41_undeductedTax: number;
  item42_refundRequestedTax: number;
  item43_taxCarriedForward: number;
}

export interface ValidInputInvoiceItem {
  id: number;
  invoiceNumber: string;
  supplierName: string;
  sellerTaxCode: string;
  invoiceDate: string;
  preTaxAmount: number;
  taxAmount: number;
  totalAmount: number;
  taxRate: number;
}

export interface InvalidInputInvoiceItem {
  id: number;
  invoiceNumber: string;
  supplierName: string;
  sellerTaxCode: string;
  buyerTaxCode: string;
  invoiceDate: string;
  totalAmount: number;
  warnings: string[];
  duplicateStatus?: string;
  buyerTaxStatus?: string;
}

export interface SalesInvoiceItem {
  id: number;
  invoiceNumber: string;
  customerName?: string;
  invoiceDate: string;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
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
    validInvoices: ValidInputInvoiceItem[];
    invalidInvoices: InvalidInputInvoiceItem[];
  };
  outputInvoicesSummary: {
    totalInvoicesCount: number;
    totalAmount: number;
    salesInvoices: SalesInvoiceItem[];
  };
  aiSummary?: TaxDeclarationAiSummary;
  aiInteractionId?: number;
}

export interface TaxDeclarationSummary {
  id: number;
  title: string;
  status: TaxDeclarationStatus;
  periodName: string;
  item40_taxPayable: number;
  item43_taxCarriedForward: number;
  validInvoicesCount: number;
  invalidInvoicesCount: number;
  salesInvoicesCount: number;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  rejectionReason?: string | null;
}

export interface TaxDeclarationDetail {
  id: number;
  title: string;
  status: TaxDeclarationStatus;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  rejectionReason?: string | null;
  calculation: TaxDeclarationCalculationResult;
}

export interface GenerateTaxDeclarationResult {
  id: number;
  title: string;
  status: TaxDeclarationStatus;
  aiInteractionId?: number;
  calculation: TaxDeclarationCalculationResult;
}

export interface ApproveTaxDeclarationPayload {
  status: 'APPROVED' | 'REJECTED';
  notes?: string;
  rejectionReason?: string;
}

export const previewTaxDeclaration = async (
  payload: TaxDeclarationPayload
): Promise<ApiResponse<TaxDeclarationCalculationResult>> => {
  return post<TaxDeclarationCalculationResult>('/tax-declarations/preview', payload);
};

export const generateTaxDeclaration = async (
  payload: TaxDeclarationPayload
): Promise<ApiResponse<GenerateTaxDeclarationResult>> => {
  return post<GenerateTaxDeclarationResult>('/tax-declarations/generate', payload);
};

export const getTaxDeclarations = async (params?: {
  year?: number;
  status?: TaxDeclarationStatus | '';
}): Promise<ApiResponse<TaxDeclarationSummary[]>> => {
  const query = new URLSearchParams();
  if (params?.year) query.set('year', String(params.year));
  if (params?.status) query.set('status', params.status);
  const qs = query.toString();
  return get<TaxDeclarationSummary[]>(`/tax-declarations${qs ? `?${qs}` : ''}`);
};

export const getTaxDeclarationById = async (
  id: number
): Promise<ApiResponse<TaxDeclarationDetail>> => {
  return get<TaxDeclarationDetail>(`/tax-declarations/${id}`);
};

export const approveTaxDeclaration = async (
  id: number,
  payload: ApproveTaxDeclarationPayload
): Promise<ApiResponse<any>> => {
  return post(`/tax-declarations/${id}/approve`, payload);
};

export const exportTaxDeclarationExcel = async (id: number): Promise<Blob> => {
  const token = getAccessToken();
  const response = await fetch(`${API_BASE_URL}/tax-declarations/${id}/export`, {
    method: 'GET',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });

  if (!response.ok) {
    let message = 'Không thể xuất file Excel tờ khai thuế';
    try {
      const err = await response.json();
      if (err?.message) message = err.message;
    } catch {
      // ignore non-json error
    }
    throw new Error(message);
  }

  return response.blob();
};