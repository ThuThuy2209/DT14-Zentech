import React, { useCallback, useEffect, useState } from 'react';
import { LogOut, Plus, RefreshCw, Search } from 'lucide-react';
import { BrandLogo, Button } from '../../components/common';
import { AdminOverviewCards } from '../../components/web/admin/AdminOverviewCards';
import { AdminCompanyTable } from '../../components/web/admin/AdminCompanyTable';
import {
  CreateCompanyModal,
  EditCompanyModal,
  ResetPasswordModal,
} from '../../components/web/admin/AdminModals';
import { useToast } from '../../hooks/useToast';
import {
  createAdminCompany,
  getAdminCompanies,
  getAdminOverview,
  resetAdminUserPassword,
  updateAdminCompany,
  updateAdminCompanyStatus,
  type ActiveStatus,
  type AdminCompanyItem,
  type AdminCompanyListResponse,
  type AdminManagedUser,
  type AdminOverview,
  type CreateCompanyAccountPayload,
  type UpdateAdminCompanyPayload,
} from '../../services/adminService';
import { logout } from '../../services/authService';
import { getStoredUser } from '../../utils/authStorage';
import type { ApiResponse } from '../../utils/request';

interface AdminPageProps {
  onLogout: () => void;
}

const PAGE_LIMIT = 10;

export const AdminPage: React.FC<AdminPageProps> = ({ onLogout }) => {
  const { showToast } = useToast();
  const currentUser = getStoredUser<{ fullName?: string; username?: string }>();

  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [companies, setCompanies] = useState<AdminCompanyItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | ActiveStatus>('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingCompany, setEditingCompany] = useState<AdminCompanyItem | null>(null);
  const [resetTargetUser, setResetTargetUser] = useState<AdminManagedUser | null>(null);

  const handleUnauthorized = useCallback(
    (errorCode?: string) => {
      if (errorCode === 'HTTP_401') {
        showToast('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.', 'error');
        onLogout();
        return true;
      }
      return false;
    },
    [onLogout, showToast]
  );

  const applyLoadResults = useCallback(
    (
      overviewRes: ApiResponse<AdminOverview>,
      companiesRes: ApiResponse<AdminCompanyListResponse>
    ) => {
      setIsLoading(false);

      if (
        handleUnauthorized(overviewRes.errorCode) ||
        handleUnauthorized(companiesRes.errorCode)
      ) {
        return;
      }

      if (overviewRes.success && overviewRes.data) {
        setOverview(overviewRes.data);
      } else if (!overviewRes.success) {
        showToast(overviewRes.message || 'Không tải được thống kê hệ thống', 'error');
      }

      if (companiesRes.success && companiesRes.data) {
        setCompanies(companiesRes.data.items);
        setTotal(companiesRes.data.total);
        setTotalPages(companiesRes.data.totalPages || 1);
      } else if (!companiesRes.success) {
        showToast(companiesRes.message || 'Không tải được danh sách doanh nghiệp', 'error');
      }
    },
    [handleUnauthorized, showToast]
  );

  const reloadData = useCallback(async () => {
    setIsLoading(true);
    const [overviewRes, companiesRes] = await Promise.all([
      getAdminOverview(),
      getAdminCompanies({
        search: searchQuery,
        status: statusFilter,
        page,
        limit: PAGE_LIMIT,
      }),
    ]);
    applyLoadResults(overviewRes, companiesRes);
  }, [applyLoadResults, page, searchQuery, statusFilter]);

  useEffect(() => {
    let active = true;
    void Promise.all([
      getAdminOverview(),
      getAdminCompanies({
        search: searchQuery,
        status: statusFilter,
        page,
        limit: PAGE_LIMIT,
      }),
    ]).then(([overviewRes, companiesRes]) => {
      if (!active) return;
      applyLoadResults(overviewRes, companiesRes);
    });

    return () => {
      active = false;
    };
  }, [applyLoadResults, page, searchQuery, statusFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setPage(1);
    setSearchQuery(searchInput.trim());
  };

  const handleCreateCompany = async (payload: CreateCompanyAccountPayload) => {
    setIsSubmitting(true);
    const res = await createAdminCompany(payload);
    setIsSubmitting(false);

    if (handleUnauthorized(res.errorCode)) return;
    if (res.success) {
      showToast(res.message || 'Tạo doanh nghiệp thành công', 'success');
      setIsCreateOpen(false);
      await reloadData();
    } else {
      showToast(res.message || 'Tạo doanh nghiệp thất bại', 'error');
    }
  };

  const handleUpdateCompany = async (id: number, payload: UpdateAdminCompanyPayload) => {
    setIsSubmitting(true);
    const res = await updateAdminCompany(id, payload);
    setIsSubmitting(false);

    if (handleUnauthorized(res.errorCode)) return;
    if (res.success) {
      showToast(res.message || 'Cập nhật doanh nghiệp thành công', 'success');
      setEditingCompany(null);
      await reloadData();
    } else {
      showToast(res.message || 'Cập nhật doanh nghiệp thất bại', 'error');
    }
  };

  const handleToggleCompanyStatus = async (company: AdminCompanyItem) => {
    const nextStatus: ActiveStatus = company.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    const res = await updateAdminCompanyStatus(company.id, nextStatus);

    if (handleUnauthorized(res.errorCode)) return;
    if (res.success) {
      showToast(res.message || 'Đã cập nhật trạng thái doanh nghiệp', 'success');
      await reloadData();
    } else {
      showToast(res.message || 'Không thể cập nhật trạng thái doanh nghiệp', 'error');
    }
  };

  const handleResetPassword = async (userId: number, newPassword: string) => {
    setIsSubmitting(true);
    const res = await resetAdminUserPassword(userId, newPassword);
    setIsSubmitting(false);

    if (handleUnauthorized(res.errorCode)) return;
    if (res.success) {
      showToast(res.message || 'Đặt lại mật khẩu thành công', 'success');
      setResetTargetUser(null);
    } else {
      showToast(res.message || 'Đặt lại mật khẩu thất bại', 'error');
    }
  };

  const handleLogoutClick = async () => {
    await logout();
    onLogout();
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-20 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <BrandLogo
            size="sm"
            badge="Admin"
            subtitle="Quản trị doanh nghiệp & tài khoản"
          />
          <div className="flex items-center gap-3">
            <span className="hidden sm:inline text-xs text-slate-600">
              {currentUser.fullName || currentUser.username || 'Quản trị viên'}
            </span>
            <Button
              variant="secondary"
              className="!px-3 !py-1.5 !text-xs"
              onClick={() => void handleLogoutClick()}
            >
              <LogOut className="w-3.5 h-3.5" />
              Đăng xuất
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900 uppercase">Quản lý doanh nghiệp</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Tạo doanh nghiệp mới, cấp/khóa tài khoản USER và đặt lại mật khẩu.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              onClick={() => void reloadData()}
              disabled={isLoading}
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
              Làm mới
            </Button>
            <Button onClick={() => setIsCreateOpen(true)}>
              <Plus className="w-4 h-4" />
              Tạo doanh nghiệp
            </Button>
          </div>
        </div>

        <AdminOverviewCards overview={overview} />

        <form
          onSubmit={handleSearchSubmit}
          className="bg-white rounded-lg border border-slate-200 p-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Tìm theo tên công ty, MST, email, người đại diện hoặc username..."
              className="w-full rounded-md border border-slate-300 pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-700"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => {
              setIsLoading(true);
              setPage(1);
              setStatusFilter(e.target.value as '' | ActiveStatus);
            }}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-700"
          >
            <option value="">Tất cả trạng thái</option>
            <option value="ACTIVE">Đang hoạt động</option>
            <option value="INACTIVE">Đang tạm khóa</option>
          </select>
          <Button type="submit" variant="secondary">
            Tìm kiếm
          </Button>
        </form>

        <AdminCompanyTable
          items={companies}
          isLoading={isLoading}
          page={page}
          totalPages={totalPages}
          total={total}
          onPageChange={(nextPage) => {
            setIsLoading(true);
            setPage(nextPage);
          }}
          onEditCompany={setEditingCompany}
          onToggleCompanyStatus={(c) => void handleToggleCompanyStatus(c)}
          onOpenResetPassword={setResetTargetUser}
        />
      </main>

      {isCreateOpen && (
        <CreateCompanyModal
          isSubmitting={isSubmitting}
          onClose={() => setIsCreateOpen(false)}
          onSubmit={handleCreateCompany}
        />
      )}

      {editingCompany && (
        <EditCompanyModal
          key={editingCompany.id}
          company={editingCompany}
          isSubmitting={isSubmitting}
          onClose={() => setEditingCompany(null)}
          onSubmit={handleUpdateCompany}
        />
      )}

      {resetTargetUser && (
        <ResetPasswordModal
          key={resetTargetUser.id}
          user={resetTargetUser}
          isSubmitting={isSubmitting}
          onClose={() => setResetTargetUser(null)}
          onSubmit={handleResetPassword}
        />
      )}
    </div>
  );
};
