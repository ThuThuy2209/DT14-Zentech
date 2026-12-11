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
  Landmark,
  ArrowLeftRight,
  Clock,
  Wallet,
  FileCheck2,
  CalendarDays,
  Settings,
  History,
  FolderOpen,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  LogOut,
  ShieldCheck,
  User,
} from 'lucide-react';
import { logout } from '../../services/authService';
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
  badge?: number;
  badgeVariant?: BadgeVariant;
}

interface MenuGroupConfig {
  key: string;
  title: string;
  items: MenuItemConfig[];
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  onOpenProfile,
  onLogout,
  badgeCounts,
}) => {
  const [showLogoutMenu, setShowLogoutMenu] = useState<boolean>(false);
  const [showLogoutConfirmModal, setShowLogoutConfirmModal] = useState<boolean>(false);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setShowLogoutMenu(false);
      }
    };
    if (showLogoutMenu) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showLogoutMenu]);

  const toggleGroup = (groupKey: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [groupKey]: !prev[groupKey] }));
  };

  const menuGroups: MenuGroupConfig[] = [
    {
      key: 'overview',
      title: 'TỔNG QUAN',
      items: [
        { id: 'dashboard', label: 'Tổng quan', icon: LayoutDashboard },
        { id: 'reports', label: 'Báo cáo & Xuất Excel', icon: BarChart3 },
      ],
    },
    {
      key: 'business',
      title: 'KINH DOANH',
      items: [
        { id: 'customers', label: 'Khách hàng', icon: Users },
        { id: 'services', label: 'Dịch vụ & Đơn giá', icon: Tag },
        { id: 'quotes', label: 'Báo giá', icon: FileSpreadsheet, badge: 2, badgeVariant: 'blue' },
        {
          id: 'contracts',
          label: 'Hợp đồng & Nghiệm thu',
          icon: FileSignature,
          badge: 1,
          badgeVariant: 'amber',
        },
      ],
    },
    {
      key: 'finance',
      title: 'TÀI CHÍNH',
      items: [
        { id: 'bank-accounts', label: 'Tài khoản ngân hàng', icon: Landmark },
        { id: 'bank-reconcile', label: 'Đối chiếu sao kê', icon: ArrowLeftRight },
        { id: 'debt-reminders', label: 'Công nợ & Nhắc nợ', icon: Clock, badge: 1, badgeVariant: 'red' },
      ],
    },
    {
      key: 'accounting',
      title: 'KẾ TOÁN',
      items: [
        { id: 'invoices', label: 'Hóa đơn & Chứng từ', icon: Receipt, badge: 2, badgeVariant: 'red' },
        { id: 'expenses', label: 'Quản lý Chi phí', icon: Wallet },
        { id: 'tax-declarations', label: 'Tờ khai thuế', icon: FileCheck2 },
        { id: 'documents', label: 'Kho tài liệu', icon: FolderOpen },
      ],
    },
    {
      key: 'legal',
      title: 'PHÁP LÝ',
      items: [
        {
          id: 'tax-calendar',
          label: 'Lịch nghĩa vụ pháp lý',
          icon: CalendarDays,
          badge: 1,
          badgeVariant: 'amber',
        },
        { id: 'copilot', label: 'Trợ lý AI & Tra cứu luật', icon: Sparkles },
      ],
    },
    {
      key: 'system',
      title: 'HỆ THỐNG',
      items: [
        { id: 'approvals', label: 'Phê duyệt & Email Logs', icon: CheckSquare, badgeVariant: 'amber' },
        { id: 'settings', label: 'Cài đặt doanh nghiệp', icon: Settings },
        { id: 'audit-logs', label: 'Nhật ký hoạt động', icon: History },
      ],
    },
  ];

  const areAllGroupsCollapsed = menuGroups.every((g) => !!collapsedGroups[g.key]);

  const handleToggleAllGroups = () => {
    const nextState = !areAllGroupsCollapsed;
    const nextGroups: Record<string, boolean> = {};
    menuGroups.forEach((g) => {
      nextGroups[g.key] = nextState;
    });
    setCollapsedGroups(nextGroups);
  };

  const getBadgeClass = (variant: BadgeVariant = 'blue', isActive: boolean) => {
    if (isActive) return 'bg-white/20 text-white';
    if (variant === 'red') return 'bg-rose-500 text-white';
    if (variant === 'amber') return 'bg-amber-500 text-white';
    return 'bg-blue-600 text-white';
  };

  const handleConfirmLogout = async () => {
    try {
      await logout();
    } catch (e) {
      console.error('Logout error:', e);
    }
    if (onLogout) {
      onLogout();
    } else {
      window.location.reload();
    }
  };

  return (
    <>
      <aside className="layout-sidebar hidden md:flex w-64 bg-white border-r border-slate-200 flex-col justify-between h-screen sticky top-0 z-30 select-none">
        <div className="flex flex-col flex-1 min-h-0">
          {/* Header Logo + Nút Thu gọn / Mở rộng tất cả nhóm */}
          <div className="p-4 flex items-center justify-between gap-2 border-b border-slate-100">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 shrink-0 rounded-lg bg-gradient-to-tr from-blue-700 to-blue-500 flex items-center justify-center text-white shadow-md shadow-blue-500/20">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1 leading-tight">
                  <span className="font-extrabold text-sm tracking-tight text-slate-900">OPC</span>
                  <span className="text-sm font-semibold text-blue-600">SmartOffice</span>
                </div>
                <p className="text-[11px] text-slate-400 font-medium truncate">
                  Minh Software (OPC)
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleToggleAllGroups}
              className="px-2 py-1 text-[11px] font-medium text-slate-500 hover:text-slate-800 hover:bg-slate-100 border border-slate-200 rounded-md transition-colors cursor-pointer shrink-0 flex items-center gap-1"
              title={areAllGroupsCollapsed ? 'Mở rộng tất cả nhóm' : 'Thu gọn tất cả nhóm'}
            >
              <span>{areAllGroupsCollapsed ? 'Mở rộng' : 'Thu gọn'}</span>
            </button>
          </div>

          {/* Menu 6 nhóm */}
          <nav className="p-3 space-y-3 flex-1 sidebar-nav-scroll">
            {menuGroups.map((group) => {
              const isGroupCollapsed = !!collapsedGroups[group.key];
              return (
                <div key={group.key} className="space-y-1">
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.key)}
                    className="w-full flex items-center justify-between px-2.5 py-1 text-[11px] font-bold tracking-wider text-slate-400 hover:text-slate-600 uppercase cursor-pointer"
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
                        const isActive = activeTab === item.id;
                        const resolvedBadge =
                          badgeCounts && Object.prototype.hasOwnProperty.call(badgeCounts, item.id)
                            ? badgeCounts[item.id]
                            : item.badge;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setActiveTab(item.id)}
                            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-[13px] font-medium transition-all cursor-pointer ${
                              isActive
                                ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/30'
                                : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <Icon
                                className={`w-4 h-4 shrink-0 ${
                                  isActive ? 'text-white' : 'text-slate-500'
                                }`}
                              />
                              <span className="truncate">{item.label}</span>
                            </div>

                            {typeof resolvedBadge === 'number' && resolvedBadge > 0 && (
                              <span
                                className={`ml-2 px-1.5 py-0.5 text-[10px] font-bold rounded-full leading-none ${getBadgeClass(
                                  item.badgeVariant,
                                  isActive
                                )}`}
                              >
                                {resolvedBadge}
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

        {/* Footer User */}
        <div className="p-3 border-t border-slate-100 relative" ref={menuRef}>
          {showLogoutMenu && (
            <div className="absolute bottom-full left-3 right-3 mb-2 bg-white rounded-lg shadow-xl border border-slate-200 p-2 z-50 animate-in fade-in slide-in-from-bottom-2 duration-150">
              <div className="p-2 border-b border-slate-100 mb-1">
                <p className="text-xs font-bold text-slate-800">Anh Minh</p>
                <p className="text-[11px] text-slate-500 truncate">minh@software.opc • Giám đốc</p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setShowLogoutMenu(false);
                  onOpenProfile();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 hover:text-blue-600 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer text-left"
              >
                <User className="w-4 h-4 text-slate-400" />
                <span>Xem hồ sơ cá nhân</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowLogoutMenu(false);
                  setActiveTab('settings');
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 hover:text-blue-600 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer text-left"
              >
                <Settings className="w-4 h-4 text-slate-400" />
                <span>Cài đặt hệ thống</span>
              </button>

              <div className="my-1 border-t border-slate-100"></div>

              <button
                type="button"
                onClick={() => {
                  setShowLogoutMenu(false);
                  setShowLogoutConfirmModal(true);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer text-left"
              >
                <LogOut className="w-4 h-4 text-rose-500" />
                <span>Đăng xuất tài khoản</span>
              </button>
            </div>
          )}

          <div className="flex items-center justify-between p-2 rounded-lg hover:bg-slate-50 transition-colors group">
            <div
              onClick={onOpenProfile}
              className="flex items-center gap-3 cursor-pointer flex-1 min-w-0"
              title="Bấm để xem hồ sơ cá nhân Anh Minh"
            >
              <div className="relative shrink-0">
                <img
                  src="avatar.jpg"
                  alt="Anh Minh"
                  className="w-9 h-9 rounded-full object-cover ring-2 ring-blue-500/20 group-hover:ring-blue-500/40 transition-all"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src =
                      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&h=100&fit=crop';
                  }}
                />
                <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 border-2 border-white rounded-full"></span>
              </div>
              <div className="text-left truncate">
                <p className="text-xs font-bold text-slate-800 group-hover:text-blue-600 transition-colors truncate">
                  Anh Minh
                </p>
                <p className="text-[11px] text-slate-400 truncate max-w-[110px]">
                  Minh Software (OPC)
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setShowLogoutMenu((prev) => !prev);
              }}
              className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                showLogoutMenu
                  ? 'bg-rose-100 text-rose-600 ring-2 ring-rose-200'
                  : 'text-slate-400 hover:text-rose-600 hover:bg-rose-50/80'
              }`}
              title="Bấm vào để hiện menu đăng xuất"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {showLogoutConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-lg max-w-sm w-full p-6 shadow-2xl border border-slate-100 text-center animate-in zoom-in-95">
            <div className="w-12 h-12 bg-rose-50 text-rose-600 rounded-full flex items-center justify-center mx-auto mb-4 ring-8 ring-rose-50/50">
              <LogOut className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900 mb-1.5">Xác nhận đăng xuất</h3>
            <p className="text-xs text-slate-500 mb-6 leading-relaxed">
              Bạn có chắc chắn muốn đăng xuất khỏi{' '}
              <strong className="text-slate-700">OPC SmartOffice</strong> không? Phiên làm việc của
              bạn sẽ được kết thúc an toàn.
            </p>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setShowLogoutConfirmModal(false)}
                className="flex-1 px-4 py-2.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={handleConfirmLogout}
                className="flex-1 px-4 py-2.5 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 active:bg-rose-800 rounded-lg transition-colors shadow-sm shadow-rose-600/30 cursor-pointer"
              >
                Đăng xuất ngay
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};