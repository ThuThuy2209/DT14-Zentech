// src/pages/dashboard/DashboardPage.tsx
import React, { useState, useEffect, useCallback } from 'react';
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
  getOverviewReport,
  type OverviewReportData,
} from '../../services/reportService';
import {
  getDaysInMonth,
  getMondayStartOffset,
  getQuarter,
  stepMonth,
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

  const [isLoading, setIsLoading] = useState<boolean>(true);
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
  const [overviewReport, setOverviewReport] = useState<OverviewReportData | null>(null);

  const cachedCompany = readCachedCompany();
  const initialTenant = getActiveTenantInfo();
  const [representativeName, setRepresentativeName] = useState<string>(
    cachedCompany.representative || initialTenant.representative
  );
  const [companyName, setCompanyName] = useState<string>(
    cachedCompany.companyName || initialTenant.companyName
  );

  // Tải đồng thời các khối chỉ số tổng quan của doanh nghiệp
  const fetchDashboardData = useCallback(
    async (showFeedback = false) => {
      setIsLoading(true);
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
          overviewRes,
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
          getOverviewReport(),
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

        if (overviewRes.status === 'fulfilled' && overviewRes.value.success && overviewRes.value.data) {
          setOverviewReport(overviewRes.value.data);
        }

        if (showFeedback) {
          void notifySuccess('Đã cập nhật số liệu tổng quan mới nhất.');
        }
      } catch {
        if (showFeedback) {
          void notifyError('Không thể làm mới dữ liệu tổng quan.');
        }
      } finally {
        setIsLoading(false);
      }
    },
    [currentYear]
  );

  useEffect(() => {
    void fetchDashboardData(false);
  }, [fetchDashboardData]);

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
    setShowCalendar(false);
  };

  const handleSelectCurrentQuarter = () => {
    const q = getQuarter(viewMonth);
    setSelectedPeriod(`Quý ${q}/${viewYear}`);
    setShowCalendar(false);
  };

  const handleExportReport = async () => {
    setIsExportingReport(true);
    try {
      const res = await exportReportExcel('OVERVIEW');
      if (res.success) {
        void notifySuccess('Đã xuất báo cáo tổng quan Excel thành công!');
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
      isLoading={isLoading}
      isExportingReport={isExportingReport}
      isUploadingInvoice={isUploadingInvoice}
      onRefresh={() => void fetchDashboardData(true)}
      onExportReport={handleExportReport}
      onUploadInvoiceFile={handleUploadInvoiceFile}
      showCalendar={showCalendar}
      onToggleCalendar={setShowCalendar}
      selectedPeriod={selectedPeriod}
      onChangePeriod={setSelectedPeriod}
      viewYear={viewYear}
      viewMonth={viewMonth}
      currentYear={currentYear}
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
      overviewReport={overviewReport}
    />
  );
};
