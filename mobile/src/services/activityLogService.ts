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

export async function getActivityLogs(params?: {
  entityType?: string;
  search?: string;
  page?: number;
  limit?: number;
}): Promise<ApiResponse<ActivityLogListResponse>> {
  const query = new URLSearchParams();
  if (params?.entityType?.trim()) query.set('entityType', params.entityType.trim());
  if (params?.search?.trim()) query.set('search', params.search.trim());
  if (params?.page) query.set('page', String(params.page));
  if (params?.limit) query.set('limit', String(params.limit));
  const qs = query.toString();
  return get<ActivityLogListResponse>(qs ? `/activity-logs?${qs}` : '/activity-logs');
}
