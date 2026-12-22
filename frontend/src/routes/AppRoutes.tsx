// src/routes/AppRoutes.tsx
import React from 'react';
import { DashboardPage } from '../pages/dashboard/DashboardPage';
import { ReportsPage } from '../pages/reports/ReportsPage';
import { InvoicesPage } from '../pages/invoices/InvoicesPage';
import { CustomersPage } from '../pages/customers/CustomersPage';
import { ContractsPage } from '../pages/contracts/ContractsPage';
import { AcceptancesPage } from '../pages/acceptances/AcceptancesPage';
import { QuotesPage } from '../pages/quotes/QuotesPage';
import { ServicesPage } from '../pages/services/ServicesPage';
import { FinancePage } from '../pages/finance/FinancePage';
import { TaxCalendarPage } from '../pages/tax-calendar/TaxCalendarPage';
import { CopilotPage } from '../pages/copilot/CopilotPage';
import { SettingsPage } from '../pages/settings/SettingsPage';
import { ProfilePage } from '../pages/profile/ProfilePage';
import { DocumentsPage } from '../pages/documents/DocumentsPage';
import { EmailsPage } from '../pages/emails/EmailsPage';
import { ApprovalsPage } from '../pages/approvals/ApprovalsPage';

interface AppRoutesProps {
  activeTab: string;
  onNavigate: (tab: string) => void;
  onLogout: () => void;
}

export const AppRoutes: React.FC<AppRoutesProps> = ({
  activeTab,
  onNavigate,
  onLogout,
}) => {
  switch (activeTab) {
    case 'dashboard':
      return <DashboardPage onNavigate={onNavigate} />;
    case 'reports':
      return <ReportsPage onNavigate={onNavigate} />;

    // KINH DOANH
    case 'services':
      return <ServicesPage onNavigate={onNavigate} />;
    case 'customers':
      return <CustomersPage />;
    case 'quotes':
      return <QuotesPage onNavigate={onNavigate} />;
    case 'contracts':
      return <ContractsPage onNavigate={onNavigate} />;
    case 'acceptances':
      return <AcceptancesPage />;

    // TÀI CHÍNH
    case 'bank-accounts':
      return <FinancePage initialTab="bank" onNavigate={onNavigate} />;
    case 'bank-reconcile':
      return <FinancePage initialTab="reconcile" onNavigate={onNavigate} />;
    case 'debt-reminders':
    case 'finance':
      return <FinancePage initialTab="debt" onNavigate={onNavigate} />;

    // KẾ TOÁN
    case 'invoices':
      return <InvoicesPage />;
    case 'expenses':
      return <FinancePage initialTab="reconcile" onNavigate={onNavigate} />;
    case 'tax-declarations':
      return <TaxCalendarPage initialMode="declarations" onNavigate={onNavigate} />;
    case 'documents':
      return <DocumentsPage onNavigate={onNavigate} />;
    case 'emails':
      return <EmailsPage onNavigate={onNavigate} />;

    // PHÁP LÝ
    case 'tax-calendar':
      return <TaxCalendarPage initialMode="calendar" onNavigate={onNavigate} />;
    case 'gemini':
    case 'copilot':
      return <CopilotPage onNavigate={onNavigate} />;

    // HỆ THỐNG
    case 'settings':
    case 'audit-logs':
      return <SettingsPage initialTab="logs" />;
    case 'approvals':
      return <ApprovalsPage onNavigate={onNavigate} />;
    case 'profile':
      return <ProfilePage onNavigate={onNavigate} onLogout={onLogout} />;

    default:
      return (
        <div className="bg-white p-8 rounded-lg border border-slate-200 text-center">
          <h2 className="text-lg font-bold text-slate-800">Mô-đun đang phát triển</h2>
        </div>
      );
  }
};