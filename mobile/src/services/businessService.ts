// src/services/businessService.ts
import { get, post, type ApiResponse } from '../utils/request';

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
  createdAt: string;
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
  status: string;
  createdAt: string;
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

export async function sendQuoteEmail(id: number): Promise<ApiResponse<{ message?: string }>> {
  return post<{ message?: string }>(`/quotes/${id}/send`);
}

export async function convertQuoteToContract(
  id: number
): Promise<ApiResponse<{ contractCode?: string; message?: string }>> {
  return post<{ contractCode?: string; message?: string }>(`/quotes/${id}/convert-to-contract`);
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

export async function signContractSandbox(
  id: number
): Promise<ApiResponse<{ message?: string; transactionId?: string }>> {
  return post<{ message?: string; transactionId?: string }>(`/contracts/${id}/sign-sandbox`);
}
