import { EmailCategory } from '../../../common/constants/status.constant.js';

export interface ClassifyEmailInput {
  sender?: string | null;
  recipient?: string | null;
  subject?: string | null;
  body?: string | null;
  attachmentNames?: string[];
  customerEmails?: Set<string>;
}

const INVOICE_KEYWORDS = [
  'hoa don',
  'hoadon',
  'invoice',
  'vat',
  'gtgt',
  'ma so thue',
  'mst',
  'bien lai',
  'phieu thu',
  'thanh toan hoa don',
  'co quan thue',
];

const CONTRACT_KEYWORDS = [
  'hop dong',
  'hopdong',
  'contract',
  'nghiem thu',
  'phu luc',
  'bao gia',
  'ky so',
  'thanh ly',
];

const CUSTOMER_KEYWORDS = [
  'khach hang',
  'nhac no',
  'cong no',
  'dat hang',
  'tu van',
  'ho tro',
  'xac nhan don',
];

// vd "Hóa Đơn Điện Tử" -> "hoa don dien tu"
function stripVietnameseDiacritics(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

function hasAnyKeyword(text: string, keywords: string[]): boolean {
  return keywords.some((kw) => text.includes(kw));
}

// "Công ty ABC <Ketoan@ABC.com>" ->"Ketoan@ABC.com"
function extractAddress(raw?: string | null): string {
  if (!raw) return '';
  const match = raw.match(/<([^>]+)>/);
  return (match ? match[1] : raw).trim().toLowerCase();
}

/**
 * Tự động phân loại email theo nghiệp vụ
 */
export function classifyEmail(
  input: ClassifyEmailInput,
): (typeof EmailCategory)[keyof typeof EmailCategory] {
  // vd Ví dụ: ["Gửi hóa đơn", "Em gửi anh nhé", "hoadon.pdf"] -> "Gửi hóa đơn Em gửi anh nhé hoadon.pdf"
  const combined = stripVietnameseDiacritics(
    [
      input.subject ?? '',
      input.body ?? '',
      ...(input.attachmentNames ?? []),
    ].join(' '),
  );

  // kt file đính kèm k có -> []
  // có thì chuyển tên file viết thường + kèm đuôi file xml
  const hasXmlInvoiceFile = (input.attachmentNames ?? []).some((name) =>
    name.toLowerCase().endsWith('.xml'),
  );
  // hasAnyKeyword(..) kt tiêu đề nội dung, file đính kèm có từ khóa nào trong INVOICE_KEYWORDS
  // có thì nó thuộc loại invoice
  if (hasXmlInvoiceFile || hasAnyKeyword(combined, INVOICE_KEYWORDS)) {
    return EmailCategory.INVOICE;
  }

  // tương tự trên -> email thuộc loại hợp đồng
  if (hasAnyKeyword(combined, CONTRACT_KEYWORDS)) {
    return EmailCategory.CONTRACT;
  }

  // email người gửi
  const senderEmail = extractAddress(input.sender);

  // email người nhận
  const recipientEmail = extractAddress(input.recipient);

  // kt email ng gửi và nhận có nằm trong tập hợp email khách hàng lấy từ database ko
  const isKnownCustomer =
    Boolean(senderEmail && input.customerEmails?.has(senderEmail)) ||
    Boolean(recipientEmail && input.customerEmails?.has(recipientEmail));

  // email thuộc lại khách hàng
  if (isKnownCustomer || hasAnyKeyword(combined, CUSTOMER_KEYWORDS)) {
    return EmailCategory.CUSTOMER;
  }

  return EmailCategory.OTHER;
}
