// src/components/web/invoices/InvoicesContent.tsx
import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Download,
  Eye,
  FileText,
  List,
  Mail,
  Plus,
  RefreshCw,
  Search,
  Square,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { SkeletonSplitView, SkeletonTableRows } from '../../common';
import { downloadDocument } from '../../../services/documentService';
import type {
  PurchaseInvoiceItem,
  UpdatePurchaseInvoicePayload,
} from '../../../services/invoiceService';
import type {
  BatchOcrState,
  InvoiceTabCounts,
  InvoiceTabKey,
  InvoiceViewMode,
  PurchaseDisplayMode,
} from '../../../pages/invoices/invoices.types';
import { isUnresolvedOcrFailure } from '../../../pages/invoices/invoices.data';
import { formatVnDate } from '../../../utils/dateVn';
import { formatFileSize, formatVND } from '../../../utils/format';
import { getActiveTenantInfo } from '../../../utils/tenantContext';
import { InvoiceDocument } from './InvoiceDocument';
import { InvoiceExtracted } from './InvoiceExtracted';
import { InvoiceEditModal } from './InvoiceEditModal';
import { SalesInvoicesTab, type SalesInvoicesTabProps } from './SalesInvoicesTab';
import { notifyError, notifyInfo } from '../../../utils/notify';
import './InvoicesContent.css';

interface InvoicesContentProps {
  viewMode: InvoiceViewMode;
  onChangeViewMode: (mode: InvoiceViewMode) => void;
  purchaseDisplayMode: PurchaseDisplayMode;
  onChangePurchaseDisplayMode: (mode: PurchaseDisplayMode) => void;
  onOpenSplitAt: (index: number) => void;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  pendingEmailCount: number;
  onImportFromEmail: () => void;
  batchState: BatchOcrState | null;
  onStopBatch: () => void;
  onCloseBatch: () => void;
  newlyUploadedId: string | null;
  newlyUploadedIndex: number | null;
  isUploading: boolean;
  activeTab: InvoiceTabKey;
  onChangeTab: (tab: InvoiceTabKey) => void;
  purchaseSearch: string;
  onChangePurchaseSearch: (val: string) => void;
  tabCounts: InvoiceTabCounts;
  invoicesList: PurchaseInvoiceItem[];
  purchasePage: number;
  purchaseTotalPages: number;
  purchasePageLimit: number;
  onChangePurchasePage: (page: number) => void;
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

const getPurchaseStatusMeta = (inv: PurchaseInvoiceItem): { label: string; cls: string; rowCls: string } => {
  if (inv.paymentStatus === 'REJECTED') {
    return { label: 'Đã từ chối', cls: 'inv-status-pill inv-status-pill--danger', rowCls: '' };
  }
  if (isUnresolvedOcrFailure(inv)) {
    return { label: 'Lỗi OCR', cls: 'inv-status-pill inv-status-pill--danger', rowCls: 'inv-row--dup' };
  }
  if (inv.duplicateStatus === 'DUPLICATE') {
    return { label: 'Trùng số HĐ', cls: 'inv-status-pill inv-status-pill--danger', rowCls: 'inv-row--dup' };
  }
  if (inv.buyerTaxStatus === 'MISMATCHED') {
    return { label: 'Sai MST mua', cls: 'inv-status-pill inv-status-pill--warn', rowCls: 'inv-row--warn' };
  }
  return { label: 'Hợp lệ', cls: 'inv-status-pill inv-status-pill--ok', rowCls: '' };
};

export const InvoicesContent: React.FC<InvoicesContentProps> = ({
  viewMode,
  onChangeViewMode,
  purchaseDisplayMode,
  onChangePurchaseDisplayMode,
  onOpenSplitAt,
  fileInputRef,
  onFileChange,
  pendingEmailCount,
  onImportFromEmail,
  batchState,
  onStopBatch,
  onCloseBatch,
  newlyUploadedId,
  newlyUploadedIndex,
  isUploading,
  activeTab,
  onChangeTab,
  purchaseSearch,
  onChangePurchaseSearch,
  tabCounts,
  invoicesList,
  purchasePage,
  purchaseTotalPages,
  purchasePageLimit,
  onChangePurchasePage,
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
  const tenant = getActiveTenantInfo();

  const currentHasIssue =
    currentInvoice != null &&
    (currentInvoice.duplicateStatus === 'DUPLICATE' ||
      currentInvoice.buyerTaxStatus === 'MISMATCHED' ||
      isUnresolvedOcrFailure(currentInvoice));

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

  const batchTotal = batchState?.items.length ?? 0;
  const batchDone = batchState
    ? batchState.items.filter((i) => i.status === 'DONE' || i.status === 'ERROR').length
    : 0;
  const batchSavedCount = batchState
    ? batchState.items.filter((i) => i.status === 'DONE').length
    : 0;
  const batchErrCount = batchState
    ? batchState.items.filter((i) => i.status === 'ERROR').length
    : 0;
  const batchPercent = batchTotal > 0 ? Math.round((batchDone / batchTotal) * 100) : 0;
  const batchCurrentFile = batchState?.items[batchState.currentIndex]?.fileName || '';

  return (
    <div className="inv-page">
      {/* Header & thao tác chính */}
      <div className="inv-mode-bar">
        <h1 className="text-2xl font-bold text-slate-900 uppercase">Hóa đơn &amp; Chứng từ</h1>

        <div className="inv-header-actions">
          {viewMode === 'purchase' && (
            <>
              <button
                type="button"
                onClick={onImportFromEmail}
                disabled={isUploading || pendingEmailCount === 0}
                className="inv-btn inv-btn--secondary"
                title={
                  pendingEmailCount > 0
                    ? `Đẩy ${pendingEmailCount} tệp đính kèm chưa xử lý từ Hộp thư Email`
                    : 'Chưa có tệp đính kèm mới cần đẩy từ Hộp thư Email'
                }
              >
                <Mail className="w-3.5 h-3.5 text-slate-600" />
                <span>Đẩy từ Email ({pendingEmailCount} tệp)</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                className="inv-btn inv-btn--primary"
              >
                {isUploading ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Plus className="w-3.5 h-3.5" />
                )}
                <span>{isUploading ? 'Đang bóc tách...' : 'Tải lên hóa đơn'}</span>
              </button>
            </>
          )}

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
      </div>

      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".pdf,.png,.jpg,.jpeg,.webp,.xml"
        className="inv-hidden-input"
        onChange={onFileChange}
      />

      {viewMode === 'sales' ? (
        <SalesInvoicesTab {...salesTabProps} />
      ) : (
        <>
          {/* Thanh tiến độ bóc tách tuần tự (ảnh 2) */}
          {batchState && batchState.items.length > 0 && (
            <div className="inv-batch-card">
              <div className="inv-batch-head">
                <div>
                  <h2 className="inv-batch-title">
                    {batchState.isRunning
                      ? `Đang bóc tách tuần tự (1 file/lượt): ${Math.min(batchDone + 1, batchTotal)}/${batchTotal} — ${batchCurrentFile}`
                      : batchState.isStopped
                        ? `Đã dừng bóc tách tuần tự: ${batchSavedCount}/${batchTotal} tệp đã lưu DB`
                        : `Hoàn tất bóc tách tuần tự: ${batchSavedCount}/${batchTotal} tệp đã lưu DB${batchErrCount > 0 ? ` • ${batchErrCount} lỗi` : ''}`}
                  </h2>
                  <p className="inv-batch-sub">
                    Mỗi tệp xong được đánh dấu Đã xử lý &amp; lưu DB ngay — lần bấm tiếp theo sẽ chỉ lấy các tệp mới còn lại.
                  </p>
                </div>

                {batchState.isRunning ? (
                  <button
                    type="button"
                    onClick={onStopBatch}
                    className="inv-btn inv-btn--danger-outline"
                  >
                    <Square className="w-3 h-3 fill-current" />
                    <span>Dừng giữa chừng</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onCloseBatch}
                    className="inv-btn inv-btn--secondary"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Đóng</span>
                  </button>
                )}
              </div>

              <div className="inv-batch-track">
                <div className="inv-batch-fill" style={{ width: `${batchPercent}%` }} />
              </div>

              <div className="inv-batch-list">
                {batchState.items.map((item, idx) => (
                  <div key={item.key} className="inv-batch-row">
                    <div className="inv-batch-file" title={item.fileName}>
                      <span className="text-slate-400 shrink-0">{idx + 1}.</span>
                      <span className="inv-batch-filename">{item.fileName}</span>
                      {item.fileSize != null && (
                        <span className="inv-batch-size">({formatFileSize(item.fileSize)})</span>
                      )}
                    </div>

                    {item.status === 'DONE' && (
                      <span className="inv-batch-pill inv-batch-pill--done">
                        <Check className="w-3 h-3" />
                        <span>Đã lưu DB</span>
                      </span>
                    )}
                    {item.status === 'PROCESSING' && (
                      <span className="inv-batch-pill inv-batch-pill--processing">
                        <RefreshCw className="w-3 h-3 animate-spin" />
                        <span>Đang bóc tách...</span>
                      </span>
                    )}
                    {item.status === 'PENDING' && (
                      <span className="inv-batch-pill inv-batch-pill--pending">Chờ xử lý</span>
                    )}
                    {item.status === 'STOPPED' && (
                      <span className="inv-batch-pill inv-batch-pill--pending">Đã dừng</span>
                    )}
                    {item.status === 'ERROR' && (
                      <span
                        className="inv-batch-pill inv-batch-pill--error"
                        title={item.errorMessage}
                      >
                        Lỗi
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Thanh tab trạng thái */}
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

          {/* Thanh tìm kiếm & chuyển chế độ Danh sách / Đối chiếu */}
          <div className="inv-filter-toolbar">
            <div className="inv-filter-left">
              <div className="inv-search-wrap">
                <Search className="w-3.5 h-3.5 inv-search-icon" />
                <input
                  type="text"
                  value={purchaseSearch}
                  onChange={(e) => onChangePurchaseSearch(e.target.value)}
                  placeholder="Tìm số HĐ, nhà cung cấp, MST..."
                  className="inv-search-input"
                />
              </div>

              <div className="inv-display-toggle" role="group" aria-label="Chế độ hiển thị">
                <button
                  type="button"
                  onClick={() => onChangePurchaseDisplayMode('list')}
                  className={`inv-display-btn ${
                    purchaseDisplayMode === 'list' ? 'inv-display-btn--active' : ''
                  }`}
                >
                  <List className="w-3.5 h-3.5" />
                  <span>Danh sách</span>
                </button>
                <button
                  type="button"
                  disabled={totalInvoices === 0}
                  onClick={() => onChangePurchaseDisplayMode('split')}
                  className={`inv-display-btn disabled:opacity-50 ${
                    purchaseDisplayMode === 'split' ? 'inv-display-btn--active' : ''
                  }`}
                >
                  <Columns2 className="w-3.5 h-3.5" />
                  <span>Đối chiếu</span>
                </button>
              </div>
            </div>

            {purchaseDisplayMode === 'split' && totalInvoices > 0 && currentInvoice && (
              <div className="inv-nav-wrap">
                <span>Đang đối chiếu:</span>
                <span className="inv-nav-code">HD-{currentInvoice.invoiceNumber || '—'}</span>
                <span className="inv-nav-supplier" title={currentInvoice.supplierName}>
                  ({currentInvoice.supplierName})
                </span>
                {(String(currentInvoice.id) === String(newlyUploadedId) ||
                  currentPosition === newlyUploadedIndex) && (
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

          {/* NỘI DUNG: CHẾ ĐỘ DANH SÁCH (ẢNH 1 & 3) */}
          {purchaseDisplayMode === 'list' && (
            isLoading ? (
              <div className="inv-list-card">
                <div className="opc-table-wrap">
                  <table className="opc-table">
                    <thead>
                      <tr>
                        <th className="opc-th-center">STT</th>
                        <th>Số hóa đơn</th>
                        <th>Ngày lập</th>
                        <th>Nhà cung cấp</th>
                        <th>MST người mua</th>
                        <th className="opc-th-right">Tổng tiền</th>
                        <th className="opc-th-center">Trạng thái</th>
                        <th className="opc-th-center">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody>
                      <SkeletonTableRows rows={6} cols={8} />
                    </tbody>
                  </table>
                </div>
              </div>
            ) : invoicesList.length === 0 ? (
              <div className="inv-empty-state">
                <FileText className="w-11 h-11 text-slate-300 mx-auto mb-3" />
                <p className="text-slate-900 text-sm font-bold">
                  {activeTab === 'ALL' && !purchaseSearch.trim()
                    ? `${tenant.shortCompanyLabel} chưa có hóa đơn đầu vào nào`
                    : 'Không tìm thấy hóa đơn phù hợp trong mục này'}
                </p>
                <p className="text-slate-500 text-xs mt-1.5 mb-5">
                  Bấm <strong>+ Tải lên hóa đơn</strong> (chọn 1 hoặc nhiều file, chạy tuần tự từng file) hoặc{' '}
                  <strong>Đẩy từ Email</strong> để AI bóc tách.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploading}
                    className="inv-btn inv-btn--primary"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{isUploading ? 'Đang bóc tách...' : 'Tải lên hóa đơn'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onImportFromEmail}
                    disabled={isUploading || pendingEmailCount === 0}
                    className="inv-btn inv-btn--secondary"
                  >
                    <Mail className="w-3.5 h-3.5 text-slate-600" />
                    <span>Đẩy {pendingEmailCount} tệp từ Email</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="inv-list-card">
                <div className="opc-table-wrap">
                  <table className="opc-table">
                    <thead>
                      <tr>
                        <th className="opc-th-center">STT</th>
                        <th>Số hóa đơn</th>
                        <th>Ngày lập</th>
                        <th>Nhà cung cấp</th>
                        <th>MST người mua</th>
                        <th className="opc-th-right">Tổng tiền</th>
                        <th className="opc-th-center">Trạng thái</th>
                        <th className="opc-th-center">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody>
                      {invoicesList.map((inv, idx) => {
                        const statusMeta = getPurchaseStatusMeta(inv);
                        const stt = (purchasePage - 1) * purchasePageLimit + idx + 1;
                        return (
                          <tr key={inv.id} className={statusMeta.rowCls}>
                            <td className="opc-stt">{stt}</td>
                            <td className="opc-code">{inv.invoiceNumber || '—'}</td>
                            <td className="opc-nowrap">{formatVnDate(inv.invoiceDate)}</td>
                            <td>
                              <div className="inv-supplier-name">{inv.supplierName}</div>
                              <div className="inv-supplier-tax">
                                MST bán: {inv.sellerTaxCode || '—'}
                              </div>
                            </td>
                            <td
                              className={`opc-nowrap ${
                                inv.buyerTaxStatus === 'MISMATCHED' ? 'inv-tax-mismatch' : ''
                              }`}
                            >
                              {inv.buyerTaxCode || '—'}
                            </td>
                            <td className="opc-td-right opc-nowrap font-bold text-slate-900">
                              {formatVND(Number(inv.totalAmount) || 0)}
                            </td>
                            <td className="opc-td-center">
                              <span className={statusMeta.cls}>{statusMeta.label}</span>
                            </td>
                            <td className="opc-td-center">
                              <button
                                type="button"
                                onClick={() => onOpenSplitAt(idx)}
                                className="opc-link inline-flex items-center gap-1.5"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Đối chiếu</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {purchaseTotalPages > 1 && (
                  <div className="inv-table-footer">
                    <span>
                      Hiển thị {(purchasePage - 1) * purchasePageLimit + 1}–
                      {Math.min(purchasePage * purchasePageLimit, totalInvoices)} / {totalInvoices} hóa đơn
                    </span>
                    <div className="inv-pager">
                      <button
                        type="button"
                        disabled={purchasePage <= 1}
                        onClick={() => onChangePurchasePage(purchasePage - 1)}
                        className="inv-pager-btn"
                        title="Trang trước"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <span className="px-2 font-semibold text-slate-700">
                        Trang {purchasePage} / {purchaseTotalPages}
                      </span>
                      <button
                        type="button"
                        disabled={purchasePage >= purchaseTotalPages}
                        onClick={() => onChangePurchasePage(purchasePage + 1)}
                        className="inv-pager-btn"
                        title="Trang sau"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )
          )}

          {/* NỘI DUNG: CHẾ ĐỘ ĐỐI CHIẾU SPLIT-VIEW (ẢNH 4) */}
          {purchaseDisplayMode === 'split' && (
            isLoading ? (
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
                            ? 'inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 whitespace-nowrap'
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
                <FileText className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                <p className="text-slate-600 font-semibold">Chưa có hóa đơn nào để đối chiếu</p>
                <div className="flex flex-wrap items-center justify-center gap-2 mt-4">
                  <button
                    type="button"
                    onClick={() => onChangePurchaseDisplayMode('list')}
                    className="inv-btn inv-btn--secondary"
                  >
                    <List className="w-3.5 h-3.5" />
                    <span>Danh sách</span>
                  </button>
                </div>
              </div>
            )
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
