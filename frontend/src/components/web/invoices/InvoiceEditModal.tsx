// src/components/web/invoices/InvoiceEditModal.tsx
import React from 'react';
import { RefreshCw, X, Edit3 } from 'lucide-react';
import type { PurchaseInvoiceItem, UpdatePurchaseInvoicePayload } from '../../../services/invoiceService';
import './InvoiceEditModal.css';

interface InvoiceEditModalProps {
  editingInvoice: PurchaseInvoiceItem | null;
  editForm: UpdatePurchaseInvoicePayload;
  onChangeForm: (form: UpdatePurchaseInvoicePayload) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  isProcessingAction: boolean;
}

export const InvoiceEditModal: React.FC<InvoiceEditModalProps> = ({
  editingInvoice,
  editForm,
  onChangeForm,
  onClose,
  onSubmit,
  isProcessingAction,
}) => {
  if (!editingInvoice) return null;

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg max-w-lg w-full p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <Edit3 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-base text-slate-900">Chỉnh sửa thông tin bóc tách</h3>
              <p className="text-xs text-slate-400">Hóa đơn #{editingInvoice.id} • PATCH /api/v1/purchase-invoices/{editingInvoice.id}</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 p-1 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="pt-4 space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Đơn vị bán hàng (Nhà cung cấp) <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={editForm.supplierName}
              onChange={(e) => onChangeForm({ ...editForm, supplierName: e.target.value })}
              className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Số hóa đơn</label>
              <input
                type="text"
                required
                value={editForm.invoiceNumber}
                onChange={(e) => onChangeForm({ ...editForm, invoiceNumber: e.target.value })}
                className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 font-mono font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tổng tiền thanh toán (VNĐ)</label>
              <input
                type="number"
                required
                value={editForm.totalAmount}
                onChange={(e) => onChangeForm({ ...editForm, totalAmount: Number(e.target.value) })}
                className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">MST người bán</label>
              <input
                type="text"
                value={editForm.sellerTaxCode || ''}
                onChange={(e) => onChangeForm({ ...editForm, sellerTaxCode: e.target.value })}
                className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">MST người mua</label>
              <input
                type="text"
                value={editForm.buyerTaxCode || ''}
                onChange={(e) => onChangeForm({ ...editForm, buyerTaxCode: e.target.value })}
                className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg transition-colors"
            >
              Hủy bỏ
            </button>
            <button
              type="submit"
              disabled={isProcessingAction}
              className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg shadow-sm shadow-blue-500/20 transition-all flex items-center gap-1.5"
            >
              {isProcessingAction && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
              <span>{isProcessingAction ? 'Đang lưu...' : 'Lưu thay đổi'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
