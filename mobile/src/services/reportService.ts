// src/services/reportService.ts
import { AI_REQUEST_TIMEOUT_MS, get, type ApiResponse } from '../utils/request';
import type { OverviewReportData } from './dashboardService';

export interface WeeklyFinancialSummaryResult {
  source: 'AI_SERVICE' | 'LOCAL_FALLBACK';
  period: string;
  executiveSummary: string;
  keyMetrics: {
    totalRevenue: number;
    totalExpense: number;
    netCashflow: number;
    profitMargin: string;
    overdueCount: number;
    overdueTotalAmount: number;
    upcomingObligationsCount: number;
  };
  risksAndAlerts: string[];
  actionRecommendations: string[];
  disclaimer: string;
  auditExplanation: string;
  fallbackReason?: string;
}

export type ReportTabKey =
  | 'OVERVIEW'
  | 'INVOICES'
  | 'RECEIVABLES'
  | 'CONTRACTS'
  | 'LEGAL_OBLIGATIONS';

export interface InvoicesReportData {
  periodLabel: string;
  hasData: boolean;
  summary: {
    sales: {
      count: number;
      subtotal: number;
      taxAmount: number;
      totalAmount: number;
      paidAmount: number;
      outstandingAmount: number;
    };
    purchase: {
      count: number;
      subtotal: number;
      taxAmount: number;
      totalAmount: number;
      duplicateCount: number;
      mismatchedTaxCount: number;
    };
  };
}

export interface ReceivablesReportData {
  periodLabel: string;
  hasData: boolean;
  summary: {
    totalCount: number;
    totalInvoiced: number;
    totalCollected: number;
    totalOutstanding: number;
    totalOverdue: number;
    overdueCount: number;
    dueSoonCount: number;
    notDueCount: number;
    paidCount: number;
  };
  items: {
    id: number;
    invoiceNumber: string;
    totalAmount: number;
    paidAmount: number;
    outstandingAmount: number;
    overdueDays: number;
    agingStatus: string;
    customer?: { id: number; customerName: string } | null;
  }[];
}

export interface ContractsReportData {
  periodLabel: string;
  hasData: boolean;
  summary: {
    totalCount: number;
    totalValue: number;
    byStatus: Record<string, { count: number; totalValue: number }>;
  };
}

export interface LegalObligationsReportData {
  periodLabel: string;
  hasData: boolean;
  summary: {
    totalCount: number;
    overdueCount: number;
    upcomingCount: number;
    pendingCount: number;
    inProgressCount: number;
    completedCount: number;
    needsVerificationCount: number;
  };
}

export async function getReportOverview(): Promise<ApiResponse<OverviewReportData>> {
  return get<OverviewReportData>('/dashboard-reports/overview');
}

export async function getInvoicesReport(): Promise<ApiResponse<InvoicesReportData>> {
  return get<InvoicesReportData>('/dashboard-reports/invoices');
}

export async function getReceivablesReport(): Promise<ApiResponse<ReceivablesReportData>> {
  return get<ReceivablesReportData>('/dashboard-reports/receivables');
}

export async function getContractsReport(): Promise<ApiResponse<ContractsReportData>> {
  return get<ContractsReportData>('/dashboard-reports/contracts');
}

export async function getLegalObligationsReport(): Promise<
  ApiResponse<LegalObligationsReportData>
> {
  return get<LegalObligationsReportData>('/dashboard-reports/legal-obligations');
}

export async function getWeeklySummaryReport(): Promise<
  ApiResponse<WeeklyFinancialSummaryResult>
> {
  return get<WeeklyFinancialSummaryResult>(
    '/dashboard-reports/weekly-summary',
    AI_REQUEST_TIMEOUT_MS
  );
}
