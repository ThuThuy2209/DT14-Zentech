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
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <div className="relative w-80">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Tìm theo tên, MST, SĐT, Email..."
              value={search}
              onChange={(e) => onChangeSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </div>

          <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg p-1 shadow-sm">
            {(['ALL', 'ACTIVE', 'INACTIVE'] as const).map((st) => (
              <button
                key={st}
                onClick={() => onChangeStatusFilter(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  statusFilter === st
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {st === 'ALL' && 'Tất cả'}
                {st === 'ACTIVE' && 'Hoạt động'}
                {st === 'INACTIVE' && 'Ngừng'}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onRefresh}
            disabled={isLoading}
            className="flex items-center gap-1.5 px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors shadow-sm disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-slate-500 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Làm mới</span>
          </button>

          <button
            onClick={onOpenCreate}
            className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold shadow-sm shadow-blue-500/20 transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm khách hàng</span>
          </button>
        </div>
      </div>

      <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase text-[10px] tracking-wider">
              <tr>
                <th className="py-3 px-4">ID</th>
                <th className="py-3 px-4">TÊN KHÁCH HÀNG &amp; MST</th>
                <th className="py-3 px-4">NGƯỜI LIÊN HỆ &amp; SĐT</th>
                <th className="py-3 px-4">ĐỊA CHỈ</th>
                <th className="py-3 px-4 text-center">GIAO DỊCH</th>
                <th className="py-3 px-4 text-center">TRẠNG THÁI</th>
                <th className="py-3 px-4 text-center">THAO TÁC</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <RefreshCw className="w-6 h-6 animate-spin text-blue-600" />
                      <p className="text-xs font-medium">Đang tải dữ liệu khách hàng từ PostgreSQL...</p>
                    </div>
                  </td>
                </tr>
              ) : customers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <Users className="w-10 h-10 mx-auto text-slate-300 mb-2" />
                    <p className="text-sm font-semibold text-slate-600">Chưa có khách hàng nào phù hợp</p>
                    <p className="text-xs text-slate-400 mt-1">Hãy bấm "Thêm khách hàng" hoặc kiểm tra bộ lọc tìm kiếm</p>
                  </td>
                </tr>
              ) : (
                customers.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-400 text-center">#{c.id}</td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-start gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 mt-0.5">
                          <Building2 className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="font-bold text-slate-900">{c.customerName}</p>
                          <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                            MST: <span className="font-semibold text-slate-700">{c.taxCode || 'Chưa cập nhật'}</span>
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="space-y-0.5">
                        <p className="font-medium text-slate-900">{c.contactPerson || '—'}</p>
                        <div className="flex items-center gap-3 text-[11px] text-slate-500">
                          {c.phone && (
                            <span className="flex items-center gap-1 font-mono">
                              <Phone className="w-3 h-3 text-slate-400" />
                              {c.phone}
                            </span>
                          )}
                          {c.email && (
                            <span className="flex items-center gap-1">
                              <Mail className="w-3 h-3 text-slate-400" />
                              {c.email}
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 max-w-[200px]">
                      <p className="text-[11px] text-slate-600 line-clamp-2 flex items-start gap-1">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                        <span>{c.address || 'Chưa có địa chỉ'}</span>
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <div className="inline-flex items-center gap-1.5 px-2 py-1 bg-slate-50 rounded-lg border border-slate-100 text-[11px]">
                        <span title="Hợp đồng" className="font-semibold text-blue-600">
                          {c._count?.contracts ?? 0} HĐ
                        </span>
                        <span className="text-slate-300">•</span>
                        <span title="Hóa đơn" className="font-semibold text-emerald-600">
                          {c._count?.salesInvoices ?? 0} HĐơn
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      {c.status === 'ACTIVE' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                          Hoạt động
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                          <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
                          Ngừng
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => onOpenEdit(c)}
                          className="p-1.5 hover:bg-blue-50 text-slate-600 hover:text-blue-600 rounded-lg transition-colors border border-slate-200"
                          title="Chỉnh sửa thông tin khách hàng"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => onOpenDelete(c)}
                          className="p-1.5 hover:bg-rose-50 text-slate-600 hover:text-rose-600 rounded-lg transition-colors border border-slate-200"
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

        <div className="p-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <span>
            Hiển thị {customers.length} trên tổng số <strong>{totalCustomers}</strong> khách hàng
          </span>
          <div className="flex items-center gap-1">
            <button
              disabled={page <= 1}
              onClick={() => onChangePage(Math.max(1, page - 1))}
              className="px-2.5 py-1 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 transition-colors"
            >
              Trước
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((pg) => (
              <button
                key={pg}
                onClick={() => onChangePage(pg)}
                className={`px-2.5 py-1 rounded-lg font-semibold transition-colors ${
                  page === pg ? 'bg-blue-600 text-white' : 'border border-slate-200 hover:bg-slate-50 text-slate-700'
                }`}
              >
                {pg}
              </button>
            ))}
            <button
              disabled={page >= totalPages}
              onClick={() => onChangePage(Math.min(totalPages, page + 1))}
              className="px-2.5 py-1 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 transition-colors"
            >
              Tiếp
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
