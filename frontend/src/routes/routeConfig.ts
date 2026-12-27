// src/routes/routeConfig.ts
export const VALID_TABS = [
  'dashboard',
  'reports',
  // KINH DOANH
  'services',
  'customers',
  'quotes',
  'contracts',
  'acceptances',
  // TÀI CHÍNH
  'bank-accounts',
  'cashflow-ledger',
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
  'gemini',
  // HỆ THỐNG
  'settings',
  'audit-logs',
  'approvals',
  'profile',
] as const;

export type AppRouteTab = (typeof VALID_TABS)[number];

export const DEFAULT_TAB: AppRouteTab = 'dashboard';