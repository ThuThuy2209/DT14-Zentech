// src/context/BadgeContext.tsx
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getApprovals } from '../services/approvalService';
import { getNotifications } from '../services/notificationService';
import { useAuth } from './AuthContext';

interface BadgeContextValue {
  pendingApprovals: number;
  unreadNotifications: number;
  setPendingApprovals: (count: number) => void;
  setUnreadNotifications: (count: number) => void;
  refreshBadges: () => Promise<void>;
}

const BadgeContext = createContext<BadgeContextValue | null>(null);

export const BadgeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated } = useAuth();
  const [pendingApprovals, setPendingApprovals] = useState<number>(0);
  const [unreadNotifications, setUnreadNotifications] = useState<number>(0);

  const refreshBadges = useCallback(async () => {
    if (!isAuthenticated) return;
    const [aprRes, notiRes] = await Promise.all([
      getApprovals({ status: 'PENDING', page: 1, limit: 1 }),
      getNotifications({ isRead: false, page: 1, limit: 1 }),
    ]);

    if (aprRes.success && aprRes.data) {
      setPendingApprovals(Number(aprRes.data.pendingCount ?? aprRes.data.total ?? 0));
    }
    if (notiRes.success && notiRes.data) {
      setUnreadNotifications(Number(notiRes.data.unreadCount ?? notiRes.data.total ?? 0));
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated) {
      setPendingApprovals(0);
      setUnreadNotifications(0);
      return;
    }
    void refreshBadges();
  }, [isAuthenticated, refreshBadges]);

  return (
    <BadgeContext.Provider
      value={{
        pendingApprovals,
        unreadNotifications,
        setPendingApprovals,
        setUnreadNotifications,
        refreshBadges,
      }}
    >
      {children}
    </BadgeContext.Provider>
  );
};

export const useBadges = (): BadgeContextValue => {
  const ctx = useContext(BadgeContext);
  if (!ctx) {
    throw new Error('useBadges must be used inside BadgeProvider');
  }
  return ctx;
};
