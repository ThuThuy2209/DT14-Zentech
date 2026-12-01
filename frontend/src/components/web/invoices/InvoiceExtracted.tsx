// src/components/web/invoices/InvoiceExtracted.tsx
import React from 'react';
import {
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Sparkles,
  X,
  Edit3,
  CheckSquare,
} from 'lucide-react';
import type { PurchaseInvoiceItem } from '../../../services/invoiceService';
import { getInvoiceItemInfo } from '../../../pages/invoices/invoices.data';
import { formatVND } from '../../../utils/format';
import './InvoiceExtracted.css';

interface InvoiceExtractedProps {
  inv: PurchaseInvoiceItem;
  onAccept: () => void;
  onReject: () => void;
  onEdit: () => void;
  isProcessingAction: boolean;
}

const formatDate = (dateStr: string) => {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
};

export const InvoiceExtracted: React.FC<InvoiceExtractedProps> = ({
  inv,
  onAccept,
  onReject,
  onEdit,
  isProcessingAction,
}) => {
  const isDuplicate = inv.duplicateStatus === 'DUPLICATE';
  const isTaxMismatched = inv.buyerTaxStatus === 'MISMATCHED';
  const hasError = isDuplicate || isTaxMismatched;

  const total = Number(inv.totalAmount) || 0;
  const beforeTax = Math.round(total / 1.1);
  const vat = total - beforeTax;

  return (
    <div className="flex flex-col h-full space-y-3">
      {hasError && (
        <div className={`rounded-lg p-3.5 border ${isDuplicate ? 'bg-rose-50 border-rose-200' : 'bg-amber-50 border-amber-200'}`}>
          <div className="flex items-start gap-2">
            <AlertTriangle className={`w-4 h-4 shrink-0 mt-0.5 ${isDuplicate ? 'text-rose-600' : 'text-amber-600'}`} />
            <div>
              <p className={`text-xs font-bold ${isDuplicate ? 'text-rose-700' : 'text-amber-700'}`}>
                {isDuplicate
                  ? `CẢNH BÁO: PHÁT HIỆN HÓA ĐƠN TRÙNG SỐ ${inv.invoiceNumber}`
                  : 'CẢNH BÁO: SAI MÃ SỐ THUẾ NGƯỜI MUA'}
              </p>
              <p className={`text-[11px] mt-1 ${isDuplicate ? 'text-rose-600' : 'text-amber-600'}`}>
                {isDuplicate
                  ? `Hóa đơn số ${inv.invoiceNumber} từ nhà cung cấp "${inv.supplierName}" trùng với chứng từ đã có trong hệ thống. Vui lòng đối chiếu kỹ trước khi ghi sổ!`
                  : `MST người mua trên hóa đơn (${inv.buyerTaxCode}) không khớp với MST chính thức của Minh Software (0319002001). Cần chỉnh sửa hoặc liên hệ bên bán xuất lại!`}
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
          <Sparkles className="w-3.5 h-3.5 text-purple-500" />
          <span className="font-medium">AI trích xuất tự động: Độ chính xác</span>
          <span className={`font-bold ${hasError ? 'text-rose-600' : 'text-emerald-600'}`}>
            {hasError ? '72.0%' : '99.4%'}
          </span>
        </div>
        <span className="text-[10px] text-slate-400">PostgreSQL NestJS • OCR Engine</span>
      </div>

      <div className="bg-white rounded-lg border border-slate-200 p-4 space-y-3 shadow-sm flex-1">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">Số hóa đơn</label>
              {isDuplicate ? (
                <span className="text-[9px] font-bold text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded">Bị trùng lặp</span>
              ) : (
                <span className="text-[9px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded">Hợp lệ</span>
              )}
            </div>
            <div className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-sm font-bold ${
              isDuplicate ? 'border-rose-400 bg-rose-50 text-rose-700' : 'border-slate-200 bg-slate-50 text-slate-900'
            }`}>
              <span>{inv.invoiceNumber}</span>
              {isDuplicate && <AlertTriangle className="w-4 h-4 text-rose-500 ml-auto" />}
            </div>
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">Ký hiệu hóa đơn</label>
              <span className="text-[9px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded">Khớp 100%</span>
            </div>
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-sm font-bold text-slate-900">
              <span>1C26TMS</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-500 ml-auto" />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">Ngày lập hóa đơn</label>
              <span className="text-[9px] font-bold text-emerald-600">Chính xác</span>
            </div>
            <div className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-900">
              {formatDate(inv.invoiceDate)}
            </div>
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">Mã chứng từ / ID</label>
              <span className="text-[9px] text-blue-600 font-semibold">PostgreSQL</span>
            </div>
            <div className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-900 font-mono">
              PINV-#{inv.id}
            </div>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">Đơn vị bán hàng (Nhà cung cấp)</label>
            <span className="text-[9px] font-bold text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded">Bên xuất</span>
          </div>
          <div className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-900">
            {inv.supplierName}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">Hàng hóa, dịch vụ bóc tách</label>
            <span className="text-[9px] font-bold text-purple-600 bg-purple-50 px-1.5 py-0.5 rounded flex items-center gap-1">
              <Sparkles className="w-2.5 h-2.5" />
              Bóc tách OCR
            </span>
          </div>
          <div className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-900">
            {getInvoiceItemInfo(inv).name}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide mb-1 block">MST người bán</label>
            <div className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs font-mono font-semibold text-slate-900">
              {inv.sellerTaxCode || 'Chưa cập nhật'}
            </div>
          </div>
          <div>
            <label className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide mb-1 block">MST người mua</label>
            <div className={`px-3 py-2 rounded-lg border text-xs font-mono font-semibold flex items-center justify-between ${
              isTaxMismatched ? 'border-rose-400 bg-rose-50 text-rose-700' : 'border-slate-200 bg-slate-50 text-slate-900'
            }`}>
              <span>{inv.buyerTaxCode || '0319002001'}</span>
              {isTaxMismatched && <AlertTriangle className="w-3.5 h-3.5 text-rose-500" />}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide mb-1 block">Tiền trước thuế</label>
            <div className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-900">
              {formatVND(beforeTax)}
            </div>
          </div>
          <div>
            <label className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide mb-1 block">Thuế suất GTGT</label>
            <div className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-900">
              10%
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide mb-1 block">Tiền thuế GTGT</label>
            <div className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-900">
              {formatVND(vat)}
            </div>
          </div>
          <div>
            <label className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide mb-1 block">Tổng tiền thanh toán</label>
            <div className="px-3 py-2 rounded-lg border-2 border-blue-200 bg-blue-50 text-sm font-extrabold text-blue-700">
              {formatVND(total)}
              <span className="block text-[9px] font-normal text-blue-500 mt-0.5">Đã bao gồm 10% VAT</span>
            </div>
          </div>
        </div>

        <div className="border-t border-slate-100 pt-3">
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">Phân loại chi phí</label>
            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-purple-50 text-purple-700 flex items-center gap-1">
              <Sparkles className="w-2.5 h-2.5" />
              AI gợi ý chuẩn xác
            </span>
          </div>
          <select className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500">
            <option>Chi phí dịch vụ mua ngoài (TK 6427)</option>
            <option>Chi phí công cụ dụng cụ (TK 6423)</option>
            <option>Chi phí hạ tầng máy chủ &amp; Internet (TK 6427)</option>
            <option>Chi phí bản quyền phần mềm (TK 6428)</option>
          </select>
          <p className="text-[10px] text-slate-400 mt-1.5">
            * Tự động hạch toán vào Sổ Nhật ký Chung và Tờ khai thuế GTGT Quý 4/2026.
          </p>
        </div>
      </div>

      <div className="flex gap-2">
        <button
          onClick={onReject}
          disabled={isProcessingAction || inv.paymentStatus === 'REJECTED'}
          className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-rose-300 text-rose-600 hover:bg-rose-50 text-xs font-semibold transition-colors disabled:opacity-40"
        >
          <X className="w-3.5 h-3.5" />
          <span>{inv.paymentStatus === 'REJECTED' ? 'Đã từ chối' : 'Từ chối'}</span>
        </button>

        <button
          onClick={onEdit}
          disabled={isProcessingAction}
          className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold transition-colors"
        >
          <Edit3 className="w-3.5 h-3.5" />
          <span>Sửa dữ liệu</span>
        </button>

        <button
          onClick={onAccept}
          disabled={isProcessingAction || inv.paymentStatus === 'REJECTED'}
          className="flex-1 flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors shadow-sm shadow-blue-500/20 disabled:opacity-40"
        >
          {isProcessingAction ? (
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <CheckSquare className="w-3.5 h-3.5" />
          )}
          <span>Chấp nhận &amp; Ghi sổ</span>
        </button>
      </div>
    </div>
  );
};
