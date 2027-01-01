// src/components/web/documents/DocumentsContent.tsx
import React from 'react';
import { FileText, Upload } from 'lucide-react';
import { Button, Modal, PageShell, SkeletonTableRows } from '../../common';
import type { DocumentItem, DocumentSummaryCounts } from '../../../services/documentService';
import type {
  DocumentTypeFilter,
  DocumentUploadForm,
} from '../../../pages/documents/documents.types';
import { formatVnDate } from '../../../utils/dateVn';
import { formatFileSize } from '../../../utils/format';
import './DocumentsContent.css';

interface DocumentsContentProps {
  onNavigate?: (tab: string) => void;
  documents: DocumentItem[];
  summary?: DocumentSummaryCounts | null;
  isLoading: boolean;
  search: string;
  onChangeSearch: (value: string) => void;
  documentTypeFilter: DocumentTypeFilter;
  onChangeDocumentTypeFilter: (value: DocumentTypeFilter) => void;
  page: number;
  total: number;
  totalPages: number;
  onChangePage: (page: number) => void;
  onRefresh?: () => void;
  isUploadOpen: boolean;
  uploadForm: DocumentUploadForm;
  isUploading: boolean;
  onOpenUpload: () => void;
  onCloseUpload: () => void;
  onSelectUploadFile: (file: File | null) => void;
  onChangeUploadForm: (form: DocumentUploadForm) => void;
  onSubmitUpload: (e: React.FormEvent) => void;
  downloadingId: number | null;
  onDownload: (doc: DocumentItem) => void;
  onDelete: (doc: DocumentItem) => void;
}

const DOC_TYPE_OPTIONS: { key: DocumentTypeFilter; label: string }[] = [
  { key: 'ALL', label: 'Tất cả' },
  { key: 'CONTRACT', label: 'Hợp đồng' },
  { key: 'INVOICE', label: 'Hóa đơn' },
  { key: 'ACCEPTANCE', label: 'Nghiệm thu' },
  { key: 'TAX', label: 'Thuế & Pháp lý' },
  { key: 'OTHER', label: 'Khác' },
];

const getDocumentTypeMeta = (type?: string | null) => {
  switch ((type || '').trim().toUpperCase()) {
    case 'CONTRACT':
      return { label: 'Hợp đồng', badgeClass: 'doc-badge doc-badge--blue' };
    case 'INVOICE':
      return { label: 'Hóa đơn', badgeClass: 'doc-badge doc-badge--emerald' };
    case 'PURCHASE_INVOICE':
      return { label: 'Hóa đơn mua vào', badgeClass: 'doc-badge doc-badge--emerald' };
    case 'ACCEPTANCE':
    case 'ACCEPTANCE_EVIDENCE':
      return { label: 'Nghiệm thu', badgeClass: 'doc-badge doc-badge--purple' };
    case 'TAX':
      return { label: 'Hồ sơ thuế', badgeClass: 'doc-badge doc-badge--amber' };
    case 'LEGAL':
    case 'LEGAL_EVIDENCE':
      return { label: 'Chứng từ pháp lý', badgeClass: 'doc-badge doc-badge--amber' };
    case 'EMAIL_ATTACHMENT':
      return { label: 'Đính kèm email', badgeClass: 'doc-badge' };
    case 'OTHER':
    case '':
      return { label: 'Khác', badgeClass: 'doc-badge' };
    default:
      return { label: type || 'Khác', badgeClass: 'doc-badge' };
  }
};

const FILE_MIME_LABELS: Record<string, string> = {
  'application/pdf': 'PDF',
  'image/png': 'PNG',
  'image/jpeg': 'JPG',
  'image/jpg': 'JPG',
  'image/webp': 'WEBP',
  'application/msword': 'DOC',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'DOCX',
  'application/vnd.ms-excel': 'XLS',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'XLSX',
  'text/csv': 'CSV',
  'text/plain': 'TXT',
};

const formatFileTypeLabel = (fileType?: string | null, documentName?: string | null): string => {
  const rawMime = (fileType || '').trim().toLowerCase();
  if (FILE_MIME_LABELS[rawMime]) return FILE_MIME_LABELS[rawMime];

  const extMatch = (documentName || '').trim().match(/\.([a-z0-9]{2,6})$/i);
  if (extMatch) return extMatch[1].toUpperCase();

  if (rawMime.includes('/')) {
    const sub = rawMime.split('/')[1] || '';
    if (sub && sub.length <= 8) return sub.toUpperCase();
  }
  return fileType || '—';
};

export const DocumentsContent: React.FC<DocumentsContentProps> = ({
  documents,
  summary = null,
  isLoading,
  search,
  onChangeSearch,
  documentTypeFilter,
  onChangeDocumentTypeFilter,
  page,
  total,
  totalPages,
  onChangePage,
  isUploadOpen,
  uploadForm,
  isUploading,
  onOpenUpload,
  onCloseUpload,
  onSelectUploadFile,
  onChangeUploadForm,
  onSubmitUpload,
  downloadingId,
  onDownload,
  onDelete,
}) => {
  const fallbackContractCount = documents.filter(
    (d) => (d.documentType || '').toUpperCase() === 'CONTRACT'
  ).length;
  const fallbackInvoiceTaxCount = documents.filter((d) => {
    const t = (d.documentType || '').toUpperCase();
    return (
      t === 'INVOICE' ||
      t === 'PURCHASE_INVOICE' ||
      t === 'TAX' ||
      t === 'LEGAL_EVIDENCE' ||
      t === 'LEGAL'
    );
  }).length;
  const totalDocsCount = summary ? summary.totalAll : total;
  const contractCount = summary ? summary.contractCount : fallbackContractCount;
  const invoiceTaxCount = summary
    ? summary.invoiceCount + summary.taxLegalCount
    : fallbackInvoiceTaxCount;

  return (
    <>
      <PageShell
        groupLabel="KẾ TOÁN"
        title="Kho tài liệu"
        primaryAction={
          <Button variant="primary" onClick={onOpenUpload}>
            <Upload className="w-3.5 h-3.5" />
            <span>Tải lên tài liệu</span>
          </Button>
        }
        kpis={[
          { label: 'Tổng tài liệu lưu trữ', value: `${totalDocsCount} tệp`, accent: 'blue' },
          { label: 'Hồ sơ Hợp đồng', value: `${contractCount} tài liệu`, accent: 'amber' },
          { label: 'Hóa đơn, Thuế & Pháp lý', value: `${invoiceTaxCount} tài liệu`, accent: 'green' },
        ]}
        isLoadingKpis={isLoading && documents.length === 0}
        searchValue={search}
        onSearchChange={onChangeSearch}
        searchPlaceholder="Tìm theo tên tài liệu..."
        filters={DOC_TYPE_OPTIONS}
        activeFilter={documentTypeFilter}
        onFilterChange={(key) => onChangeDocumentTypeFilter(key as DocumentTypeFilter)}
      >
        <div className="opc-table-wrap">
          <table className="opc-table min-w-[780px]">
            <thead>
              <tr>
                <th className="opc-th-center">STT</th>
                <th>Tên tài liệu</th>
                <th>Phân loại</th>
                <th>Định dạng</th>
                <th>Dung lượng</th>
                <th>Người tải lên</th>
                <th>Ngày lưu</th>
                <th className="opc-th-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <SkeletonTableRows rows={5} cols={8} />
              ) : documents.length === 0 ? (
                <tr>
                  <td colSpan={8} className="doc-empty-cell">
                    Chưa có tài liệu nào phù hợp. Nhấn &quot;Tải lên tài liệu&quot; để bổ sung hồ sơ mới.
                  </td>
                </tr>
              ) : (
                documents.map((doc, idx) => {
                  const typeMeta = getDocumentTypeMeta(doc.documentType);
                  const dateText = formatVnDate(doc.uploadedAt || doc.createdAt);
                  const uploaderName = doc.uploader?.fullName || doc.uploader?.username || 'Hệ thống';

                  return (
                    <tr key={doc.id}>
                      <td className="opc-stt" title={`ID hệ thống: #${doc.id}`}>
                        {(page - 1) * 15 + idx + 1}
                      </td>
                      <td>
                        <div className="doc-name-cell">
                          <div className="doc-file-icon">
                            <FileText className="w-4 h-4" />
                          </div>
                          <div className="doc-name-text">{doc.documentName}</div>
                        </div>
                      </td>
                      <td>
                        <span className={typeMeta.badgeClass}>{typeMeta.label}</span>
                      </td>
                      <td className="opc-nowrap" title={doc.fileType || undefined}>
                        {formatFileTypeLabel(doc.fileType, doc.documentName)}
                      </td>
                      <td className="opc-nowrap">{formatFileSize(doc.fileSize)}</td>
                      <td>{uploaderName}</td>
                      <td className="opc-nowrap">{dateText || '—'}</td>
                      <td className="opc-td-right">
                        <div className="opc-actions">
                          <button
                            type="button"
                            onClick={() => onDownload(doc)}
                            disabled={downloadingId === doc.id}
                            className="opc-link"
                          >
                            {downloadingId === doc.id ? 'Đang tải...' : 'Tải về'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDelete(doc)}
                            className="opc-link opc-link--danger"
                          >
                            Xóa
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="doc-pagination">
          <span>
            Trang {page} / {totalPages} • Tổng {total} tài liệu
          </span>
          <div className="doc-page-btns">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => onChangePage(page - 1)}
              className="doc-page-btn"
            >
              Trang trước
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => onChangePage(page + 1)}
              className="doc-page-btn"
            >
              Trang sau
            </button>
          </div>
        </div>
      </PageShell>

      <Modal
        isOpen={isUploadOpen}
        onClose={onCloseUpload}
        title="Tải lên tài liệu mới"
      >
        <form onSubmit={onSubmitUpload} className="doc-form">
          <div>
            <label className="doc-field-label">Chọn tệp từ máy tính *</label>
            <label className="doc-dropzone">
              <Upload className="w-5 h-5 text-[#197a42]" />
              <span className="font-semibold text-slate-700">
                {uploadForm.file
                  ? uploadForm.file.name
                  : 'Nhấn để chọn tệp (PDF, DOCX, XLSX, PNG, JPG...)'}
              </span>
              {uploadForm.file && (
                <span className="text-[11px] text-slate-400">
                  Dung lượng: {formatFileSize(uploadForm.file.size)}
                </span>
              )}
              <input
                type="file"
                className="hidden"
                onChange={(e) => onSelectUploadFile(e.target.files?.[0] || null)}
              />
            </label>
          </div>

          <div>
            <label className="doc-field-label">Tên hiển thị tài liệu</label>
            <input
              type="text"
              placeholder="Ví dụ: Hợp đồng dịch vụ phần mềm tháng 12"
              value={uploadForm.documentName}
              onChange={(e) =>
                onChangeUploadForm({ ...uploadForm, documentName: e.target.value })
              }
              className="doc-input"
            />
          </div>

          <div>
            <label className="doc-field-label">Phân loại tài liệu</label>
            <select
              value={uploadForm.documentType}
              onChange={(e) =>
                onChangeUploadForm({ ...uploadForm, documentType: e.target.value })
              }
              className="doc-select"
            >
              <option value="CONTRACT">Hợp đồng</option>
              <option value="INVOICE">Hóa đơn</option>
              <option value="ACCEPTANCE">Biên bản nghiệm thu</option>
              <option value="TAX">Hồ sơ thuế &amp; Tờ khai</option>
              <option value="LEGAL_EVIDENCE">Chứng từ pháp lý</option>
              <option value="OTHER">Tài liệu khác</option>
            </select>
          </div>

          <div className="doc-modal-footer">
            <Button variant="secondary" onClick={onCloseUpload}>
              Hủy bỏ
            </Button>
            <Button type="submit" variant="primary" isLoading={isUploading}>
              {isUploading ? 'Đang tải lên...' : 'Lưu vào kho'}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
};
