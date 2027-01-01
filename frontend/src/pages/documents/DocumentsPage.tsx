// src/pages/documents/DocumentsPage.tsx
import React, { useCallback, useEffect, useState } from 'react';
import {
  deleteDocument,
  downloadDocument,
  getDocuments,
  uploadDocument,
  type DocumentItem,
  type DocumentSummaryCounts,
} from '../../services/documentService';
import { confirmAction, notifyError, notifySuccess } from '../../utils/notify';
import type { DocumentTypeFilter, DocumentUploadForm } from './documents.types';
import { DocumentsContent } from '../../components/web/documents/DocumentsContent';

const INITIAL_UPLOAD_FORM: DocumentUploadForm = {
  file: null,
  documentName: '',
  documentType: 'CONTRACT',
};

interface DocumentsPageProps {
  onNavigate?: (tab: string) => void;
}

export const DocumentsPage: React.FC<DocumentsPageProps> = ({ onNavigate }) => {
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [summary, setSummary] = useState<DocumentSummaryCounts | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [search, setSearch] = useState<string>('');
  const [documentTypeFilter, setDocumentTypeFilter] = useState<DocumentTypeFilter>('ALL');
  const [page, setPage] = useState<number>(1);
  const [total, setTotal] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);

  const [isUploadOpen, setIsUploadOpen] = useState<boolean>(false);
  const [uploadForm, setUploadForm] = useState<DocumentUploadForm>(INITIAL_UPLOAD_FORM);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);

  const fetchDocuments = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await getDocuments({
        page,
        limit: 15,
        search: search.trim() || undefined,
        documentType: documentTypeFilter === 'ALL' ? undefined : documentTypeFilter,
      });

      if (res.success && res.data) {
        setDocuments(res.data.items || []);
        setSummary(res.data.summary ?? null);
        setTotal(res.data.total || 0);
        setTotalPages(res.data.totalPages || 1);
      } else {
        void notifyError(res.message || 'Không thể tải danh sách tài liệu.');
      }
    } catch {
      void notifyError('Không thể kết nối tới máy chủ để tải kho tài liệu.');
    } finally {
      setIsLoading(false);
    }
  }, [page, search, documentTypeFilter]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchDocuments();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchDocuments]);

  const handleOpenUpload = () => {
    setUploadForm(INITIAL_UPLOAD_FORM);
    setIsUploadOpen(true);
  };

  const handleSelectUploadFile = (file: File | null) => {
    setUploadForm((prev) => ({
      ...prev,
      file,
      documentName: prev.documentName.trim() ? prev.documentName : file?.name || '',
    }));
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadForm.file) {
      void notifyError('Vui lòng chọn tệp tài liệu trước khi tải lên.');
      return;
    }

    setIsUploading(true);
    try {
      const res = await uploadDocument({
        file: uploadForm.file,
        documentName: uploadForm.documentName.trim() || uploadForm.file.name,
        documentType: uploadForm.documentType || 'OTHER',
      });

      if (res.success) {
        void notifySuccess('Tải lên tài liệu vào kho lưu trữ thành công!');
        setIsUploadOpen(false);
        setUploadForm(INITIAL_UPLOAD_FORM);
        setPage(1);
        await fetchDocuments();
      } else {
        void notifyError(res.message || 'Không thể tải lên tài liệu.');
      }
    } catch {
      void notifyError('Lỗi kết nối khi tải lên tài liệu.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleDownload = async (doc: DocumentItem) => {
    setDownloadingId(doc.id);
    try {
      const res = await downloadDocument(doc.id, doc.documentName || `tai-lieu-${doc.id}`);
      if (res.success) {
        void notifySuccess(`Đã tải xuống tệp ${res.data?.filename || doc.documentName}`);
      } else {
        void notifyError(res.message || 'Không thể tải xuống tài liệu.');
      }
    } catch {
      void notifyError('Lỗi kết nối khi tải xuống tài liệu.');
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDeleteDocument = async (doc: DocumentItem) => {
    const ok = await confirmAction({
      title: 'Xác nhận xóa tài liệu?',
      text: `Bạn có chắc muốn xóa "${doc.documentName}" khỏi kho lưu trữ? Chỉ xóa được khi tài liệu chưa gắn với chứng từ hoặc kỳ kê khai.`,
      confirmText: 'Xóa tài liệu',
      isDanger: true,
    });
    if (!ok) return;

    try {
      const res = await deleteDocument(doc.id);
      if (res.success) {
        void notifySuccess(`Đã xóa tài liệu "${doc.documentName}".`);
        await fetchDocuments();
      } else {
        void notifyError(res.message || 'Không thể xóa tài liệu.');
      }
    } catch {
      void notifyError('Lỗi kết nối khi xóa tài liệu.');
    }
  };

  return (
    <DocumentsContent
      onNavigate={onNavigate}
      documents={documents}
      summary={summary}
      isLoading={isLoading}
      search={search}
      onChangeSearch={(v) => {
        setSearch(v);
        setPage(1);
      }}
      documentTypeFilter={documentTypeFilter}
      onChangeDocumentTypeFilter={(v) => {
        setDocumentTypeFilter(v);
        setPage(1);
      }}
      page={page}
      total={total}
      totalPages={totalPages}
      onChangePage={setPage}
      onRefresh={() => void fetchDocuments()}
      isUploadOpen={isUploadOpen}
      uploadForm={uploadForm}
      isUploading={isUploading}
      onOpenUpload={handleOpenUpload}
      onCloseUpload={() => setIsUploadOpen(false)}
      onSelectUploadFile={handleSelectUploadFile}
      onChangeUploadForm={setUploadForm}
      onSubmitUpload={handleUploadSubmit}
      downloadingId={downloadingId}
      onDownload={handleDownload}
      onDelete={(doc) => void handleDeleteDocument(doc)}
    />
  );
};
