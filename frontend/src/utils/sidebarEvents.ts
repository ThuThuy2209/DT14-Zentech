// src/utils/sidebarEvents.ts
export const SIDEBAR_BADGES_REFRESH_EVENT = 'opc-refresh-sidebar-badges';

/**
 * Thông báo cho AppLayout tải lại số lượng badge trên Sidebar và thông báo.
 */
export function refreshSidebarBadges(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(SIDEBAR_BADGES_REFRESH_EVENT));
}
