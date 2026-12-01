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
} from 'lucide-react';
import type { CreateCustomerPayload, CustomerItem } from '../../../services/customerService';
import type { ContractEditForm, ContractItem } from '../../../pages/customers/customers.types';
import { formatVND } from '../../../utils/format';
import './CustomerModals.css';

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
}) => {
  return (
    <>
      {isCreateOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg max-w-lg w-full p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                  <Plus className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-900">Thêm mới khách hàng doanh nghiệp</h3>
                  <p className="text-xs text-slate-400">Đồng bộ trực tiếp vào cơ sở dữ liệu PostgreSQL</p>
                </div>
              </div>
              <button onClick={onCloseCreate} className="text-slate-400 hover:text-slate-600 p-1 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={onSubmitCreate} className="pt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tên doanh nghiệp / Khách hàng <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ví dụ: Công ty TNHH Đầu tư & Phát triển ABC"
                  value={createForm.customerName}
                  onChange={(e) => onChangeCreateForm({ ...createForm, customerName: e.target.value })}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Mã số thuế (MST)</label>
                  <input
                    type="text"
                    placeholder="Ví dụ: 0319888999"
                    value={createForm.taxCode}
                    onChange={(e) => onChangeCreateForm({ ...createForm, taxCode: e.target.value })}
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 font-mono font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Người liên hệ / Đại diện</label>
                  <input
                    type="text"
                    placeholder="Ví dụ: Trần Văn Nam"
                    value={createForm.contactPerson}
                    onChange={(e) => onChangeCreateForm({ ...createForm, contactPerson: e.target.value })}
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Số điện thoại</label>
                  <input
                    type="text"
                    placeholder="Ví dụ: 0909123456"
                    value={createForm.phone}
                    onChange={(e) => onChangeCreateForm({ ...createForm, phone: e.target.value })}
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Email liên hệ</label>
                  <input
                    type="email"
                    placeholder="contact@abc.vn"
                    value={createForm.email}
                    onChange={(e) => onChangeCreateForm({ ...createForm, email: e.target.value })}
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Địa chỉ trụ sở</label>
                <input
                  type="text"
                  placeholder="Ví dụ: 123 Đường Điện Biên Phủ, P. 15, Q. Bình Thạnh, TP.HCM"
                  value={createForm.address}
                  onChange={(e) => onChangeCreateForm({ ...createForm, address: e.target.value })}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Trạng thái hoạt động</label>
                <select
                  value={createForm.status}
                  onChange={(e) => onChangeCreateForm({ ...createForm, status: e.target.value as 'ACTIVE' | 'INACTIVE' })}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                >
                  <option value="ACTIVE">Hoạt động (ACTIVE)</option>
                  <option value="INACTIVE">Ngừng hoạt động (INACTIVE)</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button type="button" onClick={onCloseCreate} className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg transition-colors">
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingCreate}
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg shadow-sm shadow-blue-500/20 transition-all disabled:opacity-50 flex items-center gap-1.5"
                >
                  {isSubmittingCreate && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isSubmittingCreate ? 'Đang lưu...' : 'Thêm khách hàng'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editingCustomer && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg max-w-lg w-full p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                  <Edit className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-900">Chỉnh sửa khách hàng #{editingCustomer.id}</h3>
                  <p className="text-xs text-slate-400">Cập nhật qua API PATCH /api/v1/customers/{editingCustomer.id}</p>
                </div>
              </div>
              <button onClick={onCloseEditCustomer} className="text-slate-400 hover:text-slate-600 p-1 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={onSubmitEditCustomer} className="pt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tên doanh nghiệp / Khách hàng <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={editCustomerForm.customerName}
                  onChange={(e) => onChangeEditCustomerForm({ ...editCustomerForm, customerName: e.target.value })}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Mã số thuế (MST)</label>
                  <input
                    type="text"
                    value={editCustomerForm.taxCode || ''}
                    onChange={(e) => onChangeEditCustomerForm({ ...editCustomerForm, taxCode: e.target.value })}
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 font-mono font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Người liên hệ</label>
                  <input
                    type="text"
                    value={editCustomerForm.contactPerson || ''}
                    onChange={(e) => onChangeEditCustomerForm({ ...editCustomerForm, contactPerson: e.target.value })}
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Số điện thoại</label>
                  <input
                    type="text"
                    value={editCustomerForm.phone || ''}
                    onChange={(e) => onChangeEditCustomerForm({ ...editCustomerForm, phone: e.target.value })}
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    value={editCustomerForm.email || ''}
                    onChange={(e) => onChangeEditCustomerForm({ ...editCustomerForm, email: e.target.value })}
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Địa chỉ trụ sở</label>
                <input
                  type="text"
                  value={editCustomerForm.address || ''}
                  onChange={(e) => onChangeEditCustomerForm({ ...editCustomerForm, address: e.target.value })}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Trạng thái</label>
                <select
                  value={editCustomerForm.status}
                  onChange={(e) => onChangeEditCustomerForm({ ...editCustomerForm, status: e.target.value as 'ACTIVE' | 'INACTIVE' })}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                >
                  <option value="ACTIVE">Hoạt động (ACTIVE)</option>
                  <option value="INACTIVE">Ngừng hoạt động (INACTIVE)</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button type="button" onClick={onCloseEditCustomer} className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg transition-colors">
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingEdit}
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg shadow-sm shadow-blue-500/20 transition-all disabled:opacity-50 flex items-center gap-1.5"
                >
                  {isSubmittingEdit && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isSubmittingEdit ? 'Đang lưu...' : 'Lưu thay đổi'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deletingCustomer && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg max-w-md w-full p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center gap-3 text-rose-600 mb-3">
              <div className="w-10 h-10 rounded-lg bg-rose-50 flex items-center justify-center shrink-0">
                <AlertCircle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-bold text-base text-slate-900">Xác nhận ngừng hoạt động</h3>
                <p className="text-xs text-slate-500">Khách hàng #{deletingCustomer.id}</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 mb-4">
              Bạn có chắc chắn muốn xóa hoặc chuyển trạng thái khách hàng <strong>"{deletingCustomer.customerName}"</strong> sang <strong>Ngừng hoạt động (INACTIVE)</strong>?
            </p>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
              <button type="button" onClick={onCloseDelete} className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg transition-colors">
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={onConfirmDelete}
                disabled={isDeleting}
                className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-lg shadow-sm transition-all disabled:opacity-50 flex items-center gap-1.5"
              >
                {isDeleting && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                <span>{isDeleting ? 'Đang xử lý...' : 'Xác nhận xóa'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {signingContract && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg max-w-xl w-full p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-start justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-blue-600 text-white flex items-center justify-center">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-900">Phê duyệt &amp; Ký số Hợp đồng kinh tế</h3>
                  <p className="text-xs text-slate-400">Mã HĐ: {signingContract.code} • VNPT-CA Sandbox 2026</p>
                </div>
              </div>
              <button onClick={onCloseSign} className="text-slate-400 hover:text-slate-600 p-1 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="py-4 space-y-4">
              <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-lg border border-slate-100">
                <div>
                  <p className="text-[10px] uppercase font-bold text-slate-400">Khách hàng / Đối tác</p>
                  <p className="text-sm font-bold text-slate-900 mt-0.5">{signingContract.customerName}</p>
                  <p className="text-xs text-slate-500 mt-0.5">MST: {signingContract.taxId}</p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] uppercase font-bold text-slate-400">Tổng giá trị HĐ</p>
                  <p className="text-base font-extrabold text-blue-600 mt-0.5">{formatVND(signingContract.value)}</p>
                  <p className="text-xs text-slate-500 mt-0.5">Thanh toán theo đợt (50% - 50%)</p>
                </div>
              </div>

              <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-lg p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-800 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-emerald-600" />
                    AI Copilot - Kết quả thẩm định pháp lý hợp đồng
                  </span>
                  <span className="text-[10px] font-bold bg-emerald-200 text-emerald-800 px-2 py-0.5 rounded-md">
                    An toàn 100%
                  </span>
                </div>
                <div className="text-xs text-emerald-900 space-y-1.5 pt-1">
                  <p className="flex items-start gap-1.5">
                    <span className="font-bold text-emerald-700">✓</span>
                    <span><strong>Điều khoản bảo mật (NDA):</strong> Đầy đủ quyền sở hữu trí tuệ thuộc về bên B (OPC).</span>
                  </p>
                  <p className="flex items-start gap-1.5">
                    <span className="font-bold text-emerald-700">✓</span>
                    <span><strong>Tiến độ thanh toán:</strong> Tạm ứng 50% ngay sau ký, quyết toán 50% sau nghiệm thu. Không có rủi ro dòng tiền.</span>
                  </p>
                  <p className="flex items-start gap-1.5">
                    <span className="font-bold text-emerald-700">✓</span>
                    <span><strong>Điều khoản tranh chấp:</strong> Trọng tài thương mại TP.HCM, tuân thủ Luật Thương mại 2005.</span>
                  </p>
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
                    <FileSignature className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-800">Chứng thư số VNPT SmartCA (Sandbox Cá nhân/OPC)</p>
                    <p className="text-[11px] text-slate-500">Chủ thể: NGUYEN VAN MINH (Minh Software OPC) • Hạn dùng: 2028</p>
                  </div>
                </div>
                <span className="text-xs font-bold text-emerald-700 bg-emerald-100 px-2.5 py-1 rounded-md">
                  ✓ Sẵn sàng ký
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
              <button
                onClick={() => onRequestEditFromSign(signingContract)}
                className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg transition-colors"
              >
                Yêu cầu chỉnh sửa
              </button>
              <button
                onClick={onCloseSign}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition-colors"
              >
                Đóng
              </button>
              <button
                onClick={onConfirmSign}
                disabled={isSigningSandbox}
                className="flex items-center gap-2 px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg shadow-sm shadow-blue-500/20 transition-all disabled:opacity-50"
              >
                {isSigningSandbox ? <RefreshCw className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                <span>{isSigningSandbox ? 'Đang xác thực SmartCA...' : 'Phê duyệt & Ký số ngay'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {editingContract && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg max-w-lg w-full p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                  <Edit className="w-4 h-4" />
                </div>
                <h3 className="font-bold text-base text-slate-900">Chỉnh sửa thông tin hợp đồng &amp; đối tác</h3>
              </div>
              <button onClick={onCloseEditContract} className="text-slate-400 hover:text-slate-600 p-1 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={onSubmitEditContract} className="pt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tên doanh nghiệp / Khách hàng <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={contractEditForm.customerName}
                  onChange={(e) => onChangeContractEditForm({ ...contractEditForm, customerName: e.target.value })}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Mã số thuế (MST) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={contractEditForm.taxId}
                    onChange={(e) => onChangeContractEditForm({ ...contractEditForm, taxId: e.target.value })}
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 font-mono font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Người đại diện</label>
                  <input
                    type="text"
                    value={contractEditForm.representative}
                    onChange={(e) => onChangeContractEditForm({ ...contractEditForm, representative: e.target.value })}
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Số điện thoại</label>
                  <input
                    type="text"
                    value={contractEditForm.phone}
                    onChange={(e) => onChangeContractEditForm({ ...contractEditForm, phone: e.target.value })}
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Email liên hệ</label>
                  <input
                    type="email"
                    value={contractEditForm.email}
                    onChange={(e) => onChangeContractEditForm({ ...contractEditForm, email: e.target.value })}
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Dịch vụ phụ trách chính</label>
                <input
                  type="text"
                  value={contractEditForm.service}
                  onChange={(e) => onChangeContractEditForm({ ...contractEditForm, service: e.target.value })}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button type="button" onClick={onCloseEditContract} className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg transition-colors">
                  Hủy bỏ
                </button>
                <button type="submit" className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg shadow-sm shadow-blue-500/20 transition-all">
                  Lưu thay đổi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
