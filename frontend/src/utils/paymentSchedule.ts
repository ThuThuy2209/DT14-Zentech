// src/utils/paymentSchedule.ts
// Chuẩn hóa & chuyển đổi dữ liệu đợt thanh toán khớp API Backend (PR #134: PaymentTermDto / PaymentOptionDto).

export type PaymentScheduleMode = 1 | 2 | 3;

export interface ApiPaymentTerm {
  installment: number;
  percentage: number;
  description?: string | null;
  dueDate?: string | null;
  amount?: number;
}

export interface ApiPaymentOption {
  optionIndex: number;
  label: string;
  terms: ApiPaymentTerm[];
}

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

/**
 * Chuyển đổi sang payload đúng DTO Backend (`installment`, `percentage`, `description`).
 */
export const toApiPaymentTerms = (
  schedule: PaymentScheduleConfig
): ApiPaymentTerm[] =>
  schedule.items.map((item, idx) => {
    const trimmedCondition = item.condition.trim();
    const fallbackDesc =
      schedule.items.length === 1
        ? item.label.trim() || 'Thanh toán toàn bộ (1 lần)'
        : item.label.trim() || `Đợt ${idx + 1}`;
    return {
      installment: idx + 1,
      percentage: Math.round((Number(item.percentage) || 0) * 100) / 100,
      description: (trimmedCondition || fallbackDesc).slice(0, 255),
      ...(item.dueDate.trim() ? { dueDate: item.dueDate.trim().slice(0, 10) } : {}),
    };
  });

/**
 * Đọc `paymentTerms` từ Backend trả về thành state UI.
 */
export const fromApiPaymentTerms = (
  terms?: ApiPaymentTerm[] | null
): PaymentScheduleConfig | null => {
  if (!Array.isArray(terms) || terms.length === 0) return null;
  const sorted = [...terms].sort(
    (a, b) => (Number(a.installment) || 0) - (Number(b.installment) || 0)
  );
  const clampedCount: PaymentScheduleMode =
    sorted.length <= 1 ? 1 : sorted.length === 2 ? 2 : 3;
  return {
    installmentCount: clampedCount,
    items: sorted.map((t, idx) => ({
      key: `api-pay-${t.installment ?? idx + 1}-${idx}`,
      label: sorted.length === 1 ? 'Thanh toán toàn bộ (1 lần)' : `Đợt ${idx + 1}`,
      percentage: Number(t.percentage) || 0,
      condition: (t.description || '').trim(),
      dueDate: t.dueDate ? String(t.dueDate).slice(0, 10) : '',
    })),
  };
};

/**
 * Đọc lịch thanh toán từ Báo giá (ưu tiên `paymentTerms`, nếu trống thì lấy phương án đầu của `paymentOptions`).
 */
export const resolveQuotePaymentSchedule = (quote?: {
  paymentTerms?: ApiPaymentTerm[] | null;
  paymentOptions?: ApiPaymentOption[] | null;
} | null): PaymentScheduleConfig | null => {
  if (!quote) return null;
  const direct = fromApiPaymentTerms(quote.paymentTerms);
  if (direct) return direct;
  if (Array.isArray(quote.paymentOptions) && quote.paymentOptions.length > 0) {
    return fromApiPaymentTerms(quote.paymentOptions[0]?.terms);
  }
  return null;
};
