// src/services/businessService.ts
import { del, get, patch, post, uploadFormData, type ApiResponse } from '../utils/request';
import type { ApiPaymentTerm } from '../utils/paymentSchedule';

export type { ApiPaymentTerm };

export interface CustomerItem {
  id: number;
  customerName: string;
  taxCode: string | null;
  address: string | null;
  email: string | null;
  phone: string | null;
  contactPerson: string | null;
  status: 'ACTIVE' | 'INACTIVE' | string;
  _count?: {
    quotations: number;
    contracts: number;
    salesInvoices: number;
  };
}

export interface CreateCustomerPayload {
  customerName: string;
  taxCode?: string;
  contactPerson?: string;
  phone?: string;
  email?: string;
  address?: string;
  status?: 'ACTIVE' | 'INACTIVE';
}

export interface QuotationLineItem {
  id?: number;
  serviceId?: number | null;
  description?: string;
  serviceName?: string;
  quantity: number;
  unitPrice: number;
  totalPrice?: number;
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

export interface QuotationItem {
  id: number;
  quotationCode: string;
  customerId: number;
  note?: string | null;
  customer?: {
    id: number;
    customerName: string;
    email?: string | null;
  } | null;
  totalAmount: number;
  status: string;
  validUntil: string | null;
  paymentTerms?: ApiPaymentTerm[] | null;
  createdAt: string;
  items?: QuotationLineItem[];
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
    taxRate?: number;
  }[];
  paymentTerms?: ApiPaymentTerm[];
}

export interface ContractSigner {
  id: number;
  contractId: number;
  signerName: string;
  signerEmail: string;
  signerRole: string;
  signingOrder: number;
  signingStatus: string;
  signedAt?: string | null;
}

export interface ContractTemplateItem {
  id: number;
  templateName: string;
  description?: string | null;
  versions?: { id: number; versionNumber: number; content: string }[];
}

export interface SigningStatusResponse {
  contractId: number;
  status: string;
  transactionId?: string;
  events?: {
    eventType: string;
    eventStatus: string;
    eventMessage: string;
    eventTime: string;
  }[];
}

export interface ContractItem {
  id: number;
  contractCode: string;
  contractName: string;
  customerId: number;
  customer?: {
    id: number;
    customerName: string;
    taxCode?: string | null;
  } | null;
  contractValue: number;
  startDate?: string | null;
  endDate?: string | null;
  contractContent?: string | null;
  paymentTerms?: ApiPaymentTerm[] | null;
  status: string;
  createdAt: string;
  signers?: ContractSigner[];
}

export interface SaveContractPayload {
  customerId: number;
  contractName: string;
  contractCode?: string;
  contractValue: number;
  startDate?: string;
  endDate?: string;
  contractContent?: string;
  templateVersionId?: number;
  paymentTerms?: ApiPaymentTerm[];
}

export type AcceptanceResultType = 'PASSED' | 'FAILED' | 'NEED_FIX';

export interface AcceptanceRecordItem {
  id: number;
  contractId: number;
  acceptanceCode: string;
  acceptanceDate?: string | null;
  content: string;
  result: AcceptanceResultType | string;
  issues?: string | null;
  evidenceDocument?: {
    id: number;
    documentName: string;
    fileType?: string | null;
  } | null;
  contract?: {
    id: number;
    contractCode: string;
    contractName?: string | null;
    customer?: { id: number; customerName: string } | null;
  } | null;
  salesInvoices?: { id: number; invoiceNumber: string; invoiceStatus: string }[];
  createdAt: string;
}

export interface SaveAcceptancePayload {
  contractId: number;
  acceptanceCode?: string;
  acceptanceDate?: string;
  content: string;
  result: AcceptanceResultType;
  issues?: string;
}

export interface CatalogServiceItem {
  id: number;
  serviceName: string;
  description: string | null;
  unit: string | null;
  unitPrice: number | string;
  status: 'ACTIVE' | 'INACTIVE' | string;
  createdAt: string;
  _count?: {
    quotationItems: number;
  };
}

export interface SaveCatalogServicePayload {
  serviceName: string;
  description?: string;
  unit?: string;
  unitPrice: number;
  status?: 'ACTIVE' | 'INACTIVE';
}

export async function getCustomers(params?: {
  search?: string;
  page?: number;
  limit?: number;
}): Promise<ApiResponse<{ items: CustomerItem[]; total: number }>> {
  const query = new URLSearchParams();
  if (params?.search) query.append('search', params.search);
  if (params?.page) query.append('page', String(params.page));
  if (params?.limit) query.append('limit', String(params.limit));
  const qs = query.toString();
  return get<{ items: CustomerItem[]; total: number }>(qs ? `/customers?${qs}` : '/customers');
}

export async function createCustomer(
  payload: CreateCustomerPayload
): Promise<ApiResponse<CustomerItem>> {
  return post<CustomerItem>('/customers', payload);
}

export async function updateCustomer(
  id: number,
  payload: Partial<CreateCustomerPayload>
): Promise<ApiResponse<CustomerItem>> {
  return patch<CustomerItem>(`/customers/${id}`, payload);
}

export async function deleteCustomer(
  id: number
): Promise<ApiResponse<{ isSoftDeleted?: boolean }>> {
  return del<{ isSoftDeleted?: boolean }>(`/customers/${id}`);
}

export async function getQuotes(params?: {
  search?: string;
  page?: number;
  limit?: number;
}): Promise<ApiResponse<{ items: QuotationItem[]; total: number }>> {
  const query = new URLSearchParams();
  if (params?.search) query.append('search', params.search);
  if (params?.page) query.append('page', String(params.page));
  if (params?.limit) query.append('limit', String(params.limit));
  const qs = query.toString();
  return get<{ items: QuotationItem[]; total: number }>(qs ? `/quotes?${qs}` : '/quotes');
}

export async function getQuoteById(id: number): Promise<ApiResponse<QuotationItem>> {
  return get<QuotationItem>(`/quotes/${id}`);
}

export async function getQuoteHistory(
  id: number
): Promise<ApiResponse<QuoteHistoryEntry[]>> {
  return get<QuoteHistoryEntry[]>(`/quotes/${id}/history`);
}

export async function createQuote(
  payload: CreateQuotePayload
): Promise<ApiResponse<QuotationItem>> {
  return post<QuotationItem>('/quotes', payload);
}

export async function updateQuoteStatus(
  id: number,
  status: 'DRAFT' | 'SENT' | 'ACCEPTED' | 'REJECTED' | 'EXPIRED'
): Promise<ApiResponse<QuotationItem>> {
  return patch<QuotationItem>(`/quotes/${id}/status`, { status });
}

export async function deleteQuote(id: number): Promise<ApiResponse<null>> {
  return del<null>(`/quotes/${id}`);
}

export async function sendQuoteEmail(id: number): Promise<ApiResponse<{ message?: string }>> {
  return post<{ message?: string }>(`/quotes/${id}/send`);
}

export async function convertQuoteToContract(
  id: number,
  body?: {
    selectedPaymentOption?: number;
    paymentTerms?: ApiPaymentTerm[];
    startDate?: string;
  }
): Promise<ApiResponse<{ contractCode?: string; message?: string }>> {
  return post<{ contractCode?: string; message?: string }>(
    `/quotes/${id}/convert-to-contract`,
    body
  );
}

export async function getContracts(params?: {
  search?: string;
  page?: number;
  limit?: number;
}): Promise<ApiResponse<{ items: ContractItem[]; total: number }>> {
  const query = new URLSearchParams();
  if (params?.search) query.append('search', params.search);
  if (params?.page) query.append('page', String(params.page));
  if (params?.limit) query.append('limit', String(params.limit));
  const qs = query.toString();
  return get<{ items: ContractItem[]; total: number }>(qs ? `/contracts?${qs}` : '/contracts');
}

export async function getContractById(id: number): Promise<ApiResponse<ContractItem>> {
  return get<ContractItem>(`/contracts/${id}`);
}

export async function createContract(
  payload: SaveContractPayload
): Promise<ApiResponse<ContractItem>> {
  return post<ContractItem>('/contracts', payload);
}

export async function updateContract(
  id: number,
  payload: Partial<SaveContractPayload>
): Promise<ApiResponse<ContractItem>> {
  return patch<ContractItem>(`/contracts/${id}`, payload);
}

export async function deleteContract(id: number): Promise<ApiResponse<{ message?: string }>> {
  return del<{ message?: string }>(`/contracts/${id}`);
}

export async function getContractTemplates(): Promise<ApiResponse<ContractTemplateItem[]>> {
  return get<ContractTemplateItem[]>('/contracts/templates');
}

export async function getContractSigners(
  contractId: number
): Promise<ApiResponse<ContractSigner[]>> {
  return get<ContractSigner[]>(`/contracts/${contractId}/signers`);
}

export async function addContractSigner(
  contractId: number,
  payload: {
    signerName: string;
    signerEmail: string;
    signerRole?: string;
    signingOrder?: number;
  }
): Promise<ApiResponse<ContractSigner>> {
  return post<ContractSigner>(`/contracts/${contractId}/signers`, payload);
}

export async function getContractSigningStatus(
  id: number
): Promise<ApiResponse<SigningStatusResponse>> {
  return get<SigningStatusResponse>(`/contracts/${id}/signing-status`);
}

export async function signContractSandbox(
  id: number
): Promise<ApiResponse<{ message?: string; transactionId?: string }>> {
  return post<{ message?: string; transactionId?: string }>(`/contracts/${id}/sign-sandbox`);
}

export async function getAcceptances(params?: {
  search?: string;
  page?: number;
  limit?: number;
}): Promise<ApiResponse<{ items: AcceptanceRecordItem[]; total: number }>> {
  const query = new URLSearchParams();
  if (params?.search) query.append('search', params.search);
  if (params?.page) query.append('page', String(params.page));
  if (params?.limit) query.append('limit', String(params.limit));
  const qs = query.toString();
  return get<{ items: AcceptanceRecordItem[]; total: number }>(
    qs ? `/acceptances?${qs}` : '/acceptances'
  );
}

export async function createAcceptance(
  payload: SaveAcceptancePayload
): Promise<ApiResponse<AcceptanceRecordItem>> {
  return post<AcceptanceRecordItem>('/acceptances', payload);
}

export async function updateAcceptance(
  id: number,
  payload: Partial<Omit<SaveAcceptancePayload, 'contractId'>>
): Promise<ApiResponse<AcceptanceRecordItem>> {
  return patch<AcceptanceRecordItem>(`/acceptances/${id}`, payload);
}

export async function uploadAcceptanceEvidence(
  acceptanceId: number,
  file: { uri: string; name: string; mimeType: string }
): Promise<ApiResponse<AcceptanceRecordItem>> {
  const formData = new FormData();
  formData.append('file', {
    uri: file.uri,
    name: file.name,
    type: file.mimeType || 'application/pdf',
  } as unknown as Blob);
  return uploadFormData<AcceptanceRecordItem>(`/acceptances/${acceptanceId}/evidence`, formData);
}

export async function getCatalogServices(params?: {
  search?: string;
  page?: number;
  limit?: number;
}): Promise<ApiResponse<{ items: CatalogServiceItem[]; total: number }>> {
  const query = new URLSearchParams();
  if (params?.search) query.append('search', params.search);
  if (params?.page) query.append('page', String(params.page));
  if (params?.limit) query.append('limit', String(params.limit));
  const qs = query.toString();
  return get<{ items: CatalogServiceItem[]; total: number }>(qs ? `/services?${qs}` : '/services');
}

export async function createCatalogService(
  payload: SaveCatalogServicePayload
): Promise<ApiResponse<CatalogServiceItem>> {
  return post<CatalogServiceItem>('/services', payload);
}

export async function updateCatalogService(
  id: number,
  payload: Partial<SaveCatalogServicePayload>
): Promise<ApiResponse<CatalogServiceItem>> {
  return patch<CatalogServiceItem>(`/services/${id}`, payload);
}

export async function toggleCatalogServiceStatus(
  id: number,
  status: 'ACTIVE' | 'INACTIVE'
): Promise<ApiResponse<CatalogServiceItem>> {
  return patch<CatalogServiceItem>(`/services/${id}/status`, { status });
}

export async function deleteCatalogService(
  id: number
): Promise<ApiResponse<{ isSoftDeleted?: boolean }>> {
  return del<{ isSoftDeleted?: boolean }>(`/services/${id}`);
}
