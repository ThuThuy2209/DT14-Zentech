import { get, post, patch, del } from '../utils/request';
import type { ApiResponse } from '../utils/request';
import type { QuotationItem } from './quoteService';
import type { ApiPaymentTerm } from '../utils/paymentSchedule';

// ==========================================
// 1. Interfaces Hợp đồng kinh tế (Contracts)
// ==========================================
export interface ContractSigner {
  id: number;
  contractId: number;
  signerName: string;
  signerEmail: string;
  signerRole: string;
  signingOrder: number;
  signingStatus: 'PENDING' | 'SIGNED' | 'REJECTED' | string;
  signedAt?: string | null;
}

export interface ContractItem {
  id: number;
  contractCode: string;
  contractName: string;
  customerId: number;
  quotationId?: number | null;
  templateVersionId?: number | null;
  documentId?: number | null;
  customer?: {
    id: number;
    customerName: string;
    phone?: string | null;
    email?: string | null;
    taxCode?: string | null;
    address?: string | null;
    contactPerson?: string | null;
  } | null;
  templateVersion?: {
    id: number;
    templateId: number;
    versionNumber: number;
    content?: string;
    template?: {
      id: number;
      templateName: string;
    } | null;
  } | null;
  quotation?: QuotationItem | null;
  contractValue: number | string;
  startDate?: string | null;
  endDate?: string | null;
  contractContent?: string | null;
  paymentTerms?: ApiPaymentTerm[] | null;
  status: 'DRAFT' | 'PENDING_SIGN' | 'SIGNING' | 'SIGNED' | 'REJECTED' | 'EXPIRED' | 'TERMINATED' | string;
  createdAt: string;
  updatedAt: string;
  signers?: ContractSigner[];
  signatureRequests?: ContractSignatureRequestItem[];
  acceptanceRecords?: { id: number; acceptanceCode: string; result: string }[];
  salesInvoices?: { id: number; invoiceNumber: string }[];
  _count?: {
    signers: number;
    signatureRequests: number;
    acceptanceRecords: number;
    salesInvoices: number;
  };
}

export interface ContractListResponse {
  items: ContractItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface FilterContractParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  customerId?: number;
}

export interface CreateContractPayload {
  customerId: number;
  contractName: string;
  contractCode?: string;
  quotationId?: number;
  contractValue: number;
  startDate?: string;
  endDate?: string;
  contractContent?: string;
  status?: string;
  templateVersionId?: number;
  selectedPaymentOption?: number;
  paymentTerms?: ApiPaymentTerm[];
}

export type UpdateContractPayload = Partial<CreateContractPayload>;

export interface ContractSignEventItem {
  id: number;
  eventType: string;
  eventStatus: string;
  eventMessage: string;
  eventTime: string;
}

export interface ContractSignatureRequestItem {
  id: number;
  contractId: number;
  transactionId?: string | null;
  requestStatus: string;
  sentAt?: string | null;
  completedAt?: string | null;
  events?: ContractSignEventItem[];
}

export type SigningStatusResponse = ContractSignatureRequestItem[];

// ==========================================
// 2. API FUNCTIONS: Hợp đồng (Contracts)
// ==========================================

/**
 * 1. Xem danh sách hợp đồng (có tìm kiếm, lọc trạng thái, phân trang)
 * GET /api/v1/contracts
 */
export async function getContracts(
  params?: FilterContractParams
): Promise<ApiResponse<ContractListResponse>> {
  const query = new URLSearchParams();
  if (params?.page) query.append('page', params.page.toString());
  if (params?.limit) query.append('limit', params.limit.toString());
  if (params?.search) query.append('search', params.search);
  if (params?.status) query.append('status', params.status);
  if (params?.customerId) query.append('customerId', params.customerId.toString());

  const queryString = query.toString();
  const endpoint = queryString ? `/contracts?${queryString}` : '/contracts';
  return get<ContractListResponse>(endpoint);
}

/**
 * 2. Xem chi tiết 1 hợp đồng
 * GET /api/v1/contracts/:id
 */
export async function getContractById(id: number): Promise<ApiResponse<ContractItem>> {
  return get<ContractItem>(`/contracts/${id}`);
}

/**
 * 3. Tạo hợp đồng mới
 * POST /api/v1/contracts
 */
export async function createContract(
  payload: CreateContractPayload
): Promise<ApiResponse<ContractItem>> {
  return post<ContractItem>('/contracts', payload);
}

/**
 * 4. Cập nhật thông tin hợp đồng
 * PATCH /api/v1/contracts/:id
 */
export async function updateContract(
  id: number,
  payload: UpdateContractPayload
): Promise<ApiResponse<ContractItem>> {
  return patch<ContractItem>(`/contracts/${id}`, payload);
}

/**
 * 5. Xóa hợp đồng
 * DELETE /api/v1/contracts/:id
 */
export async function deleteContract(id: number): Promise<ApiResponse<{ message: string }>> {
  return del<{ message: string }>(`/contracts/${id}`);
}

/**
 * 6. Ký số Sandbox (VNPT SmartCA Sandbox)
 * POST /api/v1/contracts/:id/sign-sandbox
 */
export async function signContractSandbox(
  id: number
): Promise<ApiResponse<{ message: string; transactionId?: string }>> {
  return post<{ message: string; transactionId?: string }>(`/contracts/${id}/sign-sandbox`);
}

/**
 * 7. Xem tiến trình ký số Sandbox
 * GET /api/v1/contracts/:id/signing-status
 */
export async function getContractSigningStatus(
  id: number
): Promise<ApiResponse<SigningStatusResponse>> {
  return get<SigningStatusResponse>(`/contracts/${id}/signing-status`);
}

export interface ContractTemplateVersionItem {
  id: number;
  templateId: number;
  versionNumber: number;
  content: string;
  placeholderConfig?: {
    placeholders?: string[];
    fields?: string[];
    [key: string]: unknown;
  } | null;
  createdAt?: string;
}

export interface ContractTemplateItem {
  id: number;
  companyId?: number | null;
  templateName: string;
  description?: string | null;
  status: string;
  createdAt?: string;
  versions?: ContractTemplateVersionItem[];
}

export interface CreateContractTemplatePayload {
  templateName: string;
  description?: string;
  content: string;
  placeholderConfig?: Record<string, unknown>;
}

export interface AddContractSignerPayload {
  signerName: string;
  signerEmail: string;
  signerRole?: string;
  signingOrder?: number;
}

/**
 * 8. Lấy danh sách mẫu hợp đồng
 * GET /api/v1/contracts/templates
 */
export async function getContractTemplates(): Promise<ApiResponse<ContractTemplateItem[]>> {
  return get<ContractTemplateItem[]>('/contracts/templates');
}

/**
 * 9. Tạo mới mẫu hợp đồng kèm phiên bản 1
 * POST /api/v1/contracts/templates
 */
export async function createContractTemplate(
  payload: CreateContractTemplatePayload
): Promise<ApiResponse<ContractTemplateItem>> {
  return post<ContractTemplateItem>('/contracts/templates', payload);
}

/**
 * 10. Lấy danh sách người ký của hợp đồng
 * GET /api/v1/contracts/:id/signers
 */
export async function getContractSigners(contractId: number): Promise<ApiResponse<ContractSigner[]>> {
  return get<ContractSigner[]>(`/contracts/${contractId}/signers`);
}

/**
 * 11. Thêm người ký vào hợp đồng
 * POST /api/v1/contracts/:id/signers
 */
export async function addContractSigner(
  contractId: number,
  payload: AddContractSignerPayload
): Promise<ApiResponse<ContractSigner>> {
  return post<ContractSigner>(`/contracts/${contractId}/signers`, payload);
}
