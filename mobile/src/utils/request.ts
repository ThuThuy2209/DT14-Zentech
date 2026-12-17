// src/utils/request.ts
import { getAccessToken, getApiBaseUrl } from './storage';

export interface ApiResponse<T = unknown> {
  success: boolean;
  message?: string;
  data?: T;
  errorCode?: string;
}

type UnauthorizedListener = () => void;
let unauthorizedListener: UnauthorizedListener | null = null;

export const setUnauthorizedListener = (listener: UnauthorizedListener | null): void => {
  unauthorizedListener = listener;
};

const REQUEST_TIMEOUT_MS = 15000;
export const AI_REQUEST_TIMEOUT_MS = 60000;
const UPLOAD_TIMEOUT_MS = 60000;

/**
 * HTTP Client dùng chung cho toàn bộ ứng dụng Mobile.
 * Tự động đính kèm JWT từ AsyncStorage, xử lý timeout và báo lỗi tiếng Việt rõ ràng.
 */
export async function request<T = unknown>(
  endpoint: string,
  options: RequestInit = {},
  timeoutMs = REQUEST_TIMEOUT_MS
): Promise<ApiResponse<T>> {
  const [token, baseUrl] = await Promise.all([getAccessToken(), getApiBaseUrl()]);
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;

  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...((options.headers as Record<string, string>) || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const url = `${baseUrl}${cleanEndpoint}`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      ...options,
      headers,
      signal: controller.signal,
    });

    const rawText = await response.text();
    let parsed: Record<string, unknown> = {};
    try {
      parsed = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : {};
    } catch {
      parsed = {};
    }

    if (response.status === 401 && !cleanEndpoint.startsWith('/auth/login')) {
      unauthorizedListener?.();
    }

    if (!response.ok) {
      const msg =
        typeof parsed.message === 'string'
          ? parsed.message
          : Array.isArray(parsed.message)
            ? parsed.message.join(', ')
            : `Lỗi máy chủ (${response.status})`;

      return {
        success: false,
        message: msg,
        errorCode:
          typeof parsed.errorCode === 'string' ? parsed.errorCode : `HTTP_${response.status}`,
      };
    }

    if (typeof parsed.success === 'boolean') {
      return parsed as unknown as ApiResponse<T>;
    }

    return {
      success: true,
      data: parsed as unknown as T,
    };
  } catch (err: unknown) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return {
      success: false,
      message: isAbort
        ? `Quá thời gian phản hồi từ máy chủ (${baseUrl}). Vui lòng kiểm tra kết nối mạng.`
        : `Không thể kết nối máy chủ (${baseUrl}). Đảm bảo Backend đang chạy và điện thoại chung Wi-Fi.`,
      errorCode: isAbort ? 'TIMEOUT' : 'NETWORK_ERROR',
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

export const get = <T = unknown>(endpoint: string, timeoutMs = REQUEST_TIMEOUT_MS) =>
  request<T>(endpoint, { method: 'GET' }, timeoutMs);

export const post = <T = unknown>(
  endpoint: string,
  body?: unknown,
  timeoutMs = REQUEST_TIMEOUT_MS
) =>
  request<T>(
    endpoint,
    {
      method: 'POST',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    },
    timeoutMs
  );

export const patch = <T = unknown>(
  endpoint: string,
  body?: unknown,
  timeoutMs = REQUEST_TIMEOUT_MS
) =>
  request<T>(
    endpoint,
    {
      method: 'PATCH',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    },
    timeoutMs
  );

export const put = <T = unknown>(endpoint: string, body?: unknown) =>
  request<T>(endpoint, {
    method: 'PUT',
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

export const del = <T = unknown>(endpoint: string) => request<T>(endpoint, { method: 'DELETE' });

export const uploadFormData = <T = unknown>(endpoint: string, formData: FormData) =>
  request<T>(endpoint, { method: 'POST', body: formData }, UPLOAD_TIMEOUT_MS);
