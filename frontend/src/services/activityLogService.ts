// src/services/activityLogService.ts
import { get, type ApiResponse } from '../utils/request';

export interface ActivityLogUser {
  id: number;
  username: string;
  fullName?: string | null;
}

export interface ActivityLogItem {
  id: number;
  userId?: number | null;
  action: string;
  entityType: string;
  entityId: number;
  description?: string | null;
  createdAt: string;
  user?: ActivityLogUser | null;
}

export interface ActivityLogListResponse {
  items: ActivityLogItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface FilterActivityLogParams {
  action?: string;
  entityType?: string;
  search?: string;
  fromDate?: string;
  toDate?: string;
  page?: number;
  limit?: number;
}

export const getActivityLogs = async (
  params?: FilterActivityLogParams
): Promise<ApiResponse<ActivityLogListResponse>> => {
  const query = new URLSearchParams();
  if (params?.action?.trim()) query.set('action', params.action.trim());
  if (params?.entityType?.trim()) query.set('entityType', params.entityType.trim());
  if (params?.search?.trim()) query.set('search', params.search.trim());
  if (params?.fromDate?.trim()) query.set('fromDate', params.fromDate.trim());
  if (params?.toDate?.trim()) query.set('toDate', params.toDate.trim());
  if (params?.page) query.set('page', String(params.page));
  if (params?.limit) query.set('limit', String(params.limit));
  const qs = query.toString();
  return get<ActivityLogListResponse>(`/activity-logs${qs ? `?${qs}` : ''}`);
};

export const getActivityLogById = async (
  id: number
): Promise<ApiResponse<ActivityLogItem>> => {
  return get<ActivityLogItem>(`/activity-logs/${id}`);
};