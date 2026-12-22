// src/components/web/contracts/contractDocumentHelpers.ts
import type { ContractItem } from '../../../services/contractService';
import type { QuotationItem } from '../../../services/quoteService';
import type { BankAccountItem } from '../../../services/financeService';
import { formatVnDate, toApiDate } from '../../../utils/dateVn';
import { formatNumber } from '../../../utils/format';
import { escapeHtml, numberToVietnameseWords } from '../../../utils/numberToVietnameseWords';
import type { ActiveTenantInfo } from '../../../utils/tenantContext';
import {
  DEFAULT_SOFTWARE_CONTRACT_TERMS,
  type SoftwareContractTerms,
} from '../../../pages/contracts/softwareContractTemplate';
import { resolveLineTotal, resolveQuoteSummary } from '../quotes/quoteHelpers';

const DOTS = '...............';
const TABLE_SENTINEL = '__CTD_ITEMS_TABLE_SLOT__';
const QUOTE_REF_SENTINEL = '__CTD_QUOTE_REF_SLOT__';

export interface ContractRenderContext {
  contract: Partial<ContractItem> & {
    contractCode?: string;
    contractName?: string;
    contractValue?: number | string;
    customerId?: number;
    startDate?: string | null;
    createdAt?: string;
  };
  company: ActiveTenantInfo;
  quotation?: QuotationItem | null;
  bankAccount?: BankAccountItem | null;
  terms?: SoftwareContractTerms;
}

const extractLocationFromAddress = (address?: string | null): string => {
  if (!address?.trim()) return DOTS;
  const parts = address
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  const last = parts[parts.length - 1] || '';
  if (!last) return DOTS;
  if (/^(tp\.?\s*hcm|hcm|tp\.?\s*hồ chí minh|hồ chí minh)$/i.test(last)) {
    return 'TP. Hồ Chí Minh';
  }
  if (/^(hà nội|hn|tp\.?\s*hà nội)$/i.test(last)) {
    return 'Hà Nội';
  }
  return last;
};

const normalizeContractCodeForTemplate = (code?: string, hasSuffixInTemplate = false): string => {
  const clean = (code || '').trim() || DOTS;
  if (hasSuffixInTemplate && /\/HĐKT$/i.test(clean)) {
    return clean.replace(/\/HĐKT$/i, '');
  }
  return clean;
};

const resolveSignDateParts = (startDate?: string | null, createdAt?: string) => {
  const iso = toApiDate(startDate || createdAt);
  if (!iso) {
    return { day: '......', month: '......', year: '......', full: formatVnDate(new Date()) };
  }
  const [year, month, day] = iso.split('-');
  return {
    day: day || '......',
    month: month || '......',
    year: year || '......',
    full: `${day}/${month}/${year}`,
  };
};

const formatCurrencyWordsWithoutDong = (amount: number): string =>
  numberToVietnameseWords(amount);

const findCustomerRepresentative = (ctx: ContractRenderContext): string => {
  const direct = ctx.contract.customer?.contactPerson?.trim();
  if (direct) return direct;
  const buyerSigner = ctx.contract.signers?.find((s) => /Bên B|Khách hàng/i.test(s.signerRole || ''));
  if (buyerSigner?.signerName?.trim()) return buyerSigner.signerName.trim();
  return ctx.contract.customer?.customerName?.trim() || DOTS;
};

export const buildContractPlaceholderMap = (
  ctx: ContractRenderContext,
  rawTemplate = ''
): Record<string, string> => {
  const { contract, company, quotation, bankAccount } = ctx;
  const terms = ctx.terms ?? DEFAULT_SOFTWARE_CONTRACT_TERMS;
  const hasHdktSuffix = /\{\{contract_code\}\}\/HĐKT/i.test(rawTemplate);
  const contractCode = normalizeContractCodeForTemplate(contract.contractCode, hasHdktSuffix);
  const signDate = resolveSignDateParts(contract.startDate, contract.createdAt);
  const numericValue = Number(contract.contractValue ?? quotation?.totalAmount ?? 0) || 0;
  const formattedValue = formatNumber(numericValue);
  const valueWords = formatCurrencyWordsWithoutDong(numericValue);
  const customerName = contract.customer?.customerName?.trim() || (contract.customerId ? `Khách hàng #${contract.customerId}` : DOTS);
  const customerAddress = contract.customer?.address?.trim() || DOTS;
  const customerTaxCode = contract.customer?.taxCode?.trim() || DOTS;
  const customerRep = findCustomerRepresentative(ctx);
  const customerPhone = contract.customer?.phone?.trim() || DOTS;
  const customerEmail = contract.customer?.email?.trim() || DOTS;
  const sellerBankName = bankAccount
    ? `${bankAccount.bankName}${bankAccount.branch ? ` - CN ${bankAccount.branch}` : ''}`
    : DOTS;

  return {
    contract_code: contractCode,
    sign_day: signDate.day,
    sign_month: signDate.month,
    sign_year: signDate.year,
    date: signDate.full,
    signing_location: extractLocationFromAddress(company.address),

    // Bên A (Bên Mua) theo mẫu chuẩn mới + alias tương thích mẫu BE cũ
    customer_name: customerName,
    customer_address: customerAddress,
    customer_tax_code: customerTaxCode,
    tax_code: customerTaxCode,
    customer_representative: customerRep,
    representative: customerRep,
    customer_position: 'Đại diện có thẩm quyền',
    customer_phone: customerPhone,
    customer_email: customerEmail,
    customer_business_reg_no: DOTS,
    customer_business_reg_issuer: DOTS,
    customer_business_reg_date: '....../....../......',
    customer_bank_account: DOTS,
    customer_bank_name: DOTS,

    // Bên B (Bên Bán) từ tenant & tài khoản ngân hàng đầu tiên ACTIVE
    seller_name: company.companyName?.trim() || DOTS,
    seller_address: company.address?.trim() || DOTS,
    seller_tax_code: company.taxCode?.trim() || DOTS,
    seller_representative: company.representative?.trim() || DOTS,
    seller_position: 'Giám đốc',
    seller_phone: company.phone?.trim() || DOTS,
    seller_email: company.email?.trim() || DOTS,
    seller_bank_account: bankAccount?.accountNumber?.trim() || DOTS,
    seller_bank_name: sellerBankName,

    // Giá trị & báo giá
    quotation_code: quotation?.quotationCode || '',
    quotation_date: quotation ? formatVnDate(quotation.createdDate || quotation.createdAt) : '',
    contract_value: formattedValue,
    contract_value_words: valueWords,
    delivery_location:
      contract.customer?.address?.trim() || 'trụ sở Bên Mua hoặc trực tuyến',

    // Điều khoản mặc định
    payment_phase1_percent: terms.paymentPhase1Percent,
    payment_phase1_days: terms.paymentPhase1Days,
    payment_phase2_percent: terms.paymentPhase2Percent,
    payment_phase2_days: terms.paymentPhase2Days,
    payment_phase3_percent: terms.paymentPhase3Percent,
    payment_phase3_days: terms.paymentPhase3Days,
    late_payment_interest_rate: terms.latePaymentInterestRate,
    handover_days: terms.handoverDays,
    deployment_days: terms.deploymentDays,
    handover_notice_days: terms.handoverNoticeDays,
    trial_days: terms.trialDays,
    initial_fix_days: terms.initialFixDays,
    max_fix_attempts: terms.maxFixAttempts,
    warranty_months: terms.warrantyMonths,
    support_response_hours: terms.supportResponseHours,
    support_fix_days: terms.supportFixDays,
    eol_notice_days: terms.eolNoticeDays,
    delay_penalty_percent: terms.delayPenaltyPercent,
    delay_penalty_unit_days: terms.delayPenaltyUnitDays,
    max_delay_days: terms.maxDelayDays,
    termination_penalty_percent: terms.terminationPenaltyPercent,
    payment_cure_days: terms.paymentCureDays,
    termination_notice_days: terms.terminationNoticeDays,
    force_majeure_notice_days: terms.forceMajeureNoticeDays,
    force_majeure_max_days: terms.forceMajeureMaxDays,
    confidentiality_years: terms.confidentialityYears,
    contact_change_notice_days: terms.contactChangeNoticeDays,
    total_copies: terms.totalCopies,
    copies_per_party: terms.copiesPerParty,
  };
};

const replacePlaceholders = (text: string, map: Record<string, string>): string =>
  text.replace(/\{\{\s*([a-z0-9_]+)\s*\}\}/gi, (match, rawKey: string) => {
    const key = rawKey.toLowerCase();
    return key in map ? map[key] : match;
  });

const buildQuoteRefHtml = (quotation?: QuotationItem | null): string => {
  if (!quotation?.quotationCode) return '';
  const dateText = formatVnDate(quotation.createdDate || quotation.createdAt);
  return `<p class="ctd-quote-ref"><em>(Tham chiếu Báo giá số: <strong>${escapeHtml(
    quotation.quotationCode
  )}</strong> ngày ${escapeHtml(dateText)})</em></p>`;
};

/**
 * Sinh bảng HTML tóm tắt hạng mục & giá trị hợp đồng đặt tại Điều 2 (thay Phụ lục 01 đã bỏ).
 */
export const buildContractItemsTableHtml = (
  contract: ContractRenderContext['contract'],
  quotation?: QuotationItem | null
): string => {
  const quoteItems = quotation?.items || [];

  if (quoteItems.length > 0 && quotation) {
    const hasDiscount = quoteItems.some((it) => Number(it.discountAmount ?? 0) > 0);
    const summary = resolveQuoteSummary(quotation);
    const colSpanLabel = hasDiscount ? 7 : 6;

    const rowsHtml = quoteItems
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
          <td class="ctd-center">${idx + 1}</td>
          <td><strong>${escapeHtml(title)}</strong>${
            desc ? `<span class="ctd-item-desc">(${escapeHtml(desc)})</span>` : ''
          }</td>
          <td class="ctd-center">${escapeHtml(unit)}</td>
          <td class="ctd-center">${escapeHtml(formatNumber(qty))}</td>
          <td class="ctd-num">${escapeHtml(formatNumber(unitPrice))}</td>
          ${
            hasDiscount
              ? `<td class="ctd-num">${discount > 0 ? escapeHtml(formatNumber(discount)) : '—'}</td>`
              : ''
          }
          <td class="ctd-center">${escapeHtml(taxRate)}%</td>
          <td class="ctd-num"><strong>${escapeHtml(formatNumber(lineTotal))}</strong></td>
        </tr>`;
      })
      .join('');

    const discountRow =
      summary.discountAmount > 0
        ? `<tr class="ctd-sum-row"><td colspan="${colSpanLabel}" class="ctd-num">Tổng chiết khấu (đồng)</td><td class="ctd-num">-${escapeHtml(formatNumber(summary.discountAmount))}</td></tr>`
        : '';

    return `<div class="ctd-table-scroll">
      <table class="ctd-table">
        <thead>
          <tr>
            <th class="ctd-center ctd-col-stt">STT</th>
            <th>Tên Phần Mềm / Hạng mục dịch vụ</th>
            <th class="ctd-center ctd-col-unit">ĐVT</th>
            <th class="ctd-center ctd-col-qty">SL</th>
            <th class="ctd-num ctd-col-price">Đơn giá (chưa VAT)</th>
            ${hasDiscount ? `<th class="ctd-num ctd-col-disc">Chiết khấu</th>` : ''}
            <th class="ctd-center ctd-col-tax">VAT</th>
            <th class="ctd-num ctd-col-total">Thành tiền (đã VAT)</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
          <tr class="ctd-sum-row">
            <td colspan="${colSpanLabel}" class="ctd-num">Cộng tiền hàng chưa VAT (đồng)</td>
            <td class="ctd-num">${escapeHtml(formatNumber(summary.subtotal))}</td>
          </tr>
          ${discountRow}
          <tr class="ctd-sum-row">
            <td colspan="${colSpanLabel}" class="ctd-num">Tiền thuế GTGT / VAT (đồng)</td>
            <td class="ctd-num">${escapeHtml(formatNumber(summary.taxAmount))}</td>
          </tr>
          <tr class="ctd-total-row">
            <td colspan="${colSpanLabel}" class="ctd-num"><strong>Tổng cộng thanh toán đã VAT (đồng)</strong></td>
            <td class="ctd-num"><strong>${escapeHtml(formatNumber(summary.totalAmount))}</strong></td>
          </tr>
        </tbody>
      </table>
    </div>`;
  }

  const totalVal = Number(contract.contractValue ?? quotation?.totalAmount ?? 0) || 0;
  return `<div class="ctd-table-scroll">
    <table class="ctd-table">
      <thead>
        <tr>
          <th class="ctd-center ctd-col-stt">STT</th>
          <th>Tên Phần Mềm / Hạng mục dịch vụ</th>
          <th class="ctd-center ctd-col-unit">ĐVT</th>
          <th class="ctd-center ctd-col-qty">SL</th>
          <th class="ctd-num ctd-col-total">Thành tiền (đã VAT)</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="ctd-center">1</td>
          <td><strong>${escapeHtml(contract.contractName || 'Cung cấp dịch vụ phần mềm')}</strong><span class="ctd-item-desc">(Chi tiết tính năng và phạm vi theo thỏa thuận triển khai giữa Hai Bên)</span></td>
          <td class="ctd-center">Gói</td>
          <td class="ctd-center">1</td>
          <td class="ctd-num"><strong>${escapeHtml(formatNumber(totalVal))}</strong></td>
        </tr>
        <tr class="ctd-total-row">
          <td colspan="4" class="ctd-num"><strong>Tổng cộng thanh toán đã VAT (đồng)</strong></td>
          <td class="ctd-num"><strong>${escapeHtml(formatNumber(totalVal))}</strong></td>
        </tr>
      </tbody>
    </table>
  </div>`;
};

const buildPlainItemsSummary = (
  contract: ContractRenderContext['contract'],
  quotation?: QuotationItem | null
): string => {
  const quoteItems = quotation?.items || [];
  if (quoteItems.length > 0 && quotation) {
    const lines = quoteItems.map((it, idx) => {
      const name = it.service?.serviceName || it.description || `Hạng mục #${idx + 1}`;
      const unit = it.service?.unit || 'Gói';
      const qty = formatNumber(Number(it.quantity) || 0);
      const total = formatNumber(resolveLineTotal(it));
      return `   ${idx + 1}. ${name} (${qty} ${unit}) — ${total} đồng`;
    });
    return lines.join('\n');
  }
  const val = formatNumber(Number(contract.contractValue ?? 0) || 0);
  return `   1. ${contract.contractName || 'Cung cấp dịch vụ phần mềm'} (1 Gói) — ${val} đồng`;
};

/**
 * Đổ biến động ra plain text (dùng khi áp dụng mẫu vào contractContent để lưu DB qua PATCH /contracts/:id).
 */
export const fillContractTemplatePlainText = (
  rawTemplate: string,
  ctx: ContractRenderContext
): string => {
  const map = buildContractPlaceholderMap(ctx, rawTemplate);
  const quoteRefText = ctx.quotation?.quotationCode
    ? `(Tham chiếu Báo giá số: ${ctx.quotation.quotationCode} ngày ${formatVnDate(
        ctx.quotation.createdDate || ctx.quotation.createdAt
      )})`
    : '';
  const itemsText = buildPlainItemsSummary(ctx.contract, ctx.quotation);

  return replacePlaceholders(rawTemplate, {
    ...map,
    quotation_ref: quoteRefText,
    contract_items_table: itemsText,
  }).replace(/\n{3,}/g, '\n\n');
};

const renderSignatureBlockHtml = (
  rawText: string,
  map: Record<string, string>
): string => {
  const isNewRoleLayout = /BÊN MUA\s*\(BÊN A\)/i.test(rawText);
  const leftName = isNewRoleLayout ? map.customer_representative : '';
  const rightName = isNewRoleLayout ? map.seller_representative : '';
  const showLeftName = leftName && leftName !== DOTS;
  const showRightName = rightName && rightName !== DOTS;

  return `<div class="ctd-sign-grid">
    <div class="ctd-sign-col">
      <div class="ctd-sign-title">ĐẠI DIỆN BÊN A</div>
      <div class="ctd-sign-sub">(Ký, ghi rõ họ tên, đóng dấu)</div>
      <div class="ctd-sign-space"></div>
      <div class="ctd-sign-name">${showLeftName ? escapeHtml(leftName) : '&nbsp;'}</div>
    </div>
    <div class="ctd-sign-col">
      <div class="ctd-sign-title">ĐẠI DIỆN BÊN B</div>
      <div class="ctd-sign-sub">(Ký, ghi rõ họ tên, đóng dấu)</div>
      <div class="ctd-sign-space"></div>
      <div class="ctd-sign-name">${showRightName ? escapeHtml(rightName) : '&nbsp;'}</div>
    </div>
  </div>`;
};

const formatInlinePartyLine = (escapedLine: string): string => {
  const colonIdx = escapedLine.indexOf(':');
  if (colonIdx === -1) return escapedLine;
  const label = escapedLine.slice(0, colonIdx + 1);
  const rest = escapedLine.slice(colonIdx + 1);
  return `<strong>${label}</strong>${rest}`;
};

export interface ContractVariableOption {
  key: string;
  label: string;
}

export interface ContractVariableGroup {
  group: string;
  items: ContractVariableOption[];
}

export const CONTRACT_VARIABLE_GROUPS: ContractVariableGroup[] = [
  {
    group: 'Hợp đồng & Giá trị',
    items: [
      { key: 'contract_code', label: 'Số hợp đồng' },
      { key: 'sign_day', label: 'Ngày ký' },
      { key: 'sign_month', label: 'Tháng ký' },
      { key: 'sign_year', label: 'Năm ký' },
      { key: 'signing_location', label: 'Nơi ký' },
      { key: 'contract_value', label: 'Tổng giá trị (số)' },
      { key: 'contract_value_words', label: 'Số tiền bằng chữ' },
      { key: 'quotation_ref', label: 'Dẫn chiếu báo giá' },
      { key: 'contract_items_table', label: 'Bảng hạng mục & giá trị' },
    ],
  },
  {
    group: 'Khách hàng (Bên Mua)',
    items: [
      { key: 'customer_name', label: 'Tên khách hàng' },
      { key: 'customer_tax_code', label: 'MST khách hàng' },
      { key: 'customer_address', label: 'Địa chỉ khách hàng' },
      { key: 'customer_representative', label: 'Người đại diện KH' },
      { key: 'customer_phone', label: 'SĐT khách hàng' },
      { key: 'customer_email', label: 'Email khách hàng' },
    ],
  },
  {
    group: 'Công ty bạn (Bên Bán)',
    items: [
      { key: 'seller_name', label: 'Tên công ty bạn' },
      { key: 'seller_tax_code', label: 'MST công ty' },
      { key: 'seller_address', label: 'Địa chỉ công ty' },
      { key: 'seller_representative', label: 'Người đại diện công ty' },
      { key: 'seller_phone', label: 'SĐT công ty' },
      { key: 'seller_email', label: 'Email công ty' },
      { key: 'seller_bank_account', label: 'Số tài khoản NH' },
      { key: 'seller_bank_name', label: 'Tên ngân hàng' },
    ],
  },
];

const EXTRA_VARIABLE_LABELS: Record<string, string> = {
  date: 'Ngày ký (đầy đủ)',
  tax_code: 'MST khách hàng',
  representative: 'Người đại diện KH',
  customer_position: 'Chức vụ KH',
  customer_business_reg_no: 'Số ĐKDN khách hàng',
  customer_business_reg_issuer: 'Nơi cấp ĐKDN KH',
  customer_business_reg_date: 'Ngày cấp ĐKDN KH',
  customer_bank_account: 'STK khách hàng',
  customer_bank_name: 'Ngân hàng KH',
  seller_position: 'Chức vụ bên bán',
  delivery_location: 'Địa điểm bàn giao',
  quotation_code: 'Mã báo giá',
  quotation_date: 'Ngày báo giá',
};

export const CONTRACT_VARIABLE_LABEL_MAP: Record<string, string> = {
  ...EXTRA_VARIABLE_LABELS,
  ...Object.fromEntries(
    CONTRACT_VARIABLE_GROUPS.flatMap((g) => g.items.map((it) => [it.key, it.label]))
  ),
};

export const getVariableLabel = (key: string): string =>
  CONTRACT_VARIABLE_LABEL_MAP[key.toLowerCase()] || key;

export const isHtmlTemplate = (raw?: string | null): boolean =>
  Boolean(
    raw &&
      /<\/?(p|div|h[1-4]|ul|ol|li|table|thead|tbody|tr|th|td|strong|b|em|i|u|span|blockquote|hr)\b[^>]*>/i.test(
        raw
      )
  );

const ALLOWED_HTML_TAGS = new Set([
  'p',
  'br',
  'div',
  'span',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'h1',
  'h2',
  'h3',
  'h4',
  'ul',
  'ol',
  'li',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
  'hr',
  'blockquote',
]);

const ALLOWED_STYLE_PROPS = new Set([
  'text-align',
  'font-weight',
  'font-style',
  'text-decoration',
  'font-size',
  'text-indent',
  'margin',
  'margin-top',
  'margin-bottom',
  'margin-left',
  'margin-right',
  'padding',
  'padding-top',
  'padding-bottom',
  'padding-left',
  'padding-right',
  'border',
  'border-top',
  'border-bottom',
  'border-collapse',
  'width',
  'color',
  'background-color',
  'line-height',
  'vertical-align',
]);

const DROP_ENTIRELY_TAGS = new Set(['script', 'style', 'iframe', 'object', 'embed', 'svg', 'math']);

const sanitizeStyleAttr = (rawStyle: string): string => {
  const safeParts: string[] = [];
  for (const part of rawStyle.split(';')) {
    const colon = part.indexOf(':');
    if (colon === -1) continue;
    const prop = part.slice(0, colon).trim().toLowerCase();
    const val = part.slice(colon + 1).trim();
    if (!ALLOWED_STYLE_PROPS.has(prop)) continue;
    if (/url\s*\(|expression\s*\(|javascript:/i.test(val)) continue;
    safeParts.push(`${prop}: ${val}`);
  }
  return safeParts.join('; ');
};

/**
 * Làm sạch HTML theo allowlist an toàn (chống XSS, giữ lại định dạng văn bản & class ctd-*).
 */
export const sanitizeContractHtml = (rawHtml: string): string => {
  if (typeof DOMParser === 'undefined') {
    return escapeHtml(rawHtml);
  }
  const parser = new DOMParser();
  const doc = parser.parseFromString(`<div>${rawHtml}</div>`, 'text/html');
  const root = doc.body.firstElementChild;
  if (!root) return '';

  const walk = (node: Node) => {
    const children = Array.from(node.childNodes);
    for (const child of children) {
      if (child.nodeType !== Node.ELEMENT_NODE) continue;
      const el = child as HTMLElement;
      const tag = el.tagName.toLowerCase();

      if (DROP_ENTIRELY_TAGS.has(tag)) {
        el.remove();
        continue;
      }

      if (!ALLOWED_HTML_TAGS.has(tag)) {
        while (el.firstChild) {
          node.insertBefore(el.firstChild, el);
        }
        el.remove();
        continue;
      }

      for (const attr of Array.from(el.attributes)) {
        const name = attr.name.toLowerCase();
        if (name === 'style') {
          const cleanStyle = sanitizeStyleAttr(attr.value);
          if (cleanStyle) el.setAttribute('style', cleanStyle);
          else el.removeAttribute('style');
        } else if (name === 'class') {
          const safeClasses = attr.value
            .split(/\s+/)
            .filter((cls) => cls.startsWith('ctd-'))
            .join(' ');
          if (safeClasses) el.setAttribute('class', safeClasses);
          else el.removeAttribute('class');
        } else if (name === 'colspan' || name === 'rowspan') {
          if (!/^\d+$/.test(attr.value.trim())) el.removeAttribute(attr.name);
        } else if (name === 'data-var') {
          if (!/^[a-z0-9_]+$/i.test(attr.value.trim())) el.removeAttribute(attr.name);
        } else if (name === 'contenteditable') {
          if (attr.value !== 'false') el.removeAttribute(attr.name);
        } else {
          el.removeAttribute(attr.name);
        }
      }

      walk(el);
    }
  };

  walk(root);
  return root.innerHTML;
};

const buildVarChipHtml = (key: string): string => {
  const cleanKey = key.toLowerCase();
  const label = escapeHtml(getVariableLabel(cleanKey));
  return `<span class="ctd-var-chip" contenteditable="false" data-var="${escapeHtml(cleanKey)}">${label}</span>`;
};

export const SIGNATURE_BLOCK_SNIPPET_HTML = `<div class="ctd-sign-grid"><div class="ctd-sign-col"><div class="ctd-sign-title">ĐẠI DIỆN BÊN A</div><div class="ctd-sign-sub">(Ký, ghi rõ họ tên, đóng dấu)</div><div class="ctd-sign-space">&nbsp;</div><div class="ctd-sign-name">${buildVarChipHtml('customer_representative')}</div></div><div class="ctd-sign-col"><div class="ctd-sign-title">ĐẠI DIỆN BÊN B</div><div class="ctd-sign-sub">(Ký, ghi rõ họ tên, đóng dấu)</div><div class="ctd-sign-space">&nbsp;</div><div class="ctd-sign-name">${buildVarChipHtml('seller_representative')}</div></div></div><p><br></p>`;

/**
 * Chuyển văn bản mẫu (plain text hoặc HTML) thành HTML hiển thị trong Rich Editor
 * với các biến {{...}} biến thành thẻ nhãn tiếng Việt trực quan.
 */
export const convertTemplateToEditorHtml = (rawTemplate: string): string => {
  if (!rawTemplate?.trim()) return '';

  let html: string;
  if (isHtmlTemplate(rawTemplate)) {
    html = sanitizeContractHtml(rawTemplate);
  } else {
    html = renderStructuredPlainTextToHtml(rawTemplate, null);
  }

  return html.replace(/\{\{\s*([a-z0-9_]+)\s*\}\}/gi, (_m, rawKey: string) =>
    buildVarChipHtml(rawKey)
  );
};

/**
 * Chuyển nội dung HTML từ Rich Editor ngược lại thành HTML sạch dùng {{key}} để lưu DB.
 */
export const serializeEditorHtmlToTemplate = (editorHtml: string): string => {
  if (!editorHtml?.trim()) return '';
  if (typeof DOMParser === 'undefined') {
    return editorHtml.trim();
  }
  const parser = new DOMParser();
  const doc = parser.parseFromString(`<div>${editorHtml}</div>`, 'text/html');
  const root = doc.body.firstElementChild;
  if (!root) return '';

  const chips = Array.from(root.querySelectorAll('[data-var]'));
  for (const chip of chips) {
    const key = (chip.getAttribute('data-var') || '').trim().toLowerCase();
    if (/^[a-z0-9_]+$/.test(key)) {
      chip.replaceWith(doc.createTextNode(`{{${key}}}`));
    }
  }

  return sanitizeContractHtml(root.innerHTML).trim();
};

/**
 * Lấy danh sách placeholder thực tế xuất hiện trong nội dung mẫu để lưu placeholderConfig.
 */
export const extractUsedPlaceholders = (rawTemplate: string): string[] => {
  const found = new Set<string>();
  const matches = rawTemplate.matchAll(/\{\{\s*([a-z0-9_]+)\s*\}\}/gi);
  for (const match of matches) {
    if (match[1]) found.add(`{{${match[1].toLowerCase()}}}`);
  }
  return Array.from(found);
};

/**
 * Rút gọn HTML / plain text thành đoạn mô tả sạch cho card danh sách mẫu hợp đồng.
 */
export const stripHtmlToPreviewText = (raw: string, maxLen = 280): string => {
  if (!raw?.trim()) return '';
  const withoutTags = raw
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/(p|div|h[1-4]|li|tr)>/gi, ' ')
    .replace(/<[^>]+>/g, ' ');
  const readable = withoutTags
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\{\{\s*([a-z0-9_]+)\s*\}\}/gi, (_m, key: string) => `[${getVariableLabel(key)}]`)
    .replace(/\s+/g, ' ')
    .trim();
  return readable.length > maxLen ? `${readable.slice(0, maxLen)}…` : readable;
};

const renderStructuredPlainTextToHtml = (
  text: string,
  fillCtx: {
    contract: ContractRenderContext['contract'];
    quotation?: QuotationItem | null;
    map: Record<string, string>;
  } | null
): string => {
  const tableHtml = fillCtx
    ? buildContractItemsTableHtml(fillCtx.contract, fillCtx.quotation)
    : `<p>${buildVarChipHtml('contract_items_table')}</p>`;
  const quoteRefHtml = fillCtx
    ? buildQuoteRefHtml(fillCtx.quotation)
    : `<p>${buildVarChipHtml('quotation_ref')}</p>`;
  const signBlockHtml = fillCtx
    ? renderSignatureBlockHtml(text, fillCtx.map)
    : SIGNATURE_BLOCK_SNIPPET_HTML.replace(/<p><br><\/p>$/, '');

  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const htmlParts: string[] = [];

  for (let i = 0; i < lines.length; i += 1) {
    const trimmed = lines[i].trim();
    if (!trimmed) continue;

    if (trimmed === TABLE_SENTINEL || /^\{\{\s*contract_items_table\s*\}\}$/i.test(trimmed)) {
      htmlParts.push(tableHtml);
      continue;
    }

    if (trimmed === QUOTE_REF_SENTINEL || /^\{\{\s*quotation_ref\s*\}\}$/i.test(trimmed)) {
      if (quoteRefHtml) htmlParts.push(quoteRefHtml);
      continue;
    }

    // Dòng bảng chữ ký dạng markdown "| ĐẠI DIỆN BÊN A ... | ĐẠI DIỆN BÊN B ... |"
    if (/^\|\s*ĐẠI DIỆN BÊN A/i.test(trimmed) && /ĐẠI DIỆN BÊN B/i.test(trimmed)) {
      htmlParts.push(signBlockHtml);
      continue;
    }

    const escaped = escapeHtml(trimmed);

    // Quốc hiệu & tiêu ngữ
    if (/^CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM$/i.test(trimmed)) {
      htmlParts.push(`<div class="ctd-republic">${escaped}</div>`);
      continue;
    }
    if (/^Độc lập\s*-\s*Tự do\s*-\s*Hạnh phúc$/i.test(trimmed)) {
      htmlParts.push(`<div class="ctd-motto">${escaped}</div>`);
      continue;
    }
    if (/^[-–—]{3,}.*[-–—]{3,}$/.test(trimmed)) {
      htmlParts.push(`<div class="ctd-ornament">o0o</div>`);
      continue;
    }

    // Tên hợp đồng & Số hợp đồng
    if (/^HỢP ĐỒNG\s+/i.test(trimmed) && trimmed === trimmed.toUpperCase() && trimmed.length <= 90) {
      htmlParts.push(`<h1 class="ctd-doc-title">${escaped}</h1>`);
      continue;
    }
    if (/^Số\s*:/i.test(trimmed) && trimmed.length <= 80) {
      htmlParts.push(`<p class="ctd-doc-code">${escaped}</p>`);
      continue;
    }

    // Căn cứ pháp lý
    if (/^Căn cứ\s/i.test(trimmed)) {
      htmlParts.push(`<p class="ctd-basis">${escaped}</p>`);
      continue;
    }

    // Tiêu đề Bên A / Bên B
    if (/^BÊN\s+(MUA|BÁN|A|B)\s*(\(|:)/i.test(trimmed)) {
      htmlParts.push(`<p class="ctd-party-heading">${formatInlinePartyLine(escaped)}</p>`);
      continue;
    }

    // Dòng thông tin Bên A / Bên B
    if (
      /^(Địa chỉ trụ sở|Địa chỉ|Giấy chứng nhận đăng ký[^:]*|Mã số thuế|Người đại diện[^:]*|Đại diện|Chức vụ|Điện thoại|Email giao dịch[^:]*|Email|Số tài khoản|-\s*(Tên|Mã số thuế|Địa chỉ|Đại diện)[^:]*)\s*:/i.test(
        trimmed
      )
    ) {
      htmlParts.push(`<p class="ctd-party-line">${formatInlinePartyLine(escaped)}</p>`);
      continue;
    }

    // Ghi chú sau mỗi bên
    if (/^\(Sau đây gọi là/i.test(trimmed)) {
      htmlParts.push(`<p class="ctd-party-alias">${escaped}</p>`);
      continue;
    }

    // Tiêu đề Điều 1..18
    if (/^ĐIỀU\s+\d+\./i.test(trimmed)) {
      htmlParts.push(`<h2 class="ctd-article-title">${escaped}</h2>`);
      continue;
    }

    // Tiểu mục a), b), c), đ), e), g)...
    if (/^[a-zđ]\)\s/i.test(trimmed)) {
      htmlParts.push(`<p class="ctd-subclause">${escaped}</p>`);
      continue;
    }

    // Khoản đánh số 1., 2., ...
    if (/^\d+\.\s/.test(trimmed)) {
      htmlParts.push(`<p class="ctd-clause">${escaped}</p>`);
      continue;
    }

    // Ngày tháng mở đầu
    if (/^Hôm nay,\s*ngày/i.test(trimmed)) {
      htmlParts.push(`<p class="ctd-opening-date">${escaped}</p>`);
      continue;
    }

    // Dòng đoạn văn thường
    htmlParts.push(`<p class="ctd-para">${escaped}</p>`);
  }

  return htmlParts.join('\n');
};

/**
 * Đổ biến động và trả về HTML sạch hoàn chỉnh để xem A4 hoặc lưu vào contractContent khi áp dụng mẫu.
 */
export const buildContractDocumentInnerHtml = (
  rawTemplate: string,
  ctx: ContractRenderContext
): string => {
  const map = buildContractPlaceholderMap(ctx, rawTemplate);

  if (isHtmlTemplate(rawTemplate)) {
    const cleanTemplate = sanitizeContractHtml(rawTemplate);
    const escapedMap: Record<string, string> = {};
    for (const [key, val] of Object.entries(map)) {
      escapedMap[key] = escapeHtml(val);
    }

    let filled = replacePlaceholders(cleanTemplate, {
      ...escapedMap,
      contract_items_table: TABLE_SENTINEL,
      quotation_ref: QUOTE_REF_SENTINEL,
    });

    const tableHtml = buildContractItemsTableHtml(ctx.contract, ctx.quotation);
    const quoteRefHtml = buildQuoteRefHtml(ctx.quotation);

    filled = filled
      .replace(new RegExp(`<p[^>]*>\\s*${TABLE_SENTINEL}\\s*<\\/p>`, 'gi'), TABLE_SENTINEL)
      .replace(new RegExp(`<p[^>]*>\\s*${QUOTE_REF_SENTINEL}\\s*<\\/p>`, 'gi'), QUOTE_REF_SENTINEL)
      .replaceAll(TABLE_SENTINEL, tableHtml)
      .replaceAll(QUOTE_REF_SENTINEL, quoteRefHtml);

    return sanitizeContractHtml(filled);
  }

  const withPlaceholders = replacePlaceholders(rawTemplate, {
    ...map,
    contract_items_table: TABLE_SENTINEL,
    quotation_ref: QUOTE_REF_SENTINEL,
  });

  return renderStructuredPlainTextToHtml(withPlaceholders, {
    contract: ctx.contract,
    quotation: ctx.quotation,
    map,
  });
};

export const fillContractTemplateHtml = (
  rawTemplate: string,
  ctx: ContractRenderContext
): string => buildContractDocumentInnerHtml(rawTemplate, ctx);

export const CONTRACT_DOCUMENT_CSS = `
  @page { size: A4 portrait; margin: 15mm 16mm 15mm 18mm; }
  * { box-sizing: border-box; }
  .ctd-sheet {
    width: 100%;
    max-width: 794px;
    margin: 0 auto;
    padding: 36px 44px;
    background: #ffffff;
    color: #000000;
    border: 1px solid #94a3b8;
    border-radius: 0;
    font-family: 'Times New Roman', Times, Georgia, serif;
    font-size: 13.5px;
    line-height: 1.55;
    overflow-wrap: break-word;
  }
  .ctd-republic {
    text-align: center;
    font-size: 13px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.02em;
  }
  .ctd-motto {
    text-align: center;
    font-size: 13px;
    font-weight: 700;
    margin-bottom: 2px;
  }
  .ctd-ornament {
    text-align: center;
    font-size: 11px;
    letter-spacing: 0.08em;
    color: #000000;
    margin: 0 auto 14px;
    width: 150px;
    border-top: 1px solid #000000;
    padding-top: 2px;
  }
  .ctd-doc-title {
    text-align: center;
    margin: 8px 0 4px;
    font-size: 18px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.03em;
  }
  .ctd-doc-code {
    text-align: center;
    margin: 0 0 14px;
    font-size: 13px;
    font-weight: 700;
  }
  .ctd-basis {
    margin: 2px 0;
    font-size: 12.5px;
    font-style: italic;
    text-align: justify;
    text-indent: 24px;
  }
  .ctd-opening-date {
    margin: 12px 0 8px;
    text-align: justify;
    text-indent: 24px;
  }
  .ctd-party-heading {
    margin: 10px 0 2px;
    font-size: 13.5px;
    text-transform: none;
  }
  .ctd-party-line {
    margin: 2px 0;
    padding-left: 16px;
    text-align: justify;
  }
  .ctd-party-alias {
    margin: 2px 0 8px;
    padding-left: 16px;
    font-style: italic;
  }
  .ctd-article-title {
    margin: 14px 0 6px;
    font-size: 13.5px;
    font-weight: 700;
    text-transform: uppercase;
    page-break-after: avoid;
    break-after: avoid;
  }
  .ctd-clause {
    margin: 4px 0;
    text-align: justify;
    text-indent: 22px;
  }
  .ctd-subclause {
    margin: 3px 0;
    padding-left: 34px;
    text-align: justify;
  }
  .ctd-para {
    margin: 4px 0;
    text-align: justify;
    text-indent: 22px;
  }
  .ctd-quote-ref {
    margin: 4px 0 6px;
    padding-left: 22px;
    font-size: 12.5px;
    color: #1e293b;
  }
  .ctd-table-scroll {
    width: 100%;
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
    margin: 10px 0 12px;
  }
  .ctd-table {
    width: 100%;
    min-width: 520px;
    border-collapse: collapse;
    font-size: 12px;
    border-radius: 0;
  }
  .ctd-table th {
    background: #f1f5f9;
    color: #000000;
    font-weight: 700;
    padding: 7px 7px;
    border: 1px solid #000000;
    text-align: left;
    border-radius: 0;
  }
  .ctd-table td {
    padding: 7px 7px;
    border: 1px solid #000000;
    vertical-align: top;
    color: #000000;
    border-radius: 0;
  }
  .ctd-table tr {
    page-break-inside: avoid;
    break-inside: avoid;
  }
  .ctd-col-stt { width: 42px; }
  .ctd-col-unit { width: 54px; }
  .ctd-col-qty { width: 46px; }
  .ctd-col-price { width: 106px; }
  .ctd-col-disc { width: 88px; }
  .ctd-col-tax { width: 50px; }
  .ctd-col-total { width: 112px; }
  .ctd-center { text-align: center; white-space: nowrap; }
  .ctd-num { text-align: right; white-space: nowrap; }
  .ctd-item-desc {
    display: block;
    font-size: 11.5px;
    font-style: italic;
    color: #334155;
    margin-top: 2px;
  }
  .ctd-sum-row td { background: #fafafa; }
  .ctd-total-row td { background: #f1f5f9; font-weight: 700; }
  .ctd-sheet h1 { font-size: 18px; font-weight: 700; margin: 10px 0 6px; }
  .ctd-sheet h2 { font-size: 14px; font-weight: 700; margin: 12px 0 6px; }
  .ctd-sheet h3 { font-size: 13.5px; font-weight: 700; margin: 10px 0 4px; }
  .ctd-sheet p { margin: 4px 0; }
  .ctd-sheet ul, .ctd-sheet ol { margin: 6px 0; padding-left: 24px; }
  .ctd-sheet li { margin: 2px 0; }
  .ctd-sheet hr { border: none; border-top: 1px solid #000000; margin: 12px 0; }
  .ctd-sheet blockquote { margin: 6px 0; padding-left: 12px; border-left: 2px solid #94a3b8; color: #334155; }
  .ctd-sheet table { width: 100%; border-collapse: collapse; margin: 8px 0; font-size: 12px; }
  .ctd-sheet th, .ctd-sheet td { border: 1px solid #000000; padding: 6px 8px; vertical-align: top; }
  .ctd-sheet th { background: #f1f5f9; font-weight: 700; }
  .ctd-sign-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 24px;
    margin-top: 24px;
    text-align: center;
    page-break-inside: avoid;
    break-inside: avoid;
  }
  .ctd-sign-col { min-width: 0; }
  .ctd-sign-title {
    font-size: 13px;
    font-weight: 700;
    text-transform: uppercase;
  }
  .ctd-sign-sub {
    font-size: 12px;
    font-style: italic;
    margin-top: 2px;
  }
  .ctd-sign-space { height: 78px; }
  .ctd-sign-name {
    font-size: 13px;
    font-weight: 700;
  }
  @media (max-width: 639px) {
    .ctd-sheet {
      padding: 18px 14px;
      font-size: 12.5px;
    }
    .ctd-doc-title { font-size: 16px; }
    .ctd-clause,
    .ctd-para,
    .ctd-basis,
    .ctd-opening-date { text-indent: 14px; }
    .ctd-subclause { padding-left: 20px; }
    .ctd-sign-grid {
      grid-template-columns: 1fr;
      gap: 18px;
    }
  }
  @media print {
    .ctd-sheet {
      border: none;
      padding: 0;
      max-width: 100%;
      font-size: 12.5pt;
    }
    .ctd-table-scroll { overflow-x: visible; }
    .ctd-table { min-width: 0; font-size: 10.5pt; }
  }
`;

/**
 * In / Lưu PDF hợp đồng theo khổ A4 thông qua iframe ẩn (tự ẩn sidebar, header và nút thao tác).
 */
export const printContractDocument = (
  element: HTMLElement | null,
  contractCode = 'Hop-dong'
): void => {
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

  const safeTitle = `Hop-dong-${contractCode.replace(/[^\w-]/g, '_')}`;
  doc.open();
  doc.write(`<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(safeTitle)}</title>
  <style>
    body { margin: 0; padding: 0; background: #ffffff; color: #000000; }
    ${CONTRACT_DOCUMENT_CSS}
  </style>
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
 * Xuất hợp đồng thành file HTML độc lập khổ A4, không bo góc, in trực tiếp được.
 */
export const downloadContractHtml = (
  rawTemplate: string,
  ctx: ContractRenderContext
): void => {
  const innerHtml = buildContractDocumentInnerHtml(rawTemplate, ctx);
  const code = (ctx.contract.contractCode || 'HopDong').trim();
  const safeFileCode = code.replace(/[^\w-]/g, '_');

  const html = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Hợp đồng ${escapeHtml(code)}</title>
  <style>
    body { margin: 0; padding: 24px 12px; background: #e2e8f0; color: #000000; }
    ${CONTRACT_DOCUMENT_CSS}
    @media (max-width: 639px) { body { padding: 8px; } }
    @media print { body { padding: 0; background: #ffffff; } }
  </style>
</head>
<body>
  <div class="ctd-sheet">
    ${innerHtml}
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `HopDong_${safeFileCode}.html`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};
