// src/layout/Sidebar/Sidebar.tsx
import React, { useState, useRef, useEffect } from 'react';
import {
  LayoutDashboard,
  BarChart3,
  Receipt,
  Users,
  Tag,
  FileSpreadsheet,
  FileSignature,
  ClipboardCheck,
  ArrowLeftRight,
  Clock,
  FileCheck2,
  CalendarDays,
  History,
  FolderOpen,
  Mail,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  LogOut,
  Bell,
  RefreshCw,
  AlertTriangle,
  ShieldCheck,
  Trash2,
  ArrowRight,
} from 'lucide-react';
import { BrandLogo, UserAvatar } from '../../components/common';
import { logout } from '../../services/authService';
import type { NotificationItemData } from '../../services/notificationService';
import { formatVnDateTime } from '../../utils/dateVn';
import { getActiveTenantInfo, TENANT_UPDATED_EVENT } from '../../utils/tenantContext';
import { confirmAction, notifySuccess } from '../../utils/notify';
import './Sidebar.css';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onOpenProfile: () => void;
  onLogout?: () => void;
  badgeCounts?: Record<string, number>;
  notifications?: NotificationItemData[];
  unreadCount?: number;
  notifLoading?: boolean;
  notifSyncing?: boolean;
  onSyncNotifications?: () => void;
  onMarkAllNotificationsRead?: () => void;
  onMarkNotificationRead?: (item: NotificationItemData) => void;
  onDeleteNotification?: (id: number) => void;
}

type BadgeVariant = 'blue' | 'amber' | 'red';

interface MenuItemConfig {
  id: string;
  label: string;
  title?: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeVariant?: BadgeVariant;
}

interface MenuGroupConfig {
  key: string;
  title: string;
  items: MenuItemConfig[];
}

// Danh mục 7 nhóm chức năng chính của OPC SmartOffice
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
      {
        id: 'invoices',
        label: 'Hóa đơn',
        title: 'Hóa đơn (bán ra, mua vào)',
        icon: Receipt,
        badgeVariant: 'red',
      },
      { id: 'debt-reminders', label: 'Công nợ', icon: Clock, badgeVariant: 'red' },
    ],
  },
  {
    key: 'banking',
    title: 'NGÂN HÀNG VÀ QUỸ',
    items: [
      { id: 'bank-reconcile', label: 'Thu/Chi & Sao kê', icon: ArrowLeftRight },
    ],
  },
  {
    key: 'tax-legal',
    title: 'THUẾ VÀ PHÁP LÝ',
    items: [
      { id: 'tax-declarations', label: 'Tờ khai thuế', icon: FileCheck2 },
      {
        id: 'tax-calendar',
        label: 'Lịch nghĩa vụ pháp lý',
        icon: CalendarDays,
        badgeVariant: 'amber',
      },
    ],
  },
  {
    key: 'docs-mail',
    title: 'HỘP THƯ VÀ TÀI LIỆU',
    items: [
      { id: 'emails', label: 'Hộp thư Email', icon: Mail },
      { id: 'documents', label: 'Kho tài liệu', icon: FolderOpen },
    ],
  },
  {
    key: 'control',
    title: 'KIỂM SOÁT',
    items: [
      { id: 'approvals', label: 'Chờ phê duyệt', icon: CheckSquare, badgeVariant: 'amber' },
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
  notifications = [],
  unreadCount = 0,
  notifLoading = false,
  notifSyncing = false,
  onSyncNotifications,
  onMarkAllNotificationsRead,
  onMarkNotificationRead,
  onDeleteNotification,
}) => {
  const [showLogoutMenu, setShowLogoutMenu] = useState<boolean>(false);
  const [isNotifOpen, setIsNotifOpen] = useState<boolean>(false);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [tenant, setTenant] = useState(() => getActiveTenantInfo());
  const menuRef = useRef<HTMLDivElement | null>(null);
  const notifRef = useRef<HTMLDivElement | null>(null);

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

  useEffect(() => {
    if (!isNotifOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setIsNotifOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsNotifOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isNotifOpen]);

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
        {/* Logo thương hiệu, thông báo & nút thu gọn nhóm */}
        <div className="sidebar-header flex items-center justify-between gap-2 border-b border-white/10">
          <BrandLogo size="md" theme="dark" subtitle={tenant.shortCompanyLabel} />

          <div className="sidebar-header-actions">
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => setIsNotifOpen((prev) => !prev)}
                className={`sidebar-bell-btn ${isNotifOpen ? 'sidebar-bell-btn--open' : ''}`}
                title="Xem danh sách thông báo & cảnh báo"
                aria-label="Thông báo"
              >
                <Bell className="w-3.5 h-3.5" />
                {unreadCount > 0 && (
                  <span className="sidebar-bell-badge">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>

              {isNotifOpen && (
                <div className="sidebar-notif-dropdown" role="dialog" aria-label="Thông báo">
                  <div className="sidebar-notif-head">
                    <div className="sidebar-notif-title-group">
                      <h3 className="sidebar-notif-heading">Thông báo</h3>
                      <span
                        className={`sidebar-notif-count ${
                          unreadCount > 0 ? 'sidebar-notif-count--unread' : 'sidebar-notif-count--done'
                        }`}
                      >
                        {unreadCount > 0 ? `${unreadCount} mới` : 'Đã đọc hết'}
                      </span>
                    </div>

                    <div className="sidebar-notif-actions">
                      {onSyncNotifications && (
                        <button
                          type="button"
                          disabled={notifSyncing}
                          onClick={onSyncNotifications}
                          className="sidebar-notif-action-btn"
                          title="Quét và đồng bộ cảnh báo mới"
                        >
                          <RefreshCw className={`w-3 h-3 ${notifSyncing ? 'sidebar-spin' : ''}`} />
                          <span>Đồng bộ</span>
                        </button>
                      )}

                      {unreadCount > 0 && onMarkAllNotificationsRead && (
                        <button
                          type="button"
                          onClick={onMarkAllNotificationsRead}
                          className="sidebar-notif-action-btn"
                        >
                          Đọc hết
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="sidebar-notif-list">
                    {notifLoading ? (
                      <div className="sidebar-notif-empty">Đang tải thông báo...</div>
                    ) : notifications.length === 0 ? (
                      <div className="sidebar-notif-empty">
                        Chưa có thông báo nào. Nhấn <strong>Đồng bộ</strong> để quét cảnh báo hạn thuế &amp; công nợ.
                      </div>
                    ) : (
                      notifications.map((notif) => {
                        const iconVariant =
                          notif.notificationType === 'INVOICE_WARNING'
                            ? 'sidebar-notif-icon--rose'
                            : notif.notificationType === 'OVERDUE_RECEIVABLE'
                              ? 'sidebar-notif-icon--amber'
                              : 'sidebar-notif-icon--blue';

                        return (
                          <div
                            key={notif.id}
                            onClick={() => {
                              setIsNotifOpen(false);
                              onMarkNotificationRead?.(notif);
                            }}
                            className={`sidebar-notif-item ${
                              !notif.isRead ? 'sidebar-notif-item--unread' : ''
                            }`}
                          >
                            <div className={`sidebar-notif-icon ${iconVariant}`}>
                              {notif.notificationType === 'INVOICE_WARNING' ? (
                                <AlertTriangle className="w-3.5 h-3.5" />
                              ) : notif.notificationType === 'OVERDUE_RECEIVABLE' ? (
                                <Mail className="w-3.5 h-3.5" />
                              ) : (
                                <ShieldCheck className="w-3.5 h-3.5" />
                              )}
                            </div>

                            <div className="sidebar-notif-body">
                              <div className="sidebar-notif-row">
                                <p
                                  className={`sidebar-notif-item-title ${
                                    !notif.isRead ? 'sidebar-notif-item-title--unread' : ''
                                  }`}
                                >
                                  {notif.title}
                                </p>
                                {!notif.isRead && <span className="sidebar-notif-dot" />}
                              </div>
                              {notif.content && (
                                <p className="sidebar-notif-desc">{notif.content}</p>
                              )}
                              <div className="sidebar-notif-meta">
                                <span>{formatVnDateTime(notif.createdAt)}</span>
                                {onDeleteNotification && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onDeleteNotification(notif.id);
                                    }}
                                    className="sidebar-notif-del-btn"
                                    title="Xóa thông báo"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  <div className="sidebar-notif-footer">
                    <button
                      type="button"
                      onClick={() => {
                        setIsNotifOpen(false);
                        setActiveTab('dashboard');
                      }}
                      className="sidebar-notif-action-btn"
                    >
                      <span>Xem tất cả cảnh báo trên Tổng quan</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleToggleAllGroups}
              className="sidebar-collapse-btn font-medium text-emerald-100/80 hover:text-white hover:bg-white/10 border border-white/20 rounded transition-colors cursor-pointer shrink-0 flex items-center gap-1"
              title={areAllGroupsCollapsed ? 'Mở rộng tất cả nhóm' : 'Thu gọn tất cả nhóm'}
            >
              <span>{areAllGroupsCollapsed ? 'Mở rộng' : 'Thu gọn'}</span>
            </button>
          </div>
        </div>

        {/* Danh sách 7 nhóm điều hướng */}
        <nav className="p-3 space-y-3 flex-1 sidebar-nav-scroll">
          {MENU_GROUPS.map((group) => {
            const isGroupCollapsed = !!collapsedGroups[group.key];
            return (
              <div key={group.key} className="space-y-1">
                <button
                  type="button"
                  onClick={() => toggleGroup(group.key)}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 text-[12.5px] font-bold tracking-wider text-emerald-100/70 hover:text-white uppercase cursor-pointer transition-colors"
                >
                  <span className="truncate">{group.title}</span>
                  {isGroupCollapsed ? (
                    <ChevronRight className="w-4 h-4 shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 shrink-0" />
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
                          title={item.title ?? item.label}
                          className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-[14px] font-medium transition-all cursor-pointer ${
                            isActive ? 'sidebar-nav-item--active' : 'sidebar-nav-item--idle'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Icon
                              className={`w-[17px] h-[17px] shrink-0 ${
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
            <div className="text-left min-w-0 flex-1">
              <p className="text-xs font-bold text-white group-hover:text-green-200 transition-colors truncate">
                {tenant.representative}
              </p>
              <p className="text-[11px] text-emerald-100/70 truncate">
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
