// src/components/web/customers/CustomersListTab.tsx
import React from 'react';
import {
  Users,
  Search,
  Plus,
  Edit,
  Building2,
  Phone,
  Mail,
  MapPin,
  Trash2,
  RefreshCw,
} from 'lucide-react';
import type { CustomerItem } from '../../../services/customerService';
import type { CustomerStatusFilter } from '../../../pages/customers/customers.types';
import './CustomersListTab.css';

interface CustomersListTabProps {
  customers: CustomerItem[];
  isLoading: boolean;
  search: string;
  onChangeSearch: (value: string) => void;
  statusFilter: CustomerStatusFilter;
  onChangeStatusFilter: (status: CustomerStatusFilter) => void;
  page: number;
  totalCustomers: number;
  totalPages: number;
  onChangePage: (page: number) => void;
  onRefresh: () => void;
  onOpenCreate: () => void;
  onOpenEdit: (customer: CustomerItem) => void;
  onOpenDelete: (customer: CustomerItem) => void;
}

export const CustomersListTab: React.FC<CustomersListTabProps> = ({
  customers,
  isLoading,
  search,
  onChangeSearch,
  statusFilter,
  onChangeStatusFilter,
  page,
  totalCustomers,
  totalPages,
  onChangePage,
  onRefresh,
  onOpenCreate,
  onOpenEdit,
  onOpenDelete,
}) => {
  return (
    <div className="clt-wrap">
      <div className="clt-toolbar">
        <div className="clt-toolbar-left">
          <div className="clt-search-box">
            <Search className="clt-search-icon" />
            <input
              type="text"
              placeholder="Tìm theo tên, MST, SĐT, Email..."
              value={search}
              onChange={(e) => onChangeSearch(e.target.value)}
              className="clt-search-input"
            />
          </div>

          <div className="clt-filter-group">
            {(['ALL', 'ACTIVE', 'INACTIVE'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => onChangeStatusFilter(st)}
                className={`clt-filter-btn ${statusFilter === st ? 'clt-filter-btn--active' : ''}`}
              >
                {st === 'ALL' && 'Tất cả'}
                {st === 'ACTIVE' && 'Hoạt động'}
                {st === 'INACTIVE' && 'Ngừng'}
              </button>
            ))}
          </div>
        </div>

        <div className="clt-toolbar-right">
          <button type="button" onClick={onRefresh} disabled={isLoading} className="clt-btn clt-btn--secondary">
            <RefreshCw className={`w-3.5 h-3.5 text-slate-500 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Làm mới</span>
          </button>

          <button type="button" onClick={onOpenCreate} className="clt-btn clt-btn--primary">
            <Plus className="w-4 h-4" />
            <span>Thêm khách hàng</span>
          </button>
        </div>
      </div>

      <div className="clt-table-card">
        <div className="clt-table-scroll">
          <table className="clt-table">
            <thead>
              <tr>
                <th className="clt-th-center">ID</th>
                <th>TÊN KHÁCH HÀNG &amp; MST</th>
                <th>NGƯỜI LIÊN HỆ &amp; SĐT</th>
                <th>ĐỊA CHỈ</th>
                <th className="clt-th-center">GIAO DỊCH</th>
                <th className="clt-th-center">TRẠNG THÁI</th>
                <th className="clt-th-center">THAO TÁC</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="clt-empty-cell">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <RefreshCw className="w-6 h-6 animate-spin text-blue-600" />
                      <p className="text-xs font-medium">Đang tải dữ liệu khách hàng từ PostgreSQL...</p>
                    </div>
                  </td>
                </tr>
              ) : customers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="clt-empty-cell">
                    <Users className="w-10 h-10 mx-auto text-slate-300 mb-2" />
                    <p className="text-sm font-semibold text-slate-600">Chưa có khách hàng nào phù hợp</p>
                    <p className="text-xs text-slate-400 mt-1">
                      Hãy bấm "Thêm khách hàng" hoặc kiểm tra bộ lọc tìm kiếm
                    </p>
                  </td>
                </tr>
              ) : (
                customers.map((c) => (
                  <tr key={c.id}>
                    <td className="clt-id-cell">#{c.id}</td>
                    <td>
                      <div className="clt-company-cell">
                        <div className="clt-company-icon">
                          <Building2 className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="clt-company-name">{c.customerName}</p>
                          <p className="clt-company-mst">MST: {c.taxCode || 'Chưa cập nhật'}</p>
                        </div>
                      </div>
                    </td>
                    <td>
                      <p className="font-medium text-slate-900">{c.contactPerson || '—'}</p>
                      <div className="clt-contact-meta">
                        {c.phone && (
                          <span className="clt-contact-item font-mono">
                            <Phone className="w-3 h-3 text-slate-400" />
                            {c.phone}
                          </span>
                        )}
                        {c.email && (
                          <span className="clt-contact-item">
                            <Mail className="w-3 h-3 text-slate-400" />
                            {c.email}
                          </span>
                        )}
                      </div>
                    </td>
                    <td>
                      <p className="clt-address-cell">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                        <span>{c.address || 'Chưa có địa chỉ'}</span>
                      </p>
                    </td>
                    <td className="clt-td-center">
                      <div className="clt-tx-pill">
                        <span className="font-semibold text-blue-600">{c._count?.contracts ?? 0} HĐ</span>
                        <span className="text-slate-300">•</span>
                        <span className="font-semibold text-emerald-600">
                          {c._count?.salesInvoices ?? 0} HĐơn
                        </span>
                      </div>
                    </td>
                    <td className="clt-td-center">
                      <span
                        className={`clt-status-pill ${
                          c.status === 'ACTIVE' ? 'clt-status-pill--active' : 'clt-status-pill--inactive'
                        }`}
                      >
                        <span
                          className={`clt-status-dot ${
                            c.status === 'ACTIVE' ? 'clt-status-dot--active' : 'clt-status-dot--inactive'
                          }`}
                        />
                        {c.status === 'ACTIVE' ? 'Hoạt động' : 'Ngừng'}
                      </span>
                    </td>
                    <td className="clt-td-center">
                      <div className="clt-row-actions">
                        <button
                          type="button"
                          onClick={() => onOpenEdit(c)}
                          className="clt-icon-btn clt-icon-btn--edit"
                          title="Chỉnh sửa thông tin khách hàng"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenDelete(c)}
                          className="clt-icon-btn clt-icon-btn--del"
                          title="Ngừng hoạt động / Xóa"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="clt-pagination">
          <span>
            Hiển thị {customers.length} trên tổng số <strong>{totalCustomers}</strong> khách hàng
          </span>
          <div className="clt-page-btns">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => onChangePage(Math.max(1, page - 1))}
              className="clt-page-btn"
            >
              Trước
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((pg) => (
              <button
                key={pg}
                type="button"
                onClick={() => onChangePage(pg)}
                className={`clt-page-btn ${page === pg ? 'clt-page-btn--active' : ''}`}
              >
                {pg}
              </button>
            ))}
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => onChangePage(Math.min(totalPages, page + 1))}
              className="clt-page-btn"
            >
              Tiếp
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
