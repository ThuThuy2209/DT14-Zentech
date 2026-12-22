// src/utils/tenantContext.ts
import { getStoredCompany, getStoredUser } from './authStorage';
import { getNameInitials, getShortCompanyLabel } from './format';

export interface ActiveTenantInfo {
  companyId: number | null;
  userId: number | null;
  scopeSuffix: string;
  companyName: string;
  shortCompanyLabel: string;
  taxCode: string;
  representative: string;
  initials: string;
  email: string;
  phone: string;
  address: string;
}

interface StoredCompanyShape {
  id?: number;
  companyName?: string;
  taxCode?: string;
  representative?: string;
  email?: string;
  phone?: string;
  address?: string;
}

interface StoredUserShape {
  id?: number;
  username?: string;
  fullName?: string;
  email?: string;
  role?: string;
  companyId?: number | null;
}

export const TENANT_UPDATED_EVENT = 'opc-company-updated';

export const notifyTenantUpdated = (): void => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(TENANT_UPDATED_EVENT));
  }
};

export const getActiveTenantInfo = (): ActiveTenantInfo => {
  const company = getStoredCompany<StoredCompanyShape>();
  const user = getStoredUser<StoredUserShape>();

  const companyId = company?.id ?? user?.companyId ?? null;
  const userId = user?.id ?? null;
  const scopeSuffix =
    companyId != null
      ? `_c${companyId}`
      : userId != null
        ? `_u${userId}`
        : '_guest';

  const companyName = (company?.companyName || '').trim() || 'Doanh nghiệp OPC';
  const shortCompanyLabel = getShortCompanyLabel(company?.companyName, 'Doanh nghiệp OPC');
  const representative =
    (company?.representative || user?.fullName || user?.username || '').trim() ||
    'Chủ doanh nghiệp';

  return {
    companyId,
    userId,
    scopeSuffix,
    companyName,
    shortCompanyLabel,
    taxCode: (company?.taxCode || '').trim(),
    representative,
    initials: getNameInitials(representative, 'DN'),
    email: (company?.email || user?.email || '').trim(),
    phone: (company?.phone || '').trim(),
    address: (company?.address || '').trim(),
  };
};

export const getTenantScopedKey = (baseKey: string): string => {
  return `${baseKey}${getActiveTenantInfo().scopeSuffix}`;
};
