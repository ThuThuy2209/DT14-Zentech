// src/pages/reports/reports.types.ts
import type {
  ContractsReportData,
  ExportReportType,
  InvoiceReportScope,
  InvoicesReportData,
  LegalObligationsReportData,
  OverviewReportData,
  ReceivablesReportData,
  WeeklyFinancialSummaryResult,
} from '../../services/reportService';

export type ReportTabKey = ExportReportType;

export interface ReportsFilterState {
  fromDate: string;
  toDate: string;
  status: string;
  invoiceType: InvoiceReportScope;
}

export interface ReportsBundle {
  overview: OverviewReportData | null;
  weeklySummary: WeeklyFinancialSummaryResult | null;
  invoices: InvoicesReportData | null;
  receivables: ReceivablesReportData | null;
  contracts: ContractsReportData | null;
  legal: LegalObligationsReportData | null;
}
