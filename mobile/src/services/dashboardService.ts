// src/services/dashboardService.ts
import { get, type ApiResponse } from '../utils/request';

export interface OverviewReportData {
  periodLabel: string;
  financial: {
    totalRevenue: number;
    totalCollected: number;
    totalPurchaseCost: number;
    totalOperatingExpense: number;
    totalExpense: number;
    estimatedProfit: number;
  };
  invoices: {
    salesCount: number;
    salesTotalAmount: number;
    purchaseCount: number;
    purchaseTotalAmount: number;
    duplicatePurchaseCount: number;
    mismatchedBuyerTaxCount: number;
    ocrFailedPurchaseCount?: number;
  };
  receivables: {
    totalInvoiced: number;
    totalCollected: number;
    totalOutstanding: number;
    totalOverdue: number;
    overdueCount: number;
    dueSoonCount: number;
    notDueCount: number;
    paidCount: number;
  };
  contracts: {
    totalCount: number;
    totalValue: number;
  };
  legalObligations: {
    totalPeriods: number;
    overdueCount: number;
    upcomingCount: number;
    pendingCount: number;
    inProgressCount: number;
    completedCount: number;
    needsVerificationCount: number;
  };
  system: {
    pendingApprovals: number;
    unreadNotifications: number;
  };
}

export interface BankAccountItem {
  id: number;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  currency?: string | null;
  branch?: string | null;
  currentBalance: number;
  status: string;
  createdAt: string;
}

export async function getOverviewReport(): Promise<ApiResponse<OverviewReportData>> {
  return get<OverviewReportData>('/dashboard-reports/overview');
}

export async function getBankAccounts(): Promise<
  ApiResponse<{ items: BankAccountItem[]; total: number }>
> {
  return get<{ items: BankAccountItem[]; total: number }>('/bank-accounts');
}
