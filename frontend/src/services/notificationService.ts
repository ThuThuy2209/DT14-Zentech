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

export const getNotifications = async (params?: {
  isRead?: boolean;
  notificationType?: string;
  page?: number;
  limit?: number;
}): Promise<ApiResponse<NotificationListResponse>> => {
  const query = new URLSearchParams();
  if (params?.isRead !== undefined) query.set('isRead', String(params.isRead));
  if (params?.notificationType) query.set('notificationType', params.notificationType);
  if (params?.page) query.set('page', String(params.page));
  if (params?.limit) query.set('limit', String(params.limit));
  const qs = query.toString();
  return get<NotificationListResponse>(`/notifications${qs ? `?${qs}` : ''}`);
};

export const syncNotificationAlerts = async (): Promise<ApiResponse<SyncAlertsResponse>> => {
  return post<SyncAlertsResponse>('/notifications/sync-alerts');
};

export const markNotificationAsRead = async (
  id: number
): Promise<ApiResponse<NotificationItemData>> => {
  return patch<NotificationItemData>(`/notifications/${id}/read`);
};

export const markAllNotificationsAsRead = async (): Promise<ApiResponse<{ updatedCount: number }>> => {
  return patch<{ updatedCount: number }>('/notifications/read-all');
};

export const deleteNotification = async (
  id: number
): Promise<ApiResponse<{ deletedId: number }>> => {
  return del<{ deletedId: number }>(`/notifications/${id}`);
};