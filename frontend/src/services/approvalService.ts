// src/services/approvalService.ts
import { get, patch, post } from '../utils/request';
import type { ApiResponse } from '../utils/request';

export type ApprovalType =
  | 'DEBT_REMINDER'
  | 'PURCHASE_INVOICE'
  | 'CONTRACT'
  | 'TAX_DECLARATION'
  | string;

export interface ApprovalEmailLogItem {
  id: number;
  approvalId?: number;
  recipient?: string | null;
  subject?: string | null;
  content?: string | null;
  sendStatus?: 'PENDING' | 'SENT' | 'FAILED' | string;
  sentAt?: string | null;
  errorMessage?: string | null;
  createdAt?: string;
  approvalRequest?: {
    id: number;
    approvalType: ApprovalType;
    title: string;
    status: string;
  } | null;
}

export interface EmailLogListResponse {
  items: ApprovalEmailLogItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface FilterEmailLogParams {
  sendStatus?: string;
  approvalId?: number;
  search?: string;
  fromDate?: string;
  toDate?: string;
  page?: number;
  limit?: number;
}

export interface ApprovalRequestItem {
  id: number;
  approvalType: ApprovalType;
  referenceId?: number | null;
  title: string;
  content?: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | string;
  rejectionReason?: string | null;
  reviewedAt?: string | null;
  reviewer?: {
    id: number;
    fullName?: string | null;
    email?: string | null;
  } | null;
  createdAt: string;
  updatedAt?: string;
  emailLogs?: ApprovalEmailLogItem[];
}

export interface ApprovalListResponse {
  items: ApprovalRequestItem[];
  total: number;
  pendingCount: number;
  page: number;
  limit: number;
  totalPages: number;
}

export async function getApprovals(params?: {
  page?: number;
  limit?: number;
  status?: string;
  approvalType?: string;
  search?: string;
}): Promise<ApiResponse<ApprovalListResponse>> {
  const query = new URLSearchParams();
  if (params?.page) query.append('page', String(params.page));
  if (params?.limit) query.append('limit', String(params.limit));
  if (params?.status) query.append('status', params.status);
  if (params?.approvalType) query.append('approvalType', params.approvalType);
  if (params?.search) query.append('search', params.search);

  const qs = query.toString();
  return get<ApprovalListResponse>(qs ? `/approvals?${qs}` : '/approvals');
}

export async function getApprovalById(id: number): Promise<ApiResponse<ApprovalRequestItem>> {
  return get<ApprovalRequestItem>(`/approvals/${id}`);
}

export async function updateApproval(
  id: number,
  payload: { title?: string; content?: string; recipient?: string; subject?: string }
): Promise<ApiResponse<ApprovalRequestItem>> {
  return patch<ApprovalRequestItem>(`/approvals/${id}`, payload);
}

export async function approveRequest(
  id: number
): Promise<ApiResponse<{ message?: string; approval?: ApprovalRequestItem }>> {
  return post<{ message?: string; approval?: ApprovalRequestItem }>(`/approvals/${id}/approve`);
}

export async function rejectRequest(
  id: number,
  rejectionReason: string
): Promise<ApiResponse<{ message?: string; approval?: ApprovalRequestItem }>> {
  return post<{ message?: string; approval?: ApprovalRequestItem }>(`/approvals/${id}/reject`, {
    rejectionReason,
  });
}

export async function sendApprovalEmail(
  id: number,
  payload?: { recipient?: string; subject?: string; content?: string }
): Promise<ApiResponse<{ message?: string }>> {
  return post<{ message?: string }>(`/approvals/${id}/send-email`, payload || {});
}

export async function getApprovalEmailLogs(
  params?: FilterEmailLogParams
): Promise<ApiResponse<EmailLogListResponse>> {
  const query = new URLSearchParams();
  if (params?.sendStatus) query.append('sendStatus', params.sendStatus);
  if (params?.approvalId) query.append('approvalId', String(params.approvalId));
  if (params?.search) query.append('search', params.search);
  if (params?.fromDate) query.append('fromDate', params.fromDate);
  if (params?.toDate) query.append('toDate', params.toDate);
  if (params?.page) query.append('page', String(params.page));
  if (params?.limit) query.append('limit', String(params.limit));

  const qs = query.toString();
  return get<EmailLogListResponse>(qs ? `/approvals/email-logs?${qs}` : '/approvals/email-logs');
}
