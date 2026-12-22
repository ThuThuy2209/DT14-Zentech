import React from 'react';
import { KeyRound, Pencil } from 'lucide-react';
import { Button } from '../../common';
import type { AdminCompanyItem, AdminManagedUser } from '../../../services/adminService';

interface AdminCompanyTableProps {
  items: AdminCompanyItem[];
  isLoading: boolean;
  page: number;
  totalPages: number;
  total: number;
  onPageChange: (nextPage: number) => void;
  onEditCompany: (company: AdminCompanyItem) => void;
  onToggleCompanyStatus: (company: AdminCompanyItem) => void;
  onOpenResetPassword: (user: AdminManagedUser) => void;
}

const StatusBadge: React.FC<{ status: 'ACTIVE' | 'INACTIVE' }> = ({ status }) => (
  <span
    className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
      status === 'ACTIVE'
        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
        : 'bg-rose-50 text-rose-700 border border-rose-200'
    }`}
  >
    {status === 'ACTIVE' ? 'Hoạt động' : 'Tạm khóa'}
  </span>
);

export const AdminCompanyTable: React.FC<AdminCompanyTableProps> = ({
  items,
  isLoading,
  page,
  totalPages,
  total,
  onPageChange,
  onEditCompany,
  onToggleCompanyStatus,
  onOpenResetPassword,
}) => {
  return (
    <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-600">
            <tr>
              <th className="px-4 py-3 font-semibold">Doanh nghiệp</th>
              <th className="px-4 py-3 font-semibold">MST / Liên hệ</th>
              <th className="px-4 py-3 font-semibold">Tài khoản đăng nhập</th>
              <th className="px-4 py-3 font-semibold">Số liệu</th>
              <th className="px-4 py-3 font-semibold">Trạng thái</th>
              <th className="px-4 py-3 font-semibold text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                  Đang tải danh sách doanh nghiệp...
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                  Không tìm thấy doanh nghiệp phù hợp.
                </td>
              </tr>
            ) : (
              items.map((company) => {
                const owner = company.users[0];
                return (
                  <tr key={company.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{company.companyName}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Đại diện: {company.representative || '—'}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-mono text-xs font-medium text-slate-800">{company.taxCode}</p>
                      <p className="text-xs text-slate-500 mt-0.5">{company.email || '—'}</p>
                    </td>
                    <td className="px-4 py-3">
                      {owner ? (
                        <div className="space-y-1">
                          <p className="font-medium text-slate-800">{owner.username}</p>
                          <button
                            type="button"
                            onClick={() => onOpenResetPassword(owner)}
                            className="inline-flex items-center gap-1 text-xs text-emerald-700 hover:text-emerald-900 underline cursor-pointer"
                          >
                            <KeyRound className="w-3 h-3" /> Đổi MK
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">Chưa có tài khoản</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                      <p>{company._count.customers} KH · {company._count.contracts} HĐ</p>
                      <p className="text-slate-500 mt-0.5">
                        {company._count.purchaseInvoices} mua · {company._count.salesInvoices} bán
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={company.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Button
                          variant="secondary"
                          className="!px-2.5 !py-1 !text-xs"
                          onClick={() => onEditCompany(company)}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Sửa
                        </Button>
                        <Button
                          variant={company.status === 'ACTIVE' ? 'danger' : 'primary'}
                          className="!px-2.5 !py-1 !text-xs"
                          onClick={() => onToggleCompanyStatus(company)}
                        >
                          {company.status === 'ACTIVE' ? 'Khóa DN' : 'Mở DN'}
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 bg-slate-50 text-xs text-slate-600">
        <span>
          Tổng: <strong className="text-slate-900">{total}</strong> doanh nghiệp
        </span>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            className="!px-2.5 !py-1 !text-xs"
            disabled={page <= 1 || isLoading}
            onClick={() => onPageChange(page - 1)}
          >
            Trước
          </Button>
          <span>
            Trang <strong>{page}</strong> / {Math.max(1, totalPages)}
          </span>
          <Button
            variant="secondary"
            className="!px-2.5 !py-1 !text-xs"
            disabled={page >= totalPages || isLoading}
            onClick={() => onPageChange(page + 1)}
          >
            Sau
          </Button>
        </div>
      </div>
    </div>
  );
};
