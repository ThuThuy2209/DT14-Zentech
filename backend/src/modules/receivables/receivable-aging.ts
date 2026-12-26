import {
  diffVnDays,
  getTodayVnDate,
  toVnDate,
} from '../../common/utils/date-vn.util.js';

export type ReceivableAgingStatus = 'OVERDUE' | 'DUE_SOON' | 'NOT_DUE' | 'PAID';

export interface ReceivableAgingInvoiceInput {
  dueDate: Date | null;
  invoiceDate: Date;
  paidAmount?: unknown;
  outstandingAmount: unknown;
  contract?: {
    contractValue?: unknown;
    paymentTerms?: unknown;
  } | null;
  payments?: Array<{
    amount?: unknown;
    note?: string | null;
  }> | null;
}

const INSTALLMENT_TAG_REGEX = /\[Đợt\s+(\d+)\]/i;

/**
 * Tìm hạn sớm nhất trong các đợt thanh toán hợp đồng chưa thu đủ
 * (đồng bộ với logic tuổi nợ theo đợt ở receivables.service.ts - PR #142).
 */
function findEarliestUnpaidInstallmentDueDate(
  invoice: ReceivableAgingInvoiceInput,
): Date | null {
  const rawTerms = Array.isArray(invoice.contract?.paymentTerms)
    ? (invoice.contract.paymentTerms as Array<{
        installment?: number;
        percentage?: number;
        dueDate?: string | null;
        amount?: number;
      }>)
    : [];
  if (rawTerms.length === 0) return null;

  const sortedTerms = [...rawTerms].sort(
    (a, b) => (Number(a.installment) || 0) - (Number(b.installment) || 0),
  );
  const validInstallments = new Set(
    sortedTerms.map((term, idx) => Number(term.installment) || idx + 1),
  );

  const taggedPaid = new Map<number, number>();
  let untaggedPaid = 0;

  if (Array.isArray(invoice.payments) && invoice.payments.length > 0) {
    for (const p of invoice.payments) {
      const amt = Number(p.amount || 0);
      if (amt <= 0) continue;
      const match = p.note?.match(INSTALLMENT_TAG_REGEX);
      const instNo = match ? Number(match[1]) : undefined;
      if (instNo && validInstallments.has(instNo)) {
        taggedPaid.set(instNo, (taggedPaid.get(instNo) || 0) + amt);
      } else {
        untaggedPaid += amt;
      }
    }
  } else {
    untaggedPaid = Math.max(0, Number(invoice.paidAmount || 0));
  }

  const contractVal = Number(invoice.contract?.contractValue || 0);
  const allocated = sortedTerms.map((term, idx) => {
    const installment = Number(term.installment) || idx + 1;
    const expectedAmount =
      term.amount != null
        ? Number(term.amount)
        : Math.round(((contractVal * (Number(term.percentage) || 0)) / 100) * 100) /
          100;
    const rawTagged = taggedPaid.get(installment) || 0;
    const directPaid = Math.min(rawTagged, expectedAmount);
    untaggedPaid += Math.max(0, rawTagged - expectedAmount);
    return { dueDate: term.dueDate, expectedAmount, directPaid };
  });

  let earliestDue: Date | null = null;
  for (const item of allocated) {
    const fromUntagged = Math.min(
      Math.max(0, item.expectedAmount - item.directPaid),
      untaggedPaid,
    );
    untaggedPaid = Math.max(0, untaggedPaid - fromUntagged);
    const remaining = item.expectedAmount - (item.directPaid + fromUntagged);
    if (remaining > 0.01 && item.dueDate) {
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
