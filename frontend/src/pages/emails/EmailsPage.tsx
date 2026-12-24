import React, { useCallback, useEffect, useState } from 'react';
import {
  getApprovalEmailLogs,
  type ApprovalEmailLogItem,
} from '../../services/approvalService';
import {
  connectEmailAccount,
  deleteEmailAccount,
  disconnectEmailAccount,
  downloadEmailAttachment,
  getEmailAccounts,
  getEmailMessageDetail,
  getEmailMessages,
  importAttachmentAsInvoice,
  saveAttachmentAsDocument,
  syncEmailAccount,
  testEmailConnection,
  updateEmailMessageCategory,
  type EmailAccountItem,
  type EmailCategoryType,
  type EmailMessageDetail,
  type EmailMessageItem,
  type EmailProviderType,
} from '../../services/emailService';
import { confirmAction, notifyError, notifySuccess } from '../../utils/notify';
import type {
  EmailAccountFormState,
  EmailFiltersState,
  EmailSendStatusFilter,
  EmailsMainTab,
  EmailSyncFormState,
} from './emails.types';
import { EmailsContent } from '../../components/web/emails/EmailsContent';

interface EmailsPageProps {
  onNavigate?: (tab: string) => void;
}

const INITIAL_FILTERS: EmailFiltersState = {
  emailAccountId: '',
  category: 'ALL',
  syncStatus: 'ALL',
  hasAttachments: 'ALL',
  search: '',
  fromDate: '',
  toDate: '',
};

const EMPTY_ACCOUNT_FORM: EmailAccountFormState = {
  emailAddress: '',
  provider: 'GMAIL',
  password: '',
  imapHost: 'imap.gmail.com',
  imapPort: '993',
  imapSecure: true,
  smtpHost: 'smtp.gmail.com',
  smtpPort: '587',
  smtpSecure: false,
};

const INITIAL_SYNC_FORM: EmailSyncFormState = {
  mailbox: 'INBOX',
  limit: '20',
  sinceDate: '',
};

export const EmailsPage: React.FC<EmailsPageProps> = ({ onNavigate }) => {
  const [mainTab, setMainTab] = useState<EmailsMainTab>('inbox');

  const [accounts, setAccounts] = useState<EmailAccountItem[]>([]);
  const [isLoadingAccounts, setIsLoadingAccounts] = useState<boolean>(false);

  const [messages, setMessages] = useState<EmailMessageItem[]>([]);
  const [totalMessages, setTotalMessages] = useState<number>(0);
  const [page, setPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [isLoadingMessages, setIsLoadingMessages] = useState<boolean>(false);
  const [filters, setFilters] = useState<EmailFiltersState>(INITIAL_FILTERS);

  const [selectedMessageId, setSelectedMessageId] = useState<number | null>(null);
  const [detailMessage, setDetailMessage] = useState<EmailMessageDetail | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState<boolean>(false);

  const [isAccountModalOpen, setIsAccountModalOpen] = useState<boolean>(false);
  const [editingAccount, setEditingAccount] = useState<EmailAccountItem | null>(null);
  const [accountForm, setAccountForm] = useState<EmailAccountFormState>(EMPTY_ACCOUNT_FORM);
  const [isSavingAccount, setIsSavingAccount] = useState<boolean>(false);

  const [syncTargetAccount, setSyncTargetAccount] = useState<EmailAccountItem | null>(null);
  const [syncForm, setSyncForm] = useState<EmailSyncFormState>(INITIAL_SYNC_FORM);

  const [testingAccountId, setTestingAccountId] = useState<number | null>(null);
  const [syncingAccountId, setSyncingAccountId] = useState<number | null>(null);
  const [disconnectingAccountId, setDisconnectingAccountId] = useState<number | null>(null);
  const [deletingAccountId, setDeletingAccountId] = useState<number | null>(null);

  const [updatingCategoryId, setUpdatingCategoryId] = useState<number | null>(null);
  const [downloadingAttachmentId, setDownloadingAttachmentId] = useState<number | null>(null);
  const [savingDocAttachmentId, setSavingDocAttachmentId] = useState<number | null>(null);
  const [importingInvoiceAttachmentId, setImportingInvoiceAttachmentId] = useState<number | null>(null);

  // Nhật ký gửi Email (chuyển từ Trung tâm phê duyệt sang)
  const [emailLogs, setEmailLogs] = useState<ApprovalEmailLogItem[]>([]);
  const [totalEmailLogs, setTotalEmailLogs] = useState<number>(0);
  const [emailLogPage, setEmailLogPage] = useState<number>(1);
  const [emailLogTotalPages, setEmailLogTotalPages] = useState<number>(1);
  const [isLoadingLogs, setIsLoadingLogs] = useState<boolean>(false);
  const [logSearch, setLogSearch] = useState<string>('');
  const [sendStatusFilter, setSendStatusFilter] = useState<EmailSendStatusFilter>('ALL');
  const [logFromDate, setLogFromDate] = useState<string>('');
  const [logToDate, setLogToDate] = useState<string>('');
  const [selectedLog, setSelectedLog] = useState<ApprovalEmailLogItem | null>(null);

  const fetchEmailLogs = useCallback(async () => {
    setIsLoadingLogs(true);
    try {
      const res = await getApprovalEmailLogs({
        page: emailLogPage,
        limit: 15,
        sendStatus: sendStatusFilter === 'ALL' ? undefined : sendStatusFilter,
        search: logSearch.trim() || undefined,
        fromDate: logFromDate || undefined,
        toDate: logToDate || undefined,
      });

      if (res.success && res.data) {
        setEmailLogs(res.data.items || []);
        setTotalEmailLogs(res.data.total || 0);
        setEmailLogTotalPages(Math.max(1, res.data.totalPages || 1));
      } else {
        void notifyError(res.message || 'Không thể tải nhật ký gửi email.');
      }
    } catch {
      void notifyError('Không thể kết nối máy chủ khi tải nhật ký gửi email.');
    } finally {
      setIsLoadingLogs(false);
    }
  }, [emailLogPage, sendStatusFilter, logSearch, logFromDate, logToDate]);

  const fetchAccounts = useCallback(async () => {
    setIsLoadingAccounts(true);
    try {
      const res = await getEmailAccounts();
      if (res.success && Array.isArray(res.data)) {
        setAccounts(res.data);
      } else {
        void notifyError(res.message || 'Không thể tải danh sách hộp thư email.');
      }
    } catch {
      void notifyError('Không thể kết nối máy chủ khi tải tài khoản email.');
    } finally {
      setIsLoadingAccounts(false);
    }
  }, []);

  const fetchMessages = useCallback(async () => {
    setIsLoadingMessages(true);
    try {
      const res = await getEmailMessages({
        page,
        limit: 15,
        emailAccountId: filters.emailAccountId
          ? Number(filters.emailAccountId)
          : undefined,
        category: filters.category === 'ALL' ? undefined : filters.category,
        syncStatus: filters.syncStatus === 'ALL' ? undefined : filters.syncStatus,
        hasAttachments:
          filters.hasAttachments === 'ALL'
            ? undefined
            : filters.hasAttachments === 'WITH',
        search: filters.search.trim() || undefined,
        fromDate: filters.fromDate || undefined,
        toDate: filters.toDate || undefined,
      });

      if (res.success && res.data) {
        setMessages(res.data.items || []);
        setTotalMessages(res.data.total || 0);
        setTotalPages(Math.max(1, res.data.totalPages || 1));
      } else {
        void notifyError(res.message || 'Không thể tải danh sách email.');
      }
    } catch {
      void notifyError('Không thể kết nối máy chủ khi tải danh sách email.');
    } finally {
      setIsLoadingMessages(false);
    }
  }, [page, filters]);

  const loadMessageDetail = useCallback(async (messageId: number) => {
    setSelectedMessageId(messageId);
    setIsLoadingDetail(true);
    try {
      const res = await getEmailMessageDetail(messageId);
      if (res.success && res.data) {
        setDetailMessage(res.data);
      } else {
        void notifyError(res.message || 'Không thể tải chi tiết email.');
      }
    } catch {
      void notifyError('Không thể tải nội dung chi tiết email.');
    } finally {
      setIsLoadingDetail(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchAccounts();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchAccounts]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchMessages();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchMessages]);

  useEffect(() => {
    void fetchEmailLogs();
  }, [fetchEmailLogs]);

  const handleOpenConnectNew = () => {
    setEditingAccount(null);
    setAccountForm(EMPTY_ACCOUNT_FORM);
    setIsAccountModalOpen(true);
  };

  const handleOpenEditAccount = (acc: EmailAccountItem) => {
    const provider = (
      acc.provider === 'OUTLOOK' || acc.provider === 'CUSTOM' ? acc.provider : 'GMAIL'
    ) as EmailProviderType;
    setEditingAccount(acc);
    setAccountForm({
      emailAddress: acc.emailAddress,
      provider,
      password: '',
      imapHost:
        provider === 'GMAIL'
          ? 'imap.gmail.com'
          : provider === 'OUTLOOK'
            ? 'outlook.office365.com'
            : acc.imapHost || '',
      imapPort:
        provider === 'CUSTOM' && acc.imapPort != null ? String(acc.imapPort) : '993',
      imapSecure: acc.imapSecure ?? true,
      smtpHost:
        provider === 'GMAIL'
          ? 'smtp.gmail.com'
          : provider === 'OUTLOOK'
            ? 'smtp.office365.com'
            : acc.smtpHost || '',
      smtpPort:
        provider === 'CUSTOM' && acc.smtpPort != null ? String(acc.smtpPort) : '587',
      smtpSecure: acc.smtpSecure ?? false,
    });
    setIsAccountModalOpen(true);
  };

  const handleSubmitAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    const emailAddress = accountForm.emailAddress.trim();
    const password = accountForm.password.trim();

    if (!emailAddress) {
      void notifyError('Vui lòng nhập địa chỉ email doanh nghiệp.');
      return;
    }
    if (!password) {
      void notifyError('Vui lòng nhập mật khẩu ứng dụng (App Password).');
      return;
    }
    if (accountForm.provider === 'CUSTOM' && !accountForm.imapHost.trim()) {
      void notifyError('Vui lòng nhập máy chủ IMAP (Host) cho nhà cung cấp Custom.');
      return;
    }
    if (accountForm.provider === 'CUSTOM' && !accountForm.smtpHost.trim()) {
      void notifyError('Vui lòng nhập máy chủ SMTP (Host) cho nhà cung cấp Custom.');
      return;
    }

    setIsSavingAccount(true);
    try {
      const payload = {
        emailAddress,
        provider: accountForm.provider,
        password,
        imapHost:
          accountForm.provider === 'CUSTOM'
            ? accountForm.imapHost.trim() || undefined
            : undefined,
        imapPort:
          accountForm.provider === 'CUSTOM' && accountForm.imapPort
            ? Number(accountForm.imapPort)
            : undefined,
        imapSecure:
          accountForm.provider === 'CUSTOM' ? accountForm.imapSecure : undefined,
        smtpHost:
          accountForm.provider === 'CUSTOM'
            ? accountForm.smtpHost.trim() || undefined
            : undefined,
        smtpPort:
          accountForm.provider === 'CUSTOM' && accountForm.smtpPort
            ? Number(accountForm.smtpPort)
            : undefined,
        smtpSecure:
          accountForm.provider === 'CUSTOM' ? accountForm.smtpSecure : undefined,
      };

      const res = await connectEmailAccount(payload);
      if (res.success && res.data) {
        if (res.data.connected) {
          void notifySuccess(res.message || 'Kết nối hộp thư thành công!');
        } else {
          void notifyError(
            res.message ||
              'Cấu hình chưa đúng hoặc kết nối thất bại, vui lòng kiểm tra lại.'
          );
        }
        setIsAccountModalOpen(false);
        await fetchAccounts();
      } else {
        void notifyError(res.message || 'Không thể kết nối hộp thư email.');
      }
    } finally {
      setIsSavingAccount(false);
    }
  };

  const handleTestConnection = async (acc: EmailAccountItem) => {
    setTestingAccountId(acc.id);
    try {
      const res = await testEmailConnection(acc.id);
      if (res.success) {
        const stats = res.data?.mailboxStats;
        void notifySuccess(
          stats
            ? `Kết nối ${acc.emailAddress} ổn định (${stats.totalMessages} thư, ${stats.unseenMessages} chưa đọc).`
            : res.message || 'Kiểm tra kết nối thành công!'
        );
      } else {
        void notifyError(res.message || 'Kiểm tra kết nối thất bại.');
      }
      await fetchAccounts();
    } finally {
      setTestingAccountId(null);
    }
  };

  const handleOpenSyncModal = (acc: EmailAccountItem) => {
    setSyncTargetAccount(acc);
    setSyncForm(INITIAL_SYNC_FORM);
  };

  const handleSubmitSync = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!syncTargetAccount) return;

    const targetId = syncTargetAccount.id;
    setSyncingAccountId(targetId);
    try {
      const limitNum = Number(syncForm.limit);
      const res = await syncEmailAccount(targetId, {
        mailbox: syncForm.mailbox.trim() || 'INBOX',
        limit: Number.isFinite(limitNum) && limitNum >= 1 ? Math.min(limitNum, 50) : 20,
        sinceDate: syncForm.sinceDate || undefined,
      });

      if (res.success && res.data) {
        void notifySuccess(
          `Đồng bộ ${res.data.emailAddress}: quét ${res.data.scannedCount} thư, thêm ${res.data.newlySyncedCount} thư mới.`
        );
        setSyncTargetAccount(null);
        await Promise.all([fetchAccounts(), fetchMessages()]);
      } else {
        void notifyError(res.message || 'Đồng bộ hộp thư thất bại.');
      }
    } finally {
      setSyncingAccountId(null);
    }
  };

  const handleDisconnectAccount = async (acc: EmailAccountItem) => {
    const ok = await confirmAction({
      title: 'Ngắt kết nối hộp thư?',
      text: `Xóa mật khẩu ứng dụng đã lưu của ${acc.emailAddress}? Các email đã đồng bộ trước đó vẫn được giữ lại.`,
      confirmText: 'Ngắt kết nối',
      isDanger: true,
    });
    if (!ok) return;

    setDisconnectingAccountId(acc.id);
    try {
      const res = await disconnectEmailAccount(acc.id);
      if (res.success) {
        void notifySuccess(`Đã ngắt kết nối ${acc.emailAddress}.`);
        await fetchAccounts();
      } else {
        void notifyError(res.message || 'Không thể ngắt kết nối hộp thư.');
      }
    } finally {
      setDisconnectingAccountId(null);
    }
  };

  const handleDeleteAccount = async (acc: EmailAccountItem) => {
    const ok = await confirmAction({
      title: 'Xóa tài khoản email?',
      text: `Bạn có chắc muốn xóa cấu hình hộp thư ${acc.emailAddress}?`,
      confirmText: 'Xóa tài khoản',
      isDanger: true,
    });
    if (!ok) return;

    setDeletingAccountId(acc.id);
    try {
      const res = await deleteEmailAccount(acc.id);
      if (res.success) {
        void notifySuccess('Đã xóa tài khoản email!');
        await fetchAccounts();
      } else {
        void notifyError(res.message || 'Không thể xóa tài khoản email.');
      }
    } finally {
      setDeletingAccountId(null);
    }
  };

  const handleChangeCategory = async (messageId: number, category: EmailCategoryType) => {
    setUpdatingCategoryId(messageId);
    try {
      const res = await updateEmailMessageCategory(messageId, category);
      if (res.success) {
        void notifySuccess('Đã cập nhật phân loại email.');
        setMessages((prev) =>
          prev.map((m) => (m.id === messageId ? { ...m, category } : m))
        );
        setDetailMessage((prev) =>
          prev && prev.id === messageId ? { ...prev, category } : prev
        );
      } else {
        void notifyError(res.message || 'Không thể cập nhật phân loại email.');
      }
    } finally {
      setUpdatingCategoryId(null);
    }
  };

  const handleDownloadAttachment = async (attachmentId: number, fileName: string) => {
    setDownloadingAttachmentId(attachmentId);
    try {
      const res = await downloadEmailAttachment(attachmentId, fileName);
      if (!res.success) {
        void notifyError(res.message || 'Không thể tải tệp đính kèm.');
      }
    } finally {
      setDownloadingAttachmentId(null);
    }
  };

  const handleSaveAttachmentAsDocument = async (attachmentId: number) => {
    setSavingDocAttachmentId(attachmentId);
    try {
      const res = await saveAttachmentAsDocument(attachmentId);
      if (res.success) {
        void notifySuccess(
          `Đã lưu "${res.data?.documentName || 'tệp đính kèm'}" vào Kho tài liệu!`
        );
        if (selectedMessageId) {
          await loadMessageDetail(selectedMessageId);
        }
        await fetchMessages();
      } else {
        void notifyError(res.message || 'Không thể lưu tệp vào kho tài liệu.');
      }
    } finally {
      setSavingDocAttachmentId(null);
    }
  };

  const handleImportAttachmentAsInvoice = async (attachmentId: number) => {
    const ok = await confirmAction({
      title: 'Đẩy tệp sang OCR Hóa đơn mua vào?',
      text: 'Hệ thống sẽ sao chép tệp vào mục Hóa đơn, chạy AI bóc tách dữ liệu và đánh dấu email này là Hóa đơn.',
      confirmText: 'Tiếp tục OCR',
    });
    if (!ok) return;

    setImportingInvoiceAttachmentId(attachmentId);
    try {
      const res = await importAttachmentAsInvoice(attachmentId);
      if (res.success) {
        const invNo = res.data?.invoice?.invoiceNumber;
        void notifySuccess(
          invNo
            ? `Đã tạo Hóa đơn mua vào #${invNo} từ tệp đính kèm!`
            : 'Đã tiếp nhận và bóc tách hóa đơn từ email thành công!'
        );
        if (selectedMessageId) {
          await loadMessageDetail(selectedMessageId);
        }
        await fetchMessages();
      } else {
        void notifyError(res.message || 'Không thể bóc tách hóa đơn từ tệp đính kèm.');
      }
    } finally {
      setImportingInvoiceAttachmentId(null);
    }
  };

  const handleFiltersChange = (next: EmailFiltersState) => {
    setFilters(next);
    setPage(1);
  };

  const handleResetFilters = () => {
    setFilters(INITIAL_FILTERS);
    setPage(1);
  };

  return (
    <EmailsContent
      onNavigate={onNavigate}
      mainTab={mainTab}
      onChangeMainTab={setMainTab}
      accounts={accounts}
      isLoadingAccounts={isLoadingAccounts}
      messages={messages}
      totalMessages={totalMessages}
      page={page}
      totalPages={totalPages}
      isLoadingMessages={isLoadingMessages}
      filters={filters}
      onChangeFilters={handleFiltersChange}
      onResetFilters={handleResetFilters}
      onChangePage={setPage}
      onRefreshAll={() => {
        void fetchAccounts();
        void fetchMessages();
        void fetchEmailLogs();
      }}
      selectedMessageId={selectedMessageId}
      detailMessage={detailMessage}
      isLoadingDetail={isLoadingDetail}
      onSelectMessage={(msg) => void loadMessageDetail(msg.id)}
      testingAccountId={testingAccountId}
      syncingAccountId={syncingAccountId}
      disconnectingAccountId={disconnectingAccountId}
      deletingAccountId={deletingAccountId}
      onOpenConnectNew={handleOpenConnectNew}
      onOpenEditAccount={handleOpenEditAccount}
      onTestConnection={(acc) => void handleTestConnection(acc)}
      onOpenSyncModal={handleOpenSyncModal}
      onDisconnectAccount={(acc) => void handleDisconnectAccount(acc)}
      onDeleteAccount={(acc) => void handleDeleteAccount(acc)}
      updatingCategoryId={updatingCategoryId}
      downloadingAttachmentId={downloadingAttachmentId}
      savingDocAttachmentId={savingDocAttachmentId}
      importingInvoiceAttachmentId={importingInvoiceAttachmentId}
      onChangeCategory={(id, cat) => void handleChangeCategory(id, cat)}
      onDownloadAttachment={(id, name) => void handleDownloadAttachment(id, name)}
      onSaveAttachmentAsDocument={(id) => void handleSaveAttachmentAsDocument(id)}
      onImportAttachmentAsInvoice={(id) => void handleImportAttachmentAsInvoice(id)}
      emailLogs={emailLogs}
      totalEmailLogs={totalEmailLogs}
      emailLogPage={emailLogPage}
      emailLogTotalPages={emailLogTotalPages}
      isLoadingLogs={isLoadingLogs}
      logSearch={logSearch}
      onChangeLogSearch={(v) => {
        setLogSearch(v);
        setEmailLogPage(1);
      }}
      sendStatusFilter={sendStatusFilter}
      onChangeSendStatusFilter={(v) => {
        setSendStatusFilter(v);
        setEmailLogPage(1);
      }}
      logFromDate={logFromDate}
      logToDate={logToDate}
      onChangeLogFromDate={(v) => {
        setLogFromDate(v);
        setEmailLogPage(1);
      }}
      onChangeLogToDate={(v) => {
        setLogToDate(v);
        setEmailLogPage(1);
      }}
      onChangeEmailLogPage={setEmailLogPage}
      selectedLog={selectedLog}
      onSelectLog={setSelectedLog}
      onCloseLogDetail={() => setSelectedLog(null)}
      modalProps={{
        isAccountModalOpen,
        editingAccount,
        accountForm,
        isSavingAccount,
        onCloseAccountModal: () => setIsAccountModalOpen(false),
        onChangeAccountForm: setAccountForm,
        onSubmitAccount: (e) => void handleSubmitAccount(e),
        syncTargetAccount,
        syncForm,
        isSyncing: syncingAccountId !== null,
        onCloseSyncModal: () => setSyncTargetAccount(null),
        onChangeSyncForm: setSyncForm,
        onSubmitSync: (e) => void handleSubmitSync(e),
      }}
    />
  );
};
