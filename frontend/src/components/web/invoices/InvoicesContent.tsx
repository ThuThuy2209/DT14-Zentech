// src/components/web/invoices/InvoicesContent.tsx
import React from 'react';
import {
  Upload,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  RefreshCw,
  Download,
  CheckCircle2,
  Sparkles,
  X,
  ScanLine,
  Mail,
  AlertCircle,
} from 'lucide-react';
import type {
  PurchaseInvoiceItem,
  SalesInvoiceItem,
  UpdatePurchaseInvoicePayload,
} from '../../../services/invoiceService';
import type { CustomerItem } from '../../../services/customerService';
import type { ContractItem as ApiContractItem } from '../../../services/contractService';
import type {
  InvoiceApiNotice,
  InvoiceTabCounts,
  InvoiceTabKey,
  InvoiceViewMode,
  SalesInvoiceFormState,
} from '../../../pages/invoices/invoices.types';
import { InvoiceDocument } from './InvoiceDocument';
import { InvoiceExtracted } from './InvoiceExtracted';
import { InvoiceEditModal } from './InvoiceEditModal';
import { SalesInvoicesTab } from './SalesInvoicesTab';
import { notifyInfo } from '../../../utils/notify';
import './InvoicesContent.css';

interface InvoicesContentProps {
  viewMode: InvoiceViewMode;
  onChangeViewMode: (mode: InvoiceViewMode) => void;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  apiNotice: InvoiceApiNotice | null;
  onDismissNotice: () => void;
  newlyUploadedId: string | null;
  newlyUploadedIndex: number | null;
  onJumpToNewlyUploaded: () => void;
  isUploading: boolean;
  isSyncing: boolean;
  onSyncDemo: () => void;
  activeTab: InvoiceTabKey;
  onChangeTab: (tab: InvoiceTabKey) => void;
  tabCounts: InvoiceTabCounts;
  currentInvoice: PurchaseInvoiceItem | null;
  currentIndex: number;
  totalInvoices: number;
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
  salesTabProps: {
    salesInvoices: SalesInvoiceItem[];
    totalSalesInvoices: number;
    isLoading: boolean;
    search: string;
    onChangeSearch: (val: string) => void;
    statusFilter: string;
    onChangeStatusFilter: (val: string) => void;
    onRefresh: () => void;
    onOpenCreate: () => void;
    onIssueInvoice: (inv: SalesInvoiceItem) => void;
    onCancelInvoice: (inv: SalesInvoiceItem) => void;
    isProcessing: boolean;
    isCreateOpen: boolean;
    onCloseCreate: () => void;
    form: SalesInvoiceFormState;
    onChangeForm: (next: SalesInvoiceFormState) => void;
    onSubmitCreate: (e: React.FormEvent) => void;
    isSubmittingCreate: boolean;
    customers: CustomerItem[];
    contracts: ApiContractItem[];
  };
}

export const InvoicesContent: React.FC<InvoicesContentProps> = ({
  viewMode,
  onChangeViewMode,
  fileInputRef,
  onFileChange,
  apiNotice,
  onDismissNotice,
  newlyUploadedId,
  newlyUploadedIndex,
  onJumpToNewlyUploaded,
  isUploading,
  isSyncing,
  onSyncDemo,
  activeTab,
  onChangeTab,
  tabCounts,
  currentInvoice,
  currentIndex,
  totalInvoices,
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
          <div className="text-xs font-semibold text-slate-400 mb-1">
            KẾ TOÁN / <span className="text-slate-700">Hóa đơn &amp; Chứng từ</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Hóa đơn &amp; Chứng từ</h1>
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
        accept=".pdf,.png,.jpg,.jpeg,.xml"
        className="inv-hidden-input"
        onChange={onFileChange}
      />

      {apiNotice && (
        <div className={`inv-notice ${apiNotice.type === 'success' ? 'inv-notice--success' : 'inv-notice--error'}`}>
          <div className="inv-notice-left">
            {apiNotice.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{apiNotice.message}</span>
            {newlyUploadedIndex !== null && totalInvoices > 0 && (
              <button type="button" onClick={onJumpToNewlyUploaded} className="inv-jump-btn">
                <span>Xem ngay hóa đơn vừa tải ({newlyUploadedIndex + 1}/{totalInvoices})</span>
                <span>→</span>
              </button>
            )}
          </div>
          <button type="button" onClick={onDismissNotice} className="inv-notice-close">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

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
            Kéo thả file ảnh hoặc PDF hóa đơn GTGT vào đây để AI tự động bóc tách (OCR)
          </h3>
          <p className="inv-upload-sub">
            Hỗ trợ định dạng PDF, JPG, PNG, XML hóa đơn điện tử theo chuẩn Tổng cục Thuế Việt Nam (Nghị định 123/2020/NĐ-CP)
          </p>
        </div>
        <div className="inv-upload-actions">
          <span className="inv-ocr-badge">
            <Sparkles className="w-3 h-3" /> AI OCR v2.4
          </span>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
            className="inv-btn inv-btn--secondary"
          >
            <Download className="w-3.5 h-3.5 rotate-180" />
            <span>{isUploading ? 'Đang bóc tách...' : 'Chọn file từ máy'}</span>
          </button>

          <button
            type="button"
            onClick={onSyncDemo}
            disabled={isSyncing}
            className="inv-btn inv-btn--primary"
            title="Đồng bộ lại bộ 25 hóa đơn mẫu"
          >
            {isSyncing ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Mail className="w-3.5 h-3.5" />}
            <span>{isSyncing ? 'Đang đồng bộ...' : 'Đồng bộ 25 HĐ mẫu'}</span>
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
            {(String(currentInvoice.id) === String(newlyUploadedId) || currentIndex === newlyUploadedIndex) && (
              <span className="inv-new-pill">✨ Vừa tải lên</span>
            )}

            <div className="inv-pager">
              <button
                type="button"
                onClick={onPrev}
                disabled={currentIndex === 0}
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
                disabled={currentIndex >= totalInvoices - 1}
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
        <div className="inv-empty-state">
          <RefreshCw className="w-8 h-8 text-[#197a42] animate-spin mx-auto mb-3" />
          <p className="text-sm font-semibold text-slate-700">Đang tải dữ liệu hóa đơn...</p>
        </div>
      ) : totalInvoices > 0 && currentInvoice ? (
        <div className="inv-split-grid">
          <div className="inv-viewer-card">
            <div className="inv-viewer-bar">
              <div className="inv-viewer-tools">
                <button type="button" className="inv-tool-btn" title="Phóng to">
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button type="button" className="inv-tool-btn" title="Thu nhỏ">
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <button type="button" onClick={onRefresh} className="inv-tool-btn" title="Tải lại">
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
                <span className="text-[11px] text-slate-500 font-medium ml-1">Trang 1/1</span>
              </div>
              <div className="inv-viewer-tools">
                <span className="inv-valid-pill">
                  <CheckCircle2 className="w-3 h-3" />
                  Bản gốc điện tử hợp lệ
                </span>
                <button
                  type="button"
                  onClick={() =>
                    void notifyInfo(`Đang tải xuống hóa đơn: HD_${currentInvoice.invoiceNumber}.pdf`)
                  }
                  className="inv-tool-btn flex items-center gap-1 text-[10px]"
                >
                  <Download className="w-3 h-3" />
                  Tải file gốc
                </button>
              </div>
            </div>

            <div className="inv-viewer-body">
              <InvoiceDocument inv={currentInvoice} />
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
          <p className="text-slate-600 font-semibold">Chưa có hóa đơn nào trong tab này</p>
          <p className="text-slate-400 text-xs mt-1 mb-4">
            Bạn có thể bấm nút "Đồng bộ 25 HĐ mẫu" ở trên hoặc chọn file tải lên để bắt đầu đối chiếu.
          </p>
          <button type="button" onClick={onSyncDemo} disabled={isSyncing} className="inv-btn inv-btn--primary">
            {isSyncing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
            <span>Đồng bộ 25 hóa đơn mẫu ngay</span>
          </button>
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
