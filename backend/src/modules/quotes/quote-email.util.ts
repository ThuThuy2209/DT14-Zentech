import { diffVnDays, formatVnDate } from '../../common/utils/date-vn.util.js';
import {
  escapeHtml,
  renderQuoteEmailTemplate,
} from '../mailer/email-template.util.js';

export { escapeHtml };

// ============================================================
// Bộ tiện ích dựng nội dung email báo giá theo mẫu QuoteDocumentPreview
// và đổ dữ liệu vào template HTML chuẩn Email Client (`mailer/templates/quote-email.html`).
// ============================================================

export interface QuoteEmailCompany {
  companyName: string;
  taxCode: string;
  address: string;
  phone: string;
  representative: string;
}

export interface QuoteEmailCustomer {
  customerName: string;
  taxCode?: string | null;
  address?: string | null;
  contactPerson?: string | null;
  email?: string | null;
}

export interface QuoteEmailItem {
  serviceId?: number | null;
  description?: string | null;
  serviceName?: string | null;
  quantity: number | string;
  unitPrice: number | string;
  discountAmount?: number | string | null;
  taxRate?: number | string | null;
  lineTotal?: number | string | null;
  service?: {
    serviceName?: string | null;
    unit?: string | null;
    unitPrice?: number | string;
  } | null;
}

export interface QuoteEmailPaymentTerm {
  installment: number;
  percentage: number;
  description?: string | null;
  dueDate?: string | null;
  amount?: number;
}

export interface QuoteEmailPaymentOption {
  optionIndex?: number;
  label?: string | null;
  terms: QuoteEmailPaymentTerm[];
}

export interface QuoteEmailInput {
  quotationCode: string;
  customerId: number;
  createdDate?: Date | string | null;
  validUntil?: Date | string | null;
  note?: string | null;
  paymentTerms?: QuoteEmailPaymentTerm[] | null;
  paymentOptions?: QuoteEmailPaymentOption[] | null;
  subtotal?: number | string | null;
  discountAmount?: number | string | null;
  taxAmount?: number | string | null;
  totalAmount?: number | string | null;
  customer?: QuoteEmailCustomer | null;
  items?: QuoteEmailItem[] | null;
}

const VN_DIGITS = [
  'không',
  'một',
  'hai',
  'ba',
  'bốn',
  'năm',
  'sáu',
  'bảy',
  'tám',
  'chín',
];
const VN_SCALES = ['', 'nghìn', 'triệu', 'tỷ', 'nghìn tỷ', 'triệu tỷ'];

const TD_BASE_STYLE =
  'padding: 8px; border: 1px solid #334155; vertical-align: top; color: #0f172a;';
const TD_CENTER_STYLE = `${TD_BASE_STYLE} text-align: center; white-space: nowrap;`;
const TD_NUM_STYLE = `${TD_BASE_STYLE} text-align: right; white-space: nowrap;`;

function readThreeDigits(num: number, showZeroHundred: boolean): string {
  const hundred = Math.floor(num / 100);
  const ten = Math.floor((num % 100) / 10);
  const unit = num % 10;
  const parts: string[] = [];

  if (hundred > 0 || showZeroHundred) {
    parts.push(`${VN_DIGITS[hundred]} trăm`);
  }

  if (ten > 1) {
    parts.push(`${VN_DIGITS[ten]} mươi`);
    if (unit === 1) parts.push('mốt');
    else if (unit === 5) parts.push('lăm');
    else if (unit > 0) parts.push(VN_DIGITS[unit]);
  } else if (ten === 1) {
    parts.push('mười');
    if (unit === 5) parts.push('lăm');
    else if (unit > 0) parts.push(VN_DIGITS[unit]);
  } else if (ten === 0 && unit > 0) {
    if (hundred > 0 || showZeroHundred) parts.push('lẻ');
    parts.push(VN_DIGITS[unit]);
  }

  return parts.join(' ');
}

/** Chuyển số tiền VNĐ sang chữ tiếng Việt (vd: 55000000 -> "Năm mươi lăm triệu đồng") */
export function numberToVietnameseWords(rawAmount: number): string {
  const amount = Math.round(Math.abs(Number(rawAmount) || 0));
  if (amount === 0) return 'Không đồng';

  const groups: number[] = [];
  let remaining = amount;
  while (remaining > 0) {
    groups.push(remaining % 1000);
    remaining = Math.floor(remaining / 1000);
  }

  const parts: string[] = [];
  for (let i = groups.length - 1; i >= 0; i -= 1) {
    const g = groups[i];
    if (g === 0) continue;
    const showZeroHundred = i < groups.length - 1;
    const groupText = readThreeDigits(g, showZeroHundred);
    const scale = VN_SCALES[i] || '';
    parts.push(scale ? `${groupText} ${scale}` : groupText);
  }

  const sentence = parts.join(' ').trim();
  const capitalized = sentence.charAt(0).toUpperCase() + sentence.slice(1);
  return `${rawAmount < 0 ? 'Âm ' : ''}${capitalized} đồng`;
}

/** Định dạng số tiền theo kiểu vi-VN (làm tròn về số nguyên, khớp FE format.ts) */
export function formatNumber(value?: number | null): string {
  return Math.round(value || 0).toLocaleString('vi-VN');
}

/** Lấy chữ viết tắt tên người đại diện (khớp FE format.ts getNameInitials) */
export function getNameInitials(name?: string | null, fallback = 'DN'): string {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[parts.length - 2][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return fallback;
}

export const roundMoney = (val: number): number => Math.round(val * 100) / 100;

export interface ComputedLineFinancials {
  quantity: number;
  unitPrice: number;
  lineSubtotal: number;
  discountAmount: number;
  afterDiscount: number;
  taxRate: number;
  taxAmount: number;
  lineTotal: number;
}

export const computeLineFinancials = (item: {
  quantity: number | string;
  unitPrice: number | string;
  discountAmount?: number | string | null;
  taxRate?: number | string | null;
}): ComputedLineFinancials => {
  const quantity = Number(item.quantity) || 0;
  const unitPrice = Number(item.unitPrice) || 0;
  const discountAmount = Number(item.discountAmount ?? 0) || 0;
  const taxRate =
    item.taxRate === '' || item.taxRate == null ? 0 : Number(item.taxRate) || 0;

  const lineSubtotal = quantity * unitPrice;
  const afterDiscount = lineSubtotal - discountAmount;
  const taxAmount = (afterDiscount * taxRate) / 100;
  const lineTotal = afterDiscount + taxAmount;

  return {
    quantity,
    unitPrice,
    lineSubtotal: roundMoney(lineSubtotal),
    discountAmount: roundMoney(discountAmount),
    afterDiscount: roundMoney(afterDiscount),
    taxRate,
    taxAmount: roundMoney(taxAmount),
    lineTotal: roundMoney(lineTotal),
  };
};

export const computeQuoteTotals = (
  items: Array<{
    quantity: number | string;
    unitPrice: number | string;
    discountAmount?: number | string | null;
    taxRate?: number | string | null;
  }>,
) => {
  let subtotal = 0;
  let totalDiscount = 0;
  let totalTax = 0;
  for (const item of items) {
    const calc = computeLineFinancials(item);
    subtotal += calc.lineSubtotal;
    totalDiscount += calc.discountAmount;
    totalTax += calc.taxAmount;
  }
  const totalAmount = subtotal - totalDiscount + totalTax;
  return {
    subtotal: roundMoney(subtotal),
    totalDiscount: roundMoney(totalDiscount),
    totalTax: roundMoney(totalTax),
    totalAmount: roundMoney(totalAmount),
  };
};

export const resolveQuoteSummary = (quote: QuoteEmailInput) => {
  const computed = computeQuoteTotals(quote.items || []);
  const hasServerTotals =
    quote.subtotal !== undefined &&
    quote.subtotal !== null &&
    Number(quote.subtotal) > 0;

  return {
    subtotal: hasServerTotals ? Number(quote.subtotal) : computed.subtotal,
    discountAmount:
      quote.discountAmount !== undefined && quote.discountAmount !== null
        ? Number(quote.discountAmount)
        : computed.totalDiscount,
    taxAmount:
      quote.taxAmount !== undefined && quote.taxAmount !== null
        ? Number(quote.taxAmount)
        : computed.totalTax,
    totalAmount:
      quote.totalAmount !== undefined && quote.totalAmount !== null
        ? Number(quote.totalAmount)
        : computed.totalAmount,
  };
};

export const resolveLineTotal = (item: QuoteEmailItem): number => {
  if (
    item.lineTotal !== undefined &&
    item.lineTotal !== null &&
    item.lineTotal !== ''
  ) {
    return Number(item.lineTotal);
  }
  return computeLineFinancials(item).lineTotal;
};

export const getQuoteValidityDays = (
  createdDate?: Date | string | null,
  validUntil?: Date | string | null,
): number | null => {
  if (!createdDate || !validUntil) return null;
  return diffVnDays(createdDate, validUntil);
};

export const formatValidityClauseText = (
  createdDate?: Date | string | null,
  validUntil?: Date | string | null,
): string => {
  const days = getQuoteValidityDays(createdDate, validUntil);
  if (days === null) {
    return 'Báo giá có hiệu lực trong vòng ...... ngày kể từ ngày phát hành.';
  }
  if (days === 0) {
    return `Báo giá có hiệu lực trong ngày phát hành (${formatVnDate(createdDate as Date | string, 'vn')}).`;
  }
  if (days > 0) {
    return `Báo giá có hiệu lực trong vòng ${days} ngày kể từ ngày phát hành (đến hết ngày ${formatVnDate(validUntil as Date | string, 'vn')}).`;
  }
  return `Báo giá có hiệu lực đến ngày ${formatVnDate(validUntil as Date | string, 'vn')}.`;
};

function buildQuoteRowsHtml(items: QuoteEmailItem[]): string {
  if (items.length === 0) {
    return `<tr><td colspan="7" align="center" style="${TD_BASE_STYLE} padding: 18px; text-align: center; color: #64748b;">Chưa có hạng mục dịch vụ nào.</td></tr>`;
  }

  return items
    .map((item, idx) => {
      const title =
        item.service?.serviceName ||
        item.description ||
        item.serviceName ||
        `Hạng mục #${idx + 1}`;
      const desc =
        item.description &&
        item.service?.serviceName &&
        item.description.trim() !== item.service.serviceName.trim()
          ? item.description.trim()
          : '';
      const unit = item.service?.unit || 'Gói';
      const qty = Number(item.quantity) || 0;
      const unitPrice = Number(item.unitPrice) || 0;
      const discount = Number(item.discountAmount ?? 0) || 0;
      const taxRate = Number(item.taxRate ?? 0) || 0;
      const lineTotal = resolveLineTotal(item);

      return `<tr>
        <td align="center" style="${TD_CENTER_STYLE}">${idx + 1}</td>
        <td style="${TD_BASE_STYLE} text-align: left;">
          <div style="font-weight: 700; color: #0f172a;">${escapeHtml(title)}</div>${
            desc
              ? `<div style="font-size: 11px; color: #475569; margin-top: 2px; line-height: 1.4;">(${escapeHtml(desc)})</div>`
              : ''
          }${
            discount > 0
              ? `<div style="font-size: 11px; color: #475569; margin-top: 2px; line-height: 1.4;">Chiết khấu: -${escapeHtml(formatNumber(discount))} đồng</div>`
              : ''
          }
        </td>
        <td align="center" style="${TD_CENTER_STYLE}">${escapeHtml(unit)}</td>
        <td align="center" style="${TD_CENTER_STYLE}">${escapeHtml(formatNumber(qty))}</td>
        <td align="right" style="${TD_NUM_STYLE}">${escapeHtml(formatNumber(unitPrice))}</td>
        <td align="center" style="${TD_CENTER_STYLE}">${escapeHtml(taxRate)}%</td>
        <td align="right" style="${TD_NUM_STYLE}"><strong>${escapeHtml(formatNumber(lineTotal))}</strong></td>
      </tr>`;
    })
    .join('');
}

/**
 * Dựng HTML báo giá hoàn chỉnh (khớp QuoteDocumentPreview của FE và chuẩn Email Client)
 * bằng khung template `mailer/templates/quote-email.html`.
 */
export function renderQuoteEmailHtml(
  quote: QuoteEmailInput,
  company: QuoteEmailCompany,
): string {
  const summary = resolveQuoteSummary(quote);
  const items = quote.items || [];
  const customer = quote.customer;
  const initials = getNameInitials(company.representative, 'DN');

  const discountBullet =
    summary.discountAmount > 0
      ? `<li style="margin: 4px 0;"><strong>Tổng chiết khấu:</strong> -${escapeHtml(formatNumber(summary.discountAmount))} đồng</li>`
      : '';

  const paymentOptionsList = Array.isArray(quote.paymentOptions)
    ? quote.paymentOptions
    : [];
  const paymentTermsList = Array.isArray(quote.paymentTerms)
    ? quote.paymentTerms
    : [];

  const renderTermsUl = (terms: QuoteEmailPaymentTerm[]) =>
    `<ul style="margin: 4px 0 0 18px; padding: 0;">${terms
      .map((t) => {
        const amt =
          t.amount != null
            ? Number(t.amount)
            : Math.round((summary.totalAmount * Number(t.percentage || 0)) / 100);
        const desc = t.description?.trim() || `Đợt ${t.installment}`;
        const dueStr = t.dueDate
          ? ` — Hạn: ${formatVnDate(t.dueDate, 'vn')}`
          : '';
        return `<li style="margin: 2px 0;">Đợt ${escapeHtml(String(t.installment))} (${escapeHtml(String(t.percentage))}% — ${escapeHtml(formatNumber(amt))} đồng${escapeHtml(dueStr)}): ${escapeHtml(desc)}</li>`;
      })
      .join('')}</ul>`;

  const paymentTermsBullet =
    paymentOptionsList.length > 0
      ? `<li style="margin: 4px 0;"><strong>Các phương án thanh toán để Quý khách lựa chọn:</strong><ul style="margin: 4px 0 0 18px; padding: 0;">${paymentOptionsList
          .map((opt, idx) => {
            const optIdx = opt.optionIndex ?? idx + 1;
            const optLabel = opt.label?.trim() || `Phương án ${optIdx}`;
            return `<li style="margin: 4px 0;"><strong>Phương án ${escapeHtml(String(optIdx))} — ${escapeHtml(optLabel)}:</strong>${renderTermsUl(opt.terms || [])}</li>`;
          })
          .join('')}</ul></li>`
      : paymentTermsList.length > 0
        ? `<li style="margin: 4px 0;"><strong>Tiến độ thanh toán (${paymentTermsList.length} đợt):</strong>${renderTermsUl(paymentTermsList)}</li>`
        : '';

  const noteBullet = [
    paymentTermsBullet,
    quote.note
      ? `<li style="margin: 4px 0;"><strong>Ghi chú thêm:</strong> ${escapeHtml(quote.note)}</li>`
      : '',
  ]
    .filter(Boolean)
    .join('');

  return renderQuoteEmailTemplate({
    quotationCode: escapeHtml(quote.quotationCode),
    companyInitials: escapeHtml(initials),
    companyName: escapeHtml(company.companyName),
    companyAddress: escapeHtml(company.address || '...............'),
    companyTaxCode: escapeHtml(company.taxCode || '...............'),
    companyPhone: escapeHtml(company.phone || '...............'),
    companyRepresentative: escapeHtml(company.representative),
    createdDate: escapeHtml(
      formatVnDate(quote.createdDate as Date | string, 'vn'),
    ),
    validUntil: escapeHtml(
      quote.validUntil
        ? formatVnDate(quote.validUntil, 'vn')
        : '...............',
    ),
    customerName: escapeHtml(
      customer?.customerName || `Khách hàng #${quote.customerId}`,
    ),
    customerAddress: escapeHtml(customer?.address || '...............'),
    customerTaxCode: escapeHtml(customer?.taxCode || '...............'),
    customerContactPerson: escapeHtml(
      customer?.contactPerson || '...............',
    ),
    customerEmail: escapeHtml(customer?.email || '...............'),
    rowsHtml: buildQuoteRowsHtml(items),
    subtotal: escapeHtml(formatNumber(summary.subtotal)),
    discountBullet,
    taxAmount: escapeHtml(formatNumber(summary.taxAmount)),
    totalAmount: escapeHtml(formatNumber(summary.totalAmount)),
    totalWords: escapeHtml(numberToVietnameseWords(summary.totalAmount)),
    validityClause: escapeHtml(
      formatValidityClauseText(quote.createdDate, quote.validUntil),
    ),
    noteBullet,
  });
}

/**
 * Dựng phần nội dung văn bản thuần (fallback cho client không đọc HTML).
 */
export function buildQuotePlainText(
  quote: QuoteEmailInput,
  company: QuoteEmailCompany,
): string {
  const summary = resolveQuoteSummary(quote);
  const customer = quote.customer;

  const lines: string[] = [];
  lines.push('BẢNG BÁO GIÁ DỊCH VỤ / PHẦN MỀM');
  lines.push(`Số: ${quote.quotationCode}`);
  lines.push(`Ngày: ${formatVnDate(quote.createdDate as Date | string, 'vn')}`);
  if (quote.validUntil) {
    lines.push(`Hiệu lực đến: ${formatVnDate(quote.validUntil, 'vn')}`);
  }
  lines.push('');
  lines.push(
    `Kính gửi: ${customer?.customerName || `Khách hàng #${quote.customerId}`}`,
  );
  lines.push('');
  lines.push(
    `${company.companyName} trân trọng gửi đến Quý Khách hàng bảng báo giá chi tiết như sau:`,
  );
  lines.push('');
  lines.push('1. Bảng kê chi tiết hạng mục & chi phí');
  for (const [idx, item] of (quote.items || []).entries()) {
    const title =
      item.service?.serviceName ||
      item.description ||
      item.serviceName ||
      `Hạng mục #${idx + 1}`;
    lines.push(
      `${idx + 1}. ${title} | SL: ${Number(item.quantity) || 0} | Đơn giá: ${formatNumber(Number(item.unitPrice))} | Thành tiền: ${formatNumber(resolveLineTotal(item))}`,
    );
  }
  lines.push('');
  lines.push(`- Cộng tiền hàng (chưa VAT): ${formatNumber(summary.subtotal)} đồng`);
  if (summary.discountAmount > 0) {
    lines.push(
      `- Tổng chiết khấu: -${formatNumber(summary.discountAmount)} đồng`,
    );
  }
  lines.push(`- Tiền thuế GTGT (VAT): ${formatNumber(summary.taxAmount)} đồng`);
  lines.push(
    `- Tổng cộng thanh toán (đã bao gồm VAT): ${formatNumber(summary.totalAmount)} đồng`,
  );
  lines.push(
    `  (Bằng chữ: ${numberToVietnameseWords(summary.totalAmount)}.)`,
  );
  lines.push('');
  lines.push('2. Phạm vi hỗ trợ & Điều khoản áp dụng');
  lines.push(
    `- Hiệu lực báo giá: ${formatValidityClauseText(quote.createdDate, quote.validUntil)}`,
  );
  if (Array.isArray(quote.paymentOptions) && quote.paymentOptions.length > 0) {
    lines.push('- Các phương án thanh toán để Quý khách lựa chọn:');
    for (const [idx, opt] of quote.paymentOptions.entries()) {
      const optIdx = opt.optionIndex ?? idx + 1;
      const optLabel = opt.label?.trim() || `Phương án ${optIdx}`;
      lines.push(`  * Phương án ${optIdx} (${optLabel}):`);
      for (const t of opt.terms || []) {
        const amt =
          t.amount != null
            ? Number(t.amount)
            : Math.round((summary.totalAmount * Number(t.percentage || 0)) / 100);
        const desc = t.description?.trim() || `Đợt ${t.installment}`;
        const dueStr = t.dueDate
          ? ` - Hạn: ${formatVnDate(t.dueDate, 'vn')}`
          : '';
        lines.push(
          `    + Đợt ${t.installment} (${t.percentage}% - ${formatNumber(amt)} đồng${dueStr}): ${desc}`,
        );
      }
    }
  } else if (Array.isArray(quote.paymentTerms) && quote.paymentTerms.length > 0) {
    lines.push('- Tiến độ thanh toán:');
    for (const t of quote.paymentTerms) {
      const amt =
        t.amount != null
          ? Number(t.amount)
          : Math.round((summary.totalAmount * Number(t.percentage || 0)) / 100);
      const desc = t.description?.trim() || `Đợt ${t.installment}`;
      const dueStr = t.dueDate
        ? ` - Hạn: ${formatVnDate(t.dueDate, 'vn')}`
        : '';
      lines.push(
        `  + Đợt ${t.installment} (${t.percentage}% - ${formatNumber(amt)} đồng${dueStr}): ${desc}`,
      );
    }
  }
  if (quote.note) {
    lines.push(`- Ghi chú thêm: ${quote.note}`);
  }
  lines.push('');
  lines.push('Rất mong nhận được sự hợp tác từ Quý Khách hàng!');
  lines.push('');
  lines.push('ĐẠI DIỆN BÊN BÁO GIÁ');
  lines.push(`(${company.representative})`);

  return lines.join('\n');
}
