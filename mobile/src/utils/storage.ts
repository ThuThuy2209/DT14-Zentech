// src/utils/storage.ts
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  detectExpoHostIp,
  getDefaultApiBaseUrl,
  isPrivateLanUrl,
  normalizeApiBaseUrl,
} from '../constants/api';

const KEYS = {
  ACCESS_TOKEN: '@opc_access_token',
  USER: '@opc_user',
  COMPANY: '@opc_company',
  API_BASE_URL: '@opc_api_base_url',
  REMEMBER_USERNAME: '@opc_remember_username',
  INSURANCE_CONFIG: '@opc_insurance_config',
  INSURANCE_HISTORY: '@opc_insurance_history',
  SETTINGS_RULES: '@opc_settings_rules',
  GEMINI_CHAT_SESSIONS: '@opc_gemini_chat_sessions_v1',
} as const;

export const STORAGE_KEYS = KEYS;

export const getScopedStorageKey = (
  baseKey: string,
  companyId?: number | null,
  userId?: number | null
): string => {
  if (companyId != null) return `${baseKey}_c${companyId}`;
  if (userId != null) return `${baseKey}_u${userId}`;
  return `${baseKey}_guest`;
};

export const getJsonStorage = async <T>(key: string, fallback: T): Promise<T> => {
  const raw = await AsyncStorage.getItem(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
};

export const setJsonStorage = async (key: string, value: unknown): Promise<void> => {
  await AsyncStorage.setItem(key, JSON.stringify(value));
};

export const removeStorageKey = async (key: string): Promise<void> => {
  await AsyncStorage.removeItem(key);
};

export const getAccessToken = async (): Promise<string | null> => {
  return AsyncStorage.getItem(KEYS.ACCESS_TOKEN);
};

export const setAccessToken = async (token: string): Promise<void> => {
  await AsyncStorage.setItem(KEYS.ACCESS_TOKEN, token);
};

export const getStoredUser = async <T = unknown>(): Promise<T | null> => {
  const raw = await AsyncStorage.getItem(KEYS.USER);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
};

export const setStoredUser = async (user: unknown): Promise<void> => {
  await AsyncStorage.setItem(KEYS.USER, JSON.stringify(user));
};

export const getStoredCompany = async <T = unknown>(): Promise<T | null> => {
  const raw = await AsyncStorage.getItem(KEYS.COMPANY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
};

export const setStoredCompany = async (company: unknown): Promise<void> => {
  await AsyncStorage.setItem(KEYS.COMPANY, JSON.stringify(company));
};

export const clearAuthStorage = async (): Promise<void> => {
  await AsyncStorage.multiRemove([KEYS.ACCESS_TOKEN, KEYS.USER, KEYS.COMPANY]);
};

export const getApiBaseUrl = async (): Promise<string> => {
  const saved = await AsyncStorage.getItem(KEYS.API_BASE_URL);
  const liveHost = detectExpoHostIp();

  if (saved && saved.trim()) {
    const normalized = normalizeApiBaseUrl(saved);
    // Nếu máy tính đổi sang mạng Wi-Fi mới (IP LAN mới từ Metro khác IP LAN cũ đã lưu),
    // tự động đồng bộ sang IP LAN mới để không bị kẹt IP Wi-Fi hôm trước.
    if (liveHost && isPrivateLanUrl(normalized)) {
      const liveUrl = `http://${liveHost}:8080/api/v1`;
      if (normalized !== liveUrl) {
        await AsyncStorage.setItem(KEYS.API_BASE_URL, liveUrl);
        return liveUrl;
      }
    }
    return normalized;
  }

  return getDefaultApiBaseUrl();
};

export const setApiBaseUrlOverride = async (rawUrl: string): Promise<string> => {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    await AsyncStorage.removeItem(KEYS.API_BASE_URL);
    return getDefaultApiBaseUrl();
  }
  const normalized = normalizeApiBaseUrl(trimmed);
  await AsyncStorage.setItem(KEYS.API_BASE_URL, normalized);
  return normalized;
};

export const getRememberedUsername = async (): Promise<string> => {
  return (await AsyncStorage.getItem(KEYS.REMEMBER_USERNAME)) || '';
};

export const setRememberedUsername = async (username: string): Promise<void> => {
  const trimmed = username.trim();
  if (!trimmed) {
    await AsyncStorage.removeItem(KEYS.REMEMBER_USERNAME);
    return;
  }
  await AsyncStorage.setItem(KEYS.REMEMBER_USERNAME, trimmed);
};
