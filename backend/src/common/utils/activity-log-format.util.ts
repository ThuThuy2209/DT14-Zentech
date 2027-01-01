import { sanitizeSensitiveText } from './security-sanitize.util.js';

const RECORD_STATUS_LABELS: Record<string, string> = {
  ACTIVE: 'đang hoạt động',
  INACTIVE: 'ngừng hoạt động',
};

const ACCEPTANCE_RESULT_LABELS: Record<string, string> = {
  PASSED: 'Đạt',
  FAILED: 'Không đạt',
  NEED_FIX: 'Cần chỉnh sửa',
};

const QUOTE_STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Bản nháp',
  SENT: 'Đã gửi',
  ACCEPTED: 'Khách đồng ý',
  REJECTED: 'Từ chối',
  EXPIRED: 'Hết hạn',
};

const MATCH_STATUS_LABELS: Record<string, string> = {
  CONFIRMED: 'đã xác nhận',
  PENDING: 'chờ xác nhận',
  REJECTED: 'đã từ chối',
};

const OCR_STATUS_LABELS: Record<string, string> = {
  PENDING: 'Đang xử lý',
  COMPLETED: 'Hoàn tất',
  FAILED: 'Thất bại',
};

const EMAIL_CATEGORY_LABELS: Record<string, string> = {
  INVOICE: 'Hóa đơn',
  CUSTOMER: 'Khách hàng',
  CONTRACT: 'Hợp đồng',
  OTHER: 'Khác',
};

const EMAIL_PROVIDER_LABELS: Record<string, string> = {
  GMAIL: 'Gmail',
  OUTLOOK: 'Outlook',
  CUSTOM: 'IMAP/SMTP tùy chỉnh',
};

const DOCUMENT_TYPE_LABELS: Record<string, string> = {
  CONTRACT: 'Hợp đồng',
  INVOICE: 'Hóa đơn',
  PURCHASE_INVOICE: 'Hóa đơn mua vào',
  ACCEPTANCE: 'Nghiệm thu',
  ACCEPTANCE_EVIDENCE: 'Minh chứng nghiệm thu',
  TAX: 'Thuế',
  LEGAL: 'Pháp lý',
  LEGAL_EVIDENCE: 'Minh chứng pháp lý',
  EMAIL_ATTACHMENT: 'Tệp đính kèm email',
  OTHER: 'Khác',
};

const REPORT_TYPE_LABELS: Record<string, string> = {
  OVERVIEW: 'Tổng quan',
  INVOICES: 'Hóa đơn',
  RECEIVABLES: 'Công nợ phải thu',
  CONTRACTS: 'Hợp đồng',
  LEGAL_OBLIGATIONS: 'Nghĩa vụ pháp lý',
};

export function formatRecordStatus(status?: string | null): string {
  if (!status) return 'không xác định';
  return RECORD_STATUS_LABELS[status] ?? status;
}

export function formatAcceptanceResult(result?: string | null): string {
  if (!result) return 'Không xác định';
  return ACCEPTANCE_RESULT_LABELS[result] ?? result;
}

export function formatQuoteStatus(status?: string | null): string {
  if (!status) return 'Không xác định';
  return QUOTE_STATUS_LABELS[status] ?? status;
}

export function formatMatchStatus(status?: string | null): string {
  if (!status) return 'không xác định';
  return MATCH_STATUS_LABELS[status] ?? status;
}

export function formatOcrStatus(status?: string | null): string {
  if (!status) return 'Không xác định';
  return OCR_STATUS_LABELS[status] ?? status;
}

export function formatEmailCategory(category?: string | null): string {
  if (!category) return 'Khác';
  return EMAIL_CATEGORY_LABELS[category] ?? category;
}

export function formatEmailProvider(provider?: string | null): string {
  if (!provider) return 'Email';
  return EMAIL_PROVIDER_LABELS[provider] ?? provider;
}

export function formatDocumentType(docType?: string | null): string {
  if (!docType) return 'Khác';
  const normalized = docType.trim().toUpperCase();
  return DOCUMENT_TYPE_LABELS[normalized] ?? docType;
}

export function formatReportType(reportType?: string | null): string {
  if (!reportType) return 'Báo cáo';
  return REPORT_TYPE_LABELS[reportType] ?? reportType;
}

/**
 * Chuyển lỗi kỹ thuật SMTP/IMAP thường gặp thành mô tả ngắn gọn tiếng Việt trước khi lưu nhật ký.
 */
export function formatFriendlyEmailError(errorMessage?: string | null): string {
  const clean = sanitizeSensitiveText((errorMessage || '').trim());
  if (!clean) return 'Lỗi kết nối email không xác định';

  if (
    /invalid login|invalid credentials|authenticationfailed|535[-\s]|bad credentials/i.test(
      clean,
    )
  ) {
    return 'Sai thông tin đăng nhập email hoặc mật khẩu ứng dụng';
  }
  if (/etimedout|econnrefused|ehostunreach|enotfound|timeout/i.test(clean)) {
    return 'Không thể kết nối đến máy chủ email';
  }
  if (/command failed/i.test(clean)) {
    return 'Cấu hình chưa đúng hoặc kết nối thất bại';
  }
  return clean;
}
