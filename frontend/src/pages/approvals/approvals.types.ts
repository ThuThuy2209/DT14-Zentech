// src/pages/approvals/approvals.types.ts
export type ApprovalStatusFilter = 'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED';
export type ApprovalTypeFilter =
  | 'ALL'
  | 'DEBT_REMINDER'
  | 'PURCHASE_INVOICE'
  | 'CONTRACT'
  | 'TAX_DECLARATION';

export interface SendApprovalEmailForm {
  recipient: string;
  subject: string;
  content: string;
}
