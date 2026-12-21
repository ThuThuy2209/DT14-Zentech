// src/layout/Sidebar/Sidebar.tsx
import React, { useState, useRef, useEffect } from 'react';
import {
  LayoutDashboard,
  BarChart3,
  Sparkles,
  Receipt,
  Users,
  Tag,
  FileSpreadsheet,
  FileSignature,
  ClipboardCheck,
  Landmark,
  ArrowLeftRight,
  Clock,
  Wallet,
  FileCheck2,
  CalendarDays,
  History,
  FolderOpen,
  Mail,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  LogOut,
  User,
} from 'lucide-react';
import { BrandLogo, UserAvatar } from '../../components/common';
import { logout } from '../../services/authService';
import { getActiveTenantInfo, TENANT_UPDATED_EVENT } from '../../utils/tenantContext';
import { confirmAction, notifySuccess } from '../../utils/notify';
import './Sidebar.css';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onOpenProfile: () => void;
  onLogout?: () => void;
  badgeCounts?: Record<string, number>;
}

type BadgeVariant = 'blue' | 'amber' | 'red';

interface MenuItemConfig {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeVariant?: BadgeVariant;
}

interface MenuGroupConfig {
  key: string;
  title: string;
  items: MenuItemConfig[];
}

// Danh mục 6 nhóm chức năng chính của OPC SmartOffice
const MENU_GROUPS: MenuGroupConfig[] = [
  {
    key: 'overview',
    title: 'TỔNG QUAN',
    items: [
      { id: 'dashboard', label: 'Tổng quan', icon: LayoutDashboard },
      { id: 'reports', label: 'Báo cáo', icon: BarChart3 },
    ],
  },
  {
    key: 'business',
    title: 'KINH DOANH',
    items: [
      { id: 'services', label: 'Dịch vụ', icon: Tag },
      { id: 'customers', label: 'Khách hàng', icon: Users },
      { id: 'quotes', label: 'Báo giá', icon: FileSpreadsheet, badgeVariant: 'blue' },
      { id: 'contracts', label: 'Hợp đồng', icon: FileSignature, badgeVariant: 'amber' },
      { id: 'acceptances', label: 'Nghiệm thu', icon: ClipboardCheck },
    ],
  },
  {
    key: 'finance',
    title: 'TÀI CHÍNH',
    items: [
      { id: 'bank-accounts', label: 'Tài khoản ngân hàng', icon: Landmark },
      { id: 'bank-reconcile', label: 'Đối chiếu sao kê', icon: ArrowLeftRight },
      { id: 'debt-reminders', label: 'Công nợ', icon: Clock, badgeVariant: 'red' },
    ],
  },
  {
    key: 'accounting',
    title: 'KẾ TOÁN',
    items: [
      { id: 'invoices', label: 'Hóa đơn', icon: Receipt, badgeVariant: 'red' },
      { id: 'expenses', label: 'Chi phí', icon: Wallet },
      { id: 'tax-declarations', label: 'Tờ khai thuế', icon: FileCheck2 },
      { id: 'documents', label: 'Kho tài liệu', icon: FolderOpen },
      { id: 'emails', label: 'Hộp thư Email', icon: Mail },
    ],
  },
  {
    key: 'legal',
    title: 'PHÁP LÝ',
    items: [
      { id: 'tax-calendar', label: 'Lịch pháp lý', icon: CalendarDays, badgeVariant: 'amber' },
      { id: 'gemini', label: 'Trợ lý Gemini', icon: Sparkles },
    ],
  },
  {
    key: 'system',
    title: 'HỆ THỐNG',
    items: [
      { id: 'approvals', label: 'Phê duyệt', icon: CheckSquare, badgeVariant: 'amber' },
      { id: 'audit-logs', label: 'Nhật ký hoạt động', icon: History },
    ],
  },
];

const getBadgeClass = (variant: BadgeVariant = 'blue', isActive: boolean): string => {
  if (isActive) return 'bg-white/20 text-white border border-white/25';
  if (variant === 'red') return 'bg-rose-500 text-white';
  if (variant === 'amber') return 'bg-amber-500 text-white';
  return 'bg-white/20 text-white';
};

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  onOpenProfile,
  onLogout,
  badgeCounts,
}) => {
  const [showLogoutMenu, setShowLogoutMenu] = useState<boolean>(false);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [tenant, setTenant] = useState(() => getActiveTenantInfo());
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const syncTenant = () => setTenant(getActiveTenantInfo());
    window.addEventListener(TENANT_UPDATED_EVENT, syncTenant);
    window.addEventListener('storage', syncTenant);
    return () => {
      window.removeEventListener(TENANT_UPDATED_EVENT, syncTenant);
      window.removeEventListener('storage', syncTenant);
    };
  }, []);

  useEffect(() => {
    if (!showLogoutMenu) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setShowLogoutMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showLogoutMenu]);

  const toggleGroup = (groupKey: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [groupKey]: !prev[groupKey] }));
  };

  const areAllGroupsCollapsed = MENU_GROUPS.every((g) => !!collapsedGroups[g.key]);

  const handleToggleAllGroups = () => {
    const nextState = !areAllGroupsCollapsed;
    const nextGroups: Record<string, boolean> = {};
    MENU_GROUPS.forEach((g) => {
      nextGroups[g.key] = nextState;
    });
    setCollapsedGroups(nextGroups);
  };

  const handleRequestLogout = async () => {
    setShowLogoutMenu(false);
    const confirmed = await confirmAction({
      title: 'Xác nhận đăng xuất',
      text: 'Phiên làm việc hiện tại trên OPC SmartOffice sẽ được kết thúc an toàn.',
      confirmText: 'Đăng xuất',
      cancelText: 'Hủy bỏ',
      isDanger: true,
    });
    if (!confirmed) return;

    try {
      await logout();
    } catch {
      // Vẫn xóa phiên cục bộ kể cả khi máy chủ không phản hồi
    }
    void notifySuccess('Đã đăng xuất an toàn.');
    if (onLogout) {
      onLogout();
    } else {
      window.location.reload();
    }
  };

  return (
    <aside className="layout-sidebar hidden md:flex flex-col justify-between h-screen sticky top-0 z-30 select-none">
      <div className="flex flex-col flex-1 min-h-0">
        {/* Logo thương hiệu & nút thu gọn nhóm */}
        <div className="sidebar-header flex items-center justify-between gap-1.5 border-b border-white/10">
          <BrandLogo size="md" theme="dark" subtitle={tenant.shortCompanyLabel} />

          <button
            type="button"
            onClick={handleToggleAllGroups}
            className="sidebar-collapse-btn font-medium text-emerald-100/80 hover:text-white hover:bg-white/10 border border-white/20 rounded transition-colors cursor-pointer shrink-0 flex items-center gap-1"
            title={areAllGroupsCollapsed ? 'Mở rộng tất cả nhóm' : 'Thu gọn tất cả nhóm'}
          >
            <span>{areAllGroupsCollapsed ? 'Mở rộng' : 'Thu gọn'}</span>
          </button>
        </div>

        {/* Danh sách 6 nhóm điều hướng */}
        <nav className="p-3 space-y-3 flex-1 sidebar-nav-scroll">
          {MENU_GROUPS.map((group) => {
            const isGroupCollapsed = !!collapsedGroups[group.key];
            return (
              <div key={group.key} className="space-y-1">
                <button
                  type="button"
                  onClick={() => toggleGroup(group.key)}
                  className="w-full flex items-center justify-between px-2.5 py-1 text-[10px] font-bold tracking-wider text-emerald-100/55 hover:text-emerald-100/85 uppercase cursor-pointer"
                >
                  <span>{group.title}</span>
                  {isGroupCollapsed ? (
                    <ChevronRight className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>

                {!isGroupCollapsed && (
                  <div className="space-y-0.5">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const isActive =
                        activeTab === item.id ||
                        (item.id === 'audit-logs' && activeTab === 'settings');
                      const badgeValue = badgeCounts?.[item.id] ?? 0;

                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setActiveTab(item.id)}
                          className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-[13px] font-medium transition-all cursor-pointer ${
                            isActive ? 'sidebar-nav-item--active' : 'sidebar-nav-item--idle'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Icon
                              className={`w-4 h-4 shrink-0 ${
                                isActive ? 'text-green-200' : 'text-emerald-100/70'
                              }`}
                            />
                            <span className="truncate">{item.label}</span>
                          </div>

                          {badgeValue > 0 && (
                            <span
                              className={`ml-2 px-1.5 py-0.5 text-[10px] font-bold rounded leading-none ${getBadgeClass(
                                item.badgeVariant,
                                isActive
                              )}`}
                            >
                              {badgeValue}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
      </div>

      {/* Khu vực tài khoản người dùng & menu đăng xuất */}
      <div className="p-3 border-t border-white/10 relative" ref={menuRef}>
        {showLogoutMenu && (
          <div className="absolute bottom-full left-3 right-3 mb-2 bg-[#104929] rounded-lg shadow-xl border border-white/15 p-2 z-50">
            <div className="p-2 border-b border-white/10 mb-1">
              <p className="text-xs font-bold text-white">{tenant.representative}</p>
              <p className="text-[11px] text-emerald-100/70 truncate">
                Giám đốc • {tenant.shortCompanyLabel}
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setShowLogoutMenu(false);
                onOpenProfile();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-emerald-50 hover:text-white hover:bg-white/10 rounded-md transition-colors cursor-pointer text-left"
            >
              <User className="w-4 h-4 text-emerald-200/75" />
              <span>Xem hồ sơ cá nhân</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowLogoutMenu(false);
                setActiveTab('audit-logs');
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-emerald-50 hover:text-white hover:bg-white/10 rounded-md transition-colors cursor-pointer text-left"
            >
              <History className="w-4 h-4 text-emerald-200/75" />
              <span>Nhật ký hoạt động</span>
            </button>

            <div className="my-1 border-t border-white/10" />

            <button
              type="button"
              onClick={() => void handleRequestLogout()}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/20 rounded-md transition-colors cursor-pointer text-left"
            >
              <LogOut className="w-4 h-4 text-rose-300" />
              <span>Đăng xuất tài khoản</span>
            </button>
          </div>
        )}

        <div className="flex items-center justify-between p-2 rounded-md hover:bg-white/10 transition-colors group">
          <div
            onClick={onOpenProfile}
            className="flex items-center gap-3 cursor-pointer flex-1 min-w-0"
            title={`Xem hồ sơ cá nhân ${tenant.representative}`}
          >
            <UserAvatar
              size="md"
              showOnlineDot
              initials={tenant.initials}
              title={tenant.representative}
            />
            <div className="text-left truncate">
              <p className="text-xs font-bold text-white group-hover:text-green-200 transition-colors truncate">
                {tenant.representative}
              </p>
              <p className="text-[11px] text-emerald-100/70 truncate max-w-[110px]">
                {tenant.shortCompanyLabel}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setShowLogoutMenu((prev) => !prev);
            }}
            className={`p-1.5 rounded-md transition-all cursor-pointer ${
              showLogoutMenu
                ? 'bg-rose-500/25 text-rose-200 ring-1 ring-rose-300/40'
                : 'text-emerald-100/70 hover:text-rose-200 hover:bg-rose-500/15'
            }`}
            title="Tùy chọn tài khoản & đăng xuất"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
};
