import { del, downloadBlob, get, patch, post, type ApiResponse } from '../utils/request';

export type EmailProviderType = 'GMAIL' | 'OUTLOOK' | 'CUSTOM';
export type EmailConnectionStatusType = 'CONNECTED' | 'DISCONNECTED' | 'ERROR';
export type EmailCategoryType = 'INVOICE' | 'CUSTOMER' | 'CONTRACT' | 'OTHER';
export type EmailSyncStatusType = 'SYNCED' | 'PROCESSED' | 'FAILED';

export interface EmailAccountItem {
  id: number;
  emailAddress: string;
  provider: EmailProviderType | string;
  connectionStatus: EmailConnectionStatusType | string;
  lastSyncAt: string | null;
  hasCredentials: boolean;
  imapHost?: string | null;
  imapPort?: number | null;
  imapSecure?: boolean | null;
  smtpHost?: string | null;
  smtpPort?: number | null;
  smtpSecure?: boolean | null;
  _count?: {
    messages: number;
  };
}

export interface ConnectEmailAccountPayload {
  emailAddress: string;
  provider?: EmailProviderType;
  password: string;
  imapHost?: string;
  imapPort?: number;
  imapSecure?: boolean;
  smtpHost?: string;
  smtpPort?: number;
  smtpSecure?: boolean;
}

export interface ConnectEmailAccountResult {
  account: EmailAccountItem;
  connected: boolean;
  mailboxStats: {
    totalMessages: number;
    unseenMessages: number;
  } | null;
  errorMessage?: string | null;
}

export interface SyncEmailPayload {
  mailbox?: string;
  limit?: number;
  sinceDate?: string;
}

export interface EmailAttachmentItem {
  id: number;
  emailId: number;
  fileName: string;
  filePath: string;
  fileType?: string | null;
  fileSize?: number | null;
}

export interface EmailMessageAccountRef {
  id: number;
  emailAddress: string;
  provider: string;
  connectionStatus: string;
  lastSyncAt: string | null;
}

export interface EmailMessageItem {
  id: number;
  emailAccountId: number;
  externalMessageId: string;
  sender: string;
  recipient: string;
  subject?: string | null;
  body?: string | null;
  receivedAt: string;
  category: EmailCategoryType | string;
  syncStatus: EmailSyncStatusType | string;
  emailAccount?: EmailMessageAccountRef;
  attachments?: EmailAttachmentItem[];
  _count?: {
    documents: number;
    purchaseInvoices: number;
  };
}

export interface EmailMessageDetail extends EmailMessageItem {
  documents?: {
    id: number;
    documentName: string;
    documentType?: string | null;
    filePath: string;
    uploadedAt: string;
  }[];
  purchaseInvoices?: {
    id: number;
    invoiceNumber?: string | null;
    supplierName?: string | null;
    totalAmount?: number | string | null;
    duplicateStatus?: string | null;
    buyerTaxStatus?: string | null;
    paymentStatus?: string | null;
  }[];
}

export interface SyncEmailResult {
  accountId: number;
  emailAddress: string;
  scannedCount: number;
  newlySyncedCount: number;
  skippedExistingCount: number;
  lastSyncAt: string;
  items: EmailMessageItem[];
}

export interface FilterEmailMessagesParams {
  emailAccountId?: number;
  category?: EmailCategoryType;
  syncStatus?: EmailSyncStatusType;
  hasAttachments?: boolean;
  search?: string;
  fromDate?: string;
  toDate?: string;
  page?: number;
  limit?: number;
}

export interface EmailMessagesListResponse {
  items: EmailMessageItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

function buildMessagesQuery(params?: FilterEmailMessagesParams): string {
  if (!params) return '';
  const search = new URLSearchParams();
  if (params.emailAccountId !== undefined) {
    search.set('emailAccountId', String(params.emailAccountId));
  }
  if (params.category) search.set('category', params.category);
  if (params.syncStatus) search.set('syncStatus', params.syncStatus);
  if (params.hasAttachments !== undefined) {
    search.set('hasAttachments', String(params.hasAttachments));
  }
  if (params.search?.trim()) search.set('search', params.search.trim());
  if (params.fromDate) search.set('fromDate', params.fromDate);
  if (params.toDate) search.set('toDate', params.toDate);
  if (params.page !== undefined) search.set('page', String(params.page));
  if (params.limit !== undefined) search.set('limit', String(params.limit));
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

export async function getEmailAccounts(): Promise<ApiResponse<EmailAccountItem[]>> {
  return get<EmailAccountItem[]>('/emails/accounts');
}

export async function connectEmailAccount(
  payload: ConnectEmailAccountPayload
): Promise<ApiResponse<ConnectEmailAccountResult>> {
  return post<ConnectEmailAccountResult>('/emails/accounts', payload);
}

export async function testEmailConnection(
  accountId: number
): Promise<ApiResponse<ConnectEmailAccountResult>> {
  return post<ConnectEmailAccountResult>(`/emails/accounts/${accountId}/test-connection`);
}

export async function syncEmailAccount(
  accountId: number,
  payload?: SyncEmailPayload
): Promise<ApiResponse<SyncEmailResult>> {
  return post<SyncEmailResult>(`/emails/accounts/${accountId}/sync`, payload || {});
}

export async function disconnectEmailAccount(
  accountId: number
): Promise<ApiResponse<EmailAccountItem>> {
  return post<EmailAccountItem>(`/emails/accounts/${accountId}/disconnect`);
}

export async function deleteEmailAccount(
  accountId: number
): Promise<ApiResponse<{ deletedId: number }>> {
  return del<{ deletedId: number }>(`/emails/accounts/${accountId}`);
}

export async function getEmailMessages(
  params?: FilterEmailMessagesParams
): Promise<ApiResponse<EmailMessagesListResponse>> {
  return get<EmailMessagesListResponse>(`/emails/messages${buildMessagesQuery(params)}`);
}

export async function getEmailMessageDetail(
  id: number
): Promise<ApiResponse<EmailMessageDetail>> {
  return get<EmailMessageDetail>(`/emails/messages/${id}`);
}

export async function updateEmailMessageCategory(
  id: number,
  category: EmailCategoryType
): Promise<ApiResponse<EmailMessageItem>> {
  return patch<EmailMessageItem>(`/emails/messages/${id}/category`, { category });
}

export async function downloadEmailAttachment(
  attachmentId: number,
  fileName: string
): Promise<ApiResponse<{ filename: string }>> {
  return downloadBlob(`/emails/attachments/${attachmentId}/download`, fileName);
}

export async function saveAttachmentAsDocument(
  attachmentId: number
): Promise<ApiResponse<{ id: number; documentName: string }>> {
  return post<{ id: number; documentName: string }>(
    `/emails/attachments/${attachmentId}/save-document`
  );
}

export async function importAttachmentAsInvoice(
  attachmentId: number
): Promise<
  ApiResponse<{
    invoice: { id: number; invoiceNumber?: string | null; totalAmount?: number | string };
    document: { id: number; documentName?: string };
  }>
> {
  return post(`/emails/attachments/${attachmentId}/import-invoice`);
}

export interface PendingEmailInvoiceAttachment {
  id: number;
  emailId: number;
  fileName: string;
  fileType: string | null;
  fileSize: number | null;
  subject: string | null;
  sender: string;
  receivedAt: string;
}

export async function getPendingInvoiceAttachments(): Promise<
  ApiResponse<{ count: number; items: PendingEmailInvoiceAttachment[] }>
> {
  return get<{ count: number; items: PendingEmailInvoiceAttachment[] }>(
    '/emails/pending-invoice-attachments'
  );
}

export async function importPendingInvoiceAttachments(limit = 10): Promise<
  ApiResponse<{
    totalPendingBefore: number;
    processedCount: number;
    failedCount: number;
    remainingCount: number;
    items: Array<{
      attachmentId: number;
      fileName: string;
      invoiceId: number;
      invoiceNumber?: string | null;
    }>;
    errors: Array<{
      attachmentId: number;
      fileName: string;
      message: string;
    }>;
  }>
> {
  return post('/emails/import-pending-invoices', { limit });
}
