// src/services/notificationService.ts
import { del, get, patch, post, type ApiResponse } from '../utils/request';

export interface NotificationItemData {
  id: number;
  userId: number;
  title: string;
  content?: string | null;
  notificationType: string;
  referenceId?: number | null;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationListResponse {
  items: NotificationItemData[];
  total: number;
  unreadCount: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface SyncAlertsResponse {
  createdCount: number;
  message: string;
}

export async function getNotifications(params?: {
  isRead?: boolean;
  page?: number;
  limit?: number;
}): Promise<ApiResponse<NotificationListResponse>> {
  const query = new URLSearchParams();
  if (params?.isRead !== undefined) query.append('isRead', String(params.isRead));
  if (params?.page) query.append('page', String(params.page));
  if (params?.limit) query.append('limit', String(params.limit));
  const qs = query.toString();
  return get<NotificationListResponse>(qs ? `/notifications?${qs}` : '/notifications');
}

export async function syncNotificationAlerts(): Promise<ApiResponse<SyncAlertsResponse>> {
  return post<SyncAlertsResponse>('/notifications/sync-alerts');
}

export async function markNotificationAsRead(
  id: number
): Promise<ApiResponse<NotificationItemData>> {
  return patch<NotificationItemData>(`/notifications/${id}/read`);
}

export async function markAllNotificationsAsRead(): Promise<
  ApiResponse<{ updatedCount: number }>
> {
  return patch<{ updatedCount: number }>('/notifications/read-all');
}

export async function deleteNotification(
  id: number
): Promise<ApiResponse<{ deletedId: number }>> {
  return del<{ deletedId: number }>(`/notifications/${id}`);
}
