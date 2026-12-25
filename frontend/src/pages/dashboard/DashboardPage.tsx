// src/pages/dashboard/DashboardPage.tsx
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  getBankAccounts,
  getExpenseStatistics,
  type BankAccountItem,
  type ExpenseStatistics,
} from '../../services/financeService';
import {
  getPurchaseInvoices,
  uploadPurchaseInvoice,
  type PurchaseInvoiceItem,
} from '../../services/invoiceService';
import { getContracts } from '../../services/contractService';
import { getCustomers } from '../../services/customerService';
import { getLegalObligationPeriods, type LegalObligationPeriodData } from '../../services/legalService';
import { getReceivableSummary } from '../../services/receivableService';
import { getApprovals, type ApprovalRequestItem } from '../../services/approvalService';
import { getCompany } from '../../services/authService';
import { getStoredCompany, setStoredCompany } from '../../utils/authStorage';
import { getActiveTenantInfo, notifyTenantUpdated } from '../../utils/tenantContext';
import {
  exportReportExcel,
  getContractsReport,
  getInvoicesReport,
  getLegalObligationsReport,
  getOverviewReport,
  getReceivablesReport,
  getWeeklySummaryReport,
} from '../../services/reportService';
import type { ReportsBundle, ReportTabKey } from '../reports/reports.types';
import {
  getDaysInMonth,
  getMondayStartOffset,
  getPeriodDateRange,
  getQuarter,
  stepMonth,
  type DashboardPeriodPreset,
} from '../../utils/dateVn';
import { notifyError, notifySuccess } from '../../utils/notify';
import { DashboardContent } from '../../components/web/dashboard/DashboardContent';

interface DashboardPageProps {
  onNavigate?: (tab: string) => void;
}

// Đọc an toàn thông tin doanh nghiệp lưu cục bộ để hiển thị ngay khi mở trang
const readCachedCompany = (): { representative?: string; companyName?: string } => {
  return getStoredCompany<{ representative?: string; companyName?: string }>();
};

export const DashboardPage: React.FC<DashboardPageProps> = ({ onNavigate }) => {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  const currentDay = now.getDate();

  const [showCalendar, setShowCalendar] = useState(false);
  const [viewYear, setViewYear] = useState<number>(currentYear);
  const [viewMonth, setViewMonth] = useState<number>(currentMonth);
  const [selectedPeriod, setSelectedPeriod] = useState(
    `Tháng này (Tháng ${currentMonth}/${currentYear})`
  );
  const [selectedDay, setSelectedDay] = useState<number>(currentDay);

  const daysInMonth = Array.from(
    { length: getDaysInMonth(viewYear, viewMonth) },
    (_, i) => i + 1
  );
  const leadingEmptyDays = getMondayStartOffset(viewYear, viewMonth);

  const [activeReportTab, setActiveReportTab] = useState<ReportTabKey>('OVERVIEW');
  const [periodPreset, setPeriodPreset] = useState<DashboardPeriodPreset>('quarter');
  const periodRange = useMemo(() => getPeriodDateRange(periodPreset), [periodPreset]);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isTabLoading, setIsTabLoading] = useState<boolean>(false);
  const [isLoadingWeeklySummary, setIsLoadingWeeklySummary] = useState<boolean>(false);
  const [isExportingReport, setIsExportingReport] = useState<boolean>(false);
  const [isUploadingInvoice, setIsUploadingInvoice] = useState<boolean>(false);

  const [bankAccounts, setBankAccounts] = useState<BankAccountItem[]>([]);
  const [totalBankBalance, setTotalBankBalance] = useState<number>(0);
  const [totalRevenue, setTotalRevenue] = useState<number>(0);
  const [totalOverdueDebt, setTotalOverdueDebt] = useState<number>(0);
  const [overdueDebtCount, setOverdueDebtCount] = useState<number>(0);
  const [needsReviewInvoices, setNeedsReviewInvoices] = useState<PurchaseInvoiceItem[]>([]);
  const [pendingApprovals, setPendingApprovals] = useState<ApprovalRequestItem[]>([]);
  const [pendingApprovalsCount, setPendingApprovalsCount] = useState<number>(0);
  const [expenseStats, setExpenseStats] = useState<ExpenseStatistics | null>(null);
  const [totalContractsCount, setTotalContractsCount] = useState<number>(0);
  const [totalCustomersCount, setTotalCustomersCount] = useState<number>(0);
  const [legalPeriods, setLegalPeriods] = useState<LegalObligationPeriodData[]>([]);

  const [reportBundle, setReportBundle] = useState<ReportsBundle>({
    overview: null,
    weeklySummary: null,
    invoices: null,
    receivables: null,
    contracts: null,
    legal: null,
  });

  const cachedCompany = readCachedCompany();
  const initialTenant = getActiveTenantInfo();
  const [representativeName, setRepresentativeName] = useState<string>(
    cachedCompany.representative || initialTenant.representative
  );
  const [companyName, setCompanyName] = useState<string>(
    cachedCompany.companyName || initialTenant.companyName
  );

  // Tải các khối chỉ số nền dùng cho phụ đề KPI và giao diện mobile
  const fetchBaseDashboardData = useCallback(async () => {
    try {
      const [
        bankRes,
        invoiceRes,
        expenseRes,
        contractRes,
        customerRes,
        legalRes,
        receivableRes,
        approvalRes,
        companyRes,
      ] = await Promise.allSettled([
        getBankAccounts(),
        getPurchaseInvoices({ tab: 'NEEDS_REVIEW', page: 1, limit: 10 }),
        getExpenseStatistics(currentYear),
        getContracts({ page: 1, limit: 50 }),
        getCustomers({ page: 1, limit: 10 }),
        getLegalObligationPeriods({ year: currentYear }),
        getReceivableSummary(),
        getApprovals({ status: 'PENDING', page: 1, limit: 5 }),
        getCompany(),
      ]);

      if (bankRes.status === 'fulfilled' && bankRes.value.success && bankRes.value.data) {
        const accs = bankRes.value.data.items || [];
        setBankAccounts(accs);
        setTotalBankBalance(accs.reduce((acc, curr) => acc + (Number(curr.currentBalance) || 0), 0));
      }

      if (invoiceRes.status === 'fulfilled' && invoiceRes.value.success && invoiceRes.value.data) {
        setNeedsReviewInvoices(invoiceRes.value.data.items || []);
      }

      if (expenseRes.status === 'fulfilled' && expenseRes.value.success && expenseRes.value.data) {
        setExpenseStats(expenseRes.value.data);
      }

      if (contractRes.status === 'fulfilled' && contractRes.value.success && contractRes.value.data) {
        const contractsList = contractRes.value.data.items || [];
        setTotalContractsCount(contractRes.value.data.total ?? contractsList.length);
        setTotalRevenue(
          contractsList.reduce((acc, c) => acc + (Number(c.contractValue) || 0), 0)
        );
      }

      if (customerRes.status === 'fulfilled' && customerRes.value.success && customerRes.value.data) {
        setTotalCustomersCount(customerRes.value.data.total ?? 0);
      }

      if (legalRes.status === 'fulfilled' && legalRes.value.success && legalRes.value.data) {
        setLegalPeriods(legalRes.value.data || []);
      }

      if (receivableRes.status === 'fulfilled' && receivableRes.value.success && receivableRes.value.data) {
        const summary = receivableRes.value.data;
        setTotalOverdueDebt(Number(summary.totalOverdue || summary.totalOutstanding || 0));
        setOverdueDebtCount(summary.counts?.overdueCount ?? 0);
      }

      if (approvalRes.status === 'fulfilled' && approvalRes.value.success && approvalRes.value.data) {
        setPendingApprovals(approvalRes.value.data.items || []);
        setPendingApprovalsCount(
          approvalRes.value.data.pendingCount ?? approvalRes.value.data.total ?? 0
        );
      }

      if (companyRes.status === 'fulfilled' && companyRes.value.success && companyRes.value.data) {
        const comp = companyRes.value.data;
        if (comp.representative) setRepresentativeName(comp.representative);
        if (comp.companyName) setCompanyName(comp.companyName);
        setStoredCompany(comp);
        notifyTenantUpdated();
      }
    } catch {
      // Giữ nguyên số liệu cache gần nhất nếu có API nền tạm thời lỗi
    }
  }, [currentYear]);

  const fetchOverviewReport = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await getOverviewReport({
        fromDate: periodRange.fromDate,
        toDate: periodRange.toDate,
      });
      if (res.success && res.data) {
        setReportBundle((prev) => ({ ...prev, overview: res.data ?? null }));
      }
    } catch {
      // Bỏ qua để giữ số liệu hiện tại nếu kết nối gián đoạn
    } finally {
      setIsLoading(false);
    }
  }, [periodRange.fromDate, periodRange.toDate]);

  const fetchWeeklySummary = useCallback(
    async (showFeedback = false) => {
      setIsLoadingWeeklySummary(true);
      try {
        const res = await getWeeklySummaryReport({
          fromDate: periodRange.fromDate,
          toDate: periodRange.toDate,
        });
        if (res.success && res.data) {
          setReportBundle((prev) => ({ ...prev, weeklySummary: res.data ?? null }));
          if (showFeedback) {
            void notifySuccess('Đã cập nhật bản tin tài chính AI.');
          }
        } else if (showFeedback) {
          void notifyError(res.message || 'Không thể tải tóm tắt tài chính AI.');
        }
      } catch {
        if (showFeedback) {
          void notifyError('Lỗi kết nối máy chủ khi tải bản tin AI.');
        }
      } finally {
        setIsLoadingWeeklySummary(false);
      }
    },
    [periodRange.fromDate, periodRange.toDate]
  );

  const fetchSubTabReport = useCallback(
    async (tab: ReportTabKey) => {
      if (tab === 'OVERVIEW') return;
      setIsTabLoading(true);
      const params = {
        fromDate: periodRange.fromDate,
        toDate: periodRange.toDate,
      };
      try {
        if (tab === 'INVOICES') {
          const res = await getInvoicesReport({ ...params, invoiceType: 'ALL' });
          if (res.success && res.data) {
            setReportBundle((prev) => ({ ...prev, invoices: res.data ?? null }));
          }
        } else if (tab === 'RECEIVABLES') {
          const res = await getReceivablesReport(params);
          if (res.success && res.data) {
            setReportBundle((prev) => ({ ...prev, receivables: res.data ?? null }));
          }
        } else if (tab === 'CONTRACTS') {
          const res = await getContractsReport(params);
          if (res.success && res.data) {
            setReportBundle((prev) => ({ ...prev, contracts: res.data ?? null }));
          }
        } else if (tab === 'LEGAL_OBLIGATIONS') {
          const res = await getLegalObligationsReport(params);
          if (res.success && res.data) {
            setReportBundle((prev) => ({ ...prev, legal: res.data ?? null }));
          }
        }
      } catch {
        void notifyError('Lỗi kết nối máy chủ khi tải biểu đồ báo cáo.');
      } finally {
        setIsTabLoading(false);
      }
    },
    [periodRange.fromDate, periodRange.toDate]
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchBaseDashboardData();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchBaseDashboardData]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchOverviewReport();
      void fetchWeeklySummary(false);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchOverviewReport, fetchWeeklySummary]);

  useEffect(() => {
    if (activeReportTab === 'OVERVIEW') return;
    const timer = window.setTimeout(() => {
      void fetchSubTabReport(activeReportTab);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [activeReportTab, fetchSubTabReport]);

  const handleRefresh = async () => {
    try {
      await Promise.all([
        fetchBaseDashboardData(),
        fetchOverviewReport(),
        activeReportTab === 'OVERVIEW'
          ? fetchWeeklySummary(false)
          : fetchSubTabReport(activeReportTab),
      ]);
      void notifySuccess('Đã cập nhật số liệu tổng quan mới nhất.');
    } catch {
      void notifyError('Không thể làm mới dữ liệu tổng quan.');
    }
  };

  const handleChangeMonth = (delta: -1 | 1) => {
    const next = stepMonth(viewYear, viewMonth, delta);
    setViewYear(next.year);
    setViewMonth(next.month);
    const maxDay = getDaysInMonth(next.year, next.month);
    if (selectedDay > maxDay) setSelectedDay(maxDay);
  };

  const handleSelectToday = () => {
    setViewYear(currentYear);
    setViewMonth(currentMonth);
    setSelectedDay(currentDay);
    setSelectedPeriod(
      `Hôm nay (${String(currentDay).padStart(2, '0')}/${String(currentMonth).padStart(2, '0')}/${currentYear})`
    );
    setShowCalendar(false);
  };

  const handleSelectCurrentMonth = () => {
    setSelectedPeriod(`Tháng ${viewMonth}/${viewYear}`);
    setPeriodPreset('month');
    setShowCalendar(false);
  };

  const handleSelectCurrentQuarter = () => {
    const q = getQuarter(viewMonth);
    setSelectedPeriod(`Quý ${q}/${viewYear}`);
    setPeriodPreset('quarter');
    setShowCalendar(false);
  };

  const handleExportReport = async () => {
    setIsExportingReport(true);
    try {
      const res = await exportReportExcel(activeReportTab, {
        fromDate: periodRange.fromDate,
        toDate: periodRange.toDate,
        invoiceType: activeReportTab === 'INVOICES' ? 'ALL' : undefined,
      });
      if (res.success) {
        void notifySuccess('Đã xuất báo cáo Excel thành công!');
      } else {
        void notifyError(res.message || 'Không thể xuất file báo cáo Excel.');
      }
    } catch {
      void notifyError('Lỗi kết nối khi xuất báo cáo Excel.');
    } finally {
      setIsExportingReport(false);
    }
  };

  const handleUploadInvoiceFile = async (file: File) => {
    setIsUploadingInvoice(true);
    try {
      const res = await uploadPurchaseInvoice(file);
      if (res.success) {
        void notifySuccess(`Đã tải lên và bắt đầu trích xuất hóa đơn: ${file.name}`);
        onNavigate?.('invoices');
      } else {
        void notifyError(res.message || 'Lỗi tải lên hóa đơn.');
      }
    } catch {
      void notifyError('Lỗi kết nối khi gửi tệp hóa đơn.');
    } finally {
      setIsUploadingInvoice(false);
    }
  };

  return (
    <DashboardContent
      onNavigate={onNavigate}
      representativeName={representativeName}
      companyName={companyName}
      currentYear={currentYear}
      activeReportTab={activeReportTab}
      onChangeReportTab={setActiveReportTab}
      periodPreset={periodPreset}
      onChangePeriodPreset={setPeriodPreset}
      periodLabel={periodRange.label}
      isLoading={isLoading}
      isTabLoading={isTabLoading}
      isLoadingWeeklySummary={isLoadingWeeklySummary}
      isExportingReport={isExportingReport}
      isUploadingInvoice={isUploadingInvoice}
      onRefresh={() => void handleRefresh()}
      onRefreshWeeklySummary={() => void fetchWeeklySummary(true)}
      onExportReport={() => void handleExportReport()}
      onUploadInvoiceFile={handleUploadInvoiceFile}
      showCalendar={showCalendar}
      onToggleCalendar={setShowCalendar}
      selectedPeriod={selectedPeriod}
      onChangePeriod={setSelectedPeriod}
      viewYear={viewYear}
      viewMonth={viewMonth}
      currentMonth={currentMonth}
      currentDay={currentDay}
      onPrevMonth={() => handleChangeMonth(-1)}
      onNextMonth={() => handleChangeMonth(1)}
      onSelectToday={handleSelectToday}
      onSelectCurrentMonth={handleSelectCurrentMonth}
      onSelectCurrentQuarter={handleSelectCurrentQuarter}
      selectedDay={selectedDay}
      onSelectDay={setSelectedDay}
      daysInMonth={daysInMonth}
      leadingEmptyDays={leadingEmptyDays}
      totalRevenue={totalRevenue}
      totalContractsCount={totalContractsCount}
      totalBankBalance={totalBankBalance}
      bankAccounts={bankAccounts}
      totalOverdueDebt={totalOverdueDebt}
      overdueDebtCount={overdueDebtCount}
      needsReviewInvoices={needsReviewInvoices}
      pendingApprovals={pendingApprovals}
      pendingApprovalsCount={pendingApprovalsCount}
      totalCustomersCount={totalCustomersCount}
      expenseStats={expenseStats}
      legalPeriods={legalPeriods}
      reportBundle={reportBundle}
    />
  );
};
