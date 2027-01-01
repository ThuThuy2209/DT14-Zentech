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
    <div className="inv-modal-overlay">
      <div className="inv-modal-dialog">
        <div className="inv-modal-header">
          <div className="inv-modal-header-left">
            <div className="inv-modal-icon-box">
              <Edit3 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="inv-modal-title">Chỉnh sửa thông tin bóc tách</h3>
              <p className="inv-modal-sub">
                {editingInvoice.invoiceNumber
                  ? `Số HĐ: ${editingInvoice.invoiceNumber}${editingInvoice.supplierName ? ` • ${editingInvoice.supplierName}` : ''}`
                  : editingInvoice.supplierName || 'Hóa đơn mua vào'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="inv-modal-close">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="inv-modal-form">
          <div>
            <label className="inv-modal-label">
              Đơn vị bán hàng (Nhà cung cấp) <span className="inv-modal-required">*</span>
            </label>
            <input
              type="text"
              required
              value={editForm.supplierName}
              onChange={(e) => onChangeForm({ ...editForm, supplierName: e.target.value })}
              className="inv-modal-input"
            />
          </div>

          <div className="inv-modal-grid-2">
            <div>
              <label className="inv-modal-label">Số hóa đơn</label>
              <input
                type="text"
                required
                value={editForm.invoiceNumber}
                onChange={(e) => onChangeForm({ ...editForm, invoiceNumber: e.target.value })}
                className="inv-modal-input inv-modal-input--mono"
              />
            </div>
            <div>
              <label className="inv-modal-label">Tổng tiền thanh toán (VNĐ)</label>
              <input
                type="number"
                required
                min={0}
                value={editForm.totalAmount}
                onChange={(e) => onChangeForm({ ...editForm, totalAmount: Number(e.target.value) })}
                className="inv-modal-input"
              />
            </div>
          </div>

          <div className="inv-modal-grid-2">
            <div>
              <label className="inv-modal-label">Tiền trước thuế (VNĐ)</label>
              <input
                type="number"
                min={0}
                value={editForm.subtotal ?? ''}
                onChange={(e) => {
                  const nextSubtotal = e.target.value === '' ? undefined : Number(e.target.value);
                  const currentTax = editForm.taxAmount ?? 0;
                  onChangeForm({
                    ...editForm,
                    subtotal: nextSubtotal,
                    totalAmount:
                      nextSubtotal !== undefined
                        ? Math.round((nextSubtotal + currentTax) * 100) / 100
                        : editForm.totalAmount,
                  });
                }}
                className="inv-modal-input"
              />
            </div>
            <div>
              <label className="inv-modal-label">Tiền thuế GTGT (VNĐ)</label>
              <input
                type="number"
                min={0}
                value={editForm.taxAmount ?? ''}
                onChange={(e) => {
                  const nextTax = e.target.value === '' ? undefined : Number(e.target.value);
                  const currentSubtotal = editForm.subtotal ?? 0;
                  onChangeForm({
                    ...editForm,
                    taxAmount: nextTax,
                    totalAmount:
                      nextTax !== undefined && editForm.subtotal !== undefined
                        ? Math.round((currentSubtotal + nextTax) * 100) / 100
                        : editForm.totalAmount,
                  });
                }}
                className="inv-modal-input"
              />
            </div>
          </div>

          <div className="inv-modal-grid-2">
            <div>
              <label className="inv-modal-label">Ngày lập hóa đơn</label>
              <input
                type="date"
                value={editForm.invoiceDate || ''}
                onChange={(e) => onChangeForm({ ...editForm, invoiceDate: e.target.value })}
                className="inv-modal-input"
              />
            </div>
            <div>
              <label className="inv-modal-label">Hạn thanh toán</label>
              <input
                type="date"
                value={editForm.dueDate || ''}
                onChange={(e) => onChangeForm({ ...editForm, dueDate: e.target.value })}
                className="inv-modal-input"
              />
            </div>
          </div>

          <div className="inv-modal-grid-2">
            <div>
              <label className="inv-modal-label">MST người bán</label>
              <input
                type="text"
                value={editForm.sellerTaxCode || ''}
                onChange={(e) => onChangeForm({ ...editForm, sellerTaxCode: e.target.value })}
                className="inv-modal-input inv-modal-input--mono"
              />
            </div>
            <div>
              <label className="inv-modal-label">MST người mua</label>
              <input
                type="text"
                value={editForm.buyerTaxCode || ''}
                onChange={(e) => onChangeForm({ ...editForm, buyerTaxCode: e.target.value })}
                className="inv-modal-input inv-modal-input--mono"
              />
            </div>
          </div>

          <div className="inv-modal-footer">
            <button type="button" onClick={onClose} className="inv-modal-btn inv-modal-btn--cancel">
              Hủy bỏ
            </button>
            <button
              type="submit"
              disabled={isProcessingAction}
              className="inv-modal-btn inv-modal-btn--submit"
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
