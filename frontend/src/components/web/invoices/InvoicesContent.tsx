// src/components/web/invoices/InvoicesContent.tsx
import React from 'react';
import {
  Upload, ChevronLeft, ChevronRight, ZoomIn, ZoomOut,
  RefreshCw, Download, CheckCircle2, Sparkles, X, ScanLine,
  Mail, AlertCircle,
} from 'lucide-react';
import type { PurchaseInvoiceItem, UpdatePurchaseInvoicePayload } from '../../../services/invoiceService';
import type { InvoiceApiNotice, InvoiceTabCounts, InvoiceTabKey } from '../../../pages/invoices/invoices.types';
import { InvoiceDocument } from './InvoiceDocument';
import { InvoiceExtracted } from './InvoiceExtracted';
import { InvoiceEditModal } from './InvoiceEditModal';
import './InvoicesContent.css';

interface InvoicesContentProps {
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
}

export const InvoicesContent: React.FC<InvoicesContentProps> = ({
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
}) => {
  const tabsConfig = [
    { key: 'ALL' as const, label: 'Tất cả', count: tabCounts.all },
    { key: 'NEEDS_REVIEW' as const, label: 'Cần duyệt', count: tabCounts.needsReview, urgent: true },
    { key: 'VALID' as const, label: 'Hợp lệ', count: tabCounts.valid },
    { key: 'REJECTED' as const, label: 'Từ chối', count: tabCounts.rejected },
  ];

  return (
    <div className="space-y-4">
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.png,.jpg,.jpeg,.xml"
        className="hidden"
        onChange={onFileChange}
      />

      {apiNotice && (
        <div
          className={`p-3.5 rounded-lg text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-sm animate-in fade-in duration-200 ${
            apiNotice.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-rose-50 text-rose-800 border border-rose-200'
          }`}
        >
          <div className="flex items-center gap-2 flex-wrap">
            {apiNotice.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span className="font-semibold">{apiNotice.message}</span>
            {newlyUploadedIndex !== null && totalInvoices > 0 && (
              <button
                type="button"
                onClick={onJumpToNewlyUploaded}
                className="ml-2 px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg text-[11px] shadow-xs transition-all cursor-pointer flex items-center gap-1"
              >
                <span>Xem ngay hóa đơn vừa tải ({newlyUploadedIndex + 1}/{totalInvoices})</span>
                <span>→</span>
              </button>
            )}
          </div>
          <button
            onClick={onDismissNotice}
            className="text-slate-400 hover:text-slate-600 p-0.5 rounded self-end sm:self-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 1. Vùng Upload kéo thả */}
      <div className="bg-white border-2 border-dashed border-blue-200 rounded-lg p-5 flex flex-col md:flex-row items-center gap-4 hover:border-blue-400 hover:bg-blue-50/30 transition-all cursor-pointer group">
        <div
          onClick={() => fileInputRef.current?.click()}
          className="w-12 h-12 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 group-hover:bg-blue-100 transition-colors"
        >
          {isUploading ? <RefreshCw className="w-6 h-6 animate-spin text-blue-600" /> : <Upload className="w-6 h-6" />}
        </div>
        <div onClick={() => fileInputRef.current?.click()} className="flex-1 text-center md:text-left">
          <h3 className="text-sm font-bold text-slate-800">
            Kéo thả file ảnh hoặc PDF hóa đơn GTGT vào đây để AI tự động bóc tách (OCR)
          </h3>
          <p className="text-[11px] text-slate-500 mt-1">
            Hỗ trợ định dạng PDF, JPG, PNG, XML hóa đơn điện tử theo chuẩn Tổng cục Thuế Việt Nam (Nghị định 123/2020/NĐ-CP)
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="flex items-center gap-1 px-2.5 py-1.5 bg-purple-50 text-purple-700 text-[10px] font-bold rounded-lg border border-purple-100">
            <Sparkles className="w-3 h-3" /> AI OCR v2.4
          </span>

          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg shadow-sm transition-colors disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5 rotate-180" />
            <span>{isUploading ? 'Đang bóc tách...' : 'Chọn file từ máy'}</span>
          </button>

          <button
            onClick={onSyncDemo}
            disabled={isSyncing}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg shadow-sm shadow-blue-500/20 transition-colors disabled:opacity-50"
            title="Đồng bộ lại bộ 25 hóa đơn mẫu"
          >
            {isSyncing ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Mail className="w-3.5 h-3.5" />}
            <span>{isSyncing ? 'Đang đồng bộ...' : 'Đồng bộ 25 HĐ mẫu'}</span>
          </button>
        </div>
      </div>

      {/* 2. Thanh Tab lọc + Điều hướng hóa đơn */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg p-1 shadow-sm">
          {tabsConfig.map((tab) => (
            <button
              key={tab.key}
              onClick={() => onChangeTab(tab.key)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                activeTab === tab.key
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold ${
                  activeTab === tab.key
                    ? 'bg-white/20 text-white'
                    : tab.urgent && tab.count > 0
                      ? 'bg-rose-100 text-rose-600'
                      : 'bg-slate-100 text-slate-600'
                }`}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        {totalInvoices > 0 && currentInvoice && (
          <div className="flex items-center gap-2 text-xs text-slate-500 flex-wrap justify-end">
            <span className="font-medium flex items-center gap-1.5">
              <span>Đang đối chiếu:</span>
              <span className="text-blue-600 font-bold font-mono">HD-{currentInvoice.invoiceNumber}</span>
              <span className="text-slate-600 font-semibold truncate max-w-[200px]" title={currentInvoice.supplierName}>
                ({currentInvoice.supplierName})
              </span>
              {(String(currentInvoice.id) === String(newlyUploadedId) || currentIndex === newlyUploadedIndex) && (
                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-purple-100 text-purple-700 border border-purple-200 animate-pulse shrink-0">
                  ✨ Vừa tải lên
                </span>
              )}
            </span>
            <div className="flex items-center gap-1.5 ml-2">
              <button
                onClick={onPrev}
                disabled={currentIndex === 0}
                className="w-7 h-7 flex items-center justify-center rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-slate-600 cursor-pointer"
                title="Hóa đơn trước"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-1 bg-white border border-slate-300 rounded-lg px-1.5 py-0.5 shadow-2xs">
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
                  className="w-9 h-6 text-center font-bold text-blue-700 bg-blue-50/60 border border-blue-200 rounded text-xs focus:outline-hidden focus:ring-2 focus:ring-blue-500/30 focus:bg-white transition-all cursor-text"
                  title={`Xóa hoặc nhập số thứ tự hóa đơn (1 - ${totalInvoices}) rồi nhấn Enter để chuyển đến`}
                />
                <span className="text-slate-400 font-semibold text-xs">/</span>
                <span className="font-bold text-slate-700 text-xs pr-1">{totalInvoices}</span>
              </div>

              <button
                onClick={onNext}
                disabled={currentIndex >= totalInvoices - 1}
                className="w-7 h-7 flex items-center justify-center rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-slate-600 cursor-pointer"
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
        <div className="bg-white rounded-lg border border-slate-200 p-16 text-center shadow-sm">
          <RefreshCw className="w-8 h-8 text-blue-600 animate-spin mx-auto mb-3" />
          <p className="text-sm font-semibold text-slate-700">Đang tải dữ liệu hóa đơn từ PostgreSQL Backend...</p>
        </div>
      ) : totalInvoices > 0 && currentInvoice ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-100 bg-slate-50/80">
              <div className="flex items-center gap-2">
                <button className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors text-slate-600" title="Phóng to">
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors text-slate-600" title="Thu nhỏ">
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={onRefresh}
                  className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors text-slate-600"
                  title="Tải lại"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
                <span className="text-[11px] text-slate-500 font-medium ml-1">Trang 1/1</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-1 rounded-lg border border-emerald-200">
                  <CheckCircle2 className="w-3 h-3" />
                  Bản gốc điện tử hợp lệ
                </span>
                <button
                  onClick={() => alert(`Tải xuống hóa đơn: HD_${currentInvoice.invoiceNumber}.pdf`)}
                  className="flex items-center gap-1 text-[10px] text-slate-600 hover:text-slate-800 font-medium px-2 py-1 rounded-lg hover:bg-slate-100 transition-colors"
                >
                  <Download className="w-3 h-3" />
                  Tải file gốc
                </button>
              </div>
            </div>

            <div className="p-4 overflow-y-auto max-h-[600px]">
              <InvoiceDocument inv={currentInvoice} />
            </div>
          </div>

          <div className="overflow-y-auto max-h-[680px] pr-1">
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
        <div className="bg-white rounded-lg border border-slate-200 p-12 text-center shadow-sm">
          <ScanLine className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-600 font-semibold">Chưa có hóa đơn nào trong tab này</p>
          <p className="text-slate-400 text-xs mt-1 mb-4">
            Bạn có thể bấm nút "Đồng bộ 25 HĐ mẫu" ở trên hoặc chọn file tải lên để bắt đầu đối chiếu.
          </p>
          <button
            onClick={onSyncDemo}
            disabled={isSyncing}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg shadow-sm transition-all"
          >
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
    </div>
  );
};
