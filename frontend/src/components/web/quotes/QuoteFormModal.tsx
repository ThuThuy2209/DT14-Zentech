// src/components/web/quotes/QuoteFormModal.tsx
import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button, LoadingState, Modal } from '../../common';
import { PaymentScheduleEditor } from '../../common/PaymentScheduleEditor/PaymentScheduleEditor';
import type { CustomerItem } from '../../../services/customerService';
import type { CatalogServiceItem } from '../../../services/serviceCatalogService';
import type { QuotationItem } from '../../../services/quoteService';
import { formatVND } from '../../../utils/format';
import {
  computeLineFinancials,
  computeQuoteTotals,
  createEmptyLineItem,
  getEffectiveQuoteStatusMeta,
  type QuoteFormState,
  type QuoteLineFormItem,
} from './quoteHelpers';

interface QuoteFormModalProps {
  isOpen: boolean;
  editingQuote: QuotationItem | null;
  isLoadingEdit: boolean;
  isSubmitting: boolean;
  customers: CustomerItem[];
  catalogServices: CatalogServiceItem[];
  form: QuoteFormState;
  onChangeForm: (next: QuoteFormState) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

/**
 * Modal dùng chung cho Tạo mới (FR-28..31) và Cập nhật (FR-32) báo giá.
 * Hỗ trợ nhiều hạng mục, chọn nhanh từ danh mục dịch vụ, chiết khấu, VAT và tự tính tổng tiền.
 */
export const QuoteFormModal: React.FC<QuoteFormModalProps> = ({
  isOpen,
  editingQuote,
  isLoadingEdit,
  isSubmitting,
  customers,
  catalogServices,
  form,
  onChangeForm,
  onClose,
  onSubmit,
}) => {
  const isEditing = !!editingQuote;
  const totals = computeQuoteTotals(form.items);

  const hasCurrentCustomerInList =
    !editingQuote ||
    customers.some((c) => String(c.id) === String(editingQuote.customerId));

  const updateLine = (key: string, patch: Partial<QuoteLineFormItem>) => {
    onChangeForm({
      ...form,
      items: form.items.map((item) => (item.key === key ? { ...item, ...patch } : item)),
    });
  };

  const handleSelectService = (key: string, serviceId: string) => {
    const svc = catalogServices.find((s) => String(s.id) === serviceId);
    if (!svc) {
      updateLine(key, { serviceId: '' });
      return;
    }
    updateLine(key, {
      serviceId: String(svc.id),
      description: svc.serviceName,
      unitPrice: String(Number(svc.unitPrice) || 0),
    });
  };

  const handleAddLine = () => {
    onChangeForm({
      ...form,
      items: [...form.items, createEmptyLineItem(form.items.length)],
    });
  };

  const handleRemoveLine = (key: string) => {
    if (form.items.length <= 1) return;
    onChangeForm({
      ...form,
      items: form.items.filter((item) => item.key !== key),
    });
  };

  const currentStatusMeta = editingQuote ? getEffectiveQuoteStatusMeta(editingQuote) : null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        editingQuote ? `Cập nhật báo giá ${editingQuote.quotationCode}` : 'Tạo báo giá mới'
      }
      subtitle={
        editingQuote
          ? 'Chỉnh sửa khách hàng, thời hạn, ghi chú và các hạng mục dịch vụ.'
          : 'Tự động tính tạm tính, chiết khấu, thuế GTGT (VAT) và tổng thanh toán.'
      }
      maxWidthClass="max-w-3xl"
    >
      {isLoadingEdit ? (
        <LoadingState message="Đang tải dữ liệu báo giá để chỉnh sửa..." />
      ) : (
        <form onSubmit={onSubmit} className="qt-form">
          {isEditing && currentStatusMeta && (
            <div className="qt-edit-status-note">
              <span>Trạng thái hiện tại:</span>
              <span className={`qt-badge qt-badge--${currentStatusMeta.tone}`}>
                {currentStatusMeta.label}
              </span>
              <span className="qt-edit-status-hint">
                (Đổi trạng thái trực tiếp tại bảng danh sách bên ngoài)
              </span>
            </div>
          )}

          {/* Thông tin chung */}
          <div className="qt-form-grid-3">
            <div>
              <label className="qt-label">Khách hàng *</label>
              <select
                required
                value={form.customerId}
                onChange={(e) => onChangeForm({ ...form, customerId: e.target.value })}
                className="qt-input"
              >
                <option value="">-- Chọn khách hàng --</option>
                {editingQuote && !hasCurrentCustomerInList && (
                  <option value={String(editingQuote.customerId)}>
                    {editingQuote.customer?.customerName ||
                      `Khách hàng #${editingQuote.customerId}`}
                  </option>
                )}
                {customers.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.customerName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="qt-label">Ngày lập báo giá *</label>
              <input
                type="date"
                required
                value={form.createdDate}
                onChange={(e) => onChangeForm({ ...form, createdDate: e.target.value })}
                className="qt-input"
              />
            </div>

            <div>
              <label className="qt-label">Hạn hiệu lực *</label>
              <input
                type="date"
                required
                min={form.createdDate || undefined}
                value={form.validUntil}
                onChange={(e) => onChangeForm({ ...form, validUntil: e.target.value })}
                className="qt-input"
              />
            </div>
          </div>

          {/* Danh sách hạng mục dịch vụ */}
          <div className="qt-items-section">
            <div className="qt-items-header">
              <h4 className="qt-detail-heading">
                Hạng mục dịch vụ ({form.items.length})
              </h4>
              <Button type="button" variant="secondary" onClick={handleAddLine}>
                <Plus className="w-3.5 h-3.5" />
                <span>Thêm hạng mục</span>
              </Button>
            </div>

            <div className="qt-items-list">
              {form.items.map((item, idx) => {
                const calc = computeLineFinancials(item);
                const isDiscountInvalid = calc.discountAmount > calc.lineSubtotal;
                return (
                  <div key={item.key} className="qt-item-card">
                    <div className="qt-item-card-top">
                      <span className="qt-item-index">Hạng mục {idx + 1}</span>
                      {form.items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveLine(item.key)}
                          className="qt-item-remove"
                          title="Xóa hạng mục này"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Xóa</span>
                        </button>
                      )}
                    </div>

                    <div className="qt-form-grid-2">
                      <div>
                        <label className="qt-label">Chọn nhanh từ danh mục</label>
                        <select
                          value={item.serviceId}
                          onChange={(e) => handleSelectService(item.key, e.target.value)}
                          className="qt-input"
                        >
                          <option value="">-- Nhập tự do hoặc chọn dịch vụ --</option>
                          {catalogServices.map((s) => (
                            <option key={s.id} value={String(s.id)}>
                              {s.serviceName} ({formatVND(Number(s.unitPrice))})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="qt-label">Mô tả hạng mục *</label>
                        <input
                          type="text"
                          required
                          minLength={3}
                          placeholder="VD: Thiết kế website bán hàng..."
                          value={item.description}
                          onChange={(e) =>
                            updateLine(item.key, { description: e.target.value })
                          }
                          className="qt-input"
                        />
                      </div>
                    </div>

                    <div className="qt-form-grid-4">
                      <div>
                        <label className="qt-label">Số lượng *</label>
                        <input
                          type="number"
                          required
                          min={0.01}
                          step="any"
                          value={item.quantity}
                          onChange={(e) =>
                            updateLine(item.key, { quantity: e.target.value })
                          }
                          className="qt-input"
                        />
                      </div>

                      <div>
                        <label className="qt-label">Đơn giá (đ) *</label>
                        <input
                          type="number"
                          required
                          min={0}
                          step="any"
                          value={item.unitPrice}
                          onChange={(e) =>
                            updateLine(item.key, { unitPrice: e.target.value })
                          }
                          className="qt-input"
                        />
                      </div>

                      <div>
                        <label className="qt-label">Chiết khấu (đ)</label>
                        <input
                          type="number"
                          min={0}
                          step="any"
                          value={item.discountAmount}
                          onChange={(e) =>
                            updateLine(item.key, { discountAmount: e.target.value })
                          }
                          className={`qt-input ${isDiscountInvalid ? 'qt-input--error' : ''}`}
                        />
                      </div>

                      <div>
                        <label className="qt-label">VAT (%)</label>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          step="any"
                          value={item.taxRate}
                          onChange={(e) =>
                            updateLine(item.key, { taxRate: e.target.value })
                          }
                          className="qt-input"
                        />
                      </div>
                    </div>

                    {isDiscountInvalid && (
                      <p className="qt-field-error">
                        Chiết khấu ({formatVND(calc.discountAmount)}) không được vượt quá thành
                        tiền ({formatVND(calc.lineSubtotal)}).
                      </p>
                    )}

                    <div className="qt-item-subtotal-row">
                      <span>
                        Tạm tính: {formatVND(calc.lineSubtotal)} • VAT:{' '}
                        {formatVND(Math.max(0, calc.taxAmount))}
                      </span>
                      <strong>Thành tiền: {formatVND(Math.max(0, calc.lineTotal))}</strong>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Tổng hợp tài chính */}
          <div className="qt-totals-box">
            <div className="qt-totals-row">
              <span>Cộng tiền hàng:</span>
              <strong>{formatVND(totals.subtotal)}</strong>
            </div>
            <div className="qt-totals-row">
              <span>Tổng chiết khấu:</span>
              <strong>
                {totals.totalDiscount > 0 ? `- ${formatVND(totals.totalDiscount)}` : '0 đ'}
              </strong>
            </div>
            <div className="qt-totals-row">
              <span>Tiền thuế GTGT (VAT):</span>
              <strong>{formatVND(totals.totalTax)}</strong>
            </div>
            <div className="qt-totals-row qt-totals-row--grand">
              <span>Tổng cộng thanh toán:</span>
              <span>{formatVND(totals.totalAmount)}</span>
            </div>
          </div>

          {/* Đợt thanh toán (lưu tạm FE chờ BE) */}
          <PaymentScheduleEditor
            totalAmount={totals.totalAmount}
            value={form.paymentSchedule}
            onChange={(paymentSchedule) => onChangeForm({ ...form, paymentSchedule })}
          />

          {/* Ghi chú */}
          <div>
            <div className="qt-label-row">
              <label className="qt-label">Ghi chú</label>
              <span className="qt-char-count">{form.note.length}/500</span>
            </div>
            <textarea
              rows={2}
              maxLength={500}
              placeholder="Điều khoản giao hàng, thời gian triển khai hoặc lưu ý thêm cho khách hàng..."
              value={form.note}
              onChange={(e) => onChangeForm({ ...form, note: e.target.value })}
              className="qt-input"
            />
          </div>

          <div className="qt-form-footer">
            <Button type="button" variant="secondary" onClick={onClose}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmitting}>
              {isSubmitting
                ? 'Đang lưu...'
                : isEditing
                  ? 'Lưu thay đổi'
                  : 'Lưu báo giá'}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
};
