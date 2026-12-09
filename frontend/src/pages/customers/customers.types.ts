// src/pages/customers/customers.types.ts
export type CustomersMainMode = 'customers' | 'contracts';
export type CustomerStatusFilter = 'ALL' | 'ACTIVE' | 'INACTIVE';

export interface CustomerApiNotice {
  type: 'success' | 'error';
  message: string;
}

export interface ContractItem {
  id: string;
  code: string;
  customerName: string;
  taxId: string;
  representative: string;
  phone: string;
  email: string;
  service: string;
  value: number;
  paid: number;
  debt: number;
  status: 'cho_duyet' | 'dang_thuc_hien' | 'hoan_tat' | 'cho_nghiem_thu';
  statusText: string;
  createdAt: string;
  milestone: {
    name: string;
    percent: number;
    subtext: string;
  };
  aiInsight?: string;
  attachment?: string;
}

import type { AcceptanceResultType } from '../../constants/status.constant';

export interface ContractEditForm {
  customerName: string;
  taxId: string;
  representative: string;
  phone: string;
  email: string;
  service: string;
}

export interface AcceptanceFormState {
  acceptanceCode: string;
  acceptanceDate: string;
  content: string;
  result: AcceptanceResultType;
  issues: string;
  evidenceFile: File | null;
}
