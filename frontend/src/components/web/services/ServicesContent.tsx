// src/components/web/services/ServicesContent.tsx
import React from 'react';
import { Plus } from 'lucide-react';
import { Button, Modal, PageShell, SkeletonTableRows, type PageFilterOption } from '../../common';
import type { CatalogServiceItem } from '../../../services/serviceCatalogService';
import { formatVND } from '../../../utils/format';
import './ServicesContent.css';

const SERVICE_UNIT_OPTIONS = [
  'Gói',
  'Tháng',
  'Lần',
  'Dự án',
  'Giờ',
  'Ngày',
  'Năm',
  'Bộ',
  'Khác',
];

export interface ServiceFormValues {
  serviceName: string;
  unit: string;
  unitPrice: string;
  description: string;
}

interface ServicesContentProps {
  services: CatalogServiceItem[];
  total: number;
  isLoading: boolean;
  isSubmitting: boolean;
  search: string;
  onChangeSearch: (v: string) => void;
  filter: 'ALL' | 'ACTIVE' | 'INACTIVE';
  onChangeFilter: (f: 'ALL' | 'ACTIVE' | 'INACTIVE') => void;
  isModalOpen: boolean;
  editing: CatalogServiceItem | null;
  form: ServiceFormValues;
  onChangeForm: (form: ServiceFormValues) => void;
  onOpenCreate: () => void;
  onOpenEdit: (item: CatalogServiceItem) => void;
  onCloseModal: () => void;
  onSave: (e: React.FormEvent) => void;
  onToggleStatus: (item: CatalogServiceItem) => void;
  onDelete: (item: CatalogServiceItem) => void;
  pageTitle?: string;
  headerTabs?: PageFilterOption[];
  activeHeaderTab?: string;
  onHeaderTabChange?: (key: string) => void;
}

export const ServicesContent: React.FC<ServicesContentProps> = ({
  services,
  total,
  isLoading,
  isSubmitting,
  search,
  onChangeSearch,
  filter,
  onChangeFilter,
  isModalOpen,
  editing,
  form,
  onChangeForm,
  onOpenCreate,
  onOpenEdit,
  onCloseModal,
  onSave,
  onToggleStatus,
  onDelete,
  pageTitle = 'Dịch vụ',
  headerTabs,
  activeHeaderTab,
  onHeaderTabChange,
}) => {
  const activeCount = services.filter((s) => s.status === 'ACTIVE').length;
  const usedInQuotes = services.reduce((acc, s) => acc + (s._count?.quotationItems || 0), 0);
  const unitOptions =
    form.unit && !SERVICE_UNIT_OPTIONS.includes(form.unit)
      ? [form.unit, ...SERVICE_UNIT_OPTIONS]
      : SERVICE_UNIT_OPTIONS;

  return (
    <>
      <PageShell
        groupLabel="KINH DOANH"
        title={pageTitle}
        headerTabs={headerTabs}
        activeHeaderTab={activeHeaderTab}
        onHeaderTabChange={onHeaderTabChange}
        primaryAction={
          <Button variant="primary" onClick={onOpenCreate}>
            <Plus className="w-4 h-4" />
            <span>Thêm dịch vụ mới</span>
          </Button>
        }
        kpis={[
          { label: 'Tổng dịch vụ niêm yết', value: `${total} gói dịch vụ`, accent: 'blue' },
          { label: 'Đang kinh doanh', value: `${activeCount} dịch vụ`, accent: 'green' },
          { label: 'Đã dùng trong báo giá', value: `${usedInQuotes} lượt`, accent: 'amber' },
        ]}
        isLoadingKpis={isLoading && services.length === 0}
        searchValue={search}
        onSearchChange={onChangeSearch}
        searchPlaceholder="Tìm kiếm trong dịch vụ & đơn giá..."
        filters={[
          { key: 'ALL', label: 'Tất cả' },
          { key: 'ACTIVE', label: 'Đang KD' },
          { key: 'INACTIVE', label: 'Ngừng KD' },
        ]}
        activeFilter={filter}
        onFilterChange={(k) => onChangeFilter(k as 'ALL' | 'ACTIVE' | 'INACTIVE')}
      >
        <div className="svc-table-wrap">
          <table className="svc-table">
            <thead>
              <tr>
                <th>Mã DV</th>
                <th>Tên dịch vụ &amp; Mô tả</th>
                <th>Đơn vị tính</th>
                <th>Đơn giá chuẩn</th>
                <th>Trạng thái</th>
                <th className="svc-th-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <SkeletonTableRows rows={5} cols={6} />
              ) : services.length === 0 ? (
                <tr>
                  <td colSpan={6} className="svc-empty-cell">
                    Chưa có dịch vụ nào.
                  </td>
                </tr>
              ) : (
                services.map((s, index) => (
                  <tr key={s.id}>
                    <td className="svc-id" title={`ID hệ thống: #${s.id}`}>
                      #{index + 1}
                    </td>
                    <td>
                      <p className="svc-name">{s.serviceName}</p>
                      {s.description && <p className="svc-desc">{s.description}</p>}
                    </td>
                    <td className="svc-nowrap">{s.unit || '—'}</td>
                    <td className="svc-id">{formatVND(Number(s.unitPrice))}</td>
                    <td>
                      <button
                        type="button"
                        onClick={() => onToggleStatus(s)}
                        className={`svc-status-btn ${
                          s.status === 'ACTIVE' ? 'svc-status-btn--active' : 'svc-status-btn--inactive'
                        }`}
                      >
                        {s.status === 'ACTIVE' ? 'Đang KD' : 'Ngừng KD'}
                      </button>
                    </td>
                    <td className="svc-td-right">
                      <div className="svc-action-group">
                        <button type="button" onClick={() => onOpenEdit(s)} className="svc-action-link">
                          Sửa
                        </button>
                        <span className="svc-sep">|</span>
                        <button
                          type="button"
                          onClick={() => onDelete(s)}
                          className="svc-action-link svc-action-link--danger"
                        >
                          Xóa
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </PageShell>

      <Modal
        isOpen={isModalOpen}
        onClose={onCloseModal}
        title={editing ? 'Chỉnh sửa dịch vụ' : 'Thêm dịch vụ mới'}
      >
        <form onSubmit={onSave} className="svc-form">
          <div>
            <label className="svc-label">Tên dịch vụ *</label>
            <input
              required
              value={form.serviceName}
              onChange={(e) => onChangeForm({ ...form, serviceName: e.target.value })}
              className="svc-input"
            />
          </div>
          <div className="svc-form-grid-2">
            <div>
              <label className="svc-label">Đơn vị tính *</label>
              <select
                required
                value={form.unit}
                onChange={(e) => onChangeForm({ ...form, unit: e.target.value })}
                className="svc-input svc-select"
              >
                <option value="">-- Chọn đơn vị tính --</option>
                {unitOptions.map((unit) => (
                  <option key={unit} value={unit}>
                    {unit}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="svc-label">Đơn giá (VNĐ)</label>
              <input
                type="number"
                required
                min={0}
                value={form.unitPrice}
                onChange={(e) => onChangeForm({ ...form, unitPrice: e.target.value })}
                className="svc-input"
              />
            </div>
          </div>
          <div>
            <label className="svc-label">Mô tả</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => onChangeForm({ ...form, description: e.target.value })}
              className="svc-input"
            />
          </div>
          <div className="svc-form-footer">
            <Button type="button" variant="secondary" onClick={onCloseModal}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmitting}>
              {isSubmitting ? 'Đang lưu...' : 'Lưu dịch vụ'}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
};
