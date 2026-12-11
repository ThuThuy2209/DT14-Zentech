import { get, post, patch, del, upload } from '../utils/request';
import type { ApiResponse } from '../utils/request';
import type { AcceptanceResultType } from '../constants/status.constant';

// ==========================================
// 1. Interfaces Dịch vụ (Services)
// ==========================================
export interface ServiceItem {
  id: number;
  serviceCode: string;
  serviceName: string;
  category: string;
  unitPrice: number;
  unit: string;
  description?: string | null;
  status: 'ACTIVE' | 'INACTIVE' | string;
  createdAt: string;
}

export interface CreateServicePayload {
  serviceCode?: string;
  serviceName: string;
  category: string;
  unitPrice: number;
  unit?: string;
  description?: string;
}

// ==========================================
// 2. Interfaces Báo giá (Quotes)
// ==========================================
export interface QuotationItem {
  id: number;
  quotationCode: string;
  customerId: number;
  customer?: {
    id: number;
    customerName: string;
    taxCode?: string | null;
    email: string | null;
    phone: string | null;
  } | null;
  contract?: {
    id: number;
    contractCode: string;
    status: string;
  } | null;
  totalAmount: number;
  status: 'DRAFT' | 'SENT' | 'ACCEPTED' | 'REJECTED' | 'EXPIRED' | 'CONVERTED' | string;
  validUntil: string | null;
  createdAt: string;
  _count?: {
    items: number;
  };
  items?: {
    serviceId?: number | null;
    description?: string;
    serviceName?: string;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
  }[];
}

export interface QuoteListResponse {
  items: QuotationItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface CreateQuotePayload {
  customerId: number;
  validUntil?: string;
  note?: string;
  items: {
    serviceId?: number;
    description: string;
    quantity: number;
    unitPrice: number;
    discountAmount?: number;
    taxRate?: number;
  }[];
}

// ==========================================
// 3. Interfaces Nghiệm thu (Acceptance)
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
    customer?: {
      id: number;
      customerName: string;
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
    invoiceStatus: string;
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

// ==========================================
// 4. API FUNCTIONS: Dịch vụ (Services)
// ==========================================

export async function getServices(search?: string): Promise<ApiResponse<ServiceItem[]>> {
  const endpoint = search ? `/services?search=${encodeURIComponent(search)}` : '/services';
  return get<ServiceItem[]>(endpoint);
}

export async function createService(payload: CreateServicePayload): Promise<ApiResponse<ServiceItem>> {
  return post<ServiceItem>('/services', payload);
}

export async function updateService(id: number, payload: Partial<CreateServicePayload>): Promise<ApiResponse<ServiceItem>> {
  return patch<ServiceItem>(`/services/${id}`, payload);
}

export async function deleteService(id: number): Promise<ApiResponse<{ message: string }>> {
  return del<{ message: string }>(`/services/${id}`);
}

// ==========================================
// 5. API FUNCTIONS: Báo giá (Quotes)
// ==========================================

export async function getQuotes(params?: {
  page?: number;
  limit?: number;
  status?: string;
  search?: string;
}): Promise<ApiResponse<QuoteListResponse>> {
  const query = new URLSearchParams();
  if (params?.page) query.append('page', params.page.toString());
  if (params?.limit) query.append('limit', params.limit.toString());
  if (params?.status) query.append('status', params.status);
  if (params?.search) query.append('search', params.search);

  const queryString = query.toString();
  const endpoint = queryString ? `/quotes?${queryString}` : '/quotes';
  return get<QuoteListResponse>(endpoint);
}

export async function createQuote(payload: CreateQuotePayload): Promise<ApiResponse<QuotationItem>> {
  return post<QuotationItem>('/quotes', payload);
}

export async function sendQuoteEmail(id: number): Promise<ApiResponse<{ message: string }>> {
  return post<{ message: string }>(`/quotes/${id}/send`);
}

export async function convertQuoteToContract(id: number): Promise<ApiResponse<{ contractId: number; message: string }>> {
  return post<{ contractId: number; message: string }>(`/quotes/${id}/convert-to-contract`);
}

// ==========================================
// 6. API FUNCTIONS: Nghiệm thu (Acceptance)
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

export async function createAcceptance(
  payload: CreateAcceptancePayload
): Promise<ApiResponse<AcceptanceRecordItem>> {
  return post<AcceptanceRecordItem>('/acceptances', payload);
}

export async function uploadAcceptanceEvidence(
  acceptanceId: number,
  file: File
): Promise<ApiResponse<AcceptanceRecordItem>> {
  const formData = new FormData();
  formData.append('file', file);
  return upload<AcceptanceRecordItem>(`/acceptances/${acceptanceId}/evidence`, formData);
}
