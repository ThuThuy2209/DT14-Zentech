// src/services/documentService.ts
import { del, get, uploadFormData, type ApiResponse } from '../utils/request';

export interface DocumentItem {
  id: number;
  documentName: string;
  filePath: string;
  fileType?: string | null;
  fileSize?: number | null;
  documentType?: string | null;
  uploadedAt?: string;
  createdAt?: string;
  uploader?: {
    id: number;
    username: string;
    fullName?: string | null;
  } | null;
}

export interface DocumentSummaryCounts {
  totalAll: number;
  contractCount: number;
  invoiceCount: number;
  acceptanceCount: number;
  taxLegalCount: number;
  otherCount: number;
}

export interface DocumentListResponse {
  items: DocumentItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  summary?: DocumentSummaryCounts;
}

export async function getDocuments(params?: {
  page?: number;
  limit?: number;
  documentType?: string;
  search?: string;
}): Promise<ApiResponse<DocumentListResponse>> {
  const query = new URLSearchParams();
  if (params?.page) query.append('page', String(params.page));
  if (params?.limit) query.append('limit', String(params.limit));
  if (params?.documentType) query.append('documentType', params.documentType);
  if (params?.search) query.append('search', params.search);
  const qs = query.toString();
  return get<DocumentListResponse>(qs ? `/documents?${qs}` : '/documents');
}

export async function uploadMobileDocument(payload: {
  uri: string;
  name: string;
  mimeType: string;
  documentName?: string;
  documentType?: string;
}): Promise<ApiResponse<DocumentItem>> {
  const formData = new FormData();
  formData.append('file', {
    uri: payload.uri,
    name: payload.name,
    type: payload.mimeType,
  } as unknown as Blob);
  if (payload.documentName?.trim()) {
    formData.append('documentName', payload.documentName.trim());
  }
  if (payload.documentType?.trim()) {
    formData.append('documentType', payload.documentType.trim());
  }
  return uploadFormData<DocumentItem>('/documents/upload', formData);
}

export async function deleteDocument(
  id: number
): Promise<ApiResponse<{ id?: number; message?: string }>> {
  return del<{ id?: number; message?: string }>(`/documents/${id}`);
}
