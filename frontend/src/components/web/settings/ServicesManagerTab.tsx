// src/components/web/settings/ServicesManagerTab.tsx
import React from 'react';
import {
  Briefcase,
  Search,
  Plus,
  RefreshCw,
  Edit3,
  Trash2,
  DollarSign,
  AlertCircle,
  Power,
} from 'lucide-react';
import type { CatalogServiceItem } from '../../../services/serviceCatalogService';
import type { ServiceFormState, ServiceStatusFilter } from '../../../pages/settings/settings.types';
import { formatVND } from '../../../utils/format';
import { Button, Modal } from '../../common';
import './ServicesManagerTab.css';

const UNIT_PRESETS = ['Gói', 'Tháng', 'Năm', 'Giờ', 'Ngày', 'Lần', 'Dự án'];

interface ServicesManagerTabProps {
  services: CatalogServiceItem[];
  isLoading: boolean;
  errorMessage: string | null;
  search: string;
  onChangeSearch: (v: string) => void;
  statusFilter: ServiceStatusFilter;
  onChangeStatusFilter: (v: ServiceStatusFilter) => void;
  unitFilter: string;
  onChangeUnitFilter: (v: string) => void;
  availableUnits: string[];
  page: number;
  total: number;
  totalPages: number;
  onChangePage: (p: number) => void;
  onRefresh: () => void;

  // Add / Edit modal
  isFormOpen: boolean;
  editingService: CatalogServiceItem | null;
  serviceForm: ServiceFormState;
  onChangeServiceForm: (next: ServiceFormState) => void;
  onOpenCreate: () => void;
  onOpenEdit: (item: CatalogServiceItem) => void;
  onCloseForm: () => void;
  onSubmitForm: (e: React.FormEvent) => void;
  isSubmittingForm: boolean;

  // Quick update price modal
  priceEditTarget: CatalogServiceItem | null;
  quickPriceValue: string;
  onChangeQuickPriceValue: (v: string) => void;
  onOpenQuickPrice: (item: CatalogServiceItem) => void;
  onCloseQuickPrice: () => void;
  onSubmitQuickPrice: (e: React.FormEvent) => void;
  isSubmittingPrice: boolean;

  // Toggle status & Delete modal
  onToggleStatus: (item: CatalogServiceItem) => void;
  deleteTarget: CatalogServiceItem | null;
  onOpenDelete: (item: CatalogServiceItem) => void;
  onCloseDelete: () => void;
  onConfirmDelete: () => void;
  isDeleting: boolean;
}

export const ServicesManagerTab: React.FC<ServicesManagerTabProps> = ({
  services,
  isLoading,
  errorMessage,
  search,
  onChangeSearch,
  statusFilter,
  onChangeStatusFilter,
  unitFilter,
  onChangeUnitFilter,
  availableUnits,
  page,
  total,
  totalPages,
  onChangePage,
  onRefresh,
  isFormOpen,
  editingService,
  serviceForm,
  onChangeServiceForm,
  onOpenCreate,
  onOpenEdit,
  onCloseForm,
  onSubmitForm,
  isSubmittingForm,
  priceEditTarget,
  quickPriceValue,
  onChangeQuickPriceValue,
  onOpenQuickPrice,
  onCloseQuickPrice,
  onSubmitQuickPrice,
  isSubmittingPrice,
  onToggleStatus,
  deleteTarget,
  onOpenDelete,
  onCloseDelete,
  onConfirmDelete,
  isDeleting,
}) => {
  return (
    <div className="bg-white border border-slate-200 rounded-lg p-6 shadow-xs space-y-5">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <Briefcase className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-slate-900">Danh mục Dịch vụ &amp; Đơn giá</h3>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200">
                {total} dịch vụ
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Quản lý các loại dịch vụ, đơn vị tính và đơn giá chuẩn để dùng trong báo giá, hợp đồng &amp; hóa đơn
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={onRefresh} disabled={isLoading}>
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Làm mới</span>
          </Button>
          <Button variant="primary" onClick={onOpenCreate}>
            <Plus className="w-4 h-4" />
            <span>Thêm dịch vụ</span>
          </Button>
        </div>
      </div>

      {errorMessage && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Filter bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => onChangeSearch(e.target.value)}
            placeholder="Tìm theo tên dịch vụ, mô tả, đơn vị..."
            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Lọc theo loại/đơn vị */}
          <select
            value={unitFilter}
            onChange={(e) => onChangeUnitFilter(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          >
            <option value="ALL">Tất cả loại / ĐVT</option>
            {availableUnits.map((u) => (
              <option key={u} value={u}>
                Đơn vị: {u}
              </option>
            ))}
          </select>

          {/* Lọc theo trạng thái */}
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg border border-slate-200">
            {(['ALL', 'ACTIVE', 'INACTIVE'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => onChangeStatusFilter(st)}
                className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  statusFilter === st
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st === 'ALL' && 'Tất cả'}
                {st === 'ACTIVE' && 'Đang kinh doanh'}
                {st === 'INACTIVE' && 'Ngừng KD'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase text-[10px] tracking-wider">
              <tr>
                <th className="py-3 px-4 w-16 text-center">ID</th>
                <th className="py-3 px-4">Tên dịch vụ &amp; Mô tả</th>
                <th className="py-3 px-4 text-center">Loại / ĐVT</th>
                <th className="py-3 px-4 text-right">Đơn giá (VNĐ)</th>
                <th className="py-3 px-4 text-center">Báo giá</th>
                <th className="py-3 px-4 text-center">Trạng thái</th>
                <th className="py-3 px-4 text-center">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    <RefreshCw className="w-5 h-5 animate-spin text-blue-600 mx-auto mb-2" />
                    <span>Đang tải danh mục dịch vụ...</span>
                  </td>
                </tr>
              ) : services.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    <Briefcase className="w-8 h-8 mx-auto text-slate-300 mb-2" />
                    <p className="text-sm font-semibold text-slate-600">Chưa có dịch vụ nào phù hợp</p>
                    <p className="text-xs text-slate-400 mt-1">Bấm &quot;Thêm dịch vụ&quot; để tạo dịch vụ và đơn giá mới</p>
                  </td>
                </tr>
              ) : (
                services.map((item) => {
                  const isActive = item.status === 'ACTIVE';
                  const numericPrice = Number(item.unitPrice) || 0;
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-slate-400 text-center">#{item.id}</td>
                      <td className="py-3 px-4">
                        <p className="font-bold text-slate-900">{item.serviceName}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">
                          {item.description || 'Chưa có mô tả chi tiết'}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <span className="inline-block px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                          {item.unit || 'Gói'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <span className="font-mono font-extrabold text-blue-700 text-xs">
                            {formatVND(numericPrice)}
                          </span>
                          <button
                            type="button"
                            onClick={() => onOpenQuickPrice(item)}
                            className="p-1 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-md transition-colors cursor-pointer"
                            title="Cập nhật đơn giá nhanh"
                          >
                            <DollarSign className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className="font-mono text-[11px] text-slate-600">
                          {item._count?.quotationItems ?? 0} lần
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onToggleStatus(item)}
                          title="Bấm để đổi trạng thái kinh doanh"
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[10px] font-bold border transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                              : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
                          }`}
                        >
                          <Power className="w-3 h-3" />
                          <span>{isActive ? 'Đang KD' : 'Ngừng KD'}</span>
                        </button>
                      </td>
                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenEdit(item)}
                            className="p-1.5 border border-slate-200 rounded-lg text-slate-600 hover:text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer"
                            title="Sửa thông tin dịch vụ"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenDelete(item)}
                            className="p-1.5 border border-slate-200 rounded-lg text-slate-600 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                            title="Xóa dịch vụ"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <span>
            Hiển thị <strong>{services.length}</strong> / <strong>{total}</strong> dịch vụ
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => onChangePage(Math.max(1, page - 1))}
              className="px-2.5 py-1 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
            >
              Trước
            </button>
            <span className="px-2.5 py-1 font-semibold text-slate-700">
              Trang {page} / {Math.max(1, totalPages)}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => onChangePage(Math.min(totalPages, page + 1))}
              className="px-2.5 py-1 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
            >
              Tiếp
            </button>
          </div>
        </div>
      </div>

      {/* Modal Thêm / Sửa Dịch vụ */}
      <Modal
        isOpen={isFormOpen}
        onClose={onCloseForm}
        title={editingService ? `Cập nhật dịch vụ #${editingService.id}` : 'Thêm dịch vụ mới'}
        subtitle={
          editingService
            ? 'Chỉnh sửa tên, loại đơn vị tính, đơn giá hoặc trạng thái kinh doanh'
            : 'Thêm loại dịch vụ và đơn giá chuẩn vào danh mục hệ thống'
        }
      >
        <form onSubmit={onSubmitForm} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Tên dịch vụ <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              minLength={3}
              maxLength={255}
              placeholder="Ví dụ: Thiết kế website doanh nghiệp"
              value={serviceForm.serviceName}
              onChange={(e) => onChangeServiceForm({ ...serviceForm, serviceName: e.target.value })}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Loại / Đơn vị tính <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="Gói, Tháng, Giờ..."
                value={serviceForm.unit}
                onChange={(e) => onChangeServiceForm({ ...serviceForm, unit: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
              <div className="flex flex-wrap gap-1 mt-1.5">
                {UNIT_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => onChangeServiceForm({ ...serviceForm, unit: preset })}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border cursor-pointer ${
                      serviceForm.unit === preset
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Đơn giá chuẩn (VNĐ) <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                required
                min={0}
                step={1000}
                placeholder="Ví dụ: 8000000"
                value={serviceForm.unitPrice}
                onChange={(e) => onChangeServiceForm({ ...serviceForm, unitPrice: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono font-bold text-blue-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                Hiển thị: <strong className="text-slate-700">{formatVND(Number(serviceForm.unitPrice) || 0)}</strong>
              </p>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Mô tả chi tiết</label>
            <textarea
              rows={3}
              placeholder="Mô tả phạm vi công việc, thời gian triển khai hoặc gói dịch vụ..."
              value={serviceForm.description}
              onChange={(e) => onChangeServiceForm({ ...serviceForm, description: e.target.value })}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Trạng thái</label>
            <select
              value={serviceForm.status}
              onChange={(e) =>
                onChangeServiceForm({ ...serviceForm, status: e.target.value as 'ACTIVE' | 'INACTIVE' })
              }
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            >
              <option value="ACTIVE">Đang kinh doanh (ACTIVE)</option>
              <option value="INACTIVE">Ngừng kinh doanh (INACTIVE)</option>
            </select>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
            <Button variant="secondary" onClick={onCloseForm}>
              Hủy bỏ
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmittingForm}>
              {isSubmittingForm ? 'Đang lưu...' : editingService ? 'Lưu cập nhật' : 'Thêm dịch vụ'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Cập nhật nhanh Đơn giá */}
      <Modal
        isOpen={Boolean(priceEditTarget)}
        onClose={onCloseQuickPrice}
        title="Cập nhật đơn giá dịch vụ"
        subtitle={priceEditTarget ? `${priceEditTarget.serviceName} (${priceEditTarget.unit || 'Gói'})` : undefined}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={onSubmitQuickPrice} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Đơn giá mới (VNĐ) <span className="text-rose-500">*</span>
            </label>
            <input
              type="number"
              required
              min={0}
              step={1000}
              value={quickPriceValue}
              onChange={(e) => onChangeQuickPriceValue(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-mono font-bold text-blue-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              Đơn giá hiển thị: <strong>{formatVND(Number(quickPriceValue) || 0)}</strong>
            </p>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button variant="secondary" onClick={onCloseQuickPrice}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmittingPrice}>
              {isSubmittingPrice ? 'Đang cập nhật...' : 'Lưu đơn giá'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Xác nhận Xóa */}
      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={onCloseDelete}
        title="Xác nhận xóa dịch vụ"
        subtitle={deleteTarget ? `Dịch vụ #${deleteTarget.id}` : undefined}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4 text-xs">
          <p className="text-slate-600 leading-relaxed">
            Bạn có chắc chắn muốn xóa dịch vụ <strong>&quot;{deleteTarget?.serviceName}&quot;</strong>?
            {deleteTarget && (deleteTarget._count?.quotationItems ?? 0) > 0 && (
              <span className="block mt-1.5 text-amber-700 bg-amber-50 border border-amber-200 p-2 rounded-lg">
                Dịch vụ này đã từng được sử dụng trong báo giá, hệ thống sẽ tự động chuyển sang trạng thái Ngừng kinh doanh (xóa mềm).
              </span>
            )}
          </p>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button variant="secondary" onClick={onCloseDelete}>
              Hủy bỏ
            </Button>
            <Button variant="danger" onClick={onConfirmDelete} isLoading={isDeleting}>
              {isDeleting ? 'Đang xóa...' : 'Xác nhận xóa'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
