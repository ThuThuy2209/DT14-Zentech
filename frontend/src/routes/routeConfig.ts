// src/routes/routeConfig.ts
export const VALID_TABS = [
  'dashboard',
  'reports',
  // KINH DOANH
  'customers',
  'services',
  'quotes',
  'contracts',
  // TÀI CHÍNH
  'bank-accounts',
  'bank-reconcile',
  'debt-reminders',
  'finance', // giữ tạm để không vỡ link cũ
  // KẾ TOÁN
  'invoices',
  'expenses',
  'tax-declarations',
  'documents',
  'emails',
  // PHÁP LÝ
  'tax-calendar',
  'copilot',
  // HỆ THỐNG
  'settings',
  'audit-logs',
  'approvals',
  'profile',
] as const;

export type AppRouteTab = (typeof VALID_TABS)[number];

export const DEFAULT_TAB: AppRouteTab = 'dashboard';