// src/services/invoiceService.ts
import { get, patch, post, uploadFormData, type ApiResponse } from '../utils/request';

export interface PurchaseInvoiceDocument {
  id: number;
  documentName: string;
  filePath: string;
  fileType: string;
  fileSize: number | null;
}

export interface PurchaseInvoiceItem {
  id: number;
  supplierName: string;
  invoiceNumber: string;
  sellerTaxCode: string | null;
  buyerTaxCode: string | null;
  invoiceDate: string;
  dueDate: string | null;
  subtotal?: number | null;
  taxAmount?: number | null;
  totalAmount: number;
  paidAmount: number;
  outstandingAmount: number;
  duplicateStatus: 'VALID' | 'DUPLICATE' | string;
  buyerTaxStatus: 'MATCHED' | 'MISMATCHED' | string;
  ocrStatus: 'PENDING' | 'COMPLETED' | 'SUCCESS' | 'FAILED' | string;
  paymentStatus: 'UNPAID' | 'PARTIAL' | 'PAID' | 'OVERDUE' | 'REJECTED' | string;
  documentId: number | null;
  document?: PurchaseInvoiceDocument | null;
  createdAt: string;
  updatedAt: string;
}

export interface PurchaseInvoiceListResponse {
  items: PurchaseInvoiceItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  tabCounts: {
    all: number;
    needsReview: number;
    valid: number;
    rejected: number;
  };
}

export interface UpdatePurchaseInvoicePayload {
  supplierName?: string;
  invoiceNumber?: string;
  sellerTaxCode?: string;
  buyerTaxCode?: string;
  invoiceDate?: string;
  dueDate?: string;
  subtotal?: number;
  taxAmount?: number;
  totalAmount?: number;
}

export interface SalesInvoiceItem {
  id: number;
  invoiceNumber: string;
  invoiceDate: string;
  dueDate?: string | null;
  customerId: number;
  customer?: {
    id: number;
    customerName: string;
    taxCode?: string | null;
    email?: string | null;
    phone?: string | null;
  } | null;
  contract?: {
    id: number;
    contractCode: string;
    contractName?: string | null;
  } | null;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  paidAmount: number;
  outstandingAmount: number;
  invoiceStatus: 'DRAFT' | 'ISSUED' | 'PARTIALLY_PAID' | 'PAID' | 'CANCELLED' | string;
  paymentStatus: 'UNPAID' | 'PARTIALLY_PAID' | 'PAID' | string;
  createdAt: string;
}

export interface SalesInvoiceListResponse {
  items: SalesInvoiceItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface MobileUploadFile {
  uri: string;
  name: string;
  mimeType: string;
}

export interface UploadPurchaseInvoiceResult {
  invoice?: PurchaseInvoiceItem;
  id?: number;
  supplierName?: string;
  invoiceNumber?: string;
  subtotal?: number | null;
  taxAmount?: number | null;
  totalAmount?: number;
  duplicateStatus?: string;
  buyerTaxStatus?: string;
  ocrStatus?: string;
  warnings?: string[];
  alerts?: {
    isDuplicate?: boolean;
    isTaxMismatched?: boolean;
    isOcrFailed?: boolean;
  };
}

export async function getPurchaseInvoices(params?: {
  tab?: 'ALL' | 'NEEDS_REVIEW' | 'VALID' | 'REJECTED';
  search?: string;
  page?: number;
  limit?: number;
}): Promise<ApiResponse<PurchaseInvoiceListResponse>> {
  const query = new URLSearchParams();
  if (params?.tab) query.append('tab', params.tab);
  if (params?.search) query.append('search', params.search);
  if (params?.page) query.append('page', String(params.page));
  if (params?.limit) query.append('limit', String(params.limit));
  const qs = query.toString();
  return get<PurchaseInvoiceListResponse>(
    qs ? `/purchase-invoices?${qs}` : '/purchase-invoices'
  );
}

export async function uploadPurchaseInvoiceFile(
  file: MobileUploadFile
): Promise<ApiResponse<UploadPurchaseInvoiceResult>> {
  const formData = new FormData();
  formData.append('file', {
    uri: file.uri,
    name: file.name,
    type: file.mimeType || 'image/jpeg',
  } as unknown as Blob);
  return uploadFormData<UploadPurchaseInvoiceResult>('/purchase-invoices/upload', formData);
}

export async function syncDemoPurchaseInvoices(): Promise<
  ApiResponse<{ message?: string }>
> {
  return post<{ message?: string }>('/purchase-invoices/sync-demo');
}

export async function updatePurchaseInvoice(
  id: number,
  payload: UpdatePurchaseInvoicePayload
): Promise<ApiResponse<PurchaseInvoiceItem>> {
  return patch<PurchaseInvoiceItem>(`/purchase-invoices/${id}`, payload);
}

export async function confirmPurchaseInvoice(
  id: number
): Promise<ApiResponse<PurchaseInvoiceItem>> {
  return post<PurchaseInvoiceItem>(`/purchase-invoices/${id}/confirm`);
}

export async function rejectPurchaseInvoice(
  id: number,
  reason = 'Hóa đơn trùng lặp hoặc sai thông tin thuế'
): Promise<ApiResponse<PurchaseInvoiceItem>> {
  return post<PurchaseInvoiceItem>(`/purchase-invoices/${id}/reject`, { reason });
}

export async function getSalesInvoices(params?: {
  page?: number;
  limit?: number;
  search?: string;
  invoiceStatus?: string;
}): Promise<ApiResponse<SalesInvoiceListResponse>> {
  const query = new URLSearchParams();
  if (params?.page) query.append('page', String(params.page));
  if (params?.limit) query.append('limit', String(params.limit));
  if (params?.search) query.append('search', params.search);
  if (params?.invoiceStatus) query.append('invoiceStatus', params.invoiceStatus);
  const qs = query.toString();
  return get<SalesInvoiceListResponse>(qs ? `/sales-invoices?${qs}` : '/sales-invoices');
}

export interface SaveSalesInvoicePayload {
  customerId: number;
  contractId?: number;
  invoiceNumber?: string;
  invoiceDate?: string;
  dueDate?: string;
  subtotal: number;
  taxAmount?: number;
  totalAmount?: number;
}

export async function createSalesInvoice(
  payload: SaveSalesInvoicePayload
): Promise<ApiResponse<SalesInvoiceItem>> {
  return post<SalesInvoiceItem>('/sales-invoices', payload);
}

export async function updateSalesInvoice(
  id: number,
  payload: Partial<SaveSalesInvoicePayload>
): Promise<ApiResponse<SalesInvoiceItem>> {
  return patch<SalesInvoiceItem>(`/sales-invoices/${id}`, payload);
}

export async function createSalesInvoiceFromAcceptance(
  acceptanceId: number,
  payload?: { dueDate?: string; taxRate?: number }
): Promise<ApiResponse<SalesInvoiceItem>> {
  return post<SalesInvoiceItem>(
    `/sales-invoices/from-acceptance/${acceptanceId}`,
    payload || {}
  );
}

export async function issueSalesInvoice(id: number): Promise<ApiResponse<SalesInvoiceItem>> {
  return post<SalesInvoiceItem>(`/sales-invoices/${id}/issue`);
}

export async function cancelSalesInvoice(
  id: number,
  reason = 'Hủy hóa đơn theo yêu cầu kế toán'
): Promise<ApiResponse<SalesInvoiceItem>> {
  return post<SalesInvoiceItem>(`/sales-invoices/${id}/cancel`, { reason });
}
