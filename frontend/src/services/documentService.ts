// src/services/documentService.ts
import { del, downloadBlob, get, upload } from '../utils/request';
import type { ApiResponse } from '../utils/request';

export interface DocumentUploader {
  id: number;
  username: string;
  fullName?: string | null;
}

export interface DocumentItem {
  id: number;
  documentName: string;
  filePath: string;
  fileType?: string | null;
  fileSize?: number | null;
  documentType?: string | null;
  uploadedBy?: number | null;
  emailMessageId?: number | null;
  uploadedAt?: string;
  createdAt?: string;
  uploader?: DocumentUploader | null;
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

export interface FilterDocumentParams {
  page?: number;
  limit?: number;
  documentType?: string;
  search?: string;
}

export interface UploadDocumentPayload {
  file: File;
  documentName?: string;
  documentType?: string;
  emailMessageId?: number;
}

export async function getDocuments(
  params?: FilterDocumentParams
): Promise<ApiResponse<DocumentListResponse>> {
  const query = new URLSearchParams();
  if (params?.page) query.append('page', String(params.page));
  if (params?.limit) query.append('limit', String(params.limit));
  if (params?.documentType) query.append('documentType', params.documentType);
  if (params?.search) query.append('search', params.search);

  const qs = query.toString();
  return get<DocumentListResponse>(qs ? `/documents?${qs}` : '/documents');
}

export async function getDocumentById(id: number): Promise<ApiResponse<DocumentItem>> {
  return get<DocumentItem>(`/documents/${id}`);
}

export async function uploadDocument(
  payload: UploadDocumentPayload
): Promise<ApiResponse<DocumentItem>> {
  const formData = new FormData();
  formData.append('file', payload.file);
  if (payload.documentName?.trim()) {
    formData.append('documentName', payload.documentName.trim());
  }
  if (payload.documentType?.trim()) {
    formData.append('documentType', payload.documentType.trim());
  }
  if (payload.emailMessageId) {
    formData.append('emailMessageId', String(payload.emailMessageId));
  }
  return upload<DocumentItem>('/documents/upload', formData);
}

export async function downloadDocument(
  id: number,
  defaultFilename = 'tai-lieu'
): Promise<ApiResponse<{ filename: string }>> {
  return downloadBlob(`/documents/${id}/download`, defaultFilename);
}

export async function deleteDocument(
  id: number
): Promise<ApiResponse<{ id?: number; message?: string }>> {
  return del<{ id?: number; message?: string }>(`/documents/${id}`);
}
