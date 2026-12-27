import {
  diffVnDays,
  getTodayVnDate,
  toVnDate,
} from '../../common/utils/date-vn.util.js';
import { PaymentRecordStatus } from '../../common/constants/status.constant.js';

export type ReceivableAgingStatus = 'OVERDUE' | 'DUE_SOON' | 'NOT_DUE' | 'PAID';
export type InstallmentPaymentStatus = 'PAID' | 'PARTIAL' | 'UNPAID';

export interface InstallmentPaymentInput {
  amount?: unknown;
  paymentStatus?: string | null;
  note?: string | null;
}

export interface InstallmentContractInput {
  contractValue?: unknown;
  paymentTerms?: unknown;
}

export interface InstallmentSnapshot {
  installment: number;
  percentage: number;
  description: string | null;
  dueDate: string | null;
  expectedAmount: number;
  paidAmount: number;
  remainingAmount: number;
  status: InstallmentPaymentStatus;
}

export interface ReceivableAgingInvoiceInput {
  dueDate: Date | null;
  invoiceDate: Date;
  paidAmount?: unknown;
  outstandingAmount: unknown;
  contract?: InstallmentContractInput | null;
  payments?: InstallmentPaymentInput[] | null;
}

const INSTALLMENT_TAG_REGEX = /\[Đợt\s+(\d+)\]/i;
const LEADING_INSTALLMENT_TAG_REGEX = /^\[Đợt\s+\d+\]\s*/i;
const BANK_MEMO_INSTALLMENT_REGEX = /\bdot\s*([1-9]\d?)\b/i;

function stripVietnameseAccents(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

function roundMoney(amount: number): number {
  return Math.round(amount * 100) / 100;
}

/**
 * Đọc số đợt chuẩn hóa từ thẻ `[Đợt X]` trong ghi chú thanh toán / đối chiếu.
 */
export function parseInstallmentFromNote(
  note?: string | null,
): number | undefined {
  if (!note) return undefined;
  const match = note.match(INSTALLMENT_TAG_REGEX);
  const instNo = match ? Number(match[1]) : NaN;
  return Number.isInteger(instNo) && instNo >= 1 ? instNo : undefined;
}

/**
 * Đọc số đợt gợi ý từ nội dung sao kê ngân hàng hoặc ghi chú PENDING cũ chưa có ngoặc vuông.
 * Chỉ nhận `[Đợt X]` hoặc `dot X` / `dotX` (1..99), KHÔNG bắt `lan X` để tránh dương tính giả.
 */
export function parseInstallmentFromBankMemo(
  text?: string | null,
): number | undefined {
  if (!text) return undefined;
  const tagged = parseInstallmentFromNote(text);
  if (tagged) return tagged;
  const normalized = stripVietnameseAccents(text);
  const match = normalized.match(BANK_MEMO_INSTALLMENT_REGEX);
  const instNo = match ? Number(match[1]) : NaN;
  return Number.isInteger(instNo) && instNo >= 1 ? instNo : undefined;
}

/**
 * Gắn thẻ `[Đợt X]` ở đầu ghi chú thanh toán để bộ tính công nợ theo đợt nhận diện chính xác.
 * Nếu ghi chú đã có thẻ `[Đợt X]` khác ở đầu, thay thế thay vì nhân đôi thẻ.
 */
export function formatInstallmentPaymentNote(
  note: string,
  installment?: number,
): string {
  if (!installment) return note;
  if (parseInstallmentFromNote(note) === installment) return note;
  const cleaned = note.replace(LEADING_INSTALLMENT_TAG_REGEX, '').trim();
  return `[Đợt ${installment}] ${cleaned}`.trim();
}

/**
 * Tính tiến độ thu từng đợt của hợp đồng từ danh sách Payment CONFIRMED
 * (tự động xử lý phần trả dư / tag lạ bằng cách dồn FIFO vào đợt chưa đủ).
 */
export function computeInstallmentSnapshots(
  contract?: InstallmentContractInput | null,
  payments?: InstallmentPaymentInput[] | null,
  totalPaidAmount = 0,
): InstallmentSnapshot[] {
  const rawTerms = Array.isArray(contract?.paymentTerms)
    ? (contract.paymentTerms as Array<{
        installment?: number;
        percentage?: number;
        description?: string | null;
        dueDate?: string | null;
        amount?: number;
      }>)
    : [];
  if (rawTerms.length === 0) return [];

  const sortedTerms = [...rawTerms].sort(
    (a, b) => (Number(a.installment) || 0) - (Number(b.installment) || 0),
  );
  const validInstallments = new Set(
    sortedTerms.map((term, idx) => Number(term.installment) || idx + 1),
  );

  const confirmedPayments = Array.isArray(payments)
    ? payments.filter(
        (p) =>
          !p.paymentStatus || p.paymentStatus === PaymentRecordStatus.CONFIRMED,
      )
    : [];

  const taggedPaid = new Map<number, number>();
  let untaggedPaid = 0;

  if (confirmedPayments.length > 0) {
    for (const p of confirmedPayments) {
      const amt = Number(p.amount || 0);
      if (amt <= 0) continue;
      const instNo = parseInstallmentFromNote(p.note);
      if (instNo && validInstallments.has(instNo)) {
        taggedPaid.set(instNo, (taggedPaid.get(instNo) || 0) + amt);
      } else {
        untaggedPaid += amt;
      }
    }
  } else {
    untaggedPaid = Math.max(0, Number(totalPaidAmount || 0));
  }

  const contractVal = Number(contract?.contractValue || 0);
  const allocated = sortedTerms.map((term, idx) => {
    const installment = Number(term.installment) || idx + 1;
    const percentage = Number(term.percentage) || 0;
    const expectedAmount =
      term.amount != null
        ? roundMoney(Number(term.amount))
        : roundMoney((contractVal * percentage) / 100);
    const rawTagged = taggedPaid.get(installment) || 0;
    const directPaid = Math.min(rawTagged, expectedAmount);
    untaggedPaid += Math.max(0, rawTagged - expectedAmount);
    return {
      installment,
      percentage,
      description: term.description?.trim() || `Đợt ${installment}`,
      dueDate: term.dueDate ?? null,
      expectedAmount,
      directPaid,
    };
  });

  return allocated.map((item) => {
    const fromUntagged = Math.min(
      Math.max(0, item.expectedAmount - item.directPaid),
      untaggedPaid,
    );
    untaggedPaid = Math.max(0, untaggedPaid - fromUntagged);

    const paidAmount = roundMoney(item.directPaid + fromUntagged);
    const remainingAmount = Math.max(
      0,
      roundMoney(item.expectedAmount - paidAmount),
    );
    const status: InstallmentPaymentStatus =
      item.expectedAmount > 0 && remainingAmount <= 0.01
        ? 'PAID'
        : paidAmount > 0
          ? 'PARTIAL'
          : 'UNPAID';

    return {
      installment: item.installment,
      percentage: item.percentage,
      description: item.description,
      dueDate: item.dueDate,
      expectedAmount: item.expectedAmount,
      paidAmount,
      remainingAmount,
      status,
    };
  });
}

/**
 * Tìm hạn sớm nhất trong các đợt thanh toán hợp đồng chưa thu đủ
 * (tái sử dụng computeInstallmentSnapshots để đồng bộ toàn hệ thống).
 */
function findEarliestUnpaidInstallmentDueDate(
  invoice: ReceivableAgingInvoiceInput,
): Date | null {
  const snapshots = computeInstallmentSnapshots(
    invoice.contract,
    invoice.payments,
    Number(invoice.paidAmount || 0),
  );

  let earliestDue: Date | null = null;
  for (const item of snapshots) {
    if (item.remainingAmount > 0.01 && item.dueDate) {
      const instDue = toVnDate(item.dueDate);
      if (!earliestDue || diffVnDays(instDue, earliestDue) > 0) {
        earliestDue = instDue;
      }
    }
  }

  return earliestDue;
}

/**
 * Tính số dư, hạn hiệu lực (ưu tiên hạn sớm nhất của đợt chưa thu đủ) và trạng thái tuổi nợ.
 */
export function computeReceivableAging(
  invoice: ReceivableAgingInvoiceInput,
  todayVn = getTodayVnDate(),
): {
  outstanding: number;
  dueDate: Date;
  diffDays: number;
  overdueDays: number;
  agingStatus: ReceivableAgingStatus;
} {
  const outstanding = Number(invoice.outstandingAmount);
  let dueDate = toVnDate(invoice.dueDate ?? invoice.invoiceDate);

  const earliestInstDue = findEarliestUnpaidInstallmentDueDate(invoice);
  if (earliestInstDue && diffVnDays(earliestInstDue, dueDate) > 0) {
    dueDate = earliestInstDue;
  }

  const diffDays = diffVnDays(dueDate, todayVn);
  let agingStatus: ReceivableAgingStatus = 'NOT_DUE';
  let overdueDays = 0;

  if (outstanding <= 0) {
    agingStatus = 'PAID';
  } else if (diffDays > 0) {
    agingStatus = 'OVERDUE';
    overdueDays = diffDays;
  } else if (diffDays >= -7) {
    agingStatus = 'DUE_SOON';
  }

  return { outstanding, dueDate, diffDays, overdueDays, agingStatus };
}
