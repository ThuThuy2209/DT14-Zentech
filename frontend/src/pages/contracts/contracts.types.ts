// src/pages/contracts/contracts.types.ts
import type { PaymentScheduleConfig } from '../../utils/paymentSchedule';

export type ContractsViewMode = 'contracts' | 'templates';

export interface ContractCreateFormState {
  customerId: string;
  templateVersionId: string;
  contractName: string;
  contractCode: string;
  contractValue: string;
  startDate: string;
  endDate: string;
  contractContent: string;
  paymentSchedule: PaymentScheduleConfig;
}

export interface ContractEditFormState {
  contractName: string;
  contractValue: string;
  startDate: string;
  endDate: string;
  contractContent: string;
  paymentSchedule: PaymentScheduleConfig;
}

export interface ContractTemplateFormState {
  templateName: string;
  description: string;
  content: string;
}

export interface ContractSignerFormState {
  signerName: string;
  signerEmail: string;
  signerRole: string;
  signingOrder: string;
}

export const CONTRACT_STATUS_META: Record<
  string,
  { label: string; className: string }
> = {
  DRAFT: { label: 'Bản nháp', className: 'ctr-badge ctr-badge--slate' },
  PENDING_SIGN: { label: 'Chờ ký', className: 'ctr-badge ctr-badge--amber' },
  SIGNING: { label: 'Đang ký', className: 'ctr-badge ctr-badge--blue' },
  SIGNED: { label: 'Đã ký', className: 'ctr-badge ctr-badge--green' },
  REJECTED: { label: 'Từ chối', className: 'ctr-badge ctr-badge--rose' },
  EXPIRED: { label: 'Hết hạn', className: 'ctr-badge ctr-badge--slate' },
  TERMINATED: { label: 'Đã chấm dứt', className: 'ctr-badge ctr-badge--rose' },
};

export const SIGNER_STATUS_META: Record<
  string,
  { label: string; className: string }
> = {
  PENDING: { label: 'Chờ ký', className: 'ctr-badge ctr-badge--amber' },
  SIGNED: { label: 'Đã ký', className: 'ctr-badge ctr-badge--green' },
  REJECTED: { label: 'Từ chối', className: 'ctr-badge ctr-badge--rose' },
};
