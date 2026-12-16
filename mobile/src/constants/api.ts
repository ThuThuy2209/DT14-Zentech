// src/constants/api.ts
import { NativeModules, Platform } from 'react-native';

const ENV_API_URL = process.env.EXPO_PUBLIC_API_URL?.trim();

/**
 * Tự động lấy IP LAN của máy tính đang chạy Metro/Expo từ scriptURL.
 * Giúp điện thoại thật (iOS/Android qua Expo Go) tự kết nối đúng Backend cổng 8080
 * mà không cần nhập tay IP mỗi lần đổi Wi-Fi.
 */
const detectExpoHostIp = (): string | null => {
  const sourceCode = NativeModules?.SourceCode as { scriptURL?: string } | undefined;
  const scriptUrl = sourceCode?.scriptURL;
  if (!scriptUrl) return null;
  const match = scriptUrl.match(/^https?:\/\/([^/:]+)(?::\d+)?/i);
  const host = match?.[1];
  if (!host || host === 'localhost' || host === '127.0.0.1') return null;
  // Loại trừ địa chỉ tunnel (*.exp.direct) vì cổng 8080 chạy trên mạng LAN
  if (host.includes('exp.direct') || host.includes('ngrok')) return null;
  return host;
};

const detectedHost = detectExpoHostIp();

/**
 * Địa chỉ API mặc định theo nền tảng:
 * 1. Ưu tiên EXPO_PUBLIC_API_URL trong mobile/.env (nếu có)
 * 2. Tự động nhận IP LAN từ Expo Go (ví dụ http://192.168.1.95:8080/api/v1)
 * 3. Fallback Android Emulator (10.0.2.2) hoặc iOS Simulator / Web (localhost)
 */
export const DEFAULT_API_BASE_URL =
  ENV_API_URL && ENV_API_URL.length > 0
    ? ENV_API_URL.replace(/\/+$/, '')
    : detectedHost
      ? `http://${detectedHost}:8080/api/v1`
      : Platform.OS === 'android'
        ? 'http://10.0.2.2:8080/api/v1'
        : 'http://localhost:8080/api/v1';

/** Chuẩn hóa chuỗi URL máy chủ người dùng nhập trên màn hình cấu hình */
export const normalizeApiBaseUrl = (rawUrl: string): string => {
  let cleaned = rawUrl.trim().replace(/\/+$/, '');
  if (!cleaned) return DEFAULT_API_BASE_URL;

  // Tự động sửa trường hợp dán nhầm "exp://..." hoặc "http://exp://..." từ terminal Expo
  cleaned = cleaned.replace(/^(?:https?:\/\/)?(?:exps?:\/\/)+/i, 'http://');
  cleaned = cleaned.replace(/^(?:https?:\/\/){2,}/i, 'http://');

  const withProtocol = /^https?:\/\//i.test(cleaned) ? cleaned : `http://${cleaned}`;

  // Nếu người dùng chỉ nhập IP thuần (ví dụ 192.168.1.95) thì tự thêm cổng Backend 8080
  const hostOnlyMatch = withProtocol.match(/^(https?:\/\/[^/:]+)$/i);
  const withPort = hostOnlyMatch ? `${hostOnlyMatch[1]}:8080` : withProtocol;

  if (/\/api\/v1$/i.test(withPort)) return withPort;
  return `${withPort}/api/v1`;
};
