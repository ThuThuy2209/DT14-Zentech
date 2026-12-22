// src/utils/bankAccountRoles.ts
import { getTenantScopedKey } from './tenantContext';

export type BankAccountRole = 'NORMAL' | 'DEFAULT_PURCHASE' | 'DEFAULT_SALES';

export const BANK_ACCOUNT_ROLE_LABELS: Record<BankAccountRole, string> = {
  NORMAL: 'Bình thường',
  DEFAULT_PURCHASE: 'Mặc định mua vào',
  DEFAULT_SALES: 'Mặc định bán ra',
};

const STORAGE_KEY = 'opc_bank_account_roles_v1';

type RoleMap = Record<string, BankAccountRole>;

function getScopedStorageKey(): string {
  return getTenantScopedKey(STORAGE_KEY);
}

export function loadBankAccountRoles(): RoleMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(getScopedStorageKey());
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as RoleMap) : {};
  } catch {
    return {};
  }
}

export function getBankAccountRole(accountId: number, roleMap?: RoleMap): BankAccountRole {
  const map = roleMap ?? loadBankAccountRoles();
  const value = map[String(accountId)];
  if (value === 'DEFAULT_PURCHASE' || value === 'DEFAULT_SALES') return value;
  return 'NORMAL';
}

/**
 * Gán loại tài khoản ngân hàng kèm quy tắc duy nhất theo doanh nghiệp:
 * chỉ một tài khoản được giữ vai trò "Mặc định mua vào" và một tài khoản "Mặc định bán ra".
 * Nếu tài khoản khác đang giữ vai trò đó, nó tự chuyển về "Bình thường".
 */
export function setBankAccountRoleExclusive(
  accountId: number,
  nextRole: BankAccountRole
): { nextMap: RoleMap; replacedAccountId: number | null } {
  const current = { ...loadBankAccountRoles() };
  let replacedAccountId: number | null = null;

  if (nextRole === 'DEFAULT_PURCHASE' || nextRole === 'DEFAULT_SALES') {
    for (const [idKey, role] of Object.entries(current)) {
      if (idKey !== String(accountId) && role === nextRole) {
        current[idKey] = 'NORMAL';
        const parsedId = Number(idKey);
        if (Number.isFinite(parsedId)) replacedAccountId = parsedId;
      }
    }
  }

  current[String(accountId)] = nextRole;

  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(getScopedStorageKey(), JSON.stringify(current));
    } catch {
      // Bỏ qua nếu bộ nhớ trình duyệt đầy
    }
  }

  return { nextMap: current, replacedAccountId };
}

export function removeBankAccountRole(accountId: number): RoleMap {
  const current = { ...loadBankAccountRoles() };
  delete current[String(accountId)];
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(getScopedStorageKey(), JSON.stringify(current));
    } catch {
      // Bỏ qua nếu bộ nhớ trình duyệt đầy
    }
  }
  return current;
}
