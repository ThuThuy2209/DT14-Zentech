import {
  AI_REQUEST_TIMEOUT_MS,
  del,
  get,
  patch,
  post,
  type ApiResponse,
} from '../utils/request';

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
  _count?: {
    messages: number;
  };
}

export interface ConnectEmailAccountPayload {
  emailAddress?: string;
  provider?: EmailProviderType;
  password?: string;
  imapHost?: string;
  imapPort?: number;
  imapSecure?: boolean;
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

export interface EmailAttachmentItem {
  id: number;
  emailId: number;
  fileName: string;
  filePath: string;
  fileType?: string | null;
  fileSize?: number | null;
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
  emailAccount?: {
    id: number;
    emailAddress: string;
    provider: string;
    connectionStatus: string;
    lastSyncAt: string | null;
  };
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
  }[];
}

export interface SyncEmailResult {
  accountId: number;
  emailAddress: string;
  scannedCount: number;
  newlySyncedCount: number;
  skippedExistingCount: number;
  lastSyncAt: string;
}

export interface FilterEmailMessagesParams {
  emailAccountId?: number;
  category?: EmailCategoryType;
  search?: string;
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
  if (params.search?.trim()) search.set('search', params.search.trim());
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
  return post<ConnectEmailAccountResult>(
    '/emails/accounts',
    payload,
    AI_REQUEST_TIMEOUT_MS
  );
}

export async function testEmailConnection(
  accountId: number
): Promise<ApiResponse<ConnectEmailAccountResult>> {
  return post<ConnectEmailAccountResult>(
    `/emails/accounts/${accountId}/test-connection`,
    undefined,
    AI_REQUEST_TIMEOUT_MS
  );
}

export async function syncEmailAccount(
  accountId: number,
  payload?: { mailbox?: string; limit?: number; sinceDate?: string }
): Promise<ApiResponse<SyncEmailResult>> {
  return post<SyncEmailResult>(
    `/emails/accounts/${accountId}/sync`,
    payload || {},
    AI_REQUEST_TIMEOUT_MS
  );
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
  return get<EmailMessagesListResponse>(
    `/emails/messages${buildMessagesQuery(params)}`
  );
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
    invoice: { id: number; invoiceNumber?: string | null };
  }>
> {
  return post(
    `/emails/attachments/${attachmentId}/import-invoice`,
    undefined,
    AI_REQUEST_TIMEOUT_MS
  );
}
