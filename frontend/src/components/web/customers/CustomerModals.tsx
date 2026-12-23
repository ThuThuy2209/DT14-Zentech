// src/components/web/customers/CustomerModals.tsx
import React from 'react';
import { AlertCircle, Edit, Plus, RefreshCw, X } from 'lucide-react';
import type { CreateCustomerPayload } from '../../../services/customerService';
import type { CustomerItem } from '../../../services/customerService';
import './CustomerModals.css';

interface CustomerFormModalProps {
  title: string;
  submitLabel: string;
  icon: React.ReactNode;
  form: CreateCustomerPayload;
  onChangeForm: (form: CreateCustomerPayload) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  isSubmitting: boolean;
}

const CustomerFormModal: React.FC<CustomerFormModalProps> = ({
  title,
  submitLabel,
  icon,
  form,
  onChangeForm,
  onClose,
  onSubmit,
  isSubmitting,
}) => (
  <div className="cm-overlay">
    <div className="cm-dialog cm-dialog--md">
      <div className="cm-header">
        <div className="cm-header-left">
          <div className="cm-icon-box cm-icon-box--blue-soft">{icon}</div>
          <h3 className="cm-title">{title}</h3>
        </div>
        <button type="button" onClick={onClose} className="cm-close-btn">
          <X className="w-5 h-5" />
        </button>
      </div>

      <form onSubmit={onSubmit} className="cm-form">
        <div>
          <label className="cm-label">
            Tên doanh nghiệp / Khách hàng <span className="cm-required">*</span>
          </label>
          <input
            type="text"
            required
            placeholder="Ví dụ: Công ty TNHH Đầu tư & Phát triển ABC"
            value={form.customerName}
            onChange={(e) => onChangeForm({ ...form, customerName: e.target.value })}
            className="cm-input cm-input--bold"
          />
        </div>

        <div className="cm-grid-2">
          <div>
            <label className="cm-label">Mã số thuế (MST)</label>
            <input
              type="text"
              placeholder="Ví dụ: 0319888999"
              value={form.taxCode || ''}
              onChange={(e) => onChangeForm({ ...form, taxCode: e.target.value })}
              className="cm-input cm-input--mono"
            />
          </div>
          <div>
            <label className="cm-label">Người liên hệ / Đại diện</label>
            <input
              type="text"
              placeholder="Ví dụ: Trần Văn Nam"
              value={form.contactPerson || ''}
              onChange={(e) => onChangeForm({ ...form, contactPerson: e.target.value })}
              className="cm-input"
            />
          </div>
        </div>

        <div className="cm-grid-2">
          <div>
            <label className="cm-label">Số điện thoại</label>
            <input
              type="text"
              placeholder="Ví dụ: 0909123456"
              value={form.phone || ''}
              onChange={(e) => onChangeForm({ ...form, phone: e.target.value })}
              className="cm-input"
            />
          </div>
          <div>
            <label className="cm-label">Email liên hệ</label>
            <input
              type="email"
              placeholder="contact@abc.vn"
              value={form.email || ''}
              onChange={(e) => onChangeForm({ ...form, email: e.target.value })}
              className="cm-input"
            />
          </div>
        </div>

        <div>
          <label className="cm-label">Địa chỉ trụ sở</label>
          <input
            type="text"
            placeholder="Ví dụ: 123 Đường Điện Biên Phủ, P. 15, Q. Bình Thạnh, TP.HCM"
            value={form.address || ''}
            onChange={(e) => onChangeForm({ ...form, address: e.target.value })}
            className="cm-input"
          />
        </div>

        <div>
          <label className="cm-label">Trạng thái hoạt động</label>
          <select
            value={form.status}
            onChange={(e) =>
              onChangeForm({ ...form, status: e.target.value as 'ACTIVE' | 'INACTIVE' })
            }
            className="cm-input cm-input--bold"
          >
            <option value="ACTIVE">Hoạt động (ACTIVE)</option>
            <option value="INACTIVE">Ngừng hoạt động (INACTIVE)</option>
          </select>
        </div>

        <div className="cm-footer">
          <button type="button" onClick={onClose} className="cm-btn cm-btn--outline">
            Hủy bỏ
          </button>
          <button type="submit" disabled={isSubmitting} className="cm-btn cm-btn--primary">
            {isSubmitting && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
            <span>{isSubmitting ? 'Đang lưu...' : submitLabel}</span>
          </button>
        </div>
      </form>
    </div>
  </div>
);

interface CustomerModalsProps {
  isCreateOpen: boolean;
  createForm: CreateCustomerPayload;
  onChangeCreateForm: (form: CreateCustomerPayload) => void;
  onCloseCreate: () => void;
  onSubmitCreate: (e: React.FormEvent) => void;
  isSubmittingCreate: boolean;

  editingCustomer: CustomerItem | null;
  editCustomerForm: CreateCustomerPayload;
  onChangeEditCustomerForm: (form: CreateCustomerPayload) => void;
  onCloseEditCustomer: () => void;
  onSubmitEditCustomer: (e: React.FormEvent) => void;
  isSubmittingEdit: boolean;

  deletingCustomer: CustomerItem | null;
  onCloseDelete: () => void;
  onConfirmDelete: () => void;
  isDeleting: boolean;
}

export const CustomerModals: React.FC<CustomerModalsProps> = ({
  isCreateOpen,
  createForm,
  onChangeCreateForm,
  onCloseCreate,
  onSubmitCreate,
  isSubmittingCreate,
  editingCustomer,
  editCustomerForm,
  onChangeEditCustomerForm,
  onCloseEditCustomer,
  onSubmitEditCustomer,
  isSubmittingEdit,
  deletingCustomer,
  onCloseDelete,
  onConfirmDelete,
  isDeleting,
}) => (
  <>
    {isCreateOpen && (
      <CustomerFormModal
        title="Thêm mới khách hàng doanh nghiệp"
        submitLabel="Thêm khách hàng"
        icon={<Plus className="w-4 h-4" />}
        form={createForm}
        onChangeForm={onChangeCreateForm}
        onClose={onCloseCreate}
        onSubmit={onSubmitCreate}
        isSubmitting={isSubmittingCreate}
      />
    )}

    {editingCustomer && (
      <CustomerFormModal
        title={`Chỉnh sửa: ${editingCustomer.customerName}`}
        submitLabel="Lưu thay đổi"
        icon={<Edit className="w-4 h-4" />}
        form={editCustomerForm}
        onChangeForm={onChangeEditCustomerForm}
        onClose={onCloseEditCustomer}
        onSubmit={onSubmitEditCustomer}
        isSubmitting={isSubmittingEdit}
      />
    )}

    {deletingCustomer && (
      <div className="cm-overlay">
        <div className="cm-dialog cm-dialog--sm">
          <div className="cm-header-left">
            <div className="cm-icon-box cm-icon-box--lg cm-icon-box--rose-soft">
              <AlertCircle className="w-6 h-6" />
            </div>
            <div>
              <h3 className="cm-title">Xác nhận ngừng hoạt động</h3>
              <p className="cm-subtitle">
                {deletingCustomer.customerName}
                {deletingCustomer.taxCode ? ` · MST: ${deletingCustomer.taxCode}` : ''}
              </p>
            </div>
          </div>

          <p className="cm-delete-msg">
            Bạn có chắc chắn muốn xóa hoặc chuyển trạng thái khách hàng{' '}
            <strong>&quot;{deletingCustomer.customerName}&quot;</strong> sang{' '}
            <strong>Ngừng hoạt động (INACTIVE)</strong>?
          </p>

          <div className="cm-footer">
            <button type="button" onClick={onCloseDelete} className="cm-btn cm-btn--outline">
              Hủy bỏ
            </button>
            <button
              type="button"
              onClick={onConfirmDelete}
              disabled={isDeleting}
              className="cm-btn cm-btn--danger"
            >
              {isDeleting && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
              <span>{isDeleting ? 'Đang xử lý...' : 'Xác nhận xóa'}</span>
            </button>
          </div>
        </div>
      </div>
    )}
  </>
);
