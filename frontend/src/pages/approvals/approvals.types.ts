// src/pages/approvals/approvals.types.ts
export type ApprovalsMainTab = 'requests' | 'email-logs';

export type ApprovalStatusFilter = 'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED';
export type ApprovalTypeFilter =
  | 'ALL'
  | 'DEBT_REMINDER'
  | 'PURCHASE_INVOICE'
  | 'CONTRACT'
  | 'TAX_DECLARATION';

export type EmailSendStatusFilter = 'ALL' | 'SENT' | 'PENDING' | 'FAILED';

export interface ApprovalToastState {
  type: 'success' | 'error';
  message: string;
}

export interface SendApprovalEmailForm {
  recipient: string;
  subject: string;
  content: string;
}
