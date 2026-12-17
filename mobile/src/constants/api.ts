// src/constants/api.ts
import { NativeModules, Platform, TurboModuleRegistry } from 'react-native';

const ENV_API_URL = process.env.EXPO_PUBLIC_API_URL?.trim();

const extractLanHost = (rawUrl?: string | null): string | null => {
  if (!rawUrl) return null;
  const match = rawUrl.match(/https?:\/\/([^/:]+)(?::\d+)?/i);
  const host = match?.[1];
  if (!host || host === 'localhost' || host === '127.0.0.1' || host === '10.0.2.2') {
    return null;
  }
  if (host.includes('exp.direct') || host.includes('ngrok')) return null;
  return host;
};

/**
 * Tự động lấy IP LAN hiện tại của máy tính đang chạy Metro/Expo
 * (hỗ trợ cả React Native 0.88 New Architecture Bridgeless lẫn Bridge truyền thống).
 */
export const detectExpoHostIp = (): string | null => {
  try {
    const turboSource = TurboModuleRegistry.get('SourceCode') as
      | { getConstants?: () => { scriptURL?: string } }
      | null;
    const turboHost = extractLanHost(turboSource?.getConstants?.()?.scriptURL);
    if (turboHost) return turboHost;
  } catch {
    // Bỏ qua nếu TurboModule không khả dụng
  }

  const nativeSource = NativeModules?.SourceCode as
    | { scriptURL?: string; getConstants?: () => { scriptURL?: string } }
    | undefined;
  const nativeHost = extractLanHost(
    nativeSource?.scriptURL || nativeSource?.getConstants?.()?.scriptURL
  );
  if (nativeHost) return nativeHost;

  // Fallback đọc URL bundle Metro từ stack trace trong chế độ dev
  const stack = new Error().stack;
  return extractLanHost(stack);
};

export const DETECTED_EXPO_HOST_IP = detectExpoHostIp();

export const isPrivateLanUrl = (url: string): boolean => {
  return /^http:\/\/(?:192\.168\.|10\.|172\.(?:1[6-9]|2\d|3[01])\.)\d+\.\d+:8080\/api\/v1$/i.test(
    url.trim()
  );
};

/**
 * Địa chỉ API mặc định theo nền tảng:
 * 1. Ưu tiên EXPO_PUBLIC_API_URL trong mobile/.env (nếu có)
 * 2. Tự động nhận IP LAN hiện tại từ Expo Go (ví dụ http://192.168.110.179:8080/api/v1)
 * 3. Fallback Android Emulator (10.0.2.2) hoặc iOS Simulator / Web (localhost)
 */
export const getDefaultApiBaseUrl = (): string => {
  if (ENV_API_URL && ENV_API_URL.length > 0) {
    return ENV_API_URL.replace(/\/+$/, '');
  }
  const liveHost = detectExpoHostIp();
  if (liveHost) {
    return `http://${liveHost}:8080/api/v1`;
  }
  return Platform.OS === 'android'
    ? 'http://10.0.2.2:8080/api/v1'
    : 'http://localhost:8080/api/v1';
};

export const DEFAULT_API_BASE_URL = getDefaultApiBaseUrl();

/** Chuẩn hóa chuỗi URL máy chủ người dùng nhập trên màn hình cấu hình */
export const normalizeApiBaseUrl = (rawUrl: string): string => {
  let cleaned = rawUrl.trim().replace(/\/+$/, '');
  if (!cleaned) return getDefaultApiBaseUrl();

  cleaned = cleaned.replace(/^(?:https?:\/\/)?(?:exps?:\/\/)+/i, 'http://');
  cleaned = cleaned.replace(/^(?:https?:\/\/){2,}/i, 'http://');

  const withProtocol = /^https?:\/\//i.test(cleaned) ? cleaned : `http://${cleaned}`;
  const hostOnlyMatch = withProtocol.match(/^(https?:\/\/[^/:]+)$/i);
  const withPort = hostOnlyMatch ? `${hostOnlyMatch[1]}:8080` : withProtocol;

  if (/\/api\/v1$/i.test(withPort)) return withPort;
  return `${withPort}/api/v1`;
};
