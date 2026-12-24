// src/pages/approvals/approvals.types.ts
export type ApprovalStatusFilter = 'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED';
export type ApprovalTypeFilter =
  | 'ALL'
  | 'DEBT_REMINDER'
  | 'PURCHASE_INVOICE'
  | 'CONTRACT'
  | 'TAX_DECLARATION';

export interface EditApprovalForm {
  title: string;
  content: string;
  recipient: string;
  subject: string;
}

export interface SendApprovalEmailForm {
  recipient: string;
}
