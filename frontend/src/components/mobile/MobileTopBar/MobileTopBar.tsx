// src/components/mobile/MobileTopBar/MobileTopBar.tsx
import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  FileText,
  Mail,
  RefreshCw,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { BrandLogo, LoadingState, UserAvatar } from '../../common';
import type { NotificationItemData } from '../../../services/notificationService';
import { formatVnDate, formatVnDateTime } from '../../../utils/dateVn';
import { getActiveTenantInfo, TENANT_UPDATED_EVENT } from '../../../utils/tenantContext';
import './MobileTopBar.css';

interface MobileTopBarProps {
  onOpenProfile?: () => void;
  onNavigate?: (tab: string) => void;
  onReloadPage?: () => void;
  isPageReloading?: boolean;
  notifications?: NotificationItemData[];
  unreadCount?: number;
  notifLoading?: boolean;
  notifSyncing?: boolean;
  onSyncNotifications?: () => void;
  onMarkAllNotificationsRead?: () => void;
  onMarkNotificationRead?: (item: NotificationItemData) => void;
  onDeleteNotification?: (id: number) => void;
}

export const MobileTopBar: React.FC<MobileTopBarProps> = ({
  onOpenProfile,
  onReloadPage,
  isPageReloading = false,
  notifications = [],
  unreadCount = 0,
  notifLoading = false,
  notifSyncing = false,
  onSyncNotifications,
  onMarkAllNotificationsRead,
  onMarkNotificationRead,
  onDeleteNotification,
}) => {
  const [showNotificationModal, setShowNotificationModal] = useState<boolean>(false);
  const [tenant, setTenant] = useState(() => getActiveTenantInfo());
  const todayText = formatVnDate(new Date());

  useEffect(() => {
    const syncTenant = () => setTenant(getActiveTenantInfo());
    window.addEventListener(TENANT_UPDATED_EVENT, syncTenant);
    window.addEventListener('storage', syncTenant);
    return () => {
      window.removeEventListener(TENANT_UPDATED_EVENT, syncTenant);
      window.removeEventListener('storage', syncTenant);
    };
  }, []);

  return (
    <header className="mtb-header">
      <div className="mtb-top-row">
        <BrandLogo size="sm" subtitle={tenant.shortCompanyLabel} badge="OPC" />

        <div className="mtb-actions">
          {onReloadPage && (
            <button
              type="button"
              onClick={onReloadPage}
              className="mtb-icon-btn"
              title="Tải lại dữ liệu & cuộn lên đầu trang"
            >
              <RefreshCw className={`w-4 h-4 ${isPageReloading ? 'animate-spin' : ''}`} />
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowNotificationModal(true)}
            className="mtb-icon-btn"
            title="Xem thông báo & cảnh báo"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && <span className="mtb-notif-badge">{unreadCount}</span>}
          </button>

          <button
            type="button"
            onClick={onOpenProfile}
            className="mtb-avatar-btn"
            title={`Hồ sơ cá nhân ${tenant.representative}`}
          >
            <UserAvatar
              size="sm"
              initials={tenant.initials}
              title={tenant.representative}
            />
          </button>
        </div>
      </div>

      <div className="mtb-pills no-scrollbar">
        <span className="mtb-pill mtb-pill--blue">
          <span className="mtb-pill-dot animate-pulse" />
          Hôm nay, {todayText}
        </span>
        <span className="mtb-pill mtb-pill--slate">
          <ShieldCheck className="w-3 h-3 text-[#197a42]" />
          Kiểm soát phê duyệt: Sẵn sàng
        </span>
      </div>

      {showNotificationModal && (
        <div className="mtb-modal-overlay">
          <div className="mtb-modal">
            <div className="mtb-modal-head">
              <h3 className="mtb-modal-title">
                <Bell className="w-4 h-4 text-[#197a42]" />
                <span>Thông báo ({unreadCount} mới)</span>
              </h3>
              <div className="mtb-modal-tools">
                {onSyncNotifications && (
                  <button
                    type="button"
                    disabled={notifSyncing}
                    onClick={onSyncNotifications}
                    className="mtb-tool-btn"
                  >
                    <RefreshCw className={`w-3 h-3 ${notifSyncing ? 'animate-spin' : ''}`} />
                    <span>Đồng bộ</span>
                  </button>
                )}
                {onMarkAllNotificationsRead && unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={onMarkAllNotificationsRead}
                    className="mtb-tool-btn"
                  >
                    Đọc hết
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowNotificationModal(false)}
                  className="mtb-close-btn"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="mtb-notif-list">
              {notifLoading ? (
                <LoadingState variant="inline" message="Đang tải thông báo..." />
              ) : notifications.length === 0 ? (
                <div className="mtb-notif-empty">
                  Chưa có thông báo nào. Nhấn <strong>Đồng bộ</strong> để quét cảnh báo mới.
                </div>
              ) : (
                notifications.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => {
                      setShowNotificationModal(false);
                      onMarkNotificationRead?.(item);
                    }}
                    className={`mtb-notif-item ${!item.isRead ? 'mtb-notif-item--unread' : ''}`}
                  >
                    <div className="mtb-notif-row">
                      <span className="mtb-notif-title">
                        {item.notificationType === 'INVOICE_WARNING' ? (
                          <AlertTriangle className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                        ) : item.notificationType === 'OVERDUE_RECEIVABLE' ? (
                          <Mail className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        ) : (
                          <FileText className="w-3.5 h-3.5 text-[#197a42] shrink-0" />
                        )}
                        <span>{item.title}</span>
                      </span>
                      <span className="text-[10px] font-bold text-[#197a42] shrink-0">Xem →</span>
                    </div>
                    {item.content && <p className="mtb-notif-desc">{item.content}</p>}
                    <div className="mtb-notif-foot">
                      <span>{formatVnDateTime(item.createdAt)}</span>
                      {onDeleteNotification && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteNotification(item.id);
                          }}
                          className="mtb-notif-del"
                          title="Xóa thông báo"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowNotificationModal(false)}
              className="mtb-modal-close-full"
            >
              Đóng
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
