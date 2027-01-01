import { readFileSync } from 'node:fs';
import { DEFAULT_COMPANY_INFO } from '../../common/utils/company-info.util.js';

// 2 file html dạng string
const STANDARD_EMAIL_TEMPLATE = readFileSync(
  new URL('./templates/standard-email.html', import.meta.url),
  'utf-8',
);

const QUOTE_EMAIL_TEMPLATE = readFileSync(
  new URL('./templates/quote-email.html', import.meta.url),
  'utf-8',
);

/**
 * Escape ký tự HTML đặc biệt để chống XSS và tránh vỡ layout email.
 */
export function escapeHtml(value?: string | number | null): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Điền các biến `{{key}}` vào chuỗi template HTML.
 */
export function fillHtmlTemplate(
  template: string,
  variables: Record<string, string>,
): string {
  let rendered = template;
  for (const [key, value] of Object.entries(variables)) {
    rendered = rendered.replaceAll(`{{${key}}}`, value);
  }
  return rendered;
}

function formatBodyHtml(content: string): string {
  const normalized = content.replace(/\r\n/g, '\n').trim();
  if (!normalized) return '';

  return normalized
    .split(/\n{2,}/)
    .map(
      (paragraph) =>
        `<p style="margin: 0 0 14px 0;">${escapeHtml(paragraph).replace(/\n/g, '<br />')}</p>`,
    )
    .join('');
}

/**
 * Dựng HTML email chuẩn từ `templates/standard-email.html` (dùng chung cho Approvals, Receivables...).
 */
export function renderStandardEmailHtml(payload: {
  subject: string;
  text: string;
  companyName?: string;
  footerNote?: string;
}): string {
  const companyName =
    payload.companyName?.trim() || DEFAULT_COMPANY_INFO.companyName;
  const footerNote =
    payload.footerNote?.trim() ||
    `Email này được gửi từ hệ thống ${companyName}.`;

  return fillHtmlTemplate(STANDARD_EMAIL_TEMPLATE, {
    companyName: escapeHtml(companyName),
    subject: escapeHtml(payload.subject.trim()),
    body: formatBodyHtml(payload.text),
    footerNote: escapeHtml(footerNote),
  });
}

/**
 * Điền dữ liệu đã định dạng vào khung `templates/quote-email.html`.
 */
export function renderQuoteEmailTemplate(
  variables: Record<string, string>,
): string {
  return fillHtmlTemplate(QUOTE_EMAIL_TEMPLATE, variables);
}
