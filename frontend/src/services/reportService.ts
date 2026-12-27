// src/services/reportService.ts
import { downloadBlob, get } from '../utils/request';
import type { ApiResponse } from '../utils/request';

export type ExportReportType =
  | 'OVERVIEW'
  | 'INVOICES'
  | 'RECEIVABLES'
  | 'CONTRACTS'
  | 'LEGAL_OBLIGATIONS';

export type InvoiceReportScope = 'ALL' | 'SALES' | 'PURCHASE';

export interface ReportFilterParams {
  fromDate?: string;
  toDate?: string;
  customerId?: number;
  status?: string;
  invoiceType?: InvoiceReportScope;
}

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
    byStatus: Record<string, { count: number; totalValue: number }>;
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

export interface InvoicesReportData {
  periodLabel: string;
  invoiceType: InvoiceReportScope | string;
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
      validCount?: number;
      subtotal: number;
      taxAmount: number;
      totalAmount: number;
      duplicateCount: number;
      mismatchedTaxCount: number;
      ocrFailedCount?: number;
    };
  };
  salesInvoices: {
    id: number;
    invoiceNumber: string;
    invoiceDate: string;
    dueDate: string | null;
    totalAmount: number;
    paidAmount: number;
    outstandingAmount: number;
    invoiceStatus: string;
    paymentStatus: string;
    customer?: { id: number; customerName: string; taxCode?: string | null } | null;
    contract?: { id: number; contractCode: string } | null;
  }[];
  purchaseInvoices: {
    id: number;
    supplierName: string;
    invoiceNumber: string;
    invoiceDate: string;
    totalAmount: number;
    duplicateStatus: string;
    buyerTaxStatus: string;
    ocrStatus?: string | null;
    paymentStatus: string;
  }[];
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
    invoiceDate: string;
    dueDate: string | null;
    totalAmount: number;
    paidAmount: number;
    outstandingAmount: number;
    paymentStatus: string;
    overdueDays: number;
    agingStatus: 'PAID' | 'OVERDUE' | 'DUE_SOON' | 'NOT_DUE' | string;
    customer?: {
      id: number;
      customerName: string;
      email?: string | null;
      phone?: string | null;
    } | null;
    contract?: { id: number; contractCode: string } | null;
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
  items: {
    id: number;
    contractCode: string;
    contractName: string;
    contractValue: number;
    startDate?: string | null;
    endDate?: string | null;
    signersCount: number;
    acceptanceCount: number;
    salesInvoicesCount: number;
    status: string;
    createdAt: string;
    customer?: { id: number; customerName: string; taxCode?: string | null } | null;
    quotation?: { id: number; quotationCode: string } | null;
  }[];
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
    notApplicableCount: number;
  };
  items: {
    id: number;
    obligationId: number;
    obligationName: string;
    obligationType: string | null;
    frequencyType: string;
    applicability: string;
    legalBasis?: string | null;
    periodName: string;
    dueDate: string;
    completedDate?: string | null;
    status: string;
    computedStatus: string;
    daysRemaining: number;
    evidenceDocument?: { id: number; documentName: string } | null;
  }[];
}

function buildReportQuery(params?: ReportFilterParams & { reportType?: ExportReportType }): string {
  const query = new URLSearchParams();
  if (params?.reportType) query.append('reportType', params.reportType);
  if (params?.fromDate) query.append('fromDate', params.fromDate);
  if (params?.toDate) query.append('toDate', params.toDate);
  if (params?.customerId) query.append('customerId', String(params.customerId));
  if (params?.status) query.append('status', params.status);
  if (params?.invoiceType) query.append('invoiceType', params.invoiceType);
  const qs = query.toString();
  return qs ? `?${qs}` : '';
}

export async function getOverviewReport(
  params?: ReportFilterParams
): Promise<ApiResponse<OverviewReportData>> {
  return get<OverviewReportData>(`/dashboard-reports/overview${buildReportQuery(params)}`);
}

export async function getInvoicesReport(
  params?: ReportFilterParams
): Promise<ApiResponse<InvoicesReportData>> {
  return get<InvoicesReportData>(`/dashboard-reports/invoices${buildReportQuery(params)}`);
}

export async function getReceivablesReport(
  params?: ReportFilterParams
): Promise<ApiResponse<ReceivablesReportData>> {
  return get<ReceivablesReportData>(`/dashboard-reports/receivables${buildReportQuery(params)}`);
}

export async function getContractsReport(
  params?: ReportFilterParams
): Promise<ApiResponse<ContractsReportData>> {
  return get<ContractsReportData>(`/dashboard-reports/contracts${buildReportQuery(params)}`);
}

export async function getLegalObligationsReport(
  params?: ReportFilterParams
): Promise<ApiResponse<LegalObligationsReportData>> {
  return get<LegalObligationsReportData>(
    `/dashboard-reports/legal-obligations${buildReportQuery(params)}`
  );
}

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

export async function getWeeklySummaryReport(params?: {
  fromDate?: string;
  toDate?: string;
}): Promise<ApiResponse<WeeklyFinancialSummaryResult>> {
  return get<WeeklyFinancialSummaryResult>(
    `/dashboard-reports/weekly-summary${buildReportQuery({
      fromDate: params?.fromDate,
      toDate: params?.toDate,
    })}`
  );
}

export async function exportReportExcel(
  reportType: ExportReportType,
  params?: ReportFilterParams
): Promise<ApiResponse<{ filename: string }>> {
  const defaultFilename = `bao-cao-${reportType.toLowerCase()}.xlsx`;
  return downloadBlob(
    `/dashboard-reports/export${buildReportQuery({ ...params, reportType })}`,
    defaultFilename
  );
}
