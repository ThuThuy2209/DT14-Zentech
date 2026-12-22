// src/utils/bankAccountRoles.ts
import { getJsonStorage, getScopedStorageKey, setJsonStorage } from './storage';

export type BankAccountRole = 'NORMAL' | 'DEFAULT_PURCHASE' | 'DEFAULT_SALES';

export const BANK_ACCOUNT_ROLE_LABELS: Record<BankAccountRole, string> = {
  NORMAL: 'Bình thường',
  DEFAULT_PURCHASE: 'Mặc định mua vào',
  DEFAULT_SALES: 'Mặc định bán ra',
};

const BASE_KEY = '@opc_bank_account_roles_v1';

export type BankRoleMap = Record<string, BankAccountRole>;

const getRoleStorageKey = (companyId?: number | null, userId?: number | null) =>
  getScopedStorageKey(BASE_KEY, companyId, userId);

export async function loadBankAccountRoles(
  companyId?: number | null,
  userId?: number | null
): Promise<BankRoleMap> {
  return getJsonStorage<BankRoleMap>(getRoleStorageKey(companyId, userId), {});
}

export function getBankAccountRole(
  accountId: number,
  roleMap: BankRoleMap
): BankAccountRole {
  const val = roleMap[String(accountId)];
  if (val === 'DEFAULT_PURCHASE' || val === 'DEFAULT_SALES') return val;
  return 'NORMAL';
}

/**
 * Mỗi doanh nghiệp chỉ có 1 tài khoản Mặc định mua vào và 1 Mặc định bán ra.
 * Khi gán vai trò mặc định cho tài khoản mới, tài khoản giữ vai trò đó trước đây tự chuyển về Bình thường.
 */
export async function setBankAccountRoleExclusive(
  accountId: number,
  nextRole: BankAccountRole,
  companyId?: number | null,
  userId?: number | null
): Promise<{ nextMap: BankRoleMap; replacedAccountId: number | null }> {
  const current = { ...(await loadBankAccountRoles(companyId, userId)) };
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
  await setJsonStorage(getRoleStorageKey(companyId, userId), current);
  return { nextMap: current, replacedAccountId };
}

export async function removeBankAccountRole(
  accountId: number,
  companyId?: number | null,
  userId?: number | null
): Promise<BankRoleMap> {
  const current = { ...(await loadBankAccountRoles(companyId, userId)) };
  delete current[String(accountId)];
  await setJsonStorage(getRoleStorageKey(companyId, userId), current);
  return current;
}
