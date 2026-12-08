// src/constants/status.constant.ts
// Đồng bộ 1-1 với backend/src/common/constants/status.constant.ts

export const RecordStatus = {
  ACTIVE: 'ACTIVE',
  INACTIVE: 'INACTIVE',
} as const;
export type RecordStatusType = (typeof RecordStatus)[keyof typeof RecordStatus];

export const QuoteStatus = {
  DRAFT: 'DRAFT',
  SENT: 'SENT',
  ACCEPTED: 'ACCEPTED',
  REJECTED: 'REJECTED',
  EXPIRED: 'EXPIRED',
} as const;
export type QuoteStatusType = (typeof QuoteStatus)[keyof typeof QuoteStatus];

export const ContractStatus = {
  DRAFT: 'DRAFT',
  PENDING_SIGN: 'PENDING_SIGN',
  SIGNING: 'SIGNING',
  SIGNED: 'SIGNED',
  REJECTED: 'REJECTED',
  EXPIRED: 'EXPIRED',
  TERMINATED: 'TERMINATED',
} as const;
export type ContractStatusType = (typeof ContractStatus)[keyof typeof ContractStatus];

export const SigningStatus = {
  PENDING: 'PENDING',
  SIGNED: 'SIGNED',
} as const;
export type SigningStatusType = (typeof SigningStatus)[keyof typeof SigningStatus];

export const AcceptanceResult = {
  PASSED: 'PASSED',
  FAILED: 'FAILED',
  NEED_FIX: 'NEED_FIX',
} as const;
export type AcceptanceResultType = (typeof AcceptanceResult)[keyof typeof AcceptanceResult];

export const PurchaseOcrStatus = {
  PENDING: 'PENDING',
  COMPLETED: 'COMPLETED',
  FAILED: 'FAILED',
} as const;
export type PurchaseOcrStatusType = (typeof PurchaseOcrStatus)[keyof typeof PurchaseOcrStatus];

export const PurchaseDuplicateStatus = {
  VALID: 'VALID',
  DUPLICATE: 'DUPLICATE',
} as const;
export type PurchaseDuplicateStatusType =
  (typeof PurchaseDuplicateStatus)[keyof typeof PurchaseDuplicateStatus];

export const BuyerTaxStatus = {
  MATCHED: 'MATCHED',
  MISMATCHED: 'MISMATCHED',
} as const;
export type BuyerTaxStatusType = (typeof BuyerTaxStatus)[keyof typeof BuyerTaxStatus];

export const PurchasePaymentStatus = {
  UNPAID: 'UNPAID',
  PARTIALLY_PAID: 'PARTIALLY_PAID',
  PAID: 'PAID',
  REJECTED: 'REJECTED',
} as const;
export type PurchasePaymentStatusType =
  (typeof PurchasePaymentStatus)[keyof typeof PurchasePaymentStatus];

export const SalesInvoiceStatus = {
  DRAFT: 'DRAFT',
  ISSUED: 'ISSUED',
  PARTIALLY_PAID: 'PARTIALLY_PAID',
  PAID: 'PAID',
  CANCELLED: 'CANCELLED',
} as const;
export type SalesInvoiceStatusType =
  (typeof SalesInvoiceStatus)[keyof typeof SalesInvoiceStatus];

export const SalesPaymentStatus = {
  UNPAID: 'UNPAID',
  PARTIALLY_PAID: 'PARTIALLY_PAID',
  PAID: 'PAID',
  OVERDUE: 'OVERDUE',
} as const;
export type SalesPaymentStatusType =
  (typeof SalesPaymentStatus)[keyof typeof SalesPaymentStatus];

export const PaymentRecordStatus = {
  CONFIRMED: 'CONFIRMED',
  PENDING: 'PENDING',
  FAILED: 'FAILED',
} as const;
export type PaymentRecordStatusType =
  (typeof PaymentRecordStatus)[keyof typeof PaymentRecordStatus];

export const ExpenseStatus = {
  PAID: 'PAID',
  UNPAID: 'UNPAID',
  CANCELLED: 'CANCELLED',
} as const;
export type ExpenseStatusType = (typeof ExpenseStatus)[keyof typeof ExpenseStatus];

export const ApprovalStatus = {
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
} as const;
export type ApprovalStatusType = (typeof ApprovalStatus)[keyof typeof ApprovalStatus];

export const EmailSendStatus = {
  PENDING: 'PENDING',
  SENT: 'SENT',
  FAILED: 'FAILED',
} as const;
export type EmailSendStatusType = (typeof EmailSendStatus)[keyof typeof EmailSendStatus];

export const LegalPeriodStatus = {
  PENDING: 'PENDING',
  IN_PROGRESS: 'IN_PROGRESS',
  COMPLETED: 'COMPLETED',
  NOT_APPLICABLE: 'NOT_APPLICABLE',
} as const;
export type LegalPeriodStatusType =
  (typeof LegalPeriodStatus)[keyof typeof LegalPeriodStatus];

export const LegalPeriodComputedStatus = {
  ...LegalPeriodStatus,
  OVERDUE: 'OVERDUE',
  UPCOMING: 'UPCOMING',
  NEEDS_VERIFICATION: 'NEEDS_VERIFICATION',
} as const;
export type LegalPeriodComputedStatusType =
  (typeof LegalPeriodComputedStatus)[keyof typeof LegalPeriodComputedStatus];

export const LegalApplicability = {
  APPLICABLE: 'APPLICABLE',
  NOT_APPLICABLE: 'NOT_APPLICABLE',
  NEEDS_VERIFICATION: 'NEEDS_VERIFICATION',
} as const;
export type LegalApplicabilityType =
  (typeof LegalApplicability)[keyof typeof LegalApplicability];

export const BankDuplicateStatus = {
  UNIQUE: 'UNIQUE',
  DUPLICATE: 'DUPLICATE',
} as const;
export type BankDuplicateStatusType =
  (typeof BankDuplicateStatus)[keyof typeof BankDuplicateStatus];

export const ReconciliationStatus = {
  UNRECONCILED: 'UNRECONCILED',
  PARTIALLY_RECONCILED: 'PARTIALLY_RECONCILED',
  RECONCILED: 'RECONCILED',
} as const;
export type ReconciliationStatusType =
  (typeof ReconciliationStatus)[keyof typeof ReconciliationStatus];

export const MatchStatus = {
  CONFIRMED: 'CONFIRMED',
  PENDING: 'PENDING',
  REJECTED: 'REJECTED',
} as const;
export type MatchStatusType = (typeof MatchStatus)[keyof typeof MatchStatus];
