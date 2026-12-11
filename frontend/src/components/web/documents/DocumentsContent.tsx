// src/components/web/documents/DocumentsContent.tsx
import React from 'react';
import {
  Download,
  FileText,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import { Button, Modal, PageShell, Toast } from '../../common';
import type { DocumentItem } from '../../../services/documentService';
import type {
  DocumentToastState,
  DocumentTypeFilter,
  DocumentUploadForm,
} from '../../../pages/documents/documents.types';
import { formatVnDate } from '../../../utils/dateVn';
import './DocumentsContent.css';

interface DocumentsContentProps {
  onNavigate?: (tab: string) => void;
  documents: DocumentItem[];
  isLoading: boolean;
  search: string;
  onChangeSearch: (value: string) => void;
  documentTypeFilter: DocumentTypeFilter;
  onChangeDocumentTypeFilter: (value: DocumentTypeFilter) => void;
  page: number;
  total: number;
  totalPages: number;
  onChangePage: (page: number) => void;
  onRefresh: () => void;
  toast: DocumentToastState | null;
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
  deleteTarget: DocumentItem | null;
  isDeleting: boolean;
  onOpenDelete: (doc: DocumentItem) => void;
  onCloseDelete: () => void;
  onConfirmDelete: () => void;
}

const DOC_TYPE_OPTIONS: { key: DocumentTypeFilter; label: string }[] = [
  { key: 'ALL', label: 'Tất cả' },
  { key: 'CONTRACT', label: 'Hợp đồng' },
  { key: 'INVOICE', label: 'Hóa đơn' },
  { key: 'ACCEPTANCE', label: 'Nghiệm thu' },
  { key: 'TAX', label: 'Hồ sơ thuế' },
  { key: 'OTHER', label: 'Khác' },
];

const getDocumentTypeMeta = (type?: string | null) => {
  switch ((type || '').toUpperCase()) {
    case 'CONTRACT':
      return { label: 'Hợp đồng', badgeClass: 'doc-badge doc-badge--blue' };
    case 'INVOICE':
      return { label: 'Hóa đơn', badgeClass: 'doc-badge doc-badge--emerald' };
    case 'ACCEPTANCE':
      return { label: 'Nghiệm thu', badgeClass: 'doc-badge doc-badge--purple' };
    case 'TAX':
      return { label: 'Hồ sơ thuế', badgeClass: 'doc-badge doc-badge--amber' };
    default:
      return { label: type || 'Khác', badgeClass: 'doc-badge' };
  }
};

const formatFileSize = (bytes?: number | null): string => {
  if (bytes === null || bytes === undefined || Number.isNaN(bytes)) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

export const DocumentsContent: React.FC<DocumentsContentProps> = ({
  onNavigate,
  documents,
  isLoading,
  search,
  onChangeSearch,
  documentTypeFilter,
  onChangeDocumentTypeFilter,
  page,
  total,
  totalPages,
  onChangePage,
  onRefresh,
  toast,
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
  deleteTarget,
  isDeleting,
  onOpenDelete,
  onCloseDelete,
  onConfirmDelete,
}) => {
  const contractCount = documents.filter((d) => (d.documentType || '').toUpperCase() === 'CONTRACT').length;
  const invoiceTaxCount = documents.filter((d) => {
    const t = (d.documentType || '').toUpperCase();
    return t === 'INVOICE' || t === 'TAX';
  }).length;

  return (
    <>
      {toast && <Toast message={toast.message} type={toast.type} />}

      <PageShell
        groupLabel="KẾ TOÁN"
        title="Kho tài liệu"
        subtitle="Lưu trữ tập trung hợp đồng, hóa đơn, biên bản nghiệm thu và hồ sơ thuế"
        onBackToDashboard={() => onNavigate?.('dashboard')}
        primaryAction={
          <div className="flex items-center gap-2">
            <Button variant="secondary" onClick={onRefresh} disabled={isLoading}>
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>Làm mới</span>
            </Button>
            <Button variant="primary" onClick={onOpenUpload}>
              <Upload className="w-3.5 h-3.5" />
              <span>Tải lên tài liệu</span>
            </Button>
          </div>
        }
        kpis={[
          { label: 'Tổng tài liệu lưu trữ', value: `${total} tệp`, accent: 'blue' },
          { label: 'Hồ sơ Hợp đồng (trang này)', value: `${contractCount} tài liệu`, accent: 'amber' },
          { label: 'Hóa đơn & Thuế (trang này)', value: `${invoiceTaxCount} tài liệu`, accent: 'green' },
        ]}
        searchValue={search}
        onSearchChange={onChangeSearch}
        searchPlaceholder="Tìm theo tên tài liệu..."
        filters={DOC_TYPE_OPTIONS}
        activeFilter={documentTypeFilter}
        onFilterChange={(key) => onChangeDocumentTypeFilter(key as DocumentTypeFilter)}
      >
        <div className="doc-table-wrap">
          <table className="doc-table">
            <thead>
              <tr>
                <th>Tên tài liệu</th>
                <th>Phân loại</th>
                <th>Định dạng</th>
                <th>Dung lượng</th>
                <th>Người tải lên</th>
                <th>Ngày lưu</th>
                <th className="text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="doc-empty-cell">
                    Đang tải danh sách tài liệu...
                  </td>
                </tr>
              ) : documents.length === 0 ? (
                <tr>
                  <td colSpan={7} className="doc-empty-cell">
                    Chưa có tài liệu nào phù hợp. Nhấn "Tải lên tài liệu" để bổ sung hồ sơ mới.
                  </td>
                </tr>
              ) : (
                documents.map((doc) => {
                  const typeMeta = getDocumentTypeMeta(doc.documentType);
                  const dateText = formatVnDate(doc.uploadedAt || doc.createdAt);
                  const uploaderName = doc.uploader?.fullName || doc.uploader?.username || 'Hệ thống';

                  return (
                    <tr key={doc.id}>
                      <td>
                        <div className="doc-name-cell">
                          <div className="doc-file-icon">
                            <FileText className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="doc-name-text">{doc.documentName}</div>
                            <div className="doc-sub-meta">Mã hồ sơ #{doc.id}</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className={typeMeta.badgeClass}>{typeMeta.label}</span>
                      </td>
                      <td>{doc.fileType || '—'}</td>
                      <td>{formatFileSize(doc.fileSize)}</td>
                      <td>{uploaderName}</td>
                      <td>{dateText || '—'}</td>
                      <td>
                        <div className="doc-actions">
                          <button
                            type="button"
                            onClick={() => onDownload(doc)}
                            disabled={downloadingId === doc.id}
                            className="doc-icon-btn doc-icon-btn--blue"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>{downloadingId === doc.id ? 'Đang tải...' : 'Tải về'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenDelete(doc)}
                            className="doc-icon-btn doc-icon-btn--danger"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Xóa</span>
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
        subtitle="Lưu trữ hợp đồng, hóa đơn, biên bản nghiệm thu hoặc chứng từ thuế"
      >
        <form onSubmit={onSubmitUpload} className="doc-form">
          <div>
            <label className="doc-field-label">Chọn tệp từ máy tính *</label>
            <label className="doc-dropzone">
              <Upload className="w-5 h-5 text-blue-600" />
              <span className="font-semibold text-slate-700">
                {uploadForm.file ? uploadForm.file.name : 'Nhấn để chọn tệp (PDF, DOCX, XLSX, PNG, JPG...)'}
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

      <Modal
        isOpen={!!deleteTarget}
        onClose={onCloseDelete}
        title="Xác nhận xóa tài liệu"
        maxWidthClass="max-w-md"
      >
        <p className="doc-confirm-text">
          Bạn có chắc muốn xóa tài liệu <strong>{deleteTarget?.documentName}</strong> khỏi kho lưu trữ? Thao tác này chỉ xóa được khi tài liệu chưa gắn với chứng từ hoặc kỳ kê khai.
        </p>
        <div className="doc-modal-footer">
          <Button variant="secondary" onClick={onCloseDelete}>
            Đóng
          </Button>
          <Button variant="danger" isLoading={isDeleting} onClick={onConfirmDelete}>
            {isDeleting ? 'Đang xóa...' : 'Xác nhận xóa'}
          </Button>
        </div>
      </Modal>
    </>
  );
};
