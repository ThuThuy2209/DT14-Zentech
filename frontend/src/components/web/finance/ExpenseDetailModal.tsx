// src/components/web/finance/ExpenseDetailModal.tsx
import React from 'react';
import { Download, FileText, Paperclip, RefreshCw, X } from 'lucide-react';
import type { ExpenseDocumentInfo, ExpenseItem } from '../../../services/financeService';
import { formatVnDate } from '../../../utils/dateVn';

interface ExpenseDetailModalProps {
  isOpen: boolean;
  isLoading: boolean;
  expense: ExpenseItem | null;
  downloadingDocId: number | null;
  onClose: () => void;
  onDownloadDocument: (doc: ExpenseDocumentInfo) => void;
  formatVND: (num: number) => string;
}

function formatFileSize(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const ExpenseDetailModal: React.FC<ExpenseDetailModalProps> = ({
  isOpen,
  isLoading,
  expense,
  downloadingDocId,
  onClose,
  onDownloadDocument,
  formatVND,
}) => {
  if (!isOpen) return null;

  const doc = expense?.document || null;
  const isPaid = expense?.status === 'PAID';
  const isCancelled = expense?.status === 'CANCELLED';

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[600px] max-h-[90vh] bg-white border border-slate-300 rounded-md shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base font-bold text-slate-900">Chi tiết khoản chi</h3>
              {expense && (
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold border ${
                    isPaid
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : isCancelled
                        ? 'bg-slate-100 text-slate-600 border-slate-200'
                        : 'bg-amber-50 text-amber-700 border-amber-200'
                  }`}
                >
                  {isPaid ? 'Đã thanh toán' : isCancelled ? 'Đã hủy' : 'Chưa thanh toán'}
                </span>
              )}
            </div>
            {expense && (
              <p className="text-xs text-slate-500 mt-0.5">{expense.category}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 p-1 rounded cursor-pointer"
            aria-label="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {isLoading && !expense ? (
            <div className="py-10 text-center text-xs text-slate-500">
              <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-[#197a42]" />
              Đang tải chi tiết khoản chi...
            </div>
          ) : !expense ? (
            <p className="py-8 text-center text-xs text-slate-400">
              Không tìm thấy thông tin khoản chi.
            </p>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 bg-slate-50 border border-slate-200 rounded-md text-xs">
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-500">Số tiền</div>
                  <div className="mt-0.5 text-sm font-bold text-rose-600 tabular-nums">
                    -{formatVND(Number(expense.amount) || 0)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-500">
                    Ngày phát sinh
                  </div>
                  <div className="mt-0.5 font-semibold text-slate-900">
                    {formatVnDate(expense.expenseDate)}
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <div className="text-[10px] font-bold uppercase text-slate-500">Diễn giải</div>
                  <div className="mt-0.5 font-medium text-slate-800 whitespace-pre-wrap break-words">
                    {expense.description || '—'}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                  <Paperclip className="w-3.5 h-3.5 text-slate-500" />
                  <span>Tài liệu đính kèm</span>
                  {isLoading && <RefreshCw className="w-3 h-3 animate-spin text-slate-400" />}
                </div>

                {doc ? (
                  <div className="flex items-center justify-between gap-3 p-3 border border-slate-200 rounded-md bg-white">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded bg-emerald-50 text-[#197a42] flex items-center justify-center shrink-0">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 truncate">
                          {doc.documentName}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {[doc.fileType, formatFileSize(doc.fileSize)].filter(Boolean).join(' · ') ||
                            'Chứng từ đính kèm'}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={downloadingDocId === doc.id}
                      onClick={() => onDownloadDocument(doc)}
                      className="opc-link shrink-0"
                    >
                      {downloadingDocId === doc.id ? (
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                      <span>{downloadingDocId === doc.id ? 'Đang tải...' : 'Tải xuống'}</span>
                    </button>
                  </div>
                ) : (
                  <div className="p-4 border border-dashed border-slate-200 rounded-md bg-slate-50/70 text-center text-xs text-slate-500">
                    Khoản chi này không có tài liệu đính kèm.
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="opc-link opc-link--muted"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
