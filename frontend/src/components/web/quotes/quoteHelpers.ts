// src/components/web/quotes/quoteHelpers.ts
import type { QuoteStatusType } from '../../../constants/status.constant';
import type { QuotationItem, QuotationLineItem } from '../../../services/quoteService';
import { formatVnDate, toApiDate } from '../../../utils/dateVn';
import { formatNumber } from '../../../utils/format';
import type { ActiveTenantInfo } from '../../../utils/tenantContext';

export interface QuoteStatusMeta {
  value: QuoteStatusType;
  label: string;
  tone: 'slate' | 'amber' | 'green' | 'brand' | 'rose';
}

export const QUOTE_STATUS_OPTIONS: QuoteStatusMeta[] = [
  { value: 'DRAFT', label: 'Bản nháp', tone: 'slate' },
  { value: 'SENT', label: 'Đã gửi khách', tone: 'amber' },
  { value: 'ACCEPTED', label: 'Khách đồng ý', tone: 'green' },
  { value: 'REJECTED', label: 'Khách từ chối', tone: 'rose' },
  { value: 'EXPIRED', label: 'Hết hạn', tone: 'slate' },
];

export const QUOTE_STATUS_META: Record<string, { label: string; tone: string }> =
  Object.fromEntries(
    QUOTE_STATUS_OPTIONS.map((item) => [item.value, { label: item.label, tone: item.tone }])
  );

export const getQuoteStatusMeta = (status: string) =>
  QUOTE_STATUS_META[status] || { label: status, tone: 'slate' };

export const getEffectiveQuoteStatusMeta = (q: Pick<QuotationItem, 'status' | 'contract'>) => {
  if (q.contract) {
    return { label: 'Đã lập HĐ', tone: 'brand' };
  }
  return getQuoteStatusMeta(q.status);
};

export const HISTORY_ACTION_META: Record<string, { label: string; tone: string }> = {
  CREATE_QUOTATION: { label: 'Tạo báo giá', tone: 'green' },
  UPDATE_QUOTATION: { label: 'Cập nhật báo giá', tone: 'blue' },
  CHANGE_QUOTATION_STATUS: { label: 'Đổi trạng thái', tone: 'amber' },
  SEND_QUOTATION_EMAIL: { label: 'Gửi email', tone: 'slate' },
  CONVERT_TO_CONTRACT: { label: 'Chuyển hợp đồng', tone: 'brand' },
  DELETE_QUOTATION: { label: 'Xóa báo giá', tone: 'rose' },
};

export const getHistoryActionMeta = (action?: string) =>
  (action && HISTORY_ACTION_META[action]) || { label: action || 'Cập nhật', tone: 'slate' };

export const formatHistoryDescription = (description?: string | null): string => {
  if (!description) return 'Cập nhật thông tin báo giá';
  return description.replace(/\b(DRAFT|SENT|ACCEPTED|REJECTED|EXPIRED)\b/g, (token) => {
    const meta = QUOTE_STATUS_META[token];
    return meta ? meta.label : token;
  });
};

export interface QuoteLineFormItem {
  key: string;
  serviceId: string;
  description: string;
  quantity: string;
  unitPrice: string;
  discountAmount: string;
  taxRate: string;
}

export interface QuoteFormState {
  customerId: string;
  createdDate: string;
  validUntil: string;
  note: string;
  items: QuoteLineFormItem[];
}

export const createEmptyLineItem = (index = 0): QuoteLineFormItem => ({
  key: `line-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 7)}`,
  serviceId: '',
  description: '',
  quantity: '1',
  unitPrice: '0',
  discountAmount: '0',
  taxRate: '10',
});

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
  const taxRate = item.taxRate === '' || item.taxRate == null ? 0 : Number(item.taxRate) || 0;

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
  }>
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

export const resolveQuoteSummary = (quote: QuotationItem) => {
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

export const resolveLineTotal = (item: QuotationLineItem): number => {
  if (item.lineTotal !== undefined && item.lineTotal !== null && item.lineTotal !== '') {
    return Number(item.lineTotal);
  }
  return computeLineFinancials(item).lineTotal;
};

const VN_DIGITS = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
const VN_SCALES = ['', 'nghìn', 'triệu', 'tỷ', 'nghìn tỷ', 'triệu tỷ'];

const readThreeDigits = (num: number, showZeroHundred: boolean): string => {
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
};

export const numberToVietnameseWords = (rawAmount: number): string => {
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
};

const escapeHtml = (value: unknown): string =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

export const getQuoteValidityDays = (quote: Pick<QuotationItem, 'createdDate' | 'createdAt' | 'validUntil'>): number | null => {
  const startIso = toApiDate(quote.createdDate || quote.createdAt);
  const endIso = toApiDate(quote.validUntil);
  if (!startIso || !endIso) return null;

  const [sy, sm, sd] = startIso.split('-').map(Number);
  const [ey, em, ed] = endIso.split('-').map(Number);
  if (!sy || !sm || !sd || !ey || !em || !ed) return null;

  const startUtc = Date.UTC(sy, sm - 1, sd);
  const endUtc = Date.UTC(ey, em - 1, ed);
  return Math.round((endUtc - startUtc) / 86_400_000);
};

export const formatValidityClauseText = (
  quote: Pick<QuotationItem, 'createdDate' | 'createdAt' | 'validUntil'>
): string => {
  const days = getQuoteValidityDays(quote);
  if (days === null) {
    return 'Báo giá có hiệu lực trong vòng ...... ngày kể từ ngày phát hành.';
  }
  if (days === 0) {
    return `Báo giá có hiệu lực trong ngày phát hành (${formatVnDate(quote.createdDate || quote.createdAt)}).`;
  }
  if (days > 0) {
    return `Báo giá có hiệu lực trong vòng ${days} ngày kể từ ngày phát hành (đến hết ngày ${formatVnDate(quote.validUntil)}).`;
  }
  return `Báo giá có hiệu lực đến ngày ${formatVnDate(quote.validUntil)}.`;
};

const QUOTE_DOCUMENT_PRINT_CSS = `
  @page { size: A4 portrait; margin: 12mm 14mm; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 0;
    background: #ffffff;
    color: #0f172a;
    font-family: 'Segoe UI', Arial, Helvetica, sans-serif;
    font-size: 12.5px;
    line-height: 1.5;
  }
  .qdoc-sheet {
    width: 100%;
    max-width: 794px;
    margin: 0 auto;
    padding: 28px 34px;
    background: #ffffff;
    color: #0f172a;
    border-radius: 0;
  }
  .qdoc-header {
    padding-bottom: 14px;
    border-bottom: 2px solid #0f172a;
    text-align: center;
  }
  .qdoc-brand-row {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-wrap: wrap;
    gap: 10px;
    margin-bottom: 6px;
  }
  .qdoc-logo-box {
    width: 42px;
    height: 42px;
    border: 2px solid #145a32;
    background: #145a32;
    color: #ffffff;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 14px;
    font-weight: 800;
    letter-spacing: 0.04em;
    flex-shrink: 0;
    border-radius: 0;
  }
  .qdoc-brand-sep {
    color: #64748b;
    font-weight: 400;
  }
  .qdoc-company-name {
    margin: 0;
    font-size: 15.5px;
    font-weight: 800;
    color: #0f172a;
    text-transform: uppercase;
    letter-spacing: 0.02em;
  }
  .qdoc-inline-meta {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: center;
    gap: 4px 10px;
    font-size: 12px;
    color: #334155;
  }
  .qdoc-inline-meta--left {
    justify-content: flex-start;
  }
  .qdoc-meta-item {
    display: inline-flex;
    align-items: baseline;
    gap: 4px;
    flex-wrap: wrap;
  }
  .qdoc-meta-item + .qdoc-meta-item::before {
    content: '|';
    color: #94a3b8;
    margin-right: 6px;
  }
  .qdoc-title-block {
    text-align: center;
    padding: 18px 0 14px;
    border-bottom: 1px solid #cbd5e1;
  }
  .qdoc-title {
    margin: 0 0 6px;
    font-size: 19px;
    font-weight: 800;
    color: #0f172a;
    letter-spacing: 0.03em;
    text-transform: uppercase;
  }
  .qdoc-recipient-block {
    padding: 14px 0 10px;
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-size: 12.5px;
    color: #1e293b;
  }
  .qdoc-recipient-line {
    margin: 0;
  }
  .qdoc-intro {
    margin: 8px 0 14px;
    font-size: 12.5px;
    color: #1e293b;
  }
  .qdoc-section-heading {
    margin: 14px 0 8px;
    font-size: 13px;
    font-weight: 800;
    color: #0f172a;
  }
  .qdoc-table-scroll {
    width: 100%;
    overflow-x: visible;
  }
  .qdoc-table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 12px;
    font-size: 12px;
    border-radius: 0;
  }
  .qdoc-table th {
    background: #f1f5f9;
    color: #0f172a;
    font-weight: 700;
    padding: 8px 8px;
    border: 1px solid #334155;
    text-align: left;
    border-radius: 0;
  }
  .qdoc-table td {
    padding: 8px 8px;
    border: 1px solid #334155;
    vertical-align: top;
    color: #0f172a;
    border-radius: 0;
  }
  .qdoc-num { text-align: right; white-space: nowrap; }
  .qdoc-center { text-align: center; white-space: nowrap; }
  .qdoc-item-title { font-weight: 700; color: #0f172a; }
  .qdoc-item-sub {
    display: block;
    font-size: 11px;
    color: #475569;
    margin-top: 2px;
    line-height: 1.4;
  }
  .qdoc-bullets {
    margin: 8px 0 14px;
    padding-left: 18px;
    font-size: 12.5px;
    color: #0f172a;
    list-style-type: disc;
  }
  .qdoc-bullets li {
    margin: 4px 0;
  }
  .qdoc-bullets li strong {
    font-weight: 700;
  }
  .qdoc-words-line {
    font-style: italic;
    color: #1e293b;
  }
  .qdoc-closing {
    margin: 16px 0 20px;
    font-size: 12.5px;
    color: #0f172a;
  }
  .qdoc-sign-block {
    display: flex;
    justify-content: flex-end;
    margin-top: 10px;
  }
  .qdoc-sign-box {
    width: 250px;
    text-align: center;
  }
  .qdoc-sign-title {
    font-size: 12.5px;
    font-weight: 800;
    text-transform: uppercase;
    color: #0f172a;
  }
  .qdoc-sign-sub {
    font-size: 11.5px;
    font-style: italic;
    color: #475569;
    margin-top: 2px;
  }
  .qdoc-sign-space { height: 72px; }
  .qdoc-sign-name {
    font-weight: 700;
    font-size: 12.5px;
    color: #0f172a;
  }
  @media (max-width: 639px) {
    .qdoc-sheet { padding: 16px 14px; font-size: 12px; }
    .qdoc-brand-row { flex-direction: column; gap: 6px; }
    .qdoc-brand-sep { display: none; }
    .qdoc-company-name { font-size: 14px; }
    .qdoc-title { font-size: 16px; }
    .qdoc-inline-meta { flex-direction: column; align-items: center; gap: 2px; }
    .qdoc-inline-meta--left { align-items: flex-start; }
    .qdoc-meta-item + .qdoc-meta-item::before { display: none; }
    .qdoc-table-scroll { overflow-x: auto; -webkit-overflow-scrolling: touch; }
    .qdoc-table { min-width: 580px; }
    .qdoc-sign-block { justify-content: center; }
    .qdoc-sign-box { width: 100%; max-width: 260px; }
  }
  @media print {
    .qdoc-sheet { padding: 0; max-width: 100%; }
    .qdoc-table-scroll { overflow-x: visible; }
    .qdoc-table { min-width: 0; }
  }
`;

/**
 * In trực tiếp mẫu báo giá theo khổ A4 (dùng iframe ẩn để người dùng in hoặc Lưu thành PDF).
 */
export const printQuoteDocument = (element: HTMLElement | null, quotationCode: string): void => {
  if (!element) {
    window.print();
    return;
  }

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    window.print();
    return;
  }

  const safeTitle = `Bao-gia-${quotationCode.replace(/[^\w-]/g, '_')}`;
  doc.open();
  doc.write(`<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(safeTitle)}</title>
  <style>${QUOTE_DOCUMENT_PRINT_CSS}</style>
</head>
<body>${element.outerHTML}</body>
</html>`);
  doc.close();

  const cleanup = () => {
    if (document.body.contains(iframe)) {
      document.body.removeChild(iframe);
    }
  };

  setTimeout(() => {
    const win = iframe.contentWindow;
    if (!win) {
      cleanup();
      return;
    }
    win.onafterprint = cleanup;
    win.focus();
    win.print();
    setTimeout(cleanup, 1500);
  }, 150);
};

/**
 * Xuất báo giá thành file HTML độc lập theo đúng mẫu, không bo góc, responsive & in chuẩn A4.
 */
export const downloadQuoteHtml = (quote: QuotationItem, company: ActiveTenantInfo): void => {
  const summary = resolveQuoteSummary(quote);
  const items = quote.items || [];
  const customer = quote.customer;

  const rowsHtml =
    items.length === 0
      ? `<tr><td colspan="7" class="qdoc-center" style="padding:18px;color:#64748b;">Chưa có hạng mục dịch vụ nào.</td></tr>`
      : items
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
              <td class="qdoc-center">${idx + 1}</td>
              <td><span class="qdoc-item-title">${escapeHtml(title)}</span>${
                desc ? `<span class="qdoc-item-sub">(${escapeHtml(desc)})</span>` : ''
              }${
                discount > 0
                  ? `<span class="qdoc-item-sub">Chiết khấu: -${escapeHtml(formatNumber(discount))} đồng</span>`
                  : ''
              }</td>
              <td class="qdoc-center">${escapeHtml(unit)}</td>
              <td class="qdoc-center">${escapeHtml(formatNumber(qty))}</td>
              <td class="qdoc-num">${escapeHtml(formatNumber(unitPrice))}</td>
              <td class="qdoc-center">${escapeHtml(taxRate)}%</td>
              <td class="qdoc-num"><strong>${escapeHtml(formatNumber(lineTotal))}</strong></td>
            </tr>`;
          })
          .join('');

  const discountBullet =
    summary.discountAmount > 0
      ? `<li><strong>Tổng chiết khấu:</strong> -${escapeHtml(formatNumber(summary.discountAmount))} đồng</li>`
      : '';

  const noteBullet = quote.note
    ? `<li><strong>Ghi chú thêm:</strong> ${escapeHtml(quote.note)}</li>`
    : '';

  const html = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Báo giá ${escapeHtml(quote.quotationCode)}</title>
  <style>
    body { background: #e2e8f0; padding: 20px 10px; }
    .qdoc-sheet { border: 1px solid #94a3b8; border-radius: 0; }
    ${QUOTE_DOCUMENT_PRINT_CSS}
    @media (max-width: 639px) {
      body { padding: 8px; }
    }
    @media print {
      body { background: #ffffff; padding: 0; }
      .qdoc-sheet { border: none; padding: 0; }
    }
  </style>
</head>
<body>
  <div class="qdoc-sheet">
    <div class="qdoc-header">
      <div class="qdoc-brand-row">
        <div class="qdoc-logo-box">${escapeHtml(company.initials)}</div>
        <span class="qdoc-brand-sep">—</span>
        <h1 class="qdoc-company-name">${escapeHtml(company.companyName)}</h1>
      </div>
      <div class="qdoc-inline-meta">
        <span class="qdoc-meta-item"><strong>Địa chỉ:</strong> ${escapeHtml(company.address || '...............')}</span>
        <span class="qdoc-meta-item"><strong>MST:</strong> ${escapeHtml(company.taxCode || '...............')}</span>
        <span class="qdoc-meta-item"><strong>Hotline:</strong> ${escapeHtml(company.phone || '...............')}</span>
      </div>
    </div>

    <div class="qdoc-title-block">
      <h2 class="qdoc-title">BẢNG BÁO GIÁ DỊCH VỤ / PHẦN MỀM</h2>
      <div class="qdoc-inline-meta">
        <span class="qdoc-meta-item"><strong>Số:</strong> ${escapeHtml(quote.quotationCode)}</span>
        <span class="qdoc-meta-item"><strong>Ngày:</strong> ${escapeHtml(formatVnDate(quote.createdDate || quote.createdAt))}</span>
        <span class="qdoc-meta-item"><strong>Hiệu lực đến:</strong> ${escapeHtml(quote.validUntil ? formatVnDate(quote.validUntil) : '...............')}</span>
      </div>
    </div>

    <div class="qdoc-recipient-block">
      <p class="qdoc-recipient-line"><strong>Kính gửi:</strong> ${escapeHtml(customer?.customerName || `Khách hàng #${quote.customerId}`)}</p>
      <div class="qdoc-inline-meta qdoc-inline-meta--left">
        <span class="qdoc-meta-item"><strong>Địa chỉ:</strong> ${escapeHtml(customer?.address || '...............')}</span>
        <span class="qdoc-meta-item"><strong>MST:</strong> ${escapeHtml(customer?.taxCode || '...............')}</span>
      </div>
      <div class="qdoc-inline-meta qdoc-inline-meta--left">
        <span class="qdoc-meta-item"><strong>Người nhận:</strong> ${escapeHtml(customer?.contactPerson || '...............')}</span>
        <span class="qdoc-meta-item"><strong>Email:</strong> ${escapeHtml(customer?.email || '...............')}</span>
      </div>
    </div>

    <p class="qdoc-intro">
      Công ty chúng tôi trân trọng gửi đến Quý Khách hàng bảng báo giá chi tiết cho giải pháp phần mềm theo nhu cầu trao đổi như sau:
    </p>

    <h3 class="qdoc-section-heading">1. Bảng kê chi tiết hạng mục &amp; chi phí</h3>
    <div class="qdoc-table-scroll">
      <table class="qdoc-table">
        <thead>
          <tr>
            <th class="qdoc-center" style="width: 44px;">STT</th>
            <th>Tên Phần Mềm / Hạng mục dịch vụ</th>
            <th class="qdoc-center" style="width: 58px;">ĐVT</th>
            <th class="qdoc-center" style="width: 48px;">SL</th>
            <th class="qdoc-num" style="width: 118px;">Đơn giá (chưa VAT)</th>
            <th class="qdoc-center" style="width: 54px;">VAT</th>
            <th class="qdoc-num" style="width: 122px;">Thành tiền (đã VAT)</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    </div>

    <ul class="qdoc-bullets">
      <li><strong>Cộng tiền hàng (chưa VAT):</strong> ${escapeHtml(formatNumber(summary.subtotal))} đồng</li>
      ${discountBullet}
      <li><strong>Tiền thuế GTGT (VAT):</strong> ${escapeHtml(formatNumber(summary.taxAmount))} đồng</li>
      <li><strong>Tổng cộng thanh toán (đã bao gồm VAT):</strong> ${escapeHtml(formatNumber(summary.totalAmount))} đồng</li>
      <li class="qdoc-words-line">(Bằng chữ: ${escapeHtml(numberToVietnameseWords(summary.totalAmount))}./.)</li>
    </ul>

    <h3 class="qdoc-section-heading">2. Phạm vi hỗ trợ &amp; Điều khoản áp dụng</h3>
    <ul class="qdoc-bullets">
      <li><strong>Thời gian triển khai dự kiến:</strong> 15 – 30 ngày làm việc kể từ ngày ký hợp đồng và nhận tạm ứng (tùy theo phạm vi từng hạng mục).</li>
      <li><strong>Bảo hành &amp; Hỗ trợ kỹ thuật:</strong> Miễn phí bảo hành 12 tháng kể từ ngày nghiệm thu bàn giao.</li>
      <li><strong>Phương thức thanh toán dự kiến:</strong> Chuyển khoản qua tài khoản ngân hàng của Công ty; tiến độ thanh toán chi tiết sẽ được thống nhất cụ thể trong Hợp đồng kinh tế.</li>
      <li><strong>Hiệu lực báo giá:</strong> ${escapeHtml(formatValidityClauseText(quote))}</li>
      ${noteBullet}
    </ul>

    <p class="qdoc-closing">Rất mong nhận được sự hợp tác từ Quý Khách hàng!</p>

    <div class="qdoc-sign-block">
      <div class="qdoc-sign-box">
        <div class="qdoc-sign-title">ĐẠI DIỆN BÊN BÁO GIÁ</div>
        <div class="qdoc-sign-sub">(Ký, ghi rõ họ tên, đóng dấu)</div>
        <div class="qdoc-sign-space"></div>
        <div class="qdoc-sign-name">${escapeHtml(company.representative)}</div>
      </div>
    </div>
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeFileCode = quote.quotationCode.replace(/[^\w-]/g, '_');
  link.href = url;
  link.download = `BaoGia_${safeFileCode}.html`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};
