// src/components/web/invoices/InvoicesContent.tsx
import React, { useState } from 'react';
import {
  Upload,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  RefreshCw,
  Download,
  CheckCircle2,
  AlertTriangle,
  ScanLine,
} from 'lucide-react';
import { SkeletonSplitView } from '../../common';
import { downloadDocument } from '../../../services/documentService';
import type {
  PurchaseInvoiceItem,
  UpdatePurchaseInvoicePayload,
} from '../../../services/invoiceService';
import type {
  InvoiceTabCounts,
  InvoiceTabKey,
  InvoiceViewMode,
} from '../../../pages/invoices/invoices.types';
import { InvoiceDocument } from './InvoiceDocument';
import { InvoiceExtracted } from './InvoiceExtracted';
import { InvoiceEditModal } from './InvoiceEditModal';
import { SalesInvoicesTab, type SalesInvoicesTabProps } from './SalesInvoicesTab';
import { notifyError, notifyInfo } from '../../../utils/notify';
import './InvoicesContent.css';

interface InvoicesContentProps {
  viewMode: InvoiceViewMode;
  onChangeViewMode: (mode: InvoiceViewMode) => void;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  newlyUploadedId: string | null;
  newlyUploadedIndex: number | null;
  isUploading: boolean;
  isSyncing: boolean;
  onSyncDemo: () => void;
  activeTab: InvoiceTabKey;
  onChangeTab: (tab: InvoiceTabKey) => void;
  tabCounts: InvoiceTabCounts;
  currentInvoice: PurchaseInvoiceItem | null;
  currentPosition: number;
  totalInvoices: number;
  isFirstItem: boolean;
  isLastItem: boolean;
  pageInput: string;
  onChangePageInput: (val: string) => void;
  onPageJump: () => void;
  onPrev: () => void;
  onNext: () => void;
  isLoading: boolean;
  onRefresh: () => void;
  onAccept: () => void;
  onReject: () => void;
  onOpenEdit: () => void;
  isProcessingAction: boolean;
  editingInvoice: PurchaseInvoiceItem | null;
  editForm: UpdatePurchaseInvoicePayload;
  onChangeEditForm: (form: UpdatePurchaseInvoicePayload) => void;
  onCloseEdit: () => void;
  onSaveEdit: (e: React.FormEvent) => void;
  salesTabProps: SalesInvoicesTabProps;
}

export const InvoicesContent: React.FC<InvoicesContentProps> = ({
  viewMode,
  onChangeViewMode,
  fileInputRef,
  onFileChange,
  newlyUploadedId,
  newlyUploadedIndex,
  isUploading,
  isSyncing,
  onSyncDemo,
  activeTab,
  onChangeTab,
  tabCounts,
  currentInvoice,
  currentPosition,
  totalInvoices,
  isFirstItem,
  isLastItem,
  pageInput,
  onChangePageInput,
  onPageJump,
  onPrev,
  onNext,
  isLoading,
  onRefresh,
  onAccept,
  onReject,
  onOpenEdit,
  isProcessingAction,
  editingInvoice,
  editForm,
  onChangeEditForm,
  onCloseEdit,
  onSaveEdit,
  salesTabProps,
}) => {
  const [preferOriginalFile, setPreferOriginalFile] = useState<boolean>(true);
  const [zoomPercent, setZoomPercent] = useState<number>(100);
  const currentHasIssue =
    currentInvoice?.duplicateStatus === 'DUPLICATE' ||
    currentInvoice?.buyerTaxStatus === 'MISMATCHED';

  const handleZoomIn = () => setZoomPercent((z) => Math.min(180, z + 15));
  const handleZoomOut = () => setZoomPercent((z) => Math.max(60, z - 15));
  const handleZoomReset = () => setZoomPercent(100);

  const handleDownloadOriginal = async () => {
    if (!currentInvoice) return;
    if (currentInvoice.document?.id) {
      const res = await downloadDocument(
        currentInvoice.document.id,
        currentInvoice.document.documentName || `HD_${currentInvoice.invoiceNumber}.pdf`
      );
      if (!res.success) {
        void notifyError(res.message || 'Không tìm thấy tệp gốc để tải xuống.');
      }
      return;
    }
    void notifyInfo(`Hóa đơn ${currentInvoice.invoiceNumber} chưa có tệp đính kèm gốc.`);
  };

  const tabsConfig = [
    { key: 'ALL' as const, label: 'Tất cả', count: tabCounts.all },
    { key: 'NEEDS_REVIEW' as const, label: 'Cần duyệt', count: tabCounts.needsReview, urgent: true },
    { key: 'VALID' as const, label: 'Hợp lệ', count: tabCounts.valid },
    { key: 'REJECTED' as const, label: 'Từ chối', count: tabCounts.rejected },
  ];

  return (
    <div className="inv-page">
      <div className="inv-mode-bar">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 uppercase">Hóa đơn &amp; Chứng từ</h1>
        </div>

        <div className="inv-mode-tabs">
          <button
            type="button"
            onClick={() => onChangeViewMode('purchase')}
            className={`inv-mode-tab ${viewMode === 'purchase' ? 'inv-mode-tab--active' : ''}`}
          >
            Hóa đơn mua vào (OCR)
          </button>
          <button
            type="button"
            onClick={() => onChangeViewMode('sales')}
            className={`inv-mode-tab ${viewMode === 'sales' ? 'inv-mode-tab--active' : ''}`}
          >
            Hóa đơn bán ra ({salesTabProps.totalSalesInvoices})
          </button>
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.png,.jpg,.jpeg,.webp,.xml"
        className="inv-hidden-input"
        onChange={onFileChange}
      />

      {viewMode === 'sales' ? (
        <SalesInvoicesTab {...salesTabProps} />
      ) : (
        <>

      {/* 1. Vùng Upload kéo thả */}
      <div className="inv-upload-dropzone">
        <div onClick={() => fileInputRef.current?.click()} className="inv-upload-icon-box">
          {isUploading ? <RefreshCw className="w-6 h-6 animate-spin" /> : <Upload className="w-6 h-6" />}
        </div>
        <div onClick={() => fileInputRef.current?.click()} className="inv-upload-text">
          <h3 className="inv-upload-title">
            Kéo thả file ảnh hoặc PDF hóa đơn GTGT vào đây để tự động bóc tách (OCR)
          </h3>
          <p className="inv-upload-sub">
            Hỗ trợ định dạng PDF, JPG, PNG, WEBP, XML hóa đơn điện tử theo chuẩn Tổng cục Thuế Việt Nam (Nghị định 123/2020/NĐ-CP)
          </p>
        </div>
        <div className="inv-upload-actions">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
            className="inv-btn inv-btn--primary"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{isUploading ? 'Đang bóc tách...' : 'Tải lên hóa đơn'}</span>
          </button>

          <button
            type="button"
            onClick={onSyncDemo}
            disabled={isSyncing}
            className="inv-btn inv-btn--secondary"
            title="Cảnh báo: sẽ xóa hóa đơn tải thủ công và đặt lại 25 hóa đơn mẫu để kiểm thử"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>{isSyncing ? 'Đang đặt lại mẫu...' : 'Đặt lại 25 mẫu thử'}</span>
          </button>
        </div>
      </div>

      {/* 2. Thanh Tab lọc + Điều hướng hóa đơn */}
      <div className="inv-toolbar">
        <div className="inv-tabs-bar">
          {tabsConfig.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => onChangeTab(tab.key)}
                className={`inv-tab-btn ${isActive ? 'inv-tab-btn--active' : ''}`}
              >
                <span>{tab.label}</span>
                <span
                  className={`inv-tab-count ${
                    isActive
                      ? 'inv-tab-count--active'
                      : tab.urgent && tab.count > 0
                        ? 'inv-tab-count--urgent'
                        : ''
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {totalInvoices > 0 && currentInvoice && (
          <div className="inv-nav-wrap">
            <span>Đang đối chiếu:</span>
            <span className="inv-nav-code">HD-{currentInvoice.invoiceNumber}</span>
            <span className="inv-nav-supplier" title={currentInvoice.supplierName}>
              ({currentInvoice.supplierName})
            </span>
            {(String(currentInvoice.id) === String(newlyUploadedId) || currentPosition === newlyUploadedIndex) && (
              <span className="inv-new-pill">Vừa tải lên</span>
            )}

            <div className="inv-pager">
              <button
                type="button"
                onClick={onPrev}
                disabled={isFirstItem}
                className="inv-pager-btn"
                title="Hóa đơn trước"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div className="inv-pager-box">
                <input
                  type="text"
                  value={pageInput}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === '' || /^\d+$/.test(val)) {
                      onChangePageInput(val);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      onPageJump();
                      (e.target as HTMLInputElement).blur();
                    }
                  }}
                  onBlur={onPageJump}
                  className="inv-pager-input"
                  title={`Nhập số thứ tự hóa đơn (1 - ${totalInvoices}) rồi nhấn Enter`}
                />
                <span>/</span>
                <span className="font-bold text-slate-700 pr-1">{totalInvoices}</span>
              </div>

              <button
                type="button"
                onClick={onNext}
                disabled={isLastItem}
                className="inv-pager-btn"
                title="Hóa đơn tiếp theo"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 3. SPLIT-VIEW */}
      {isLoading ? (
        <SkeletonSplitView />
      ) : totalInvoices > 0 && currentInvoice ? (
        <div className="inv-split-grid">
          <div className="inv-viewer-card">
            <div className="inv-viewer-bar">
              <div className="inv-viewer-tools">
                <button
                  type="button"
                  onClick={handleZoomIn}
                  disabled={zoomPercent >= 180}
                  className="inv-tool-btn disabled:opacity-40"
                  title="Phóng to"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleZoomOut}
                  disabled={zoomPercent <= 60}
                  className="inv-tool-btn disabled:opacity-40"
                  title="Thu nhỏ"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleZoomReset}
                  className="inv-tool-btn text-[10px] font-semibold"
                  title="Đặt lại tỉ lệ 100%"
                >
                  {zoomPercent}%
                </button>
                <button type="button" onClick={onRefresh} className="inv-tool-btn" title="Tải lại">
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="inv-viewer-tools">
                {currentInvoice.document?.id && (
                  <button
                    type="button"
                    onClick={() => setPreferOriginalFile((prev) => !prev)}
                    className="inv-tool-btn text-[10px]"
                  >
                    {preferOriginalFile ? 'Xem bản tóm tắt' : 'Xem file gốc'}
                  </button>
                )}
                <span
                  className={
                    currentHasIssue
                      ? 'inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200'
                      : 'inv-valid-pill'
                  }
                >
                  {currentHasIssue ? (
                    <>
                      <AlertTriangle className="w-3 h-3" />
                      Cần kiểm tra đối chiếu
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-3 h-3" />
                      Chứng từ hợp lệ
                    </>
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => void handleDownloadOriginal()}
                  className="inv-tool-btn flex items-center gap-1 text-[10px]"
                >
                  <Download className="w-3 h-3" />
                  Tải file gốc
                </button>
              </div>
            </div>

            <div className="inv-viewer-body">
              <div
                style={{
                  width: `${zoomPercent}%`,
                  minWidth: zoomPercent < 100 ? undefined : '100%',
                  margin: zoomPercent < 100 ? '0 auto' : undefined,
                }}
              >
                <InvoiceDocument inv={currentInvoice} preferOriginalFile={preferOriginalFile} />
              </div>
            </div>
          </div>

          <div className="inv-extracted-pane">
            <InvoiceExtracted
              inv={currentInvoice}
              onAccept={onAccept}
              onReject={onReject}
              onEdit={onOpenEdit}
              isProcessingAction={isProcessingAction}
            />
          </div>
        </div>
      ) : (
        <div className="inv-empty-state">
          <ScanLine className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-600 font-semibold">Chưa có hóa đơn nào trong mục này</p>
          <p className="text-slate-400 text-xs mt-1 mb-4">
            Bạn có thể tải lên hóa đơn (PDF, ảnh, XML) hoặc khôi phục bộ dữ liệu mẫu để bắt đầu đối chiếu.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              className="inv-btn inv-btn--primary"
            >
              <Upload className="w-4 h-4" />
              <span>{isUploading ? 'Đang bóc tách...' : 'Tải lên hóa đơn'}</span>
            </button>
            <button
              type="button"
              onClick={onSyncDemo}
              disabled={isSyncing}
              className="inv-btn inv-btn--secondary"
              title="Cảnh báo: sẽ xóa hóa đơn tải thủ công và đặt lại 25 hóa đơn mẫu để kiểm thử"
            >
              <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'Đang đặt lại mẫu...' : 'Đặt lại 25 mẫu thử'}</span>
            </button>
          </div>
        </div>
      )}

      <InvoiceEditModal
        editingInvoice={editingInvoice}
        editForm={editForm}
        onChangeForm={onChangeEditForm}
        onClose={onCloseEdit}
        onSubmit={onSaveEdit}
        isProcessingAction={isProcessingAction}
      />
        </>
      )}
    </div>
  );
};
