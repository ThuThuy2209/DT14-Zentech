// src/services/quoteService.ts
import { get, post, patch, del, upload } from '../utils/request';
import type { ApiResponse } from '../utils/request';
import type { AcceptanceResultType, QuoteStatusType } from '../constants/status.constant';
import type { ApiPaymentOption, ApiPaymentTerm } from '../utils/paymentSchedule';

export type QuoteStatus = QuoteStatusType;

// ==========================================
// 1. Interfaces Báo giá (Quotes)
// ==========================================
export interface QuotationLineItem {
  id?: number;
  serviceId?: number | null;
  description?: string | null;
  serviceName?: string;
  quantity: number | string;
  unitPrice: number | string;
  discountAmount?: number | string;
  taxRate?: number | string | null;
  lineTotal: number | string;
  service?: {
    id: number;
    serviceName: string;
    unit?: string | null;
    unitPrice?: number | string;
  } | null;
}

export interface QuotationItem {
  id: number;
  quotationCode: string;
  customerId: number;
  createdDate?: string | null;
  note?: string | null;
  subtotal?: number | string;
  discountAmount?: number | string;
  taxAmount?: number | string;
  customer?: {
    id: number;
    customerName: string;
    taxCode?: string | null;
    address?: string | null;
    contactPerson?: string | null;
    email: string | null;
    phone: string | null;
  } | null;
  contract?: {
    id: number;
    contractCode: string;
    contractName?: string | null;
    status: string;
  } | null;
  totalAmount: number | string;
  status: QuoteStatus | string;
  validUntil: string | null;
  paymentTerms?: ApiPaymentTerm[] | null;
  paymentOptions?: ApiPaymentOption[] | null;
  createdAt?: string;
  _count?: {
    items: number;
  };
  items?: QuotationLineItem[];
}

export interface QuoteListResponse {
  items: QuotationItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface QuoteHistoryEntry {
  id: number;
  action?: string;
  description?: string | null;
  createdAt: string;
  user?: {
    id: number;
    username: string;
    fullName?: string | null;
  } | null;
}

export interface CreateQuotePayload {
  customerId: number;
  createdDate?: string;
  validUntil?: string;
  note?: string;
  status?: QuoteStatus;
  items: {
    serviceId?: number;
    description: string;
    quantity: number;
    unitPrice: number;
    discountAmount?: number;
    taxRate?: number;
  }[];
  paymentTerms?: ApiPaymentTerm[];
  paymentOptions?: ApiPaymentOption[];
}

export type UpdateQuotePayload = Partial<CreateQuotePayload>;

// ==========================================
// 2. Interfaces Nghiệm thu (Acceptance)
// ==========================================
export interface AcceptanceRecordItem {
  id: number;
  contractId: number;
  acceptanceCode: string;
  acceptanceDate?: string | null;
  content: string;
  result: AcceptanceResultType | string;
  issues?: string | null;
  evidenceDocumentId?: number | null;
  createdAt: string;
  contract?: {
    id: number;
    contractCode: string;
    contractName?: string | null;
    contractValue?: number | string | null;
    quotationId?: number | null;
    startDate?: string | null;
    endDate?: string | null;
    status?: string;
    customer?: {
      id: number;
      customerName: string;
      taxCode?: string | null;
      address?: string | null;
      phone?: string | null;
      email?: string | null;
      contactPerson?: string | null;
    } | null;
  } | null;
  evidenceDocument?: {
    id: number;
    documentName: string;
    filePath: string;
    fileType?: string | null;
  } | null;
  salesInvoices?: {
    id: number;
    invoiceNumber: string;
    totalAmount?: number | string;
    invoiceStatus: string;
    paymentStatus?: string;
    invoiceDate?: string | null;
  }[];
}

export interface AcceptanceListResponse {
  items: AcceptanceRecordItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface CreateAcceptancePayload {
  contractId: number;
  acceptanceCode?: string;
  acceptanceDate?: string;
  content: string;
  result: AcceptanceResultType;
  issues?: string;
  evidenceDocumentId?: number;
}

export type UpdateAcceptancePayload = Partial<Omit<CreateAcceptancePayload, 'contractId'>>;

// ==========================================
// 3. API FUNCTIONS: Báo giá (Quotes)
// ==========================================

export async function getQuotes(params?: {
  page?: number;
  limit?: number;
  status?: string;
  search?: string;
}): Promise<ApiResponse<QuoteListResponse>> {
  const query = new URLSearchParams();
  if (params?.page) query.append('page', String(params.page));
  if (params?.limit) query.append('limit', String(params.limit));
  if (params?.status) query.append('status', params.status);
  if (params?.search) query.append('search', params.search);

  const qs = query.toString();
  return get<QuoteListResponse>(qs ? `/quotes?${qs}` : '/quotes');
}

export async function getQuoteById(id: number): Promise<ApiResponse<QuotationItem>> {
  return get<QuotationItem>(`/quotes/${id}`);
}

export async function getQuoteHistory(id: number): Promise<ApiResponse<QuoteHistoryEntry[]>> {
  return get<QuoteHistoryEntry[]>(`/quotes/${id}/history`);
}

export async function createQuote(payload: CreateQuotePayload): Promise<ApiResponse<QuotationItem>> {
  return post<QuotationItem>('/quotes', payload);
}

export async function updateQuote(
  id: number,
  payload: UpdateQuotePayload
): Promise<ApiResponse<QuotationItem>> {
  return patch<QuotationItem>(`/quotes/${id}`, payload);
}

export async function updateQuoteStatus(
  id: number,
  status: QuoteStatus
): Promise<ApiResponse<QuotationItem>> {
  return patch<QuotationItem>(`/quotes/${id}/status`, { status });
}

export async function deleteQuote(id: number): Promise<ApiResponse<null>> {
  return del<null>(`/quotes/${id}`);
}

export async function sendQuoteEmail(id: number): Promise<ApiResponse<{ message: string }>> {
  return post<{ message: string }>(`/quotes/${id}/send`);
}

export async function convertQuoteToContract(
  id: number,
  body?: {
    selectedPaymentOption?: number;
    paymentTerms?: ApiPaymentTerm[];
    startDate?: string;
  }
): Promise<ApiResponse<{ contractId?: number; contractCode?: string; message?: string }>> {
  return post<{ contractId?: number; contractCode?: string; message?: string }>(
    `/quotes/${id}/convert-to-contract`,
    body
  );
}

// ==========================================
// 4. API FUNCTIONS: Nghiệm thu (Acceptance)
// ==========================================

export async function getAcceptances(params?: {
  contractId?: number;
  result?: string;
  search?: string;
  page?: number;
  limit?: number;
}): Promise<ApiResponse<AcceptanceListResponse>> {
  const query = new URLSearchParams();
  if (params?.contractId) query.append('contractId', String(params.contractId));
  if (params?.result) query.append('result', params.result);
  if (params?.search) query.append('search', params.search);
  if (params?.page) query.append('page', String(params.page));
  if (params?.limit) query.append('limit', String(params.limit));

  const qs = query.toString();
  return get<AcceptanceListResponse>(qs ? `/acceptances?${qs}` : '/acceptances');
}

export async function getAcceptanceById(id: number): Promise<ApiResponse<AcceptanceRecordItem>> {
  return get<AcceptanceRecordItem>(`/acceptances/${id}`);
}

export async function createAcceptance(
  payload: CreateAcceptancePayload
): Promise<ApiResponse<AcceptanceRecordItem>> {
  return post<AcceptanceRecordItem>('/acceptances', payload);
}

export async function updateAcceptance(
  id: number,
  payload: UpdateAcceptancePayload
): Promise<ApiResponse<AcceptanceRecordItem>> {
  return patch<AcceptanceRecordItem>(`/acceptances/${id}`, payload);
}

export async function uploadAcceptanceEvidence(
  acceptanceId: number,
  file: File
): Promise<ApiResponse<AcceptanceRecordItem>> {
  const formData = new FormData();
  formData.append('file', file);
  return upload<AcceptanceRecordItem>(`/acceptances/${acceptanceId}/evidence`, formData);
}
