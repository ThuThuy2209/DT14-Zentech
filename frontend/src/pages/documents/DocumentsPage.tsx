// src/pages/documents/DocumentsPage.tsx
import React, { useCallback, useEffect, useState } from 'react';
import {
  deleteDocument,
  downloadDocument,
  getDocuments,
  uploadDocument,
  type DocumentItem,
} from '../../services/documentService';
import type {
  DocumentToastState,
  DocumentTypeFilter,
  DocumentUploadForm,
} from './documents.types';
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
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [search, setSearch] = useState<string>('');
  const [documentTypeFilter, setDocumentTypeFilter] = useState<DocumentTypeFilter>('ALL');
  const [page, setPage] = useState<number>(1);
  const [total, setTotal] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [toast, setToast] = useState<DocumentToastState | null>(null);

  const [isUploadOpen, setIsUploadOpen] = useState<boolean>(false);
  const [uploadForm, setUploadForm] = useState<DocumentUploadForm>(INITIAL_UPLOAD_FORM);
  const [isUploading, setIsUploading] = useState<boolean>(false);

  const [downloadingId, setDownloadingId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DocumentItem | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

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
        setTotal(res.data.total || 0);
        setTotalPages(res.data.totalPages || 1);
      } else {
        setToast({
          type: 'error',
          message: res.message || 'Không thể tải danh sách tài liệu',
        });
      }
    } catch {
      setToast({
        type: 'error',
        message: 'Không thể kết nối tới máy chủ để tải kho tài liệu.',
      });
    } finally {
      setIsLoading(false);
    }
  }, [page, search, documentTypeFilter]);

  useEffect(() => {
    void fetchDocuments();
  }, [fetchDocuments]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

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
      setToast({ type: 'error', message: 'Vui lòng chọn tệp tài liệu trước khi tải lên.' });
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
        setToast({ type: 'success', message: 'Tải lên tài liệu vào kho lưu trữ thành công!' });
        setIsUploadOpen(false);
        setUploadForm(INITIAL_UPLOAD_FORM);
        setPage(1);
        await fetchDocuments();
      } else {
        setToast({ type: 'error', message: res.message || 'Không thể tải lên tài liệu' });
      }
    } catch {
      setToast({ type: 'error', message: 'Lỗi kết nối khi tải lên tài liệu.' });
    } finally {
      setIsUploading(false);
    }
  };

  const handleDownload = async (doc: DocumentItem) => {
    setDownloadingId(doc.id);
    try {
      const res = await downloadDocument(doc.id, doc.documentName || `tai-lieu-${doc.id}`);
      if (res.success) {
        setToast({ type: 'success', message: `Đã tải xuống tệp ${res.data?.filename || doc.documentName}` });
      } else {
        setToast({ type: 'error', message: res.message || 'Không thể tải xuống tài liệu' });
      }
    } catch {
      setToast({ type: 'error', message: 'Lỗi kết nối khi tải xuống tài liệu.' });
    } finally {
      setDownloadingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      const res = await deleteDocument(deleteTarget.id);
      if (res.success) {
        setToast({ type: 'success', message: `Đã xóa tài liệu "${deleteTarget.documentName}"` });
        setDeleteTarget(null);
        await fetchDocuments();
      } else {
        setToast({ type: 'error', message: res.message || 'Không thể xóa tài liệu' });
      }
    } catch {
      setToast({ type: 'error', message: 'Lỗi kết nối khi xóa tài liệu.' });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <DocumentsContent
      onNavigate={onNavigate}
      documents={documents}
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
      onRefresh={() => {
        void fetchDocuments();
      }}
      toast={toast}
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
      deleteTarget={deleteTarget}
      isDeleting={isDeleting}
      onOpenDelete={setDeleteTarget}
      onCloseDelete={() => setDeleteTarget(null)}
      onConfirmDelete={handleConfirmDelete}
    />
  );
};
