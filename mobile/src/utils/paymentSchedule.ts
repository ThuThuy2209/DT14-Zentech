// src/utils/paymentSchedule.ts
export type PaymentScheduleMode = 1 | 2 | 3;

export interface ApiPaymentTerm {
  installment: number;
  percentage: number;
  description?: string | null;
  dueDate?: string | null;
  amount?: number;
}

export const PAYMENT_MODE_OPTIONS: Array<{ value: PaymentScheduleMode; label: string }> = [
  { value: 1, label: '1 lần (100%)' },
  { value: 2, label: '2 đợt' },
  { value: 3, label: '3 đợt' },
];

const DEFAULT_TEMPLATES: Record<
  PaymentScheduleMode,
  Array<{ percentage: number; description: string }>
> = {
  1: [
    {
      percentage: 100,
      description: 'Sau khi nghiệm thu bàn giao và nhận hóa đơn GTGT',
    },
  ],
  2: [
    { percentage: 50, description: 'Tạm ứng ngay khi ký hợp đồng' },
    { percentage: 50, description: 'Sau khi nghiệm thu bàn giao và nhận hóa đơn GTGT' },
  ],
  3: [
    { percentage: 30, description: 'Tạm ứng ngay khi ký hợp đồng' },
    { percentage: 40, description: 'Sau khi hoàn thành giai đoạn triển khai / bản chạy thử' },
    { percentage: 30, description: 'Sau khi nghiệm thu bàn giao và nhận hóa đơn GTGT' },
  ],
};

export const buildDefaultPaymentTerms = (
  mode: PaymentScheduleMode = 1
): ApiPaymentTerm[] => {
  const rows = DEFAULT_TEMPLATES[mode] ?? DEFAULT_TEMPLATES[1];
  return rows.map((row, idx) => ({
    installment: idx + 1,
    percentage: row.percentage,
    description: row.description,
    dueDate: '',
  }));
};

export const fromApiPaymentTerms = (
  terms?: ApiPaymentTerm[] | null
): ApiPaymentTerm[] => {
  if (!Array.isArray(terms) || terms.length === 0) {
    return buildDefaultPaymentTerms(1);
  }
  return [...terms]
    .sort((a, b) => (Number(a.installment) || 0) - (Number(b.installment) || 0))
    .slice(0, 3)
    .map((t, idx) => ({
      installment: idx + 1,
      percentage: Number(t.percentage) || 0,
      description: t.description || '',
      dueDate: t.dueDate ? String(t.dueDate).slice(0, 10) : '',
    }));
};

export const sumPaymentTermPercentages = (terms: ApiPaymentTerm[]): number => {
  const total = terms.reduce((acc, t) => acc + (Number(t.percentage) || 0), 0);
  return Math.round(total * 100) / 100;
};

export const normalizePaymentTermsPayload = (
  terms: ApiPaymentTerm[]
): ApiPaymentTerm[] =>
  terms.map((t, idx) => ({
    installment: idx + 1,
    percentage: Number(t.percentage) || 0,
    description: t.description?.trim() || `Đợt ${idx + 1}`,
    ...(t.dueDate?.trim() ? { dueDate: t.dueDate.trim() } : {}),
  }));
