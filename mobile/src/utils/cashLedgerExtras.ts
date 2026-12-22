// src/utils/cashLedgerExtras.ts
import { getJsonStorage, getScopedStorageKey, setJsonStorage } from './storage';

export type CashChannel = 'BANK' | 'CASH';

export interface CashLedgerExtrasState {
  expenseChannels: Record<string, CashChannel>;
  linkedBankTxLabels: Record<string, string>;
}

const BASE_KEY = '@opc_cash_ledger_extras_v1';

export const EXPENSE_CATEGORIES = [
  'Mua sắm linh tinh bên ngoài',
  'Văn phòng phẩm',
  'Tiếp khách',
  'Cộng tác viên',
  'Phí quản lý tài khoản / ngân hàng',
  'Chi phí dịch vụ mua ngoài (TK 6427)',
  'Đi lại & công tác',
  'Khác',
];

const EMPTY_STATE: CashLedgerExtrasState = {
  expenseChannels: {},
  linkedBankTxLabels: {},
};

const getStorageKey = (companyId?: number | null, userId?: number | null) =>
  getScopedStorageKey(BASE_KEY, companyId, userId);

export async function loadCashLedgerExtras(
  companyId?: number | null,
  userId?: number | null
): Promise<CashLedgerExtrasState> {
  const data = await getJsonStorage<Partial<CashLedgerExtrasState>>(
    getStorageKey(companyId, userId),
    EMPTY_STATE
  );
  return {
    expenseChannels:
      data?.expenseChannels && typeof data.expenseChannels === 'object'
        ? data.expenseChannels
        : {},
    linkedBankTxLabels:
      data?.linkedBankTxLabels && typeof data.linkedBankTxLabels === 'object'
        ? data.linkedBankTxLabels
        : {},
  };
}

export async function saveCashLedgerExtras(
  state: CashLedgerExtrasState,
  companyId?: number | null,
  userId?: number | null
): Promise<void> {
  await setJsonStorage(getStorageKey(companyId, userId), state);
}
