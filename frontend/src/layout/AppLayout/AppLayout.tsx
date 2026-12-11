// src/layout/AppLayout/AppLayout.tsx
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { ArrowUp, RefreshCw } from 'lucide-react';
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
import { getPurchaseInvoices } from '../../services/invoiceService';
import { getLegalObligationPeriods } from '../../services/legalService';
import { getApprovals } from '../../services/approvalService';
import './AppLayout.css';

const getInitialTab = (): string => {
  if (typeof window === 'undefined') return 'dashboard';
  const path = window.location.pathname.replace(/^\/+|\/+$/g, '');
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
  const [showProfileModal, setShowProfileModal] = useState<boolean>(false);
  const mainRef = useRef<HTMLElement | null>(null);

  const [notifications, setNotifications] = useState<NotificationItemData[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [notifLoading, setNotifLoading] = useState<boolean>(false);
  const [notifSyncing, setNotifSyncing] = useState<boolean>(false);
  const [badgeCounts, setBadgeCounts] = useState<Record<string, number>>({});
  const [pageRefreshKey, setPageRefreshKey] = useState<number>(0);
  const [isPageReloading, setIsPageReloading] = useState<boolean>(false);
  const [showFloatingReload, setShowFloatingReload] = useState<boolean>(false);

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
      if (tab === activeTab) {
        handleReloadPage();
        return;
      }
      setActiveTabState(tab);
      if (typeof window !== 'undefined' && window.location.pathname !== `/${tab}`) {
        window.history.pushState({ tab }, '', `/${tab}`);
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

  // Theo dõi vị trí cuộn để hiện nút nổi "Tải lại & Lên đầu trang" khi cuộn xuống dưới
  useEffect(() => {
    const mainEl = mainRef.current;
    const handleScroll = () => {
      const winY = typeof window !== 'undefined' ? window.scrollY : 0;
      const mainY = mainEl ? mainEl.scrollTop : 0;
      setShowFloatingReload(winY > 200 || mainY > 200);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    mainEl?.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();

    return () => {
      window.removeEventListener('scroll', handleScroll);
      mainEl?.removeEventListener('scroll', handleScroll);
    };
  }, []);

  useEffect(() => {
    void loadNotifications();
    void loadSidebarBadges();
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
      await syncNotificationAlerts();
      await loadNotifications();
    } finally {
      setNotifSyncing(false);
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    const res = await markAllNotificationsAsRead();
    if (res.success) {
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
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

    const tabMap: Record<string, string> = {
      LEGAL_OBLIGATION: 'tax-calendar',
      OVERDUE_RECEIVABLE: 'debt-reminders',
      INVOICE_WARNING: 'invoices',
      APPROVAL_REQUEST: 'approvals',
      CONTRACT_SIGN: 'contracts',
    };
    setActiveTab(tabMap[item.notificationType] || 'dashboard');
  };

  const handleDeleteNotification = async (id: number) => {
    const target = notifications.find((n) => n.id === id);
    const res = await deleteNotification(id);
    if (res.success) {
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      if (target && !target.isRead) {
        setUnreadCount((prev) => Math.max(0, prev - 1));
      }
    }
  };

  return (
    <div className="app-layout-shell flex min-h-screen bg-[#F8FAFC]">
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

        <Header
          onUploadInvoiceClick={() => setActiveTab('invoices')}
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

        <main ref={mainRef} className="flex-1 p-4 md:p-8 pb-24 md:pb-8 overflow-y-auto">
          <div key={`${activeTab}-${pageRefreshKey}`}>
            {children({ activeTab, setActiveTab })}
          </div>
        </main>

        {showFloatingReload && (
          <button
            type="button"
            onClick={handleReloadPage}
            className="app-scroll-reload-btn"
            title="Tải lại dữ liệu & cuộn lên đầu trang"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isPageReloading ? 'app-scroll-reload-spin' : ''}`} />
            <span>Tải lại &amp; Lên đầu</span>
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
        )}

        <div className="md:hidden">
          <MobileBottomNav
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            badgeCounts={badgeCounts}
          />
        </div>
      </div>

      {showProfileModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg max-w-md w-full p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="font-bold text-base text-slate-900">Hồ sơ người dùng • Anh Minh</h3>
              <button
                onClick={() => setShowProfileModal(false)}
                className="text-slate-400 hover:text-slate-600 text-sm font-semibold p-1"
              >
                ✕
              </button>
            </div>
            <div className="pt-4 space-y-4">
              <div className="flex items-center gap-4">
                <img
                  src="avatar.jpg"
                  alt="Anh Minh"
                  className="w-16 h-16 rounded-full object-cover ring-4 ring-blue-50"
                />
                <div>
                  <h4 className="font-bold text-slate-900 text-base">Nguyễn Văn Minh</h4>
                  <p className="text-xs text-blue-600 font-semibold">Giám đốc • Minh Software Studio</p>
                  <p className="text-xs text-slate-500 mt-0.5">Doanh nghiệp một người (OPC)</p>
                </div>
              </div>
              <div className="bg-slate-50 rounded-lg p-3.5 space-y-2 text-xs text-slate-700 border border-slate-100">
                <div className="flex justify-between">
                  <span className="text-slate-500">Mã số thuế:</span>
                  <span className="font-semibold text-slate-900">0319002001</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Địa chỉ trụ sở:</span>
                  <span className="font-semibold text-slate-900 text-right">Số 2 Võ Oanh, P. Thạnh Mỹ Tây, TP.HCM</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Gói bản quyền:</span>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-blue-100 text-blue-700">
                    OPC Enterprise v2.4
                  </span>
                </div>
              </div>
            </div>
            <div className="mt-6 flex justify-end">
              <button
                onClick={() => setShowProfileModal(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition-colors"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};