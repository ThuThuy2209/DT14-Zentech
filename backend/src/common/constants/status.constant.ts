/**
 * Trạng thái hoạt động chung cho các danh mục (users, companies, customers, services, contract_templates, legal_obligations, bank_accounts)
 */
export const RecordStatus = {
  ACTIVE: 'ACTIVE',
  INACTIVE: 'INACTIVE',
} as const;

/**
 * Vai trò người dùng trong hệ thống
 */
export const UserRole = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  COMPANY_ADMIN: 'COMPANY_ADMIN',
} as const;

/**
 * Trạng thái báo giá
 */
export const QuoteStatus = {
  DRAFT: 'DRAFT',
  SENT: 'SENT',
  ACCEPTED: 'ACCEPTED',
  REJECTED: 'REJECTED',
  EXPIRED: 'EXPIRED',
} as const;

/**
 * Trạng thái hợp đồng
 */
export const ContractStatus = {
  DRAFT: 'DRAFT',
  PENDING_SIGN: 'PENDING_SIGN',
  SIGNING: 'SIGNING',
  SIGNED: 'SIGNED',
  REJECTED: 'REJECTED',
  EXPIRED: 'EXPIRED',
  TERMINATED: 'TERMINATED',
} as const;

/**
 * Trạng thái ký của người ký hợp đồng
 */
export const SigningStatus = {
  PENDING: 'PENDING',
  SIGNED: 'SIGNED',
} as const;

/**
 * Kết quả nghiệm thu hợp đồng
 */
export const AcceptanceResult = {
  PASSED: 'PASSED',
  FAILED: 'FAILED',
  NEED_FIX: 'NEED_FIX',
} as const;

/**
 * Trạng thái trích xuất OCR của Hóa đơn đầu vào
 */
export const PurchaseOcrStatus = {
  PENDING: 'PENDING',
  COMPLETED: 'COMPLETED',
  FAILED: 'FAILED',
} as const;

/**
 * Trạng thái kiểm tra trùng lặp của Hóa đơn đầu vào
 */
export const PurchaseDuplicateStatus = {
  VALID: 'VALID',
  DUPLICATE: 'DUPLICATE',
} as const;

/**
 * Kết quả đối chiếu Mã số thuế người mua trên Hóa đơn đầu vào
 */
export const BuyerTaxStatus = {
  MATCHED: 'MATCHED',
  MISMATCHED: 'MISMATCHED',
} as const;

/**
 * Trạng thái thanh toán / xử lý của Hóa đơn đầu vào
 */
export const PurchasePaymentStatus = {
  UNPAID: 'UNPAID',
  PARTIALLY_PAID: 'PARTIALLY_PAID',
  PAID: 'PAID',
  REJECTED: 'REJECTED',
} as const;

/**
 * Trạng thái phát hành của Hóa đơn bán ra
 */
export const SalesInvoiceStatus = {
  DRAFT: 'DRAFT',
  ISSUED: 'ISSUED',
  PARTIALLY_PAID: 'PARTIALLY_PAID',
  PAID: 'PAID',
  CANCELLED: 'CANCELLED',
} as const;

/**
 * Trạng thái thanh toán / công nợ của Hóa đơn bán ra
 */
export const SalesPaymentStatus = {
  UNPAID: 'UNPAID',
  PARTIALLY_PAID: 'PARTIALLY_PAID',
  PAID: 'PAID',
  OVERDUE: 'OVERDUE',
} as const;

/**
 * Trạng thái bản ghi thanh toán thu tiền khách hàng
 */
export const PaymentRecordStatus = {
  CONFIRMED: 'CONFIRMED',
  PENDING: 'PENDING',
  FAILED: 'FAILED',
} as const;

/**
 * Trạng thái thanh toán của Khoản chi phí
 */
export const ExpenseStatus = {
  PAID: 'PAID',
  UNPAID: 'UNPAID',
  CANCELLED: 'CANCELLED',
} as const;

/**
 * Loại yêu cầu phê duyệt (bảng approval_requests)
 */
export const ApprovalType = {
  DEBT_REMINDER: 'DEBT_REMINDER',
  TAX_DECLARATION: 'TAX_DECLARATION',
} as const;

/**
 * Trạng thái yêu cầu phê duyệt (Tờ khai thuế, Email nhắc nợ, ...)
 */
export const ApprovalStatus = {
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
} as const;

/**
 * Trạng thái gửi email trong nhật ký email
 */
export const EmailSendStatus = {
  PENDING: 'PENDING',
  SENT: 'SENT',
  FAILED: 'FAILED',
} as const;

/**
 * Trạng thái kết nối tài khoản hộp thư doanh nghiệp (email_accounts)
 */
export const EmailConnectionStatus = {
  CONNECTED: 'CONNECTED',
  DISCONNECTED: 'DISCONNECTED',
  ERROR: 'ERROR',
} as const;

/**
 * Trạng thái đồng bộ email đến (email_messages)
 */
export const EmailSyncStatus = {
  SYNCED: 'SYNCED',
  PROCESSED: 'PROCESSED',
  FAILED: 'FAILED',
} as const;

/**
 * Phân loại email theo nghiệp vụ
 */
export const EmailCategory = {
  INVOICE: 'INVOICE',
  CUSTOMER: 'CUSTOMER',
  CONTRACT: 'CONTRACT',
  OTHER: 'OTHER',
} as const;

/**
 * Trạng thái kỳ nghĩa vụ pháp lý
 */
export const LegalPeriodStatus = {
  PENDING: 'PENDING',
  IN_PROGRESS: 'IN_PROGRESS',
  COMPLETED: 'COMPLETED',
  NOT_APPLICABLE: 'NOT_APPLICABLE',
} as const;

/**
 * Mức độ áp dụng của nghĩa vụ pháp lý đối với doanh nghiệp
 */
export const LegalApplicability = {
  APPLICABLE: 'APPLICABLE',
  NOT_APPLICABLE: 'NOT_APPLICABLE',
  NEEDS_VERIFICATION: 'NEEDS_VERIFICATION',
} as const;

/**
 * Trạng thái kiểm tra trùng lặp của Giao dịch ngân hàng
 */
export const BankDuplicateStatus = {
  UNIQUE: 'UNIQUE',
  DUPLICATE: 'DUPLICATE',
} as const;

/**
 * Trạng thái đối chiếu của Giao dịch ngân hàng
 */
export const ReconciliationStatus = {
  UNRECONCILED: 'UNRECONCILED',
  PARTIALLY_RECONCILED: 'PARTIALLY_RECONCILED',
  RECONCILED: 'RECONCILED',
} as const;

/**
 * Trạng thái bản ghi kết quả đối chiếu ngân hàng
 */
export const MatchStatus = {
  CONFIRMED: 'CONFIRMED',
  PENDING: 'PENDING',
  REJECTED: 'REJECTED',
} as const;
