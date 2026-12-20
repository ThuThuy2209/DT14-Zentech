// src/services/authService.ts
import { get, patch, post, type ApiResponse } from '../utils/request';
import {
  clearAuthStorage,
  setAccessToken,
  setStoredCompany,
  setStoredUser,
} from '../utils/storage';

export interface AuthUser {
  id: number;
  username: string;
  email: string;
  fullName?: string;
  role?: 'SUPER_ADMIN' | 'COMPANY_ADMIN' | string;
  companyId?: number | null;
  status: string;
  createdAt?: string;
}

export interface CompanyData {
  id?: number;
  companyName: string;
  taxCode: string;
  address?: string;
  email?: string;
  phone?: string;
  representative?: string;
}

export interface SystemConfigData {
  systemName: string;
  version: string;
  description: string;
  currency: string;
  fiscalYear: number;
  modules: Record<string, string>;
}

export interface LoginPayload {
  usernameOrEmail: string;
  password: string;
}

export interface LoginData {
  accessToken: string;
  user: AuthUser;
  company?: CompanyData | null;
}

export interface AuthProfileResponse {
  user?: AuthUser;
  fullName?: string;
  company?: CompanyData | null;
}

export async function login(payload: LoginPayload): Promise<ApiResponse<LoginData>> {
  const response = await post<LoginData>('/auth/login', {
    usernameOrEmail: payload.usernameOrEmail.trim(),
    password: payload.password,
  });

  if (response.success && response.data) {
    const { accessToken, user, company } = response.data;
    if (accessToken) await setAccessToken(accessToken);
    if (user) await setStoredUser(user);
    if (company) await setStoredCompany(company);
  }

  return response;
}

export async function logout(): Promise<void> {
  try {
    await post('/auth/logout');
  } catch {
    // Bỏ qua lỗi mạng khi đăng xuất, luôn xóa phiên cục bộ
  } finally {
    await clearAuthStorage();
  }
}

export async function getProfile(): Promise<ApiResponse<AuthProfileResponse>> {
  return get<AuthProfileResponse>('/auth/me');
}

export async function getCompany(): Promise<ApiResponse<CompanyData>> {
  return get<CompanyData>('/auth/company');
}

export async function updateCompany(
  payload: Partial<CompanyData>
): Promise<ApiResponse<CompanyData>> {
  return patch<CompanyData>('/auth/company', payload);
}

export async function changePassword(payload: {
  currentPassword: string;
  newPassword: string;
}): Promise<ApiResponse<null>> {
  return post<null>('/auth/change-password', payload);
}

export async function getSystemConfig(): Promise<ApiResponse<SystemConfigData>> {
  return get<SystemConfigData>('/auth/system-config');
}
