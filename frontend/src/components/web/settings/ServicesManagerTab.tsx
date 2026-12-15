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
    <div className="svc-mgr-card">
      {/* Header */}
      <div className="svc-mgr-header">
        <div className="svc-mgr-header-left">
          <div className="svc-mgr-icon-box">
            <Briefcase className="w-5 h-5" />
          </div>
          <div>
            <div className="svc-mgr-title-row">
              <h3 className="svc-mgr-title">Danh mục Dịch vụ &amp; Đơn giá</h3>
              <span className="svc-mgr-count-badge">{total} dịch vụ</span>
            </div>
            <p className="svc-mgr-subtitle">
              Quản lý các loại dịch vụ, đơn vị tính và đơn giá chuẩn để dùng trong báo giá, hợp đồng &amp; hóa đơn
            </p>
          </div>
        </div>

        <div className="svc-mgr-header-actions">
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
        <div className="svc-mgr-error">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Filter bar */}
      <div className="svc-mgr-toolbar">
        <div className="svc-mgr-search-wrap">
          <Search className="svc-mgr-search-icon" />
          <input
            type="text"
            value={search}
            onChange={(e) => onChangeSearch(e.target.value)}
            placeholder="Tìm theo tên dịch vụ, mô tả, đơn vị..."
            className="svc-mgr-search-input"
          />
        </div>

        <div className="svc-mgr-filter-right">
          {/* Lọc theo loại/đơn vị */}
          <select
            value={unitFilter}
            onChange={(e) => onChangeUnitFilter(e.target.value)}
            className="svc-mgr-unit-select"
          >
            <option value="ALL">Tất cả loại / ĐVT</option>
            {availableUnits.map((u) => (
              <option key={u} value={u}>
                Đơn vị: {u}
              </option>
            ))}
          </select>

          {/* Lọc theo trạng thái */}
          <div className="svc-mgr-status-tabs">
            {(['ALL', 'ACTIVE', 'INACTIVE'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => onChangeStatusFilter(st)}
                className={`svc-mgr-status-btn ${
                  statusFilter === st ? 'svc-mgr-status-btn--active' : ''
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
      <div className="svc-mgr-table-card">
        <div className="svc-mgr-table-scroll">
          <table className="svc-mgr-table">
            <thead className="svc-mgr-thead">
              <tr>
                <th className="svc-mgr-cell-center w-16">ID</th>
                <th>Tên dịch vụ &amp; Mô tả</th>
                <th className="svc-mgr-cell-center">Loại / ĐVT</th>
                <th className="svc-mgr-cell-right">Đơn giá (VNĐ)</th>
                <th className="svc-mgr-cell-center">Báo giá</th>
                <th className="svc-mgr-cell-center">Trạng thái</th>
                <th className="svc-mgr-cell-center">Thao tác</th>
              </tr>
            </thead>
            <tbody className="svc-mgr-tbody">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="svc-mgr-state-cell">
                    <RefreshCw className="w-5 h-5 animate-spin text-[#197a42] mx-auto mb-2" />
                    <span>Đang tải danh mục dịch vụ...</span>
                  </td>
                </tr>
              ) : services.length === 0 ? (
                <tr>
                  <td colSpan={7} className="svc-mgr-state-cell">
                    <Briefcase className="w-8 h-8 mx-auto text-slate-300 mb-2" />
                    <p className="svc-mgr-empty-title">Chưa có dịch vụ nào phù hợp</p>
                    <p className="svc-mgr-empty-sub">
                      Bấm &quot;Thêm dịch vụ&quot; để tạo dịch vụ và đơn giá mới
                    </p>
                  </td>
                </tr>
              ) : (
                services.map((item) => {
                  const isActive = item.status === 'ACTIVE';
                  const numericPrice = Number(item.unitPrice) || 0;
                  return (
                    <tr key={item.id}>
                      <td className="svc-mgr-id-cell">#{item.id}</td>
                      <td>
                        <p className="svc-mgr-name">{item.serviceName}</p>
                        <p className="svc-mgr-desc">
                          {item.description || 'Chưa có mô tả chi tiết'}
                        </p>
                      </td>
                      <td className="svc-mgr-cell-center svc-mgr-nowrap">
                        <span className="svc-mgr-unit-chip">{item.unit || 'Gói'}</span>
                      </td>
                      <td className="svc-mgr-cell-right svc-mgr-nowrap">
                        <div className="svc-mgr-price-wrap">
                          <span className="svc-mgr-price-val">{formatVND(numericPrice)}</span>
                          <button
                            type="button"
                            onClick={() => onOpenQuickPrice(item)}
                            className="svc-mgr-quick-price-btn"
                            title="Cập nhật đơn giá nhanh"
                          >
                            <DollarSign className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                      <td className="svc-mgr-cell-center">
                        <span className="svc-mgr-quote-count">
                          {item._count?.quotationItems ?? 0} lần
                        </span>
                      </td>
                      <td className="svc-mgr-cell-center svc-mgr-nowrap">
                        <button
                          type="button"
                          onClick={() => onToggleStatus(item)}
                          title="Bấm để đổi trạng thái kinh doanh"
                          className={`svc-mgr-toggle-btn ${
                            isActive
                              ? 'svc-mgr-toggle-btn--active'
                              : 'svc-mgr-toggle-btn--inactive'
                          }`}
                        >
                          <Power className="w-3 h-3" />
                          <span>{isActive ? 'Đang KD' : 'Ngừng KD'}</span>
                        </button>
                      </td>
                      <td className="svc-mgr-cell-center svc-mgr-nowrap">
                        <div className="svc-mgr-row-actions">
                          <button
                            type="button"
                            onClick={() => onOpenEdit(item)}
                            className="svc-mgr-icon-action svc-mgr-icon-action--edit"
                            title="Sửa thông tin dịch vụ"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenDelete(item)}
                            className="svc-mgr-icon-action svc-mgr-icon-action--delete"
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
        <div className="svc-mgr-pagination">
          <span>
            Hiển thị <strong>{services.length}</strong> / <strong>{total}</strong> dịch vụ
          </span>
          <div className="svc-mgr-page-controls">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => onChangePage(Math.max(1, page - 1))}
              className="svc-mgr-page-btn"
            >
              Trước
            </button>
            <span className="svc-mgr-page-info">
              Trang {page} / {Math.max(1, totalPages)}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => onChangePage(Math.min(totalPages, page + 1))}
              className="svc-mgr-page-btn"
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
        <form onSubmit={onSubmitForm} className="svc-mgr-form">
          <div>
            <label className="svc-mgr-label">
              Tên dịch vụ <span className="svc-mgr-req">*</span>
            </label>
            <input
              type="text"
              required
              minLength={3}
              maxLength={255}
              placeholder="Ví dụ: Thiết kế website doanh nghiệp"
              value={serviceForm.serviceName}
              onChange={(e) => onChangeServiceForm({ ...serviceForm, serviceName: e.target.value })}
              className="svc-mgr-input svc-mgr-input--semibold"
            />
          </div>

          <div className="svc-mgr-grid-2">
            <div>
              <label className="svc-mgr-label">
                Loại / Đơn vị tính <span className="svc-mgr-req">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="Gói, Tháng, Giờ..."
                value={serviceForm.unit}
                onChange={(e) => onChangeServiceForm({ ...serviceForm, unit: e.target.value })}
                className="svc-mgr-input svc-mgr-input--medium"
              />
              <div className="svc-mgr-presets">
                {UNIT_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => onChangeServiceForm({ ...serviceForm, unit: preset })}
                    className={`svc-mgr-preset-btn ${
                      serviceForm.unit === preset ? 'svc-mgr-preset-btn--active' : ''
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="svc-mgr-label">
                Đơn giá chuẩn (VNĐ) <span className="svc-mgr-req">*</span>
              </label>
              <input
                type="number"
                required
                min={0}
                step={1000}
                placeholder="Ví dụ: 8000000"
                value={serviceForm.unitPrice}
                onChange={(e) => onChangeServiceForm({ ...serviceForm, unitPrice: e.target.value })}
                className="svc-mgr-input svc-mgr-input--price"
              />
              <p className="svc-mgr-hint">
                Hiển thị:{' '}
                <strong className="text-slate-700">
                  {formatVND(Number(serviceForm.unitPrice) || 0)}
                </strong>
              </p>
            </div>
          </div>

          <div>
            <label className="svc-mgr-label">Mô tả chi tiết</label>
            <textarea
              rows={3}
              placeholder="Mô tả phạm vi công việc, thời gian triển khai hoặc gói dịch vụ..."
              value={serviceForm.description}
              onChange={(e) => onChangeServiceForm({ ...serviceForm, description: e.target.value })}
              className="svc-mgr-input"
            />
          </div>

          <div>
            <label className="svc-mgr-label">Trạng thái</label>
            <select
              value={serviceForm.status}
              onChange={(e) =>
                onChangeServiceForm({
                  ...serviceForm,
                  status: e.target.value as 'ACTIVE' | 'INACTIVE',
                })
              }
              className="svc-mgr-input svc-mgr-input--semibold"
            >
              <option value="ACTIVE">Đang kinh doanh (ACTIVE)</option>
              <option value="INACTIVE">Ngừng kinh doanh (INACTIVE)</option>
            </select>
          </div>

          <div className="svc-mgr-modal-footer">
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
        subtitle={
          priceEditTarget
            ? `${priceEditTarget.serviceName} (${priceEditTarget.unit || 'Gói'})`
            : undefined
        }
        maxWidthClass="max-w-md"
      >
        <form onSubmit={onSubmitQuickPrice} className="svc-mgr-form svc-mgr-form--lg">
          <div>
            <label className="svc-mgr-label">
              Đơn giá mới (VNĐ) <span className="svc-mgr-req">*</span>
            </label>
            <input
              type="number"
              required
              min={0}
              step={1000}
              value={quickPriceValue}
              onChange={(e) => onChangeQuickPriceValue(e.target.value)}
              className="svc-mgr-input svc-mgr-input--price-lg"
            />
            <p className="svc-mgr-hint svc-mgr-hint--dark">
              Đơn giá hiển thị: <strong>{formatVND(Number(quickPriceValue) || 0)}</strong>
            </p>
          </div>
          <div className="svc-mgr-modal-footer">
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
        <div className="svc-mgr-delete-body">
          <p className="svc-mgr-delete-text">
            Bạn có chắc chắn muốn xóa dịch vụ{' '}
            <strong>&quot;{deleteTarget?.serviceName}&quot;</strong>?
            {deleteTarget && (deleteTarget._count?.quotationItems ?? 0) > 0 && (
              <span className="svc-mgr-delete-warn">
                Dịch vụ này đã từng được sử dụng trong báo giá, hệ thống sẽ tự động chuyển sang
                trạng thái Ngừng kinh doanh (xóa mềm).
              </span>
            )}
          </p>
          <div className="svc-mgr-modal-footer">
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
