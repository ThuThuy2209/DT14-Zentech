import { BadRequestException } from '@nestjs/common';

export interface PaymentTermInput {
  installment?: number;
  percentage: number;
  description?: string | null;
  amount?: number;
}

export interface NormalizedPaymentTerm {
  installment: number;
  percentage: number;
  description: string;
  amount: number;
}

export interface PaymentOptionInput {
  optionIndex?: number;
  label?: string | null;
  terms: PaymentTermInput[];
}

export interface NormalizedPaymentOption {
  optionIndex: number;
  label: string;
  terms: NormalizedPaymentTerm[];
}

/**
 * Chuẩn hóa, kiểm tra tổng phần trăm = 100% và tính số tiền tương ứng cho từng đợt thanh toán.
 * - undefined -> undefined (giữ nguyên khi cập nhật)
 * - [] -> null (xóa lịch chia đợt, quay về thanh toán 1 lần)
 */
export function normalizeAndValidatePaymentTerms(
  terms: PaymentTermInput[] | null | undefined,
  totalAmount: number,
  contextLabel?: string,
): NormalizedPaymentTerm[] | null | undefined {
  if (terms === undefined) return undefined;
  if (terms === null || terms.length === 0) return null;

  const sorted = [...terms].sort(
    (a, b) => (Number(a.installment) || 0) - (Number(b.installment) || 0),
  );

  let percentageSum = 0;
  for (let i = 0; i < sorted.length; i++) {
    const pct = Number(sorted[i].percentage);
    if (!Number.isFinite(pct) || pct <= 0 || pct > 100) {
      throw new BadRequestException(
        `${contextLabel ? `${contextLabel}: ` : ''}Phần trăm của Đợt ${i + 1} phải lớn hơn 0% và không vượt quá 100%!`,
      );
    }
    percentageSum += pct;
  }

  if (Math.abs(percentageSum - 100) > 0.01) {
    throw new BadRequestException(
      `${contextLabel ? `${contextLabel}: ` : ''}Tổng phần trăm các đợt thanh toán phải bằng 100% (hiện tại là ${Math.round(percentageSum * 100) / 100}%)!`,
    );
  }

  const safeTotal = Math.max(0, Math.round(Number(totalAmount || 0) * 100) / 100);
  let allocated = 0;

  return sorted.map((item, idx) => {
    const pct = Math.round(Number(item.percentage) * 100) / 100;
    const isLast = idx === sorted.length - 1;
    const amount = isLast
      ? Math.max(0, Math.round((safeTotal - allocated) * 100) / 100)
      : Math.round(((safeTotal * pct) / 100) * 100) / 100;
    allocated += amount;

    return {
      installment: idx + 1,
      percentage: pct,
      description: item.description?.trim() || `Đợt ${idx + 1}`,
      amount,
    };
  });
}

/**
 * Chuẩn hóa danh sách nhiều phương án thanh toán trên Báo giá để khách hàng lựa chọn.
 */
export function normalizeAndValidatePaymentOptions(
  options: PaymentOptionInput[] | null | undefined,
  totalAmount: number,
): NormalizedPaymentOption[] | null | undefined {
  if (options === undefined) return undefined;
  if (options === null || options.length === 0) return null;

  const sorted = [...options].sort(
    (a, b) => (Number(a.optionIndex) || 0) - (Number(b.optionIndex) || 0),
  );

  return sorted.map((opt, idx) => {
    const optionIndex = idx + 1;
    const label = opt.label?.trim() || `Phương án ${optionIndex}`;
    const terms =
      normalizeAndValidatePaymentTerms(opt.terms, totalAmount, label) || [];
    if (terms.length === 0) {
      throw new BadRequestException(
        `${label} phải có ít nhất 1 đợt thanh toán!`,
      );
    }
    return {
      optionIndex,
      label,
      terms,
    };
  });
}

/**
 * Chọn đúng 1 phương án thanh toán từ Báo giá khi chuyển sang Hợp đồng.
 */
export function resolveSelectedPaymentTermsFromQuote(
  quote: {
    paymentOptions?: unknown;
    paymentTerms?: unknown;
  },
  contractValue: number,
  selectedPaymentOption?: number,
): NormalizedPaymentTerm[] | null | undefined {
  const options = Array.isArray(quote.paymentOptions)
    ? (quote.paymentOptions as PaymentOptionInput[])
    : [];

  if (options.length > 0) {
    if (selectedPaymentOption != null) {
      const matched = options.find(
        (opt, idx) => (opt.optionIndex ?? idx + 1) === selectedPaymentOption,
      );
      if (!matched) {
        throw new BadRequestException(
          `Không tìm thấy phương án thanh toán #${selectedPaymentOption} trong báo giá!`,
        );
      }
      return normalizeAndValidatePaymentTerms(matched.terms, contractValue);
    }

    if (options.length === 1) {
      return normalizeAndValidatePaymentTerms(options[0].terms, contractValue);
    }

    throw new BadRequestException(
      'Báo giá có nhiều phương án thanh toán, vui lòng chọn phương án khách hàng đồng ý (selectedPaymentOption)!',
    );
  }

  if (Array.isArray(quote.paymentTerms)) {
    return normalizeAndValidatePaymentTerms(
      quote.paymentTerms as PaymentTermInput[],
      contractValue,
    );
  }

  return undefined;
}

export function formatPaymentTermsSummary(
  terms: NormalizedPaymentTerm[] | null | undefined,
): string {
  if (!terms || terms.length === 0) return '';
  return terms
    .map(
      (t) =>
        `- Đợt ${t.installment} (${t.percentage}% - ${Number(t.amount).toLocaleString('vi-VN')} VNĐ): ${t.description}`,
    )
    .join('\n');
}
