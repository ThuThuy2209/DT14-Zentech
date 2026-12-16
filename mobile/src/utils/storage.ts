// src/utils/storage.ts
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_API_BASE_URL, normalizeApiBaseUrl } from '../constants/api';

const KEYS = {
  ACCESS_TOKEN: '@opc_access_token',
  USER: '@opc_user',
  COMPANY: '@opc_company',
  API_BASE_URL: '@opc_api_base_url',
  REMEMBER_USERNAME: '@opc_remember_username',
} as const;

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
  if (saved && saved.trim()) return normalizeApiBaseUrl(saved);
  return DEFAULT_API_BASE_URL;
};

export const setApiBaseUrlOverride = async (rawUrl: string): Promise<string> => {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    await AsyncStorage.removeItem(KEYS.API_BASE_URL);
    return DEFAULT_API_BASE_URL;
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
