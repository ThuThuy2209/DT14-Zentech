// src/utils/cashLedgerExtras.ts
import { getTenantScopedKey } from './tenantContext';

export type CashChannel = 'BANK' | 'CASH';

export interface MiscIncomeEntry {
  id: string;
  category: string;
  description: string;
  amount: number;
  date: string; // YYYY-MM-DD
  channel: CashChannel;
  linkedBankTxId?: number;
  createdAt: string;
}

export interface CashLedgerExtrasState {
  miscIncomes: MiscIncomeEntry[];
  expenseChannels: Record<string, CashChannel>;
  linkedBankTxLabels: Record<string, string>;
}

const STORAGE_KEY = 'opc_cash_ledger_extras_v1';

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

export const INCOME_CATEGORIES = [
  'Đặt cọc khách hàng',
  'Thu lãi tiền gửi',
  'Hoàn tiền / Chiết khấu',
  'Thu khác',
];

const EMPTY_STATE: CashLedgerExtrasState = {
  miscIncomes: [],
  expenseChannels: {},
  linkedBankTxLabels: {},
};

export function loadCashLedgerExtras(): CashLedgerExtrasState {
  if (typeof window === 'undefined') return { ...EMPTY_STATE };
  try {
    const raw = localStorage.getItem(getTenantScopedKey(STORAGE_KEY));
    if (!raw) return { ...EMPTY_STATE };
    const parsed = JSON.parse(raw) as Partial<CashLedgerExtrasState>;
    return {
      miscIncomes: Array.isArray(parsed.miscIncomes) ? parsed.miscIncomes : [],
      expenseChannels:
        parsed.expenseChannels && typeof parsed.expenseChannels === 'object'
          ? parsed.expenseChannels
          : {},
      linkedBankTxLabels:
        parsed.linkedBankTxLabels && typeof parsed.linkedBankTxLabels === 'object'
          ? parsed.linkedBankTxLabels
          : {},
    };
  } catch {
    return { ...EMPTY_STATE };
  }
}

export function saveCashLedgerExtras(state: CashLedgerExtrasState): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(getTenantScopedKey(STORAGE_KEY), JSON.stringify(state));
  } catch {
    // Bỏ qua nếu bộ nhớ đầy
  }
}
