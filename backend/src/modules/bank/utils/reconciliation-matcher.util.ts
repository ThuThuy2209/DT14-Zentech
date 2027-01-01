import { diffVnDays } from '../../../common/utils/date-vn.util.js';
import {
  MatchStatus,
  PaymentRecordStatus,
} from '../../../common/constants/status.constant.js';
import {
  computeInstallmentSnapshots,
  parseInstallmentFromBankMemo,
  parseInstallmentFromNote,
  type InstallmentSnapshot,
} from '../../receivables/receivable-aging.js';
import {
  ReconciliationConfidence,
  BUSINESS_STOP_WORDS,
  EXPENSE_STOP_WORDS,
} from '../constants/bank.constant.js';

export interface PendingPaymentCandidate {
  id: number;
  amount: unknown;
  paymentStatus?: string | null;
  transactionReference?: string | null;
  note?: string | null;
  createdAt?: Date | string | null;
}

export interface PickPendingPaymentResult {
  payment: PendingPaymentCandidate | null;
  matchedByRef: boolean;
}

export interface ReconciliationInstallmentLookupItem {
  id: number;
  salesInvoiceId?: number | null;
  notes?: string | null;
}

/**
 * Chọn khoản thu PENDING phù hợp nhất cho giao dịch sao kê (dùng chung cho matcher và confirm).
 * Ưu tiên: (1) mã tham chiếu -> (2) đúng đợt + đúng tiền -> (3) đúng đợt
 * -> (4) đúng tiền không xung đột đợt -> (5) duy nhất không xung đột đợt và không trùng khít đợt mở khác.
 */
export function pickBestPendingPayment(params: {
  pendingPayments: PendingPaymentCandidate[];
  availableAmount: number;
  txRefNoSpace?: string;
  descNoSpace?: string;
  targetInstallment?: number;
  allowSingleFallback: boolean;
  openInstallments?: InstallmentSnapshot[];
}): PickPendingPaymentResult {
  const {
    pendingPayments,
    availableAmount,
    txRefNoSpace = '',
    descNoSpace = '',
    targetInstallment,
    allowSingleFallback,
    openInstallments = [],
  } = params;

  if (!pendingPayments.length) {
    return { payment: null, matchedByRef: false };
  }

  const getInst = (pp: PendingPaymentCandidate) =>
    parseInstallmentFromBankMemo(pp.note);
  const isConflict = (pp: PendingPaymentCandidate) => {
    const ppInst = getInst(pp);
    return Boolean(targetInstallment && ppInst && ppInst !== targetInstallment);
  };
  const isExactAmt = (pp: PendingPaymentCandidate) =>
    Math.abs(Number(pp.amount || 0) - availableAmount) < 1;

  // 1. Khớp mã tham chiếu giao dịch
  const matchedByRef = pendingPayments.find((pp) => {
    const ppRef = ReconciliationMatcherUtil.stripAll(
      pp.transactionReference || '',
    );
    return (
      ppRef.length > 2 &&
      ((txRefNoSpace.length > 2 && ppRef === txRefNoSpace) ||
        (descNoSpace.length > 0 && descNoSpace.includes(ppRef)))
    );
  });
  if (matchedByRef) {
    return { payment: matchedByRef, matchedByRef: true };
  }

  // 2. Đúng số đợt và đúng số tiền
  if (targetInstallment) {
    const byInstAndAmt = pendingPayments.find(
      (pp) => getInst(pp) === targetInstallment && isExactAmt(pp),
    );
    if (byInstAndAmt) return { payment: byInstAndAmt, matchedByRef: false };

    // 3. Đúng số đợt (cho phép chênh lệch nhỏ, vd phí ngân hàng)
    const byInst = pendingPayments.find(
      (pp) => getInst(pp) === targetInstallment,
    );
    if (byInst) return { payment: byInst, matchedByRef: false };
  }

  // 4. Đúng số tiền và không xung đột đợt
  const byExactAmt = pendingPayments.find(
    (pp) => isExactAmt(pp) && !isConflict(pp),
  );
  if (byExactAmt) return { payment: byExactAmt, matchedByRef: false };

  // 5. Fallback chỉ có 1 khoản PENDING — chặn cướp nhầm nếu xung đột đợt hoặc khớp đúng đợt mở khác
  if (allowSingleFallback && pendingPayments.length === 1) {
    const sole = pendingPayments[0];
    if (isConflict(sole)) return { payment: null, matchedByRef: false };

    const soleInst = getInst(sole);
    const matchesDifferentOpenInstallment =
      Boolean(soleInst) &&
      openInstallments.some(
        (inst) =>
          inst.installment !== soleInst &&
          Math.abs(inst.remainingAmount - availableAmount) < 1,
      );
    if (!matchesDifferentOpenInstallment) {
      return { payment: sole, matchedByRef: false };
    }
  }

  return { payment: null, matchedByRef: false };
}

/**
 * Gắn số đợt (`installment`) vào danh sách bản ghi đối chiếu từ tag `[REC-#id]` / `[REC-PEND-#id]`
 * trên bảng Payment CONFIRMED (chỉ 1 query batch, không N+1).
 */
export async function attachInstallmentsToReconciliations<
  T extends ReconciliationInstallmentLookupItem,
>(
  paymentModel:
    | {
        findMany?: (args: any) => Promise<Array<{ note?: string | null }>>;
      }
    | undefined,
  reconciliations: T[],
): Promise<Array<T & { installment: number | null }>> {
  if (!reconciliations.length) return [];

  const invoiceIds = Array.from(
    new Set(
      reconciliations
        .map((r) => r.salesInvoiceId)
        .filter((id): id is number => typeof id === 'number' && id > 0),
    ),
  );

  const installmentByRecId = new Map<number, number>();
  if (invoiceIds.length > 0 && typeof paymentModel?.findMany === 'function') {
    const payments = await paymentModel.findMany({
      where: {
        salesInvoiceId: { in: invoiceIds },
        paymentStatus: PaymentRecordStatus.CONFIRMED,
        note: { contains: '[REC-' },
      },
      select: { note: true },
    });

    for (const p of payments) {
      const note = p.note || '';
      const recMatch = note.match(/\[REC-(?:PEND-)?(\d+)\]/i);
      const instNo = parseInstallmentFromNote(note);
      if (recMatch && instNo) {
        installmentByRecId.set(Number(recMatch[1]), instNo);
      }
    }
  }

  return reconciliations.map((rec) => ({
    ...rec,
    installment:
      installmentByRecId.get(rec.id) ?? parseInstallmentFromNote(rec.notes) ?? null,
  }));
}

export interface MatchSuggestionItem {
  type: 'SALES_INVOICE' | 'PURCHASE_INVOICE' | 'EXPENSE';
  document: Record<string, any>;
  suggestedAmount: number; // tiền đề xuất gạch nợ
  confidence: ReconciliationConfidence;
  reasons: string[];
}

export interface TransactionMatchResult {
  transaction: any;
  suggestions: MatchSuggestionItem[];
}

export class ReconciliationMatcherUtil {
  // 1. Chuẩn hóa chuỗi: bỏ dấu tiếng Việt, chữ thường, giữ lại chữ cái, số và khoảng trắng
  static normalizeText(str: string): string {
    if (!str) return '';
    return str
      .normalize('NFD') // Tách dấu tiếng Việt
      .replace(/[\u0300-\u036f]/g, '') // Xóa các dấu thanh/mũ
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ') // Giữ lại chữ, số và khoảng trắng
      .replace(/\s+/g, ' ') // Gom nhiều khoảng trắng thành 1
      .trim();
  }

  // 2. Xóa sạch khoảng trắng và ký tự đặc biệt (chuyên dùng so mã hóa đơn)
  static stripAll(str: string): string {
    return this.normalizeText(str).replace(/\s+/g, '');
  }

  // 3. Trích xuất các từ khóa trong tên đối tác (lọc bỏ các từ chung chung như công ty, tnhh...)
  static extractNameKeywords(name: string): string[] {
    const normalized = this.normalizeText(name || '');
    if (!normalized) return [];
    return normalized
      .split(' ')
      .filter((w) => w.length >= 2 && !BUSINESS_STOP_WORDS.has(w));
  }

  // 4. So khớp tên đối tác (Khách hàng / Nhà cung cấp)
  static checkPartnerNameMatch(
    name: string,
    desc: string,
    descNoSpace: string,
  ): boolean {
    const nameWords = this.extractNameKeywords(name);
    if (nameWords.length === 0) return false;

    // A. Khớp nguyên cụm tên có dấu cách
    // VD ['hoang', 'gia'] → "hoang gia"
    const cleanName = nameWords.join(' ');
    if (cleanName.length >= 3 && desc.includes(cleanName)) {
      return true;
    }

    // B. Khớp cụm tên viết liền không dấu không cách
    // VD ['hoang', 'gia'] → "hoanggia"
    const cleanNameNoSpace = nameWords.join('');
    if (
      cleanNameNoSpace.length >= 3 &&
      descNoSpace.includes(cleanNameNoSpace)
    ) {
      return true;
    }

    // C. Nếu tên có từ 2 từ trở lên:
    // hoang có trong desc, gia có trong desc --> true
    if (nameWords.length >= 2) {
      return nameWords.every((word) => desc.includes(word));
    }

    // D. Nếu tên chỉ có 1 từ duy nhất
    // "Hoang" --> cắt chuỗi desc thành mảng --> tìm tên trong mảng đó
    if (nameWords.length === 1 && nameWords[0].length >= 3) {
      const descWordList = desc.split(' ');
      return descWordList.includes(nameWords[0]);
    }

    return false;
  }

  // 5. So khớp mô tả khoản chi phí
  static checkExpenseMatch(expenseDesc: string, desc: string): boolean {
    // VD: "Chi tiền thuê văn phòng T10" --> ['thue', 'van', 'phong', 't10']
    const normalized = this.normalizeText(expenseDesc || '');
    if (!normalized) return false;

    const keywords = normalized
      .split(' ')
      .filter((w) => w.length >= 2 && !EXPENSE_STOP_WORDS.has(w));

    if (keywords.length === 0) return false;

    // A. Khớp nguyên cụm từ khóa có dấu cách
    // VD: ['thue', 'van', 'phong'] --> "thue van phong" nằm trọn trong desc --> true
    const phrase = keywords.join(' ');
    if (phrase.length >= 3 && desc.includes(phrase)) {
      return true;
    }

    // B. Nếu có từ 2 từ khóa trở lên (không đứng cạnh nhau):
    // Bắt buộc TẤT CẢ từ khóa đều phải có mặt trong desc
    // VD: "thue" có trong desc VÀ "van" có trong desc VÀ "phong" có trong desc --> true
    if (keywords.length >= 2) {
      return keywords.every((w) => desc.includes(w));
    }

    // C. Nếu chỉ có 1 từ khóa duy nhất:
    // VD: ['internet'] --> cắt chuỗi desc thành mảng --> tìm đúng nguyên từ "internet" trong mảng đó
    if (keywords.length === 1 && keywords[0].length >= 3) {
      return desc.split(' ').includes(keywords[0]);
    }

    return false;
  }

  // 6. Thuật toán so khớp thông minh trên bộ nhớ (In-memory matching)
  static match(
    transaction: any,
    salesInvoices: any[] = [],
    purchaseInvoices: any[] = [],
    expenses: any[] = [],
  ): TransactionMatchResult {
    const txCredit = Number(transaction.creditAmount || 0); // tiền vào
    const txDebit = Number(transaction.debitAmount || 0); // tiền ra
    const isMoneyIn = txCredit > 0;

    // Tính tổng số tiền đã đối chiếu (nếu có)
    const alreadyMatched = (transaction.reconciliations || [])
      .filter((r: any) => r.matchStatus === MatchStatus.CONFIRMED)
      .reduce((sum: number, r: any) => sum + Number(r.matchedAmount || 0), 0);

    // tiền còn lại
    const availableAmount = Math.max(
      (isMoneyIn ? txCredit : txDebit) - alreadyMatched,
      0,
    );

    if (availableAmount <= 0) {
      return { transaction, suggestions: [] };
    }

    const desc = this.normalizeText(transaction.description || '');
    const descNoSpace = this.stripAll(transaction.description || '');
    const suggestions: MatchSuggestionItem[] = [];

    // TRƯỜNG HỢP 1: Tiền vào -> Tìm Hóa đơn bán ra (Sales Invoices)
    if (isMoneyIn) {
      const txRefNoSpace = this.stripAll(
        transaction.referenceCode || transaction.externalTransactionId || '',
      );
      const memoInstallment = parseInstallmentFromBankMemo(
        transaction.description || '',
      );

      for (const inv of salesInvoices) {
        const debt = Number(inv.outstandingAmount || 0);
        if (debt <= 0) continue;

        const isExactAmount = Math.abs(debt - availableAmount) < 1;

        // So mã hóa đơn không khoảng trắng (VD: "HD-BAN-2026-001" khớp "hdban2026001")
        const invNumberNoSpace = this.stripAll(inv.invoiceNumber || '');
        const hasInvoiceCode =
          invNumberNoSpace.length > 2 && descNoSpace.includes(invNumberNoSpace);

        // So tên đối tác (khách hàng)
        const hasCustomerName = this.checkPartnerNameMatch(
          inv.customer?.customerName || '',
          desc,
          descNoSpace,
        );

        // Tách Payment PENDING và CONFIRMED (giữ tương thích mock cũ không truyền paymentStatus)
        const allPayments = Array.isArray(inv.payments) ? inv.payments : [];
        const pendingPayments = allPayments.filter(
          (pp: any) =>
            !pp.paymentStatus ||
            pp.paymentStatus === PaymentRecordStatus.PENDING,
        );
        const confirmedPayments = allPayments.filter(
          (pp: any) => pp.paymentStatus === PaymentRecordStatus.CONFIRMED,
        );

        // Tính tiến độ các đợt theo hợp đồng để so khớp trực tiếp khi không có PENDING
        const installmentSnapshots = computeInstallmentSnapshots(
          inv.contract,
          confirmedPayments,
          Number(inv.paidAmount || 0),
        );
        const openInstallments = installmentSnapshots.filter(
          (item) => item.remainingAmount > 0.01,
        );

        // Chọn khoản chuyển khoản chờ sao kê (PENDING) theo bộ quy tắc ưu tiên dùng chung
        const { payment: matchedPending, matchedByRef: matchedRefPending } =
          pickBestPendingPayment({
            pendingPayments,
            availableAmount,
            txRefNoSpace,
            descNoSpace,
            targetInstallment: memoInstallment,
            allowSingleFallback: hasInvoiceCode || hasCustomerName,
            openInstallments,
          });

        const pendingPaymentInstallment = matchedPending
          ? parseInstallmentFromBankMemo(matchedPending.note)
          : undefined;

        // Xác định đợt mở phù hợp nhất cho gợi ý
        const exactOpenMatches = openInstallments.filter(
          (inst) => Math.abs(inst.remainingAmount - availableAmount) < 1,
        );
        let matchedInstallment: InstallmentSnapshot | undefined;
        let hasAmbiguousEqualInstallments = false;
        if (pendingPaymentInstallment) {
          matchedInstallment = openInstallments.find(
            (inst) => inst.installment === pendingPaymentInstallment,
          );
        } else if (memoInstallment) {
          matchedInstallment = openInstallments.find(
            (inst) => inst.installment === memoInstallment,
          );
        } else if (exactOpenMatches.length > 0) {
          matchedInstallment = exactOpenMatches[0];
          hasAmbiguousEqualInstallments = exactOpenMatches.length > 1;
        }

        const isInstExact = Boolean(
          matchedInstallment &&
            Math.abs(matchedInstallment.remainingAmount - availableAmount) < 1,
        );
        const hasMemoInstMatch = Boolean(
          memoInstallment &&
            matchedInstallment &&
            matchedInstallment.installment === memoInstallment,
        );
        const suggestedInstallment =
          pendingPaymentInstallment ??
          (matchedInstallment && (hasMemoInstMatch || isInstExact)
            ? matchedInstallment.installment
            : undefined);

        // Khoảng cách ngày giữa ngày giao dịch và ngày lập hóa đơn
        const daysDiff = Math.abs(
          diffVnDays(inv.invoiceDate, transaction.transactionDate),
        );

        let confidence: ReconciliationConfidence = 'LOW';
        const reasons: string[] = [];

        if (matchedPending) {
          const pendingAmt = Number(matchedPending.amount || 0);
          const isPendingExact = Math.abs(pendingAmt - availableAmount) < 1;
          const instTagLabel = pendingPaymentInstallment
            ? ` (Đợt ${pendingPaymentInstallment})`
            : '';
          if (
            matchedRefPending ||
            (isPendingExact &&
              (hasInvoiceCode || hasCustomerName || hasMemoInstMatch))
          ) {
            confidence = 'HIGH';
          } else {
            confidence = 'MEDIUM';
          }
          if (matchedRefPending) {
            reasons.push(
              `Khớp mã tham chiếu khoản chuyển khoản chờ sao kê #${matchedPending.id}${instTagLabel}`,
            );
          } else if (isPendingExact) {
            reasons.push(
              `Khớp số tiền khoản chuyển khoản chờ sao kê #${matchedPending.id}${instTagLabel} (${pendingAmt.toLocaleString('vi-VN')} đ)`,
            );
          } else {
            reasons.push(
              `Có khoản chuyển khoản chờ sao kê #${matchedPending.id}${instTagLabel} (khai báo ${pendingAmt.toLocaleString('vi-VN')} đ, sao kê thực nhận ${availableAmount.toLocaleString('vi-VN')} đ)`,
            );
          }
        } else if (
          isInstExact &&
          matchedInstallment &&
          (hasInvoiceCode || hasCustomerName || hasMemoInstMatch)
        ) {
          confidence = 'HIGH';
          reasons.push(
            `Khớp chính xác số tiền Đợt ${matchedInstallment.installment} (${matchedInstallment.remainingAmount.toLocaleString('vi-VN')} đ) và thông tin khách hàng/số hóa đơn/nội dung đợt`,
          );
        } else if (isExactAmount && (hasInvoiceCode || hasCustomerName)) {
          confidence = 'HIGH';
          reasons.push(
            'Khớp chính xác số tiền và thông tin khách hàng/số hóa đơn',
          );
        } else if (isInstExact && matchedInstallment) {
          confidence = 'MEDIUM';
          reasons.push(
            `Khớp chính xác số tiền Đợt ${matchedInstallment.installment} (${matchedInstallment.remainingAmount.toLocaleString('vi-VN')} đ)`,
          );
        } else if (hasInvoiceCode) {
          confidence = isExactAmount ? 'HIGH' : 'MEDIUM';
          reasons.push(`Nội dung có số hóa đơn ${inv.invoiceNumber}`);
        } else if (isExactAmount) {
          confidence = 'MEDIUM';
          reasons.push(
            `Khớp chính xác số tiền nợ (${debt.toLocaleString('vi-VN')} đ)`,
          );
        } else if (availableAmount < debt && hasCustomerName) {
          confidence = 'MEDIUM';
          reasons.push(
            `Khớp tên khách hàng (${inv.customer?.customerName}) và thanh toán một phần`,
          );
        } else if (daysDiff <= 7 && (hasInvoiceCode || hasCustomerName)) {
          confidence = 'MEDIUM';
          reasons.push('Gần ngày tạo hóa đơn và khớp thông tin đối tác');
        } else if (daysDiff <= 7) {
          confidence = 'LOW';
          reasons.push('Gần thời điểm phát hành hóa đơn');
        }

        if (hasAmbiguousEqualInstallments && matchedInstallment) {
          reasons.push(
            `Lưu ý: có ${exactOpenMatches.length} đợt cùng số tiền còn lại ${matchedInstallment.remainingAmount.toLocaleString('vi-VN')} đ, vui lòng kiểm tra lại đợt trước khi xác nhận`,
          );
        }

        // Chỉ thêm gợi ý nếu có ít nhất 1 căn cứ xác đáng
        if (
          matchedPending ||
          isExactAmount ||
          isInstExact ||
          hasInvoiceCode ||
          hasCustomerName
        ) {
          const suggestedAmount =
            suggestedInstallment && matchedInstallment
              ? Math.min(availableAmount, matchedInstallment.remainingAmount, debt)
              : Math.min(availableAmount, debt);

          suggestions.push({
            type: 'SALES_INVOICE',
            document: {
              id: inv.id,
              invoiceNumber: inv.invoiceNumber,
              customerName: inv.customer?.customerName,
              totalAmount: Number(inv.totalAmount),
              outstandingAmount: debt,
              invoiceDate: inv.invoiceDate,
              dueDate: inv.dueDate,
              ...(matchedPending
                ? {
                    pendingPaymentId: matchedPending.id,
                    pendingPaymentAmount: Number(matchedPending.amount || 0),
                    ...(pendingPaymentInstallment
                      ? { pendingPaymentInstallment }
                      : {}),
                  }
                : {}),
              ...(suggestedInstallment
                ? {
                    suggestedInstallment,
                    suggestedInstallmentLabel: `Đợt ${suggestedInstallment}`,
                  }
                : {}),
              ...(installmentSnapshots.length > 0
                ? { installmentProgress: installmentSnapshots }
                : {}),
            },
            suggestedAmount,
            confidence,
            reasons,
          });
        }
      }
    } else {
      // TRƯỜNG HỢP 2: Tiền ra -> Tìm Hóa đơn mua vào hoặc Khoản chi phí
      for (const pi of purchaseInvoices) {
        const debt = Number(pi.outstandingAmount || 0);
        if (debt <= 0) continue;

        const isExact = Math.abs(debt - availableAmount) < 1;

        const piNumberNoSpace = this.stripAll(pi.invoiceNumber || '');
        const hasInvoiceCode =
          piNumberNoSpace.length > 2 && descNoSpace.includes(piNumberNoSpace);

        const hasSupplier = this.checkPartnerNameMatch(
          pi.supplierName || '',
          desc,
          descNoSpace,
        );

        let confidence: ReconciliationConfidence = 'LOW';
        const reasons: string[] = [];

        if (isExact && (hasSupplier || hasInvoiceCode)) {
          confidence = 'HIGH';
          reasons.push('Khớp chính xác số tiền và nhà cung cấp/mã hóa đơn');
        } else if (hasInvoiceCode) {
          confidence = isExact ? 'HIGH' : 'MEDIUM';
          reasons.push(`Nội dung có số hóa đơn ${pi.invoiceNumber}`);
        } else if (isExact) {
          confidence = 'MEDIUM';
          reasons.push(
            `Khớp chính xác số tiền còn phải trả (${debt.toLocaleString('vi-VN')} đ)`,
          );
        } else if (availableAmount < debt && hasSupplier) {
          confidence = 'MEDIUM';
          reasons.push(
            `Khớp tên nhà cung cấp (${pi.supplierName}) và thanh toán một phần`,
          );
        } else if (hasSupplier) {
          confidence = 'LOW';
          reasons.push('Nội dung nhắc đến tên nhà cung cấp');
        }

        if (isExact || hasSupplier || hasInvoiceCode) {
          suggestions.push({
            type: 'PURCHASE_INVOICE',
            document: {
              id: pi.id,
              invoiceNumber: pi.invoiceNumber,
              supplierName: pi.supplierName,
              totalAmount: Number(pi.totalAmount),
              outstandingAmount: debt,
              invoiceDate: pi.invoiceDate,
            },
            suggestedAmount: Math.min(availableAmount, debt),
            confidence,
            reasons,
          });
        }
      }

      for (const exp of expenses) {
        const expAmount = Number(exp.remainingAmount ?? exp.amount ?? 0);
        if (expAmount <= 0) continue;

        const isExact = Math.abs(expAmount - availableAmount) < 1;

        const hasKeyword = this.checkExpenseMatch(exp.description || '', desc);

        let confidence: ReconciliationConfidence = 'LOW';
        const reasons: string[] = [];

        if (isExact && hasKeyword) {
          confidence = 'HIGH';
          reasons.push('Khớp chính xác số tiền và nội dung khoản chi');
        } else if (isExact) {
          confidence = 'MEDIUM';
          reasons.push(
            `Khớp đúng số tiền chi (${expAmount.toLocaleString('vi-VN')} đ)`,
          );
        } else if (hasKeyword) {
          confidence = 'LOW';
          reasons.push('Nội dung có từ khóa khớp với khoản chi');
        }

        if (isExact || hasKeyword) {
          suggestions.push({
            type: 'EXPENSE',
            document: {
              id: exp.id,
              category: exp.category,
              description: exp.description,
              amount: expAmount,
              expenseDate: exp.expenseDate,
            },
            suggestedAmount: Math.min(availableAmount, expAmount),
            confidence,
            reasons,
          });
        }
      }
    }

    const priority: Record<string, number> = { HIGH: 1, MEDIUM: 2, LOW: 3 };
    suggestions.sort((a, b) => priority[a.confidence] - priority[b.confidence]);

    return {
      transaction,
      suggestions,
    };
  }
}
