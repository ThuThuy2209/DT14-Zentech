// src/constants/status.ts
// Đồng bộ 1-1 với backend/src/common/constants/status.constant.ts

export const ApprovalStatus = {
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
} as const;
export type ApprovalStatusType = (typeof ApprovalStatus)[keyof typeof ApprovalStatus];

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

export const LegalPeriodComputedStatus = {
  PENDING: 'PENDING',
  IN_PROGRESS: 'IN_PROGRESS',
  COMPLETED: 'COMPLETED',
  NOT_APPLICABLE: 'NOT_APPLICABLE',
  OVERDUE: 'OVERDUE',
  UPCOMING: 'UPCOMING',
  NEEDS_VERIFICATION: 'NEEDS_VERIFICATION',
} as const;
export type LegalPeriodComputedStatusType =
  (typeof LegalPeriodComputedStatus)[keyof typeof LegalPeriodComputedStatus];
