// src/pages/invoices/invoices.types.ts
export type InvoiceViewMode = 'purchase' | 'sales';
export type InvoiceTabKey = 'ALL' | 'NEEDS_REVIEW' | 'VALID' | 'REJECTED';
export type PurchaseDisplayMode = 'list' | 'split';

export type BatchOcrItemStatus = 'PENDING' | 'PROCESSING' | 'DONE' | 'ERROR' | 'STOPPED';

export interface BatchOcrItem {
  key: string;
  fileName: string;
  fileSize?: number | null;
  status: BatchOcrItemStatus;
  errorMessage?: string;
}

export interface BatchOcrState {
  source: 'upload' | 'email';
  isRunning: boolean;
  isStopped: boolean;
  currentIndex: number;
  items: BatchOcrItem[];
}

export interface PendingEmailAttachment {
  id: number;
  emailId: number;
  fileName: string;
  fileSize?: number | null;
}

export interface SalesInvoiceFormState {
  customerId: string;
  contractId: string;
  invoiceNumber: string;
  invoiceDate: string;
  dueDate: string;
  subtotal: string;
  taxRate: string;
}

export interface OfficialInvoiceData {
  itemName: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  sellerAddress: string;
  bankAccount: string;
}

export interface InvoiceTabCounts {
  all: number;
  needsReview: number;
  valid: number;
  rejected: number;
}

export interface InvoiceApiNotice {
  type: 'success' | 'error';
  message: string;
}
