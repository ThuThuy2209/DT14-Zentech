import type {
  EmailCategoryType,
  EmailProviderType,
  EmailSyncStatusType,
} from '../../services/emailService';

export type EmailsMainTab = 'inbox' | 'sent-logs';
export type EmailCategoryFilter = 'ALL' | EmailCategoryType;
export type EmailSyncStatusFilter = 'ALL' | EmailSyncStatusType;
export type EmailAttachmentFilter = 'ALL' | 'WITH' | 'WITHOUT';
export type EmailSendStatusFilter = 'ALL' | 'SENT' | 'PENDING' | 'FAILED';

export interface EmailFiltersState {
  emailAccountId: string;
  category: EmailCategoryFilter;
  syncStatus: EmailSyncStatusFilter;
  hasAttachments: EmailAttachmentFilter;
  search: string;
  fromDate: string;
  toDate: string;
}

export interface EmailAccountFormState {
  emailAddress: string;
  provider: EmailProviderType;
  password: string;
  imapHost: string;
  imapPort: string;
  imapSecure: boolean;
  smtpHost: string;
  smtpPort: string;
  smtpSecure: boolean;
}

export interface EmailSyncFormState {
  mailbox: string;
  limit: string;
  sinceDate: string;
}
