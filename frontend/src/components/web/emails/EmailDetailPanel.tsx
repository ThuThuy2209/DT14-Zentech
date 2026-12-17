import React from 'react';
import {
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  FolderPlus,
  Loader2,
  MailOpen,
  Paperclip,
  Tag,
} from 'lucide-react';
import type {
  EmailCategoryType,
  EmailMessageDetail,
} from '../../../services/emailService';
import { formatVnDateTime } from '../../../utils/dateVn';
import { formatFileSize, formatVND } from '../../../utils/format';
import { SkeletonCardList } from '../../common';

interface EmailDetailPanelProps {
  message: EmailMessageDetail | null;
  isLoading: boolean;
  updatingCategoryId: number | null;
  downloadingAttachmentId: number | null;
  savingDocAttachmentId: number | null;
  importingInvoiceAttachmentId: number | null;
  onChangeCategory: (messageId: number, category: EmailCategoryType) => void;
  onDownloadAttachment: (attachmentId: number, fileName: string) => void;
  onSaveAttachmentAsDocument: (attachmentId: number) => void;
  onImportAttachmentAsInvoice: (attachmentId: number) => void;
  onNavigate?: (tab: string) => void;
}

const OCR_EXTENSIONS = new Set(['.pdf', '.png', '.jpg', '.jpeg']);

const isInvoiceOcrSupported = (fileName: string): boolean => {
  const idx = fileName.lastIndexOf('.');
  if (idx < 0) return false;
  return OCR_EXTENSIONS.has(fileName.slice(idx).toLowerCase());
};

const SYNC_STATUS_META: Record<string, { label: string; cls: string }> = {
  PROCESSED: { label: 'Đã chuyển OCR', cls: 'eml-badge eml-badge--green' },
  FAILED: { label: 'Lỗi xử lý', cls: 'eml-badge eml-badge--rose' },
  SYNCED: { label: 'Đã đồng bộ', cls: 'eml-badge eml-badge--blue' },
};

export const EmailDetailPanel: React.FC<EmailDetailPanelProps> = ({
  message,
  isLoading,
  updatingCategoryId,
  downloadingAttachmentId,
  savingDocAttachmentId,
  importingInvoiceAttachmentId,
  onChangeCategory,
  onDownloadAttachment,
  onSaveAttachmentAsDocument,
  onImportAttachmentAsInvoice,
  onNavigate,
}) => {
  if (isLoading) {
    return (
      <div className="eml-detail-panel">
        <div className="p-4">
          <SkeletonCardList count={2} cols={1} />
        </div>
      </div>
    );
  }

  if (!message) {
    return (
      <div className="eml-detail-panel eml-detail-empty">
        <div className="eml-detail-empty-icon">
          <MailOpen className="w-6 h-6" />
        </div>
        <div className="font-semibold text-slate-700 text-sm">Chọn một email để xem nội dung</div>
        <p className="text-xs text-slate-500 max-w-xs text-center mt-1">
          Xem toàn bộ nội dung thư, thay đổi phân loại nghiệp vụ và xử lý tệp đính kèm hóa đơn hoặc
          tài liệu trực tiếp tại đây.
        </p>
      </div>
    );
  }

  const syncMeta = SYNC_STATUS_META[message.syncStatus] ?? SYNC_STATUS_META.SYNCED;
  const attachments = message.attachments || [];
  const linkedDocs = message.documents || [];
  const linkedInvoices = message.purchaseInvoices || [];

  return (
    <div className="eml-detail-panel">
      <div className="eml-detail-header">
        <div className="eml-detail-title-row">
          <h3 className="eml-detail-subject">{message.subject || '(Không có tiêu đề)'}</h3>
          <span className={syncMeta.cls}>{syncMeta.label}</span>
        </div>

        <div className="eml-detail-meta-grid">
          <div>
            <span className="eml-meta-label">Người gửi:</span>{' '}
            <span className="eml-meta-val">{message.sender}</span>
          </div>
          <div>
            <span className="eml-meta-label">Người nhận:</span>{' '}
            <span className="eml-meta-val">{message.recipient}</span>
          </div>
          <div>
            <span className="eml-meta-label">Thời gian nhận:</span>{' '}
            <span className="eml-meta-val">{formatVnDateTime(message.receivedAt)}</span>
          </div>
          <div>
            <span className="eml-meta-label">Hộp thư nguồn:</span>{' '}
            <span className="eml-meta-val">{message.emailAccount?.emailAddress || '—'}</span>
          </div>
        </div>

        <div className="eml-detail-category-row">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
            <Tag className="w-3.5 h-3.5 text-[#145a32]" />
            <span>Phân loại nghiệp vụ:</span>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={message.category}
              disabled={updatingCategoryId === message.id}
              onChange={(e) =>
                onChangeCategory(message.id, e.target.value as EmailCategoryType)
              }
              className="eml-category-select"
            >
              <option value="INVOICE">Hóa đơn</option>
              <option value="CUSTOMER">Khách hàng</option>
              <option value="CONTRACT">Hợp đồng</option>
              <option value="OTHER">Khác</option>
            </select>
            {updatingCategoryId === message.id && (
              <Loader2 className="w-4 h-4 animate-spin text-[#145a32]" />
            )}
          </div>
        </div>
      </div>

      {(linkedInvoices.length > 0 || linkedDocs.length > 0) && (
        <div className="eml-linked-section">
          {linkedInvoices.map((inv) => (
            <button
              key={`inv-${inv.id}`}
              type="button"
              onClick={() => onNavigate?.('invoices')}
              className="eml-linked-chip eml-linked-chip--green"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>
                HĐ mua #{inv.invoiceNumber || inv.id} •{' '}
                {formatVND(Number(inv.totalAmount) || 0)}
              </span>
              <ExternalLink className="w-3 h-3" />
            </button>
          ))}
          {linkedDocs.map((doc) => (
            <button
              key={`doc-${doc.id}`}
              type="button"
              onClick={() => onNavigate?.('documents')}
              className="eml-linked-chip"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Tài liệu: {doc.documentName}</span>
              <ExternalLink className="w-3 h-3" />
            </button>
          ))}
        </div>
      )}

      <div className="eml-body-wrap">
        <div className="eml-section-label">Nội dung email</div>
        <div className="eml-body-box">
          {message.body?.trim() ? message.body : '(Email không có nội dung văn bản)'}
        </div>
      </div>

      <div className="eml-attachments-wrap">
        <div className="eml-section-label">
          <Paperclip className="w-3.5 h-3.5" />
          <span>Tệp đính kèm ({attachments.length})</span>
        </div>

        {attachments.length === 0 ? (
          <div className="eml-no-att">Email này không có tệp đính kèm.</div>
        ) : (
          <div className="eml-att-list">
            {attachments.map((att) => {
              const canOcr = isInvoiceOcrSupported(att.fileName);
              const isDownloading = downloadingAttachmentId === att.id;
              const isSavingDoc = savingDocAttachmentId === att.id;
              const isImporting = importingInvoiceAttachmentId === att.id;

              return (
                <div key={att.id} className="eml-att-card">
                  <div className="eml-att-info">
                    <div className="eml-att-icon">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="eml-att-name" title={att.fileName}>
                        {att.fileName}
                      </div>
                      <div className="eml-att-meta">
                        {att.fileType || 'Tệp đính kèm'} • {formatFileSize(att.fileSize)}
                      </div>
                    </div>
                  </div>

                  <div className="eml-att-actions">
                    <button
                      type="button"
                      onClick={() => onDownloadAttachment(att.id, att.fileName)}
                      disabled={isDownloading}
                      className="eml-action-btn"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{isDownloading ? 'Đang tải...' : 'Tải về'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onSaveAttachmentAsDocument(att.id)}
                      disabled={isSavingDoc}
                      className="eml-action-btn"
                    >
                      <FolderPlus className="w-3.5 h-3.5" />
                      <span>{isSavingDoc ? 'Đang lưu...' : 'Lưu tài liệu'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onImportAttachmentAsInvoice(att.id)}
                      disabled={!canOcr || isImporting}
                      className="eml-action-btn eml-action-btn--primary"
                      title={
                        canOcr
                          ? 'Đẩy tệp sang quy trình OCR Hóa đơn mua vào'
                          : 'Chỉ hỗ trợ OCR cho PDF, PNG, JPG, JPEG'
                      }
                    >
                      {isImporting ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <FileSpreadsheet className="w-3.5 h-3.5" />
                      )}
                      <span>{isImporting ? 'Đang OCR...' : 'Đẩy OCR Hóa đơn'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
