import React from 'react';
import { Building2, CheckCircle2, FileText, Users } from 'lucide-react';
import type { AdminOverview } from '../../../services/adminService';

interface AdminOverviewCardsProps {
  overview: AdminOverview | null;
}

export const AdminOverviewCards: React.FC<AdminOverviewCardsProps> = ({ overview }) => {
  const cards = [
    {
      label: 'Tổng doanh nghiệp',
      value: overview?.totalCompanies ?? 0,
      hint: `${overview?.inactiveCompanies ?? 0} đang tạm khóa`,
      icon: Building2,
      color: 'text-emerald-700 bg-emerald-50',
    },
    {
      label: 'Doanh nghiệp hoạt động',
      value: overview?.activeCompanies ?? 0,
      hint: 'Đang mở quyền truy cập',
      icon: CheckCircle2,
      color: 'text-teal-700 bg-teal-50',
    },
    {
      label: 'Tài khoản doanh nghiệp',
      value: overview?.totalUsers ?? 0,
      hint: `${overview?.activeUsers ?? 0} đang hoạt động`,
      icon: Users,
      color: 'text-sky-700 bg-sky-50',
    },
    {
      label: 'Chứng từ & Hợp đồng',
      value:
        (overview?.totalPurchaseInvoices ?? 0) +
        (overview?.totalSalesInvoices ?? 0) +
        (overview?.totalContracts ?? 0),
      hint: `${overview?.totalPurchaseInvoices ?? 0} mua · ${overview?.totalSalesInvoices ?? 0} bán · ${overview?.totalContracts ?? 0} HĐ`,
      icon: FileText,
      color: 'text-amber-700 bg-amber-50',
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map(({ label, value, hint, icon: Icon, color }) => (
        <div
          key={label}
          className="bg-white rounded-lg border border-slate-200 p-4 flex items-start justify-between gap-3"
        >
          <div>
            <p className="text-xs font-medium text-slate-500">{label}</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">{value}</p>
            <p className="text-xs text-slate-500 mt-1">{hint}</p>
          </div>
          <div className={`p-2 rounded-lg shrink-0 ${color}`}>
            <Icon className="w-5 h-5" />
          </div>
        </div>
      ))}
    </div>
  );
};
