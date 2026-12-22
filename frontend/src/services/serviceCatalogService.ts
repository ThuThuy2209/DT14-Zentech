// src/services/serviceCatalogService.ts
import { get, post, patch, del } from '../utils/request';
import type { ApiResponse } from '../utils/request';

export type CatalogServiceStatus = 'ACTIVE' | 'INACTIVE';

export interface CatalogServiceItem {
  id: number;
  serviceName: string;
  description: string | null;
  unit: string | null;
  unitPrice: number | string;
  status: CatalogServiceStatus | string;
  createdAt: string;
  _count?: {
    quotationItems: number;
  };
}

export interface CatalogServiceListResponse {
  items: CatalogServiceItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface CatalogServiceFilterParams {
  search?: string;
  status?: CatalogServiceStatus;
  page?: number;
  limit?: number;
}

export interface CreateCatalogServicePayload {
  serviceName: string;
  description?: string;
  unit?: string;
  unitPrice: number;
  status?: CatalogServiceStatus;
}

export type UpdateCatalogServicePayload = Partial<CreateCatalogServicePayload>;

export async function getCatalogServices(
  params?: CatalogServiceFilterParams
): Promise<ApiResponse<CatalogServiceListResponse>> {
  const query = new URLSearchParams();
  if (params?.search) query.append('search', params.search);
  if (params?.status) query.append('status', params.status);
  if (params?.page) query.append('page', String(params.page));
  if (params?.limit) query.append('limit', String(params.limit));

  const qs = query.toString();
  return get<CatalogServiceListResponse>(qs ? `/services?${qs}` : '/services');
}

export async function createCatalogService(
  payload: CreateCatalogServicePayload
): Promise<ApiResponse<CatalogServiceItem>> {
  return post<CatalogServiceItem>('/services', payload);
}

export async function updateCatalogService(
  id: number,
  payload: UpdateCatalogServicePayload
): Promise<ApiResponse<CatalogServiceItem>> {
  return patch<CatalogServiceItem>(`/services/${id}`, payload);
}

export async function updateCatalogServicePrice(
  id: number,
  unitPrice: number
): Promise<ApiResponse<CatalogServiceItem>> {
  return patch<CatalogServiceItem>(`/services/${id}/price`, { unitPrice });
}

export async function toggleCatalogServiceStatus(
  id: number,
  status?: CatalogServiceStatus
): Promise<ApiResponse<CatalogServiceItem>> {
  return patch<CatalogServiceItem>(`/services/${id}/status`, status ? { status } : undefined);
}

export async function deleteCatalogService(
  id: number
): Promise<ApiResponse<{ isSoftDeleted: boolean; message?: string }>> {
  return del<{ isSoftDeleted: boolean; message?: string }>(`/services/${id}`);
}
