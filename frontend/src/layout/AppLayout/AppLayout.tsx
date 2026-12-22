// src/layout/AppLayout/AppLayout.tsx
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Sidebar } from '../Sidebar/Sidebar';
import { Header } from '../Header/Header';
import { MobileTopBar } from '../../components/mobile/MobileTopBar/MobileTopBar';
import { MobileBottomNav } from '../../components/mobile/MobileBottomNav/MobileBottomNav';
import { VALID_TABS } from '../../routes/routeConfig';
import {
  deleteNotification,
  getNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
  syncNotificationAlerts,
  type NotificationItemData,
} from '../../services/notificationService';
import { getQuotes } from '../../services/quoteService';
import { getContracts } from '../../services/contractService';
import { getReceivableSummary } from '../../services/receivableService';
import { getPurchaseInvoices, uploadPurchaseInvoice } from '../../services/invoiceService';
import { getLegalObligationPeriods } from '../../services/legalService';
import { getApprovals } from '../../services/approvalService';
import { getCompany } from '../../services/authService';
import { setStoredCompany } from '../../utils/authStorage';
import { notifyTenantUpdated } from '../../utils/tenantContext';
import { OpcAssistantWidget, Toast } from '../../components/common';
import { useToast } from '../../hooks';
import { notifyError, notifySuccess } from '../../utils/notify';
import './AppLayout.css';

// Ánh xạ loại thông báo sang màn hình đích tương ứng
const NOTIFICATION_TAB_MAP: Record<string, string> = {
  LEGAL_OBLIGATION: 'tax-calendar',
  OVERDUE_RECEIVABLE: 'debt-reminders',
  INVOICE_WARNING: 'invoices',
  APPROVAL_REQUEST: 'approvals',
  CONTRACT_SIGN: 'contracts',
};

const normalizeRouteTab = (tab: string): string => (tab === 'copilot' ? 'gemini' : tab);

const getInitialTab = (): string => {
  if (typeof window === 'undefined') return 'dashboard';
  const path = normalizeRouteTab(window.location.pathname.replace(/^\/+|\/+$/g, ''));
  if ((VALID_TABS as readonly string[]).includes(path)) {
    return path;
  }
  return 'dashboard';
};

interface AppLayoutProps {
  children: (props: { activeTab: string; setActiveTab: (tab: string) => void }) => React.ReactNode;
  onLogout?: () => void;
}

export const AppLayout: React.FC<AppLayoutProps> = ({ children, onLogout }) => {
  const [activeTab, setActiveTabState] = useState<string>(getInitialTab);
  const mainRef = useRef<HTMLElement | null>(null);
  const { toast, showToast } = useToast();
  const [isQuickUploading, setIsQuickUploading] = useState<boolean>(false);

  const [notifications, setNotifications] = useState<NotificationItemData[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [notifLoading, setNotifLoading] = useState<boolean>(false);
  const [notifSyncing, setNotifSyncing] = useState<boolean>(false);
  const [badgeCounts, setBadgeCounts] = useState<Record<string, number>>({});
  const [pageRefreshKey, setPageRefreshKey] = useState<number>(0);
  const [isPageReloading, setIsPageReloading] = useState<boolean>(false);

  const scrollToTop = useCallback((behavior: ScrollBehavior = 'smooth') => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior });
      if (behavior === 'auto') {
        document.documentElement.scrollTop = 0;
        document.body.scrollTop = 0;
      }
    }
    if (mainRef.current) {
      mainRef.current.scrollTo({ top: 0, behavior });
    }
  }, []);

  const loadNotifications = useCallback(async () => {
    setNotifLoading(true);
    try {
      const res = await getNotifications({ limit: 20 });
      if (res.success && res.data) {
        setNotifications(res.data.items || []);
        setUnreadCount(res.data.unreadCount || 0);
      }
    } finally {
      setNotifLoading(false);
    }
  }, []);

  const loadSidebarBadges = useCallback(async () => {
    const year = new Date().getFullYear();
    const [quotesRes, contractsRes, receivablesRes, invoicesRes, legalRes, approvalsRes] =
      await Promise.allSettled([
        getQuotes({ page: 1, limit: 50 }),
        getContracts({ page: 1, limit: 50 }),
        getReceivableSummary(),
        getPurchaseInvoices({ tab: 'NEEDS_REVIEW', page: 1, limit: 1 }),
        getLegalObligationPeriods({ year }),
        getApprovals({ status: 'PENDING', limit: 1 }),
      ]);

    const nextBadges: Record<string, number> = {};

    if (quotesRes.status === 'fulfilled' && quotesRes.value.success && quotesRes.value.data) {
      const quoteItems = Array.isArray(quotesRes.value.data)
        ? quotesRes.value.data
        : quotesRes.value.data.items || [];
      nextBadges.quotes = quoteItems.filter(
        (q) => q.status === 'DRAFT' || q.status === 'SENT'
      ).length;
    }

    if (contractsRes.status === 'fulfilled' && contractsRes.value.success && contractsRes.value.data) {
      nextBadges.contracts = (contractsRes.value.data.items || []).filter(
        (c) => c.status === 'PENDING_SIGN' || c.status === 'SIGNING'
      ).length;
    }

    if (receivablesRes.status === 'fulfilled' && receivablesRes.value.success && receivablesRes.value.data) {
      nextBadges['debt-reminders'] = receivablesRes.value.data.counts?.overdueCount ?? 0;
    }

    if (invoicesRes.status === 'fulfilled' && invoicesRes.value.success && invoicesRes.value.data) {
      nextBadges.invoices =
        invoicesRes.value.data.total ?? invoicesRes.value.data.items?.length ?? 0;
    }

    if (legalRes.status === 'fulfilled' && legalRes.value.success && Array.isArray(legalRes.value.data)) {
      nextBadges['tax-calendar'] = legalRes.value.data.filter(
        (p) => p.computedStatus === 'OVERDUE' || p.computedStatus === 'UPCOMING'
      ).length;
    }

    if (approvalsRes.status === 'fulfilled' && approvalsRes.value.success && approvalsRes.value.data) {
      nextBadges.approvals = approvalsRes.value.data.pendingCount ?? 0;
    }

    setBadgeCounts(nextBadges);
  }, []);

  const handleReloadPage = useCallback(() => {
    scrollToTop('smooth');
    setIsPageReloading(true);
    setPageRefreshKey((prev) => prev + 1);
    void Promise.all([loadNotifications(), loadSidebarBadges()]).finally(() => {
      window.setTimeout(() => setIsPageReloading(false), 350);
    });
  }, [scrollToTop, loadNotifications, loadSidebarBadges]);

  const setActiveTab = useCallback(
    (tab: string) => {
      const nextTab = normalizeRouteTab(tab);
      if (nextTab === activeTab) {
        handleReloadPage();
        return;
      }
      setActiveTabState(nextTab);
      if (typeof window !== 'undefined' && window.location.pathname !== `/${nextTab}`) {
        window.history.pushState({ tab: nextTab }, '', `/${nextTab}`);
      }
      scrollToTop('smooth');
    },
    [activeTab, handleReloadPage, scrollToTop]
  );

  // Khi F5 / Reload trình duyệt: tắt khôi phục vị trí cuộn cũ và đưa ngay lên đầu trang
  useEffect(() => {
    if (typeof window !== 'undefined' && 'scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
    scrollToTop('auto');
  }, [scrollToTop]);

  useEffect(() => {
    void loadNotifications();
    void loadSidebarBadges();
    void getCompany().then((res) => {
      if (res.success && res.data) {
        setStoredCompany(res.data);
        notifyTenantUpdated();
      }
    });
  }, [loadNotifications, loadSidebarBadges]);

  useEffect(() => {
    const currentPath = window.location.pathname.replace(/^\/+|\/+$/g, '');

    if (!(VALID_TABS as readonly string[]).includes(currentPath)) {
      window.history.replaceState({ tab: activeTab }, '', `/${activeTab}`);
    }

    const handlePopState = () => {
      const tabFromPath = getInitialTab();
      setActiveTabState(tabFromPath);
      if (mainRef.current) {
        mainRef.current.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [activeTab]);

  const handleSyncNotifications = async () => {
    setNotifSyncing(true);
    try {
      const res = await syncNotificationAlerts();
      await loadNotifications();
      if (res.success) {
        void notifySuccess(res.data?.message || 'Đã đồng bộ thông báo hệ thống.');
      } else {
        void notifyError(res.message || 'Không thể đồng bộ thông báo.');
      }
    } catch {
      void notifyError('Không thể kết nối máy chủ để đồng bộ thông báo.');
    } finally {
      setNotifSyncing(false);
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    try {
      const res = await markAllNotificationsAsRead();
      if (res.success) {
        setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
        setUnreadCount(0);
        void notifySuccess('Đã đánh dấu tất cả thông báo là đã đọc.');
      } else {
        void notifyError(res.message || 'Không thể cập nhật trạng thái thông báo.');
      }
    } catch {
      void notifyError('Lỗi kết nối khi cập nhật thông báo.');
    }
  };

  const handleMarkNotificationRead = async (item: NotificationItemData) => {
    if (!item.isRead) {
      const res = await markNotificationAsRead(item.id);
      if (res.success) {
        setNotifications((prev) =>
          prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n))
        );
        setUnreadCount((prev) => Math.max(0, prev - 1));
      }
    }

    setActiveTab(NOTIFICATION_TAB_MAP[item.notificationType] || 'dashboard');
  };

  const handleDeleteNotification = async (id: number) => {
    const target = notifications.find((n) => n.id === id);
    try {
      const res = await deleteNotification(id);
      if (res.success) {
        setNotifications((prev) => prev.filter((n) => n.id !== id));
        if (target && !target.isRead) {
          setUnreadCount((prev) => Math.max(0, prev - 1));
        }
        void notifySuccess('Đã xóa thông báo.');
      } else {
        void notifyError(res.message || 'Không thể xóa thông báo.');
      }
    } catch {
      void notifyError('Lỗi kết nối khi xóa thông báo.');
    }
  };

  const handleQuickUploadInvoice = useCallback(
    async (file: File) => {
      setIsQuickUploading(true);
      try {
        const res = await uploadPurchaseInvoice(file);
        if (res.success) {
          showToast(`Đã tải lên và bắt đầu trích xuất hóa đơn: ${file.name}`, 'success');
          setActiveTab('invoices');
        } else {
          showToast(res.message || 'Lỗi khi tải ảnh hóa đơn', 'error');
        }
      } catch {
        showToast('Lỗi kết nối khi gửi tệp hóa đơn.', 'error');
      } finally {
        setIsQuickUploading(false);
      }
    },
    [setActiveTab, showToast]
  );

  return (
    <div className="app-layout-shell flex min-h-screen bg-[#F7F9F8]">
      {toast && <Toast message={toast.message} type={toast.type} />}
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onOpenProfile={() => setActiveTab('profile')}
        onLogout={onLogout}
        badgeCounts={badgeCounts}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <div className="md:hidden">
          <MobileTopBar
            onOpenProfile={() => setActiveTab('profile')}
            onNavigate={setActiveTab}
            onReloadPage={handleReloadPage}
            isPageReloading={isPageReloading}
            notifications={notifications}
            unreadCount={unreadCount}
            notifLoading={notifLoading}
            notifSyncing={notifSyncing}
            onSyncNotifications={handleSyncNotifications}
            onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
            onMarkNotificationRead={handleMarkNotificationRead}
            onDeleteNotification={handleDeleteNotification}
          />
        </div>

        {activeTab !== 'profile' && (
          <Header
            hideUploadButton={activeTab === 'invoices'}
            onUploadInvoiceClick={() => {
              if (activeTab === 'invoices') {
                window.dispatchEvent(new Event('opc-open-invoice-upload'));
                return;
              }
              setActiveTab('invoices');
            }}
            onNavigate={setActiveTab}
            onReloadPage={handleReloadPage}
            isPageReloading={isPageReloading}
            notifications={notifications}
            unreadCount={unreadCount}
            notifLoading={notifLoading}
            notifSyncing={notifSyncing}
            onSyncNotifications={handleSyncNotifications}
            onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
            onMarkNotificationRead={handleMarkNotificationRead}
            onDeleteNotification={handleDeleteNotification}
          />
        )}

        <main ref={mainRef} className="app-main-content flex-1 overflow-y-auto">
          <div key={`${activeTab}-${pageRefreshKey}`} className="app-main-inner">
            {children({ activeTab, setActiveTab })}
          </div>
        </main>

        <div className="md:hidden">
          <MobileBottomNav
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            badgeCounts={badgeCounts}
            onUploadInvoice={handleQuickUploadInvoice}
            isUploadingInvoice={isQuickUploading}
          />
        </div>
      </div>

      {activeTab !== 'gemini' && (
        <OpcAssistantWidget onOpenFullPage={() => setActiveTab('gemini')} />
      )}
    </div>
  );
};