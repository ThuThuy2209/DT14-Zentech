import { get, post, patch } from '../utils/request';
import type { ApiResponse } from '../utils/request';
import {
  clearAuthSession,
  getAccessToken,
  saveAuthSession,
} from '../utils/authStorage';
import { notifyTenantUpdated } from '../utils/tenantContext';

export type UserRole = 'SUPER_ADMIN' | 'COMPANY_ADMIN';

// Interface nhận từ form đăng nhập
export interface LoginPayload {
  email?: string;
  usernameOrEmail?: string;
  password: string;
  rememberMe?: boolean;
}

// Interface Backend trả về khi đăng nhập
export interface LoginData {
  accessToken: string;
  user: {
    id: number;
    username: string;
    email: string;
    fullName?: string;
    role: UserRole;
    companyId?: number | null;
    status: string;
  };
  company?: CompanyData | null;
}

// Interface thông tin công ty
export interface CompanyData {
  id?: number;
  companyName: string;
  taxCode: string;
  address?: string;
  email?: string;
  phone?: string;
  representative?: string;
}

// Interface cấu hình hệ thống (/api/v1/auth/system-config)
export interface SystemConfigData {
  systemName: string;
  version: string;
  description: string;
  currency: string;
  fiscalYear: number;
  modules: Record<string, string>;
}

export interface AuthProfileResponse {
  user?: {
    id: number;
    username: string;
    email: string;
    fullName?: string;
    role?: UserRole;
    companyId?: number | null;
    status: string;
    createdAt?: string;
  };
  fullName?: string;
  company?: CompanyData | null;
}

/**
 * 1. Đăng nhập (/api/v1/auth/login)
 */
export async function login(payload: LoginPayload): Promise<ApiResponse<LoginData>> {
  const requestBody = {
    usernameOrEmail: payload.usernameOrEmail || payload.email,
    password: payload.password,
  };

  const response = await post<LoginData>('/auth/login', requestBody);

  if (response.success && response.data) {
    const { accessToken, user, company } = response.data;
    saveAuthSession({ accessToken, user, company }, Boolean(payload.rememberMe));
    notifyTenantUpdated();
  }

  return response;
}

/**
 * 1B. Đăng nhập Super Admin (/api/v1/admin/auth/login)
 */
export async function adminLogin(
  payload: LoginPayload
): Promise<ApiResponse<LoginData>> {
  const requestBody = {
    username: payload.usernameOrEmail || payload.email,
    password: payload.password,
  };

  const response = await post<LoginData>('/admin/auth/login', requestBody);

  if (response.success && response.data) {
    const { accessToken, user, company } = response.data;
    saveAuthSession({ accessToken, user, company }, Boolean(payload.rememberMe));
    notifyTenantUpdated();
  }

  return response;
}

/**
 * 2. Đăng xuất (/api/v1/auth/logout)
 */
export async function logout(): Promise<void> {
  try {
    await post('/auth/logout');
  } catch (e) {
    console.error('Logout error:', e);
  } finally {
    clearAuthSession();
    notifyTenantUpdated();
  }
}

/**
 * 3. Lấy thông tin tài khoản hiện tại (/api/v1/auth/me)
 */
export async function getProfile(): Promise<ApiResponse<AuthProfileResponse>> {
  return get<AuthProfileResponse>('/auth/me');
}

/**
 * 4. Đổi mật khẩu (/api/v1/auth/change-password)
 */
export async function changePassword(payload: { currentPassword: string; newPassword: string }): Promise<ApiResponse<null>> {
  return post<null>('/auth/change-password', payload);
}

/**
 * 5. Lấy thông tin doanh nghiệp (/api/v1/auth/company)
 */
export async function getCompany(): Promise<ApiResponse<CompanyData>> {
  return get<CompanyData>('/auth/company');
}

/**
 * 6. Cập nhật thông tin doanh nghiệp (/api/v1/auth/company)
 */
export async function updateCompany(payload: Partial<CompanyData>): Promise<ApiResponse<CompanyData>> {
  return patch<CompanyData>('/auth/company', payload);
}

/**
 * 7. Lấy cấu hình hệ thống (/api/v1/auth/system-config)
 */
export async function getSystemConfig(): Promise<ApiResponse<SystemConfigData>> {
  return get<SystemConfigData>('/auth/system-config');
}

/**
 * 8. Kiểm tra trạng thái đăng nhập
 */
export function isAuthenticated(): boolean {
  return !!getAccessToken();
}