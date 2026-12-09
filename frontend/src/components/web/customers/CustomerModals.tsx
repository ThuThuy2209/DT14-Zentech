// src/components/web/customers/CustomerModals.tsx
import React from 'react';
import {
  Plus,
  ShieldCheck,
  Sparkles,
  FileSignature,
  X,
  Edit,
  RefreshCw,
  AlertCircle,
  ClipboardCheck,
} from 'lucide-react';
import type { CreateCustomerPayload, CustomerItem } from '../../../services/customerService';
import type {
  AcceptanceFormState,
  ContractEditForm,
  ContractItem,
} from '../../../pages/customers/customers.types';
import { AcceptanceResult, type AcceptanceResultType } from '../../../constants/status.constant';
import { formatVND } from '../../../utils/format';
import './CustomerModals.css';

interface CustomerFormModalProps {
  title: string;
  subtitle: string;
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
  subtitle,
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
          <div>
            <h3 className="cm-title">{title}</h3>
            <p className="cm-subtitle">{subtitle}</p>
          </div>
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
            onChange={(e) => onChangeForm({ ...form, status: e.target.value as 'ACTIVE' | 'INACTIVE' })}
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

  signingContract: ContractItem | null;
  onCloseSign: () => void;
  onConfirmSign: () => void;
  isSigningSandbox: boolean;
  onRequestEditFromSign: (contract: ContractItem) => void;

  editingContract: ContractItem | null;
  contractEditForm: ContractEditForm;
  onChangeContractEditForm: (form: ContractEditForm) => void;
  onCloseEditContract: () => void;
  onSubmitEditContract: (e: React.FormEvent) => void;

  acceptanceContract: ContractItem | null;
  acceptanceForm: AcceptanceFormState;
  onChangeAcceptanceForm: (form: AcceptanceFormState) => void;
  onCloseAcceptance: () => void;
  onSubmitAcceptance: (e: React.FormEvent) => void;
  isSubmittingAcceptance: boolean;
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
  signingContract,
  onCloseSign,
  onConfirmSign,
  isSigningSandbox,
  onRequestEditFromSign,
  editingContract,
  contractEditForm,
  onChangeContractEditForm,
  onCloseEditContract,
  onSubmitEditContract,
  acceptanceContract,
  acceptanceForm,
  onChangeAcceptanceForm,
  onCloseAcceptance,
  onSubmitAcceptance,
  isSubmittingAcceptance,
}) => {
  return (
    <>
      {isCreateOpen && (
        <CustomerFormModal
          title="Thêm mới khách hàng doanh nghiệp"
          subtitle="Đồng bộ trực tiếp vào cơ sở dữ liệu PostgreSQL"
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
          title={`Chỉnh sửa khách hàng #${editingCustomer.id}`}
          subtitle={`Cập nhật qua API PATCH /api/v1/customers/${editingCustomer.id}`}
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
                <p className="cm-subtitle">Khách hàng #{deletingCustomer.id}</p>
              </div>
            </div>

            <p className="cm-delete-msg">
              Bạn có chắc chắn muốn xóa hoặc chuyển trạng thái khách hàng{' '}
              <strong>"{deletingCustomer.customerName}"</strong> sang{' '}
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

      {signingContract && (
        <div className="cm-overlay">
          <div className="cm-dialog cm-dialog--lg">
            <div className="cm-header">
              <div className="cm-header-left">
                <div className="cm-icon-box cm-icon-box--lg cm-icon-box--blue-solid">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="cm-title">Phê duyệt &amp; Ký số Hợp đồng kinh tế</h3>
                  <p className="cm-subtitle">Mã HĐ: {signingContract.code} • VNPT-CA Sandbox 2026</p>
                </div>
              </div>
              <button type="button" onClick={onCloseSign} className="cm-close-btn">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="cm-body">
              <div className="cm-summary-box">
                <div>
                  <p className="cm-micro-label">Khách hàng / Đối tác</p>
                  <p className="cm-partner-name">{signingContract.customerName}</p>
                  <p className="cm-summary-sub">MST: {signingContract.taxId}</p>
                </div>
                <div className="cm-summary-right">
                  <p className="cm-micro-label">Tổng giá trị HĐ</p>
                  <p className="cm-contract-val">{formatVND(signingContract.value)}</p>
                  <p className="cm-summary-sub">Thanh toán theo đợt (50% - 50%)</p>
                </div>
              </div>

              <div className="cm-ai-box">
                <div className="cm-ai-head">
                  <span className="cm-ai-title">
                    <Sparkles className="w-4 h-4 text-emerald-600" />
                    AI Copilot - Kết quả thẩm định pháp lý hợp đồng
                  </span>
                  <span className="cm-ai-badge">An toàn 100%</span>
                </div>
                <div className="cm-ai-list">
                  <p>
                    <span className="font-bold text-emerald-700">✓</span>
                    <span>
                      <strong>Điều khoản bảo mật (NDA):</strong> Đầy đủ quyền sở hữu trí tuệ thuộc về bên B (OPC).
                    </span>
                  </p>
                  <p>
                    <span className="font-bold text-emerald-700">✓</span>
                    <span>
                      <strong>Tiến độ thanh toán:</strong> Tạm ứng 50% ngay sau ký, quyết toán 50% sau nghiệm thu. Không có rủi ro dòng tiền.
                    </span>
                  </p>
                  <p>
                    <span className="font-bold text-emerald-700">✓</span>
                    <span>
                      <strong>Điều khoản tranh chấp:</strong> Trọng tài thương mại TP.HCM, tuân thủ Luật Thương mại 2005.
                    </span>
                  </p>
                </div>
              </div>

              <div className="cm-cert-box">
                <div className="cm-cert-left">
                  <div className="cm-icon-box cm-icon-box--emerald-soft">
                    <FileSignature className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="cm-cert-title">Chứng thư số VNPT SmartCA (Sandbox Cá nhân/OPC)</p>
                    <p className="cm-cert-sub">
                      Chủ thể: NGUYEN VAN MINH (Minh Software OPC) • Hạn dùng: 2028
                    </p>
                  </div>
                </div>
                <span className="cm-cert-pill">✓ Sẵn sàng ký</span>
              </div>
            </div>

            <div className="cm-footer">
              <button
                type="button"
                onClick={() => onRequestEditFromSign(signingContract)}
                className="cm-btn cm-btn--outline"
              >
                Yêu cầu chỉnh sửa
              </button>
              <button type="button" onClick={onCloseSign} className="cm-btn cm-btn--muted">
                Đóng
              </button>
              <button
                type="button"
                onClick={onConfirmSign}
                disabled={isSigningSandbox}
                className="cm-btn cm-btn--primary"
              >
                {isSigningSandbox ? <RefreshCw className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                <span>{isSigningSandbox ? 'Đang xác thực SmartCA...' : 'Phê duyệt & Ký số ngay'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {editingContract && (
        <div className="cm-overlay">
          <div className="cm-dialog cm-dialog--md">
            <div className="cm-header">
              <div className="cm-header-left">
                <div className="cm-icon-box cm-icon-box--blue-soft">
                  <Edit className="w-4 h-4" />
                </div>
                <h3 className="cm-title">Chỉnh sửa thông tin hợp đồng &amp; đối tác</h3>
              </div>
              <button type="button" onClick={onCloseEditContract} className="cm-close-btn">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={onSubmitEditContract} className="cm-form">
              <div>
                <label className="cm-label">
                  Tên doanh nghiệp / Khách hàng <span className="cm-required">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={contractEditForm.customerName}
                  onChange={(e) => onChangeContractEditForm({ ...contractEditForm, customerName: e.target.value })}
                  className="cm-input cm-input--bold"
                />
              </div>

              <div className="cm-grid-2">
                <div>
                  <label className="cm-label">
                    Mã số thuế (MST) <span className="cm-required">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={contractEditForm.taxId}
                    onChange={(e) => onChangeContractEditForm({ ...contractEditForm, taxId: e.target.value })}
                    className="cm-input cm-input--mono"
                  />
                </div>
                <div>
                  <label className="cm-label">Người đại diện</label>
                  <input
                    type="text"
                    value={contractEditForm.representative}
                    onChange={(e) => onChangeContractEditForm({ ...contractEditForm, representative: e.target.value })}
                    className="cm-input"
                  />
                </div>
              </div>

              <div className="cm-grid-2">
                <div>
                  <label className="cm-label">Số điện thoại</label>
                  <input
                    type="text"
                    value={contractEditForm.phone}
                    onChange={(e) => onChangeContractEditForm({ ...contractEditForm, phone: e.target.value })}
                    className="cm-input"
                  />
                </div>
                <div>
                  <label className="cm-label">Email liên hệ</label>
                  <input
                    type="email"
                    value={contractEditForm.email}
                    onChange={(e) => onChangeContractEditForm({ ...contractEditForm, email: e.target.value })}
                    className="cm-input"
                  />
                </div>
              </div>

              <div>
                <label className="cm-label">Dịch vụ phụ trách chính</label>
                <input
                  type="text"
                  value={contractEditForm.service}
                  onChange={(e) => onChangeContractEditForm({ ...contractEditForm, service: e.target.value })}
                  className="cm-input"
                />
              </div>

              <div className="cm-footer">
                <button type="button" onClick={onCloseEditContract} className="cm-btn cm-btn--outline">
                  Hủy bỏ
                </button>
                <button type="submit" className="cm-btn cm-btn--primary">
                  Lưu thay đổi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {acceptanceContract && (
        <div className="cm-overlay">
          <div className="cm-dialog cm-dialog--md">
            <div className="cm-header">
              <div className="cm-header-left">
                <div className="cm-icon-box cm-icon-box--emerald-soft">
                  <ClipboardCheck className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="cm-title">Lập biên bản nghiệm thu</h3>
                  <p className="cm-subtitle">
                    {acceptanceContract.code} • {acceptanceContract.customerName}
                  </p>
                </div>
              </div>
              <button type="button" onClick={onCloseAcceptance} className="cm-close-btn">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={onSubmitAcceptance} className="cm-form">
              <div className="cm-grid-2">
                <div>
                  <label className="cm-label">Mã biên bản (tùy chọn)</label>
                  <input
                    type="text"
                    placeholder="VD: BB-NT-2026-01"
                    value={acceptanceForm.acceptanceCode}
                    onChange={(e) =>
                      onChangeAcceptanceForm({ ...acceptanceForm, acceptanceCode: e.target.value })
                    }
                    className="cm-input cm-input--mono"
                  />
                </div>
                <div>
                  <label className="cm-label">Ngày nghiệm thu</label>
                  <input
                    type="date"
                    value={acceptanceForm.acceptanceDate}
                    onChange={(e) =>
                      onChangeAcceptanceForm({ ...acceptanceForm, acceptanceDate: e.target.value })
                    }
                    className="cm-input"
                  />
                </div>
              </div>

              <div>
                <label className="cm-label">
                  Nội dung nghiệm thu <span className="cm-required">*</span>
                </label>
                <input
                  type="text"
                  required
                  minLength={5}
                  placeholder="VD: Nghiệm thu hoàn thành giai đoạn 1 bàn giao source code"
                  value={acceptanceForm.content}
                  onChange={(e) =>
                    onChangeAcceptanceForm({ ...acceptanceForm, content: e.target.value })
                  }
                  className="cm-input"
                />
              </div>

              <div className="cm-grid-2">
                <div>
                  <label className="cm-label">Kết quả nghiệm thu</label>
                  <select
                    value={acceptanceForm.result}
                    onChange={(e) =>
                      onChangeAcceptanceForm({
                        ...acceptanceForm,
                        result: e.target.value as AcceptanceResultType,
                      })
                    }
                    className="cm-input"
                  >
                    <option value={AcceptanceResult.PASSED}>Đạt yêu cầu (PASSED)</option>
                    <option value={AcceptanceResult.NEED_FIX}>Cần chỉnh sửa (NEED_FIX)</option>
                    <option value={AcceptanceResult.FAILED}>Không đạt (FAILED)</option>
                  </select>
                </div>
                <div>
                  <label className="cm-label">Tệp minh chứng đính kèm</label>
                  <input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                    onChange={(e) =>
                      onChangeAcceptanceForm({
                        ...acceptanceForm,
                        evidenceFile: e.target.files?.[0] || null,
                      })
                    }
                    className="cm-input"
                  />
                </div>
              </div>

              <div>
                <label className="cm-label">Ghi chú / Vấn đề tồn đọng (nếu có)</label>
                <input
                  type="text"
                  placeholder="Ghi chú thêm..."
                  value={acceptanceForm.issues}
                  onChange={(e) =>
                    onChangeAcceptanceForm({ ...acceptanceForm, issues: e.target.value })
                  }
                  className="cm-input"
                />
              </div>

              <div className="cm-footer">
                <button type="button" onClick={onCloseAcceptance} className="cm-btn cm-btn--outline">
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingAcceptance}
                  className="cm-btn cm-btn--primary"
                >
                  {isSubmittingAcceptance ? 'Đang lưu...' : 'Lưu biên bản nghiệm thu'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
