// src/components/mobile/MobileBottomNav/MobileBottomNav.tsx
import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  CalendarDays,
  Camera,
  CheckSquare,
  ChevronRight,
  ClipboardCheck,
  Clock,
  FileCheck2,
  FileSignature,
  FileSpreadsheet,
  FolderOpen,
  History,
  LayoutGrid,
  LogOut,
  Mail,
  Menu,
  Receipt,
  RefreshCw,
  Tag,
  Users,
  X,
} from 'lucide-react';
import { logout } from '../../../services/authService';
import { confirmAction, notifySuccess } from '../../../utils/notify';
import { getActiveTenantInfo, TENANT_UPDATED_EVENT } from '../../../utils/tenantContext';
import { UserAvatar } from '../../common';
import './MobileBottomNav.css';

interface MobileBottomNavProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onOpenProfile?: () => void;
  onLogout?: () => void;
  badgeCounts?: Record<string, number>;
  onUploadInvoice?: (file: File) => void | Promise<void>;
  isUploadingInvoice?: boolean;
}

interface NavDrawerGroup {
  title: string;
  items: {
    id: string;
    label: string;
    subtitle: string;
    icon: React.ComponentType<{ className?: string }>;
    badgeSuffix?: string;
    badgeTone?: 'warning' | 'danger';
  }[];
}

const DRAWER_GROUPS: NavDrawerGroup[] = [
  {
    title: 'Tổng quan',
    items: [
      { id: 'dashboard', label: 'Tổng quan', subtitle: 'Bảng điều khiển & chỉ số hôm nay', icon: LayoutGrid },
      { id: 'reports', label: 'Báo cáo', subtitle: 'Thu chi, công nợ và hợp đồng', icon: BarChart3 },
    ],
  },
  {
    title: 'Kinh doanh',
    items: [
      { id: 'services', label: 'Dịch vụ', subtitle: 'Danh mục gói và đơn giá', icon: Tag },
      { id: 'customers', label: 'Khách hàng', subtitle: 'Danh bạ đối tác & MST', icon: Users },
      { id: 'quotes', label: 'Báo giá', subtitle: 'Soạn thảo và gửi báo giá', icon: FileSpreadsheet, badgeTone: 'warning' },
      { id: 'contracts', label: 'Hợp đồng', subtitle: 'Quản lý mẫu & ký kết', icon: FileSignature, badgeTone: 'warning' },
      { id: 'acceptances', label: 'Nghiệm thu', subtitle: 'Biên bản bàn giao dịch vụ', icon: ClipboardCheck },
    ],
  },
  {
    title: 'Tài chính',
    items: [
      { id: 'invoices', label: 'Hóa đơn', subtitle: 'Hóa đơn mua vào & bán ra', icon: Receipt, badgeTone: 'danger' },
      { id: 'debt-reminders', label: 'Công nợ', subtitle: 'Khoản quá hạn và nhắc nợ', icon: Clock, badgeTone: 'danger' },
    ],
  },
  {
    title: 'Ngân hàng và quỹ',
    items: [
      { id: 'bank-reconcile', label: 'Thu/Chi & Sao kê', subtitle: 'Sổ thu–chi, chi khác & đối chiếu sao kê', icon: ArrowLeftRight },
    ],
  },
  {
    title: 'Thuế và pháp lý',
    items: [
      { id: 'tax-declarations', label: 'Tờ khai thuế', subtitle: 'Tờ khai GTGT khấu trừ 01/GTGT', icon: FileCheck2 },
      { id: 'tax-calendar', label: 'Lịch nghĩa vụ pháp lý', subtitle: 'Lịch thuế, BHXH và hạn nộp', icon: CalendarDays, badgeTone: 'warning' },
    ],
  },
  {
    title: 'Hộp thư và tài liệu',
    items: [
      { id: 'emails', label: 'Hộp thư Email', subtitle: 'Thư đến, OCR & nhật ký gửi', icon: Mail },
      { id: 'documents', label: 'Kho tài liệu', subtitle: 'Lưu trữ chứng từ và hợp đồng', icon: FolderOpen },
    ],
  },
  {
    title: 'Kiểm soát',
    items: [
      {
        id: 'approvals',
        label: 'Chờ phê duyệt',
        subtitle: 'Hóa đơn, nhắc nợ & hồ sơ cần duyệt',
        icon: CheckSquare,
        badgeSuffix: ' chờ',
        badgeTone: 'warning',
      },
      { id: 'audit-logs', label: 'Nhật ký hoạt động', subtitle: 'Lịch sử thao tác hệ thống', icon: History },
    ],
  },
];

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  setActiveTab,
  onOpenProfile,
  onLogout,
  badgeCounts,
  onUploadInvoice,
  isUploadingInvoice = false,
}) => {
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false);
  const [isLoggingOut, setIsLoggingOut] = useState<boolean>(false);
  const [tenant, setTenant] = useState(() => getActiveTenantInfo());

  useEffect(() => {
    const syncTenant = () => setTenant(getActiveTenantInfo());
    window.addEventListener(TENANT_UPDATED_EVENT, syncTenant);
    window.addEventListener('storage', syncTenant);
    return () => {
      window.removeEventListener(TENANT_UPDATED_EVENT, syncTenant);
      window.removeEventListener('storage', syncTenant);
    };
  }, []);

  const handleCameraCapture = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      await onUploadInvoice?.(file);
    } finally {
      if (cameraInputRef.current) cameraInputRef.current.value = '';
    }
  };

  const handleLogoutClick = async () => {
    const confirmed = await confirmAction({
      title: 'Đăng xuất?',
      text: 'Bạn muốn đăng xuất khỏi tài khoản hiện tại?',
      confirmText: 'Đăng xuất',
      cancelText: 'Hủy bỏ',
      isDanger: true,
    });
    if (!confirmed) return;

    setIsLoggingOut(true);
    try {
      await logout();
    } catch {
      // Vẫn xóa phiên cục bộ kể cả khi máy chủ không phản hồi
    } finally {
      setIsLoggingOut(false);
    }
    setIsDrawerOpen(false);
    void notifySuccess('Đã đăng xuất an toàn.');
    if (onLogout) {
      onLogout();
    } else {
      window.location.reload();
    }
  };

  const pendingApprovalsBadge = badgeCounts?.approvals ?? 0;

  return (
    <>
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*,application/pdf"
        capture="environment"
        className="hidden"
        onChange={handleCameraCapture}
      />

      <nav className="mbn-nav">
        <div className="mbn-inner">
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className={`mbn-tab ${activeTab === 'dashboard' ? 'mbn-tab--active' : ''}`}
          >
            <LayoutGrid className="w-5 h-5" />
            <span className="mbn-tab-label">Tổng quan</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('invoices')}
            className={`mbn-tab ${activeTab === 'invoices' ? 'mbn-tab--active' : ''}`}
          >
            <Receipt className="w-5 h-5" />
            <span className="mbn-tab-label">Hóa đơn</span>
          </button>

          <button
            type="button"
            disabled={isUploadingInvoice}
            onClick={() => cameraInputRef.current?.click()}
            className="mbn-tab mbn-tab--capture"
            title="Chụp ảnh hóa đơn hoặc tải tệp"
          >
            <span className="mbn-capture-pill">
              {isUploadingInvoice ? (
                <RefreshCw className="w-5 h-5 animate-spin" />
              ) : (
                <Camera className="w-5 h-5" />
              )}
            </span>
            <span className="mbn-tab-label">{isUploadingInvoice ? 'Đang xử lý' : 'Chụp HĐ'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('approvals')}
            className={`mbn-tab ${activeTab === 'approvals' ? 'mbn-tab--active' : ''}`}
          >
            <span className="mbn-icon-wrap">
              <CheckSquare className="w-5 h-5" />
              {pendingApprovalsBadge > 0 && (
                <span className="mbn-tab-badge">
                  {pendingApprovalsBadge > 99 ? '99+' : pendingApprovalsBadge}
                </span>
              )}
            </span>
            <span className="mbn-tab-label">Phê duyệt</span>
          </button>

          <button
            type="button"
            onClick={() => setIsDrawerOpen(true)}
            className={`mbn-tab ${isDrawerOpen ? 'mbn-tab--active' : ''}`}
          >
            <Menu className="w-5 h-5" />
            <span className="mbn-tab-label">Thêm</span>
          </button>
        </div>
      </nav>

      {isDrawerOpen && (
        <div className="mbn-menu-screen" role="dialog" aria-label="Danh mục và hồ sơ">
          <div className="mbn-menu-header">
            <div className="mbn-menu-header-text">
              <h2 className="mbn-menu-header-title">Danh mục &amp; Hồ sơ</h2>
              <p className="mbn-menu-header-sub">Quản trị &amp; nghiệp vụ</p>
            </div>
            <button
              type="button"
              onClick={() => setIsDrawerOpen(false)}
              className="mbn-menu-close-btn"
              aria-label="Đóng danh mục"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="mbn-menu-scroll">
            <button
              type="button"
              onClick={() => {
                setIsDrawerOpen(false);
                if (onOpenProfile) onOpenProfile();
                else setActiveTab('profile');
              }}
              className="mbn-profile-card"
            >
              <UserAvatar size="lg" showOnlineDot initials={tenant.initials} />
              <div className="mbn-profile-info">
                <p className="mbn-profile-name">{tenant.representative}</p>
                <p className="mbn-profile-company">{tenant.companyName}</p>
                <p className="mbn-profile-meta">
                  MST: {tenant.taxCode || 'Chưa cập nhật'} • Hồ sơ &amp; Bảo mật
                </p>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>

            {DRAWER_GROUPS.map((group) => (
              <div key={group.title} className="mbn-list-card">
                <p className="mbn-group-title">{group.title}</p>
                {group.items.map((item, idx) => {
                  const Icon = item.icon;
                  const badge = badgeCounts?.[item.id] ?? 0;
                  const isActive =
                    activeTab === item.id ||
                    (item.id === 'audit-logs' && activeTab === 'settings');

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setIsDrawerOpen(false);
                        setActiveTab(item.id);
                      }}
                      className={`mbn-list-row ${idx > 0 ? 'mbn-list-row--border' : ''} ${
                        isActive ? 'mbn-list-row--active' : ''
                      }`}
                    >
                      <div className="mbn-list-row-left">
                        <span className="mbn-row-icon">
                          <Icon className="w-[18px] h-[18px]" />
                        </span>
                        <div className="mbn-row-text-wrap">
                          <span className="mbn-row-label">{item.label}</span>
                          <span className="mbn-row-sub">{item.subtitle}</span>
                        </div>
                      </div>
                      <div className="mbn-row-right">
                        {badge > 0 && (
                          <span
                            className={`mbn-row-badge ${
                              item.badgeTone === 'danger'
                                ? 'mbn-row-badge--danger'
                                : 'mbn-row-badge--warning'
                            }`}
                          >
                            {badge}
                            {item.badgeSuffix || ''}
                          </span>
                        )}
                        <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                      </div>
                    </button>
                  );
                })}
              </div>
            ))}

            <div className="mbn-logout-footer">
              <button
                type="button"
                disabled={isLoggingOut}
                onClick={() => void handleLogoutClick()}
                className="mbn-logout-btn"
              >
                <LogOut className="w-4 h-4" />
                <span>{isLoggingOut ? 'Đang đăng xuất...' : 'Đăng xuất'}</span>
              </button>
              <p className="mbn-version-text">Phiên bản v1.0.0</p>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
