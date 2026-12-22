import { get, post, patch } from '../utils/request';
import type { ApiResponse } from '../utils/request';
import type { UserRole } from './authService';

export type ActiveStatus = 'ACTIVE' | 'INACTIVE';

export interface AdminOverview {
  totalCompanies: number;
  activeCompanies: number;
  inactiveCompanies: number;
  totalUsers: number;
  activeUsers: number;
  totalPurchaseInvoices: number;
  totalSalesInvoices: number;
  totalContracts: number;
}

export interface AdminManagedUser {
  id: number;
  companyId: number | null;
  username: string;
  email: string;
  fullName: string;
  role: UserRole;
  status: ActiveStatus;
  createdAt: string;
}

export interface AdminCompanyItem {
  id: number;
  companyName: string;
  taxCode: string;
  address: string | null;
  email: string | null;
  phone: string | null;
  representative: string | null;
  status: ActiveStatus;
  createdAt: string;
  users: AdminManagedUser[];
  _count: {
    users: number;
    customers: number;
    contracts: number;
    purchaseInvoices: number;
    salesInvoices: number;
  };
}

export interface AdminCompanyListResponse {
  items: AdminCompanyItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface CreateCompanyAccountPayload {
  companyName: string;
  taxCode: string;
  address?: string;
  email?: string;
  phone?: string;
  representative?: string;
  username: string;
  password: string;
  userEmail?: string;
  fullName?: string;
  initDefaultData?: boolean;
}

export interface UpdateAdminCompanyPayload {
  companyName?: string;
  taxCode?: string;
  address?: string;
  email?: string;
  phone?: string;
  representative?: string;
}

export async function getAdminOverview(): Promise<ApiResponse<AdminOverview>> {
  return get<AdminOverview>('/admin/overview');
}

export async function getAdminCompanies(params?: {
  search?: string;
  status?: '' | ActiveStatus;
  page?: number;
  limit?: number;
}): Promise<ApiResponse<AdminCompanyListResponse>> {
  const query = new URLSearchParams();
  if (params?.search?.trim()) query.set('search', params.search.trim());
  if (params?.status) query.set('status', params.status);
  if (params?.page) query.set('page', String(params.page));
  if (params?.limit) query.set('limit', String(params.limit));

  const qs = query.toString();
  return get<AdminCompanyListResponse>(`/admin/companies${qs ? `?${qs}` : ''}`);
}

export async function createAdminCompany(
  payload: CreateCompanyAccountPayload
): Promise<ApiResponse<{ company: AdminCompanyItem; user: AdminManagedUser }>> {
  return post('/admin/companies', payload);
}

export async function updateAdminCompany(
  id: number,
  payload: UpdateAdminCompanyPayload
): Promise<ApiResponse<AdminCompanyItem>> {
  return patch(`/admin/companies/${id}`, payload);
}

export async function updateAdminCompanyStatus(
  id: number,
  status: ActiveStatus
): Promise<ApiResponse<AdminCompanyItem>> {
  // Backend hiện tại tách thành /lock và /unlock thay vì 1 endpoint /status
  const action = status === 'ACTIVE' ? 'unlock' : 'lock';
  return patch(`/admin/companies/${id}/${action}`);
}

export async function resetAdminUserPassword(
  id: number,
  newPassword: string
): Promise<ApiResponse<{ userId: number; username: string; message: string }>> {
  return post(`/admin/users/${id}/reset-password`, { newPassword });
}
