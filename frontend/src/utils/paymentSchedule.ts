// src/utils/paymentSchedule.ts
// Lưu tạm lịch / đợt thanh toán ở Frontend (localStorage) trong khi chờ BE bổ sung API.
// Khi BE sẵn sàng, chỉ cần thay các hàm get/save/delete bên dưới bằng lời gọi API thật.

export type PaymentScheduleMode = 1 | 2 | 3;

export interface PaymentInstallmentItem {
  key: string;
  label: string;
  percentage: number;
  condition: string;
  dueDate: string;
}

export interface PaymentScheduleConfig {
  installmentCount: PaymentScheduleMode;
  items: PaymentInstallmentItem[];
}

export type PaymentScheduleEntityType = 'quote' | 'contract';

export const PAYMENT_SCHEDULE_OPTIONS: Array<{
  value: PaymentScheduleMode;
  label: string;
  hint: string;
}> = [
  {
    value: 1,
    label: 'Thanh toán toàn bộ 1 lần (100%)',
    hint: 'Khuyên dùng: “Thanh toán toàn bộ (1 lần)” — 100%',
  },
  {
    value: 2,
    label: 'Thanh toán 2 lần (Đợt 1, Đợt 2)',
    hint: 'Mặc định 50% / 50% (có thể sửa %)',
  },
  {
    value: 3,
    label: 'Thanh toán 3 lần (Đợt 1 – Đợt 3)',
    hint: 'Mặc định 30% / 40% / 30% (có thể sửa %)',
  },
];

const DEFAULT_TEMPLATES: Record<
  PaymentScheduleMode,
  Array<{ label: string; percentage: number; condition: string }>
> = {
  1: [
    {
      label: 'Thanh toán toàn bộ (1 lần)',
      percentage: 100,
      condition: 'Sau khi nghiệm thu bàn giao và nhận hóa đơn GTGT',
    },
  ],
  2: [
    {
      label: 'Đợt 1',
      percentage: 50,
      condition: 'Tạm ứng ngay khi ký hợp đồng',
    },
    {
      label: 'Đợt 2',
      percentage: 50,
      condition: 'Sau khi nghiệm thu bàn giao và nhận hóa đơn GTGT',
    },
  ],
  3: [
    {
      label: 'Đợt 1',
      percentage: 30,
      condition: 'Tạm ứng ngay khi ký hợp đồng',
    },
    {
      label: 'Đợt 2',
      percentage: 40,
      condition: 'Sau khi hoàn thành giai đoạn triển khai / bản chạy thử',
    },
    {
      label: 'Đợt 3',
      percentage: 30,
      condition: 'Sau khi nghiệm thu bàn giao và nhận hóa đơn GTGT',
    },
  ],
};

export const buildDefaultPaymentSchedule = (
  count: PaymentScheduleMode = 1
): PaymentScheduleConfig => {
  const rows = DEFAULT_TEMPLATES[count] ?? DEFAULT_TEMPLATES[1];
  return {
    installmentCount: count,
    items: rows.map((row, idx) => ({
      key: `pay-${count}-${idx}-${Date.now()}`,
      label: row.label,
      percentage: row.percentage,
      condition: row.condition,
      dueDate: '',
    })),
  };
};

export const sumPaymentPercentages = (items: PaymentInstallmentItem[]): number => {
  const total = items.reduce((acc, item) => acc + (Number(item.percentage) || 0), 0);
  return Math.round(total * 100) / 100;
};

/**
 * Tính số tiền từng đợt từ tổng giá trị; phần dư làm tròn (nếu tổng tỷ lệ = 100%)
 * được cộng vào đợt cuối để khớp chính xác tổng tiền.
 */
export const computeInstallmentAmounts = (
  totalAmount: number,
  items: PaymentInstallmentItem[]
): number[] => {
  const safeTotal = Math.max(0, Math.round(Number(totalAmount) || 0));
  if (items.length === 0) return [];

  const amounts = items.map((item) =>
    Math.round((safeTotal * (Number(item.percentage) || 0)) / 100)
  );
  if (Math.abs(sumPaymentPercentages(items) - 100) < 0.01) {
    const sumWithoutLast = amounts
      .slice(0, amounts.length - 1)
      .reduce((acc, val) => acc + val, 0);
    amounts[amounts.length - 1] = Math.max(0, safeTotal - sumWithoutLast);
  }
  return amounts;
};

const STORAGE_KEY = 'opc_payment_schedules_v1';

type ScheduleStoreMap = Record<string, PaymentScheduleConfig>;

const makeStoreKey = (entityType: PaymentScheduleEntityType, entityId: number | string) =>
  `${entityType}:${String(entityId)}`;

const readStore = (): ScheduleStoreMap => {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as ScheduleStoreMap) : {};
  } catch {
    return {};
  }
};

const writeStore = (store: ScheduleStoreMap): void => {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Bỏ qua nếu trình duyệt chặn localStorage hoặc đầy dung lượng
  }
};

export const getPaymentSchedule = (
  entityType: PaymentScheduleEntityType,
  entityId?: number | string | null
): PaymentScheduleConfig | null => {
  if (entityId == null || entityId === '') return null;
  const store = readStore();
  const saved = store[makeStoreKey(entityType, entityId)];
  if (!saved || !Array.isArray(saved.items) || saved.items.length === 0) return null;
  return saved;
};

export const savePaymentSchedule = (
  entityType: PaymentScheduleEntityType,
  entityId: number | string | null | undefined,
  schedule: PaymentScheduleConfig
): void => {
  if (entityId == null || entityId === '') return;
  const store = readStore();
  store[makeStoreKey(entityType, entityId)] = {
    installmentCount: schedule.installmentCount,
    items: schedule.items.map((item) => ({
      ...item,
      label: item.label.trim(),
      percentage: Number(item.percentage) || 0,
      condition: item.condition.trim(),
      dueDate: item.dueDate || '',
    })),
  };
  writeStore(store);
};

export const deletePaymentSchedule = (
  entityType: PaymentScheduleEntityType,
  entityId?: number | string | null
): void => {
  if (entityId == null || entityId === '') return;
  const store = readStore();
  const key = makeStoreKey(entityType, entityId);
  if (key in store) {
    delete store[key];
    writeStore(store);
  }
};
