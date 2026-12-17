import React from 'react';
import {
  ArrowLeft,
  Inbox,
  Mail,
  Paperclip,
  RefreshCw,
  RotateCcw,
  Search,
} from 'lucide-react';
import type {
  EmailAccountItem,
  EmailCategoryType,
  EmailMessageDetail,
  EmailMessageItem,
} from '../../../services/emailService';
import type {
  EmailAccountFormState,
  EmailAttachmentFilter,
  EmailCategoryFilter,
  EmailFiltersState,
  EmailSyncFormState,
  EmailSyncStatusFilter,
} from '../../../pages/emails/emails.types';
import { formatVnDateTime } from '../../../utils/dateVn';
import { Button, Skeleton, SkeletonCardList } from '../../common';
import { EmailAccountsSection } from './EmailAccountsSection';
import { EmailDetailPanel } from './EmailDetailPanel';
import { EmailModals } from './EmailModals';
import './EmailsContent.css';

interface EmailsContentProps {
  onBackToDashboard?: () => void;
  onNavigate?: (tab: string) => void;
  accounts: EmailAccountItem[];
  isLoadingAccounts: boolean;
  messages: EmailMessageItem[];
  totalMessages: number;
  page: number;
  totalPages: number;
  isLoadingMessages: boolean;
  filters: EmailFiltersState;
  onChangeFilters: (next: EmailFiltersState) => void;
  onResetFilters: () => void;
  onChangePage: (page: number) => void;
  onRefreshAll: () => void;

  selectedMessageId: number | null;
  detailMessage: EmailMessageDetail | null;
  isLoadingDetail: boolean;
  onSelectMessage: (msg: EmailMessageItem) => void;

  testingAccountId: number | null;
  syncingAccountId: number | null;
  disconnectingAccountId: number | null;
  deletingAccountId: number | null;
  onOpenConnectNew: () => void;
  onOpenEditAccount: (acc: EmailAccountItem) => void;
  onTestConnection: (acc: EmailAccountItem) => void;
  onOpenSyncModal: (acc: EmailAccountItem) => void;
  onDisconnectAccount: (acc: EmailAccountItem) => void;
  onDeleteAccount: (acc: EmailAccountItem) => void;

  updatingCategoryId: number | null;
  downloadingAttachmentId: number | null;
  savingDocAttachmentId: number | null;
  importingInvoiceAttachmentId: number | null;
  onChangeCategory: (messageId: number, category: EmailCategoryType) => void;
  onDownloadAttachment: (attachmentId: number, fileName: string) => void;
  onSaveAttachmentAsDocument: (attachmentId: number) => void;
  onImportAttachmentAsInvoice: (attachmentId: number) => void;

  modalProps: {
    isAccountModalOpen: boolean;
    editingAccount: EmailAccountItem | null;
    accountForm: EmailAccountFormState;
    isSavingAccount: boolean;
    onCloseAccountModal: () => void;
    onChangeAccountForm: (next: EmailAccountFormState) => void;
    onSubmitAccount: (e: React.FormEvent) => void;
    syncTargetAccount: EmailAccountItem | null;
    syncForm: EmailSyncFormState;
    isSyncing: boolean;
    onCloseSyncModal: () => void;
    onChangeSyncForm: (next: EmailSyncFormState) => void;
    onSubmitSync: (e: React.FormEvent) => void;
  };
}

const CATEGORY_TABS: { key: EmailCategoryFilter; label: string }[] = [
  { key: 'ALL', label: 'Tất cả' },
  { key: 'INVOICE', label: 'Hóa đơn' },
  { key: 'CUSTOMER', label: 'Khách hàng' },
  { key: 'CONTRACT', label: 'Hợp đồng' },
  { key: 'OTHER', label: 'Khác' },
];

const CATEGORY_META: Record<string, { label: string; cls: string }> = {
  INVOICE: { label: 'Hóa đơn', cls: 'eml-badge eml-badge--green' },
  CUSTOMER: { label: 'Khách hàng', cls: 'eml-badge eml-badge--blue' },
  CONTRACT: { label: 'Hợp đồng', cls: 'eml-badge eml-badge--amber' },
  OTHER: { label: 'Khác', cls: 'eml-badge eml-badge--slate' },
};

export const EmailsContent: React.FC<EmailsContentProps> = ({
  onBackToDashboard,
  onNavigate,
  accounts,
  isLoadingAccounts,
  messages,
  totalMessages,
  page,
  totalPages,
  isLoadingMessages,
  filters,
  onChangeFilters,
  onResetFilters,
  onChangePage,
  onRefreshAll,
  selectedMessageId,
  detailMessage,
  isLoadingDetail,
  onSelectMessage,
  testingAccountId,
  syncingAccountId,
  disconnectingAccountId,
  deletingAccountId,
  onOpenConnectNew,
  onOpenEditAccount,
  onTestConnection,
  onOpenSyncModal,
  onDisconnectAccount,
  onDeleteAccount,
  updatingCategoryId,
  downloadingAttachmentId,
  savingDocAttachmentId,
  importingInvoiceAttachmentId,
  onChangeCategory,
  onDownloadAttachment,
  onSaveAttachmentAsDocument,
  onImportAttachmentAsInvoice,
  modalProps,
}) => {
  const connectedCount = accounts.filter(
    (a) => a.connectionStatus === 'CONNECTED'
  ).length;
  const withAttachmentsCount = messages.filter(
    (m) => (m.attachments?.length ?? 0) > 0
  ).length;
  const invoiceEmailsCount = messages.filter(
    (m) => m.category === 'INVOICE'
  ).length;

  return (
    <div className="eml-page">
      <div className="eml-header">
        <div>
          <div className="eml-breadcrumb">
            KẾ TOÁN / <span className="text-slate-800">Hộp thư Email (IMAP)</span>
          </div>
          <h1 className="eml-title">Hộp thư Email Doanh nghiệp</h1>
          <p className="eml-subtitle">
            Đồng bộ thư đến qua IMAP, phân loại hóa đơn/hợp đồng và đẩy chứng từ sang OCR tự động
          </p>
        </div>

        <div className="eml-header-actions">
          {onBackToDashboard && (
            <Button variant="secondary" onClick={onBackToDashboard}>
              <ArrowLeft className="w-4 h-4" />
              <span>Về Tổng quan</span>
            </Button>
          )}
          <Button
            variant="primary"
            onClick={onRefreshAll}
            isLoading={isLoadingAccounts || isLoadingMessages}
          >
            {!(isLoadingAccounts || isLoadingMessages) && <RefreshCw className="w-3.5 h-3.5" />}
            <span>Làm mới dữ liệu</span>
          </Button>
        </div>
      </div>

      <div className="eml-kpi-grid">
        <div className="eml-kpi-card eml-kpi-card--green">
          <div className="eml-kpi-label">Hộp thư đang kết nối</div>
          <div className="eml-kpi-value">
            {isLoadingAccounts && accounts.length === 0 ? (
              <Skeleton width="60%" height={24} />
            ) : (
              `${connectedCount} / ${accounts.length} tài khoản`
            )}
          </div>
        </div>

        <div className="eml-kpi-card eml-kpi-card--blue">
          <div className="eml-kpi-label">Tổng email đã đồng bộ</div>
          <div className="eml-kpi-value">
            {isLoadingMessages && messages.length === 0 ? (
              <Skeleton width="60%" height={24} />
            ) : (
              `${totalMessages} email`
            )}
          </div>
        </div>

        <div className="eml-kpi-card eml-kpi-card--amber">
          <div className="eml-kpi-label">Hóa đơn / Có tệp đính kèm (trang này)</div>
          <div className="eml-kpi-value">
            {isLoadingMessages && messages.length === 0 ? (
              <Skeleton width="60%" height={24} />
            ) : (
              `${invoiceEmailsCount} hóa đơn • ${withAttachmentsCount} đính kèm`
            )}
          </div>
        </div>
      </div>

      <EmailAccountsSection
        accounts={accounts}
        isLoading={isLoadingAccounts}
        testingAccountId={testingAccountId}
        syncingAccountId={syncingAccountId}
        disconnectingAccountId={disconnectingAccountId}
        deletingAccountId={deletingAccountId}
        onOpenConnectNew={onOpenConnectNew}
        onOpenEditAccount={onOpenEditAccount}
        onTestConnection={onTestConnection}
        onOpenSyncModal={onOpenSyncModal}
        onDisconnect={onDisconnectAccount}
        onDelete={onDeleteAccount}
      />

      <section className="eml-panel">
        <div className="eml-toolbar">
          <div className="eml-category-tabs">
            {CATEGORY_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => onChangeFilters({ ...filters, category: tab.key })}
                className={`eml-cat-tab ${
                  filters.category === tab.key ? 'eml-cat-tab--active' : ''
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="eml-filter-row">
            <div className="eml-search-wrap">
              <Search className="w-4 h-4 text-slate-400 eml-search-icon" />
              <input
                type="text"
                value={filters.search}
                onChange={(e) =>
                  onChangeFilters({ ...filters, search: e.target.value })
                }
                placeholder="Tìm theo người gửi, tiêu đề, nội dung..."
                className="eml-search-input"
              />
            </div>

            <select
              value={filters.emailAccountId}
              onChange={(e) =>
                onChangeFilters({ ...filters, emailAccountId: e.target.value })
              }
              className="eml-filter-select"
              aria-label="Lọc theo tài khoản email"
            >
              <option value="">Tất cả hộp thư</option>
              {accounts.map((acc) => (
                <option key={acc.id} value={String(acc.id)}>
                  {acc.emailAddress}
                </option>
              ))}
            </select>

            <select
              value={filters.hasAttachments}
              onChange={(e) =>
                onChangeFilters({
                  ...filters,
                  hasAttachments: e.target.value as EmailAttachmentFilter,
                })
              }
              className="eml-filter-select"
              aria-label="Lọc theo tệp đính kèm"
            >
              <option value="ALL">Đính kèm: Tất cả</option>
              <option value="WITH">Chỉ thư có đính kèm</option>
              <option value="WITHOUT">Thư không có đính kèm</option>
            </select>

            <select
              value={filters.syncStatus}
              onChange={(e) =>
                onChangeFilters({
                  ...filters,
                  syncStatus: e.target.value as EmailSyncStatusFilter,
                })
              }
              className="eml-filter-select"
              aria-label="Lọc theo trạng thái xử lý"
            >
              <option value="ALL">Trạng thái: Tất cả</option>
              <option value="SYNCED">Đã đồng bộ</option>
              <option value="PROCESSED">Đã chuyển OCR</option>
              <option value="FAILED">Lỗi xử lý</option>
            </select>

            <input
              type="date"
              value={filters.fromDate}
              onChange={(e) =>
                onChangeFilters({ ...filters, fromDate: e.target.value })
              }
              className="eml-filter-date"
              title="Từ ngày nhận"
            />
            <input
              type="date"
              value={filters.toDate}
              onChange={(e) =>
                onChangeFilters({ ...filters, toDate: e.target.value })
              }
              className="eml-filter-date"
              title="Đến ngày nhận"
            />

            <button
              type="button"
              onClick={onResetFilters}
              className="eml-action-btn"
              title="Đặt lại bộ lọc"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Đặt lại</span>
            </button>
          </div>
        </div>

        <div className="eml-workspace">
          <div className="eml-list-panel">
            {isLoadingMessages && messages.length === 0 ? (
              <div className="p-4">
                <SkeletonCardList count={4} cols={1} />
              </div>
            ) : messages.length === 0 ? (
              <div className="eml-list-empty">
                <Inbox className="w-8 h-8 text-slate-300" />
                <div className="font-semibold text-slate-700 text-sm">
                  Chưa có email phù hợp bộ lọc
                </div>
                <p className="text-xs text-slate-500 text-center max-w-xs">
                  Hãy kết nối và bấm “Đồng bộ IMAP” ở hộp thư phía trên hoặc thay đổi điều kiện tìm kiếm.
                </p>
              </div>
            ) : (
              <div className="eml-message-list">
                {messages.map((msg) => {
                  const catMeta = CATEGORY_META[msg.category] ?? CATEGORY_META.OTHER;
                  const attCount = msg.attachments?.length ?? 0;
                  const isActive = selectedMessageId === msg.id;

                  return (
                    <button
                      key={msg.id}
                      type="button"
                      onClick={() => onSelectMessage(msg)}
                      className={`eml-message-item ${
                        isActive ? 'eml-message-item--active' : ''
                      }`}
                    >
                      <div className="eml-msg-top">
                        <span className="eml-msg-sender" title={msg.sender}>
                          <Mail className="w-3.5 h-3.5 text-[#145a32] shrink-0" />
                          <span className="truncate">{msg.sender}</span>
                        </span>
                        <span className="eml-msg-time">
                          {formatVnDateTime(msg.receivedAt)}
                        </span>
                      </div>

                      <div className="eml-msg-subject">
                        {msg.subject || '(Không có tiêu đề)'}
                      </div>

                      <div className="eml-msg-snippet">
                        {(msg.body || '').replace(/\s+/g, ' ').trim() ||
                          'Không có nội dung xem trước'}
                      </div>

                      <div className="eml-msg-bottom">
                        <span className={catMeta.cls}>{catMeta.label}</span>
                        <div className="eml-msg-flags">
                          {attCount > 0 && (
                            <span className="eml-att-pill">
                              <Paperclip className="w-3 h-3" />
                              <span>{attCount} tệp</span>
                            </span>
                          )}
                          {(msg._count?.purchaseInvoices ?? 0) > 0 && (
                            <span className="eml-badge eml-badge--green">Đã tạo HĐ</span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="eml-pagination">
              <span>
                Trang {page} / {totalPages} • Tổng {totalMessages} email
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1 || isLoadingMessages}
                  onClick={() => onChangePage(page - 1)}
                  className="eml-page-btn"
                >
                  Trang trước
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages || isLoadingMessages}
                  onClick={() => onChangePage(page + 1)}
                  className="eml-page-btn"
                >
                  Trang sau
                </button>
              </div>
            </div>
          </div>

          <EmailDetailPanel
            message={detailMessage}
            isLoading={isLoadingDetail}
            updatingCategoryId={updatingCategoryId}
            downloadingAttachmentId={downloadingAttachmentId}
            savingDocAttachmentId={savingDocAttachmentId}
            importingInvoiceAttachmentId={importingInvoiceAttachmentId}
            onChangeCategory={onChangeCategory}
            onDownloadAttachment={onDownloadAttachment}
            onSaveAttachmentAsDocument={onSaveAttachmentAsDocument}
            onImportAttachmentAsInvoice={onImportAttachmentAsInvoice}
            onNavigate={onNavigate}
          />
        </div>
      </section>

      <EmailModals {...modalProps} />
    </div>
  );
};
