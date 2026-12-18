import { API_BASE_URL } from '../constants/api';
import { getAccessToken } from './authStorage';

export interface ApiResponse<T = any> {
  success: boolean;
  message?: string;
  data?: T;
  errorCode?: string;
}

/**
 * Hàm gọi API tổng quát tự động đính kèm Token đăng nhập
 */
export async function request<T = any>(
  endpoint: string,
  options: RequestInit = {}
): Promise<ApiResponse<T>> {
  const token = getAccessToken();
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;

  const headers: Record<string, string> = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...((options.headers as Record<string, string>) || {}),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const url = `${API_BASE_URL}${cleanEndpoint}`;

  try {
    const response = await fetch(url, {
      ...options,
      headers,
    });

    const resData = await response.json();

    if (!response.ok) {
      return {
        success: false,
        message: resData.message || `Lỗi máy chủ (${response.status})`,
        errorCode: resData.errorCode || `HTTP_${response.status}`,
        data: null as any,
      };
    }

    return resData;
  } catch (error: any) {
    console.error(`[API Error] ${url}:`, error);
    return {
      success: false,
      message: 'Không thể kết nối đến máy chủ Backend (Port 8080). Vui lòng đảm bảo backend đang chạy!',
      errorCode: 'NETWORK_ERROR',
      data: null as any,
    };
  }
}

// Các hàm tiện ích dùng cho toàn bộ dự án
export const get = <T = any>(endpoint: string) => request<T>(endpoint, { method: 'GET' });
export const post = <T = any>(endpoint: string, body?: any) => request<T>(endpoint, { method: 'POST', body: body ? JSON.stringify(body) : undefined });
export const patch = <T = any>(endpoint: string, body?: any) => request<T>(endpoint, { method: 'PATCH', body: body ? JSON.stringify(body) : undefined });
export const put = <T = any>(endpoint: string, body?: any) => request<T>(endpoint, { method: 'PUT', body: body ? JSON.stringify(body) : undefined });
export const del = <T = any>(endpoint: string) => request<T>(endpoint, { method: 'DELETE' });
export const upload = <T = any>(endpoint: string, formData: FormData) => request<T>(endpoint, { method: 'POST', body: formData });

/**
 * Tải tệp nhị phân (.xlsx, .pdf, ...) kèm token xác thực và tự động kích hoạt tải xuống
 */
export async function downloadBlob(
  endpoint: string,
  defaultFilename: string
): Promise<ApiResponse<{ filename: string }>> {
  const token = getAccessToken();
  const headers: Record<string, string> = {};
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const url = `${API_BASE_URL}${cleanEndpoint}`;

  try {
    const response = await fetch(url, { method: 'GET', headers });

    if (!response.ok) {
      let message = `Không thể tải tệp (${response.status})`;
      try {
        const errData = await response.json();
        if (errData?.message) message = errData.message;
      } catch {
        // Phản hồi lỗi không phải JSON
      }
      return {
        success: false,
        message,
        errorCode: `HTTP_${response.status}`,
      };
    }

    const disposition = response.headers.get('Content-Disposition') || '';
    const filenameMatch = disposition.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i);
    const filename = filenameMatch?.[1] ? decodeURIComponent(filenameMatch[1]) : defaultFilename;

    const blob = await response.blob();
    const blobUrl = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(blobUrl);

    return {
      success: true,
      message: `Đã xuất tệp ${filename} thành công!`,
      data: { filename },
    };
  } catch {
    return {
      success: false,
      message: 'Không thể kết nối tới máy chủ để tải báo cáo.',
      errorCode: 'NETWORK_ERROR',
    };
  }
}
