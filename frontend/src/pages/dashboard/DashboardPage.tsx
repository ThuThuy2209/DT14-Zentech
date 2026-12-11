// src/pages/dashboard/DashboardPage.tsx
import React, { useState, useEffect, useCallback } from 'react';
import {
  getBankAccounts,
  getExpenseStatistics,
  type BankAccountItem,
  type ExpenseStatistics,
} from '../../services/financeService';
import { getPurchaseInvoices, type PurchaseInvoiceItem } from '../../services/invoiceService';
import { getContracts } from '../../services/contractService';
import { getCustomers } from '../../services/customerService';
import { getLegalObligationPeriods, type LegalObligationPeriodData } from '../../services/legalService';
import { getReceivableSummary } from '../../services/receivableService';
import { getApprovals, type ApprovalRequestItem } from '../../services/approvalService';
import { exportReportExcel } from '../../services/reportService';
import {
  getDaysInMonth,
  getMondayStartOffset,
  getQuarter,
  stepMonth,
} from '../../utils/dateVn';
import { DashboardContent } from '../../components/web/dashboard/DashboardContent';

interface DashboardPageProps {
  onNavigate?: (tab: string) => void;
}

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
  const [bankAccounts, setBankAccounts] = useState<BankAccountItem[]>([]);
  const [totalBankBalance, setTotalBankBalance] = useState<number>(142000000);
  const [totalRevenue, setTotalRevenue] = useState<number>(85000000);
  const [totalOverdueDebt, setTotalOverdueDebt] = useState<number>(18000000);
  const [overdueDebtCount, setOverdueDebtCount] = useState<number>(1);
  const [needsReviewInvoices, setNeedsReviewInvoices] = useState<PurchaseInvoiceItem[]>([]);
  const [pendingApprovals, setPendingApprovals] = useState<ApprovalRequestItem[]>([]);
  const [pendingApprovalsCount, setPendingApprovalsCount] = useState<number>(0);
  const [expenseStats, setExpenseStats] = useState<ExpenseStatistics | null>(null);
  const [totalContractsCount, setTotalContractsCount] = useState<number>(6);
  const [totalCustomersCount, setTotalCustomersCount] = useState<number>(24);
  const [legalPeriods, setLegalPeriods] = useState<LegalObligationPeriodData[]>([]);

  const companyUser =
    typeof window !== 'undefined' ? JSON.parse(localStorage.getItem('company') || '{}') : {};
  const representativeName = companyUser.representative || 'Anh Minh';

  const fetchDashboardData = useCallback(async () => {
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
      ] = await Promise.allSettled([
        getBankAccounts(),
        getPurchaseInvoices({ tab: 'NEEDS_REVIEW', page: 1, limit: 10 }),
        getExpenseStatistics(currentYear),
        getContracts({ page: 1, limit: 20 }),
        getCustomers({ page: 1, limit: 10 }),
        getLegalObligationPeriods({ year: currentYear }),
        getReceivableSummary(),
        getApprovals({ status: 'PENDING', page: 1, limit: 5 }),
      ]);

      if (bankRes.status === 'fulfilled' && bankRes.value.success && bankRes.value.data) {
        const accs = bankRes.value.data.items || [];
        setBankAccounts(accs);
        const sumBal = accs.reduce((acc, curr) => acc + (Number(curr.currentBalance) || 0), 0);
        if (sumBal > 0) setTotalBankBalance(sumBal);
      }

      if (invoiceRes.status === 'fulfilled' && invoiceRes.value.success && invoiceRes.value.data) {
        setNeedsReviewInvoices(invoiceRes.value.data.items || []);
      }

      if (expenseRes.status === 'fulfilled' && expenseRes.value.success && expenseRes.value.data) {
        setExpenseStats(expenseRes.value.data);
      }

      if (contractRes.status === 'fulfilled' && contractRes.value.success && contractRes.value.data) {
        const contractsList = contractRes.value.data.items || [];
        setTotalContractsCount(contractRes.value.data.total || contractsList.length);
        const revenueSum = contractsList.reduce((acc, c) => acc + (Number(c.contractValue) || 0), 0);
        if (revenueSum > 0) setTotalRevenue(revenueSum);
      }

      if (customerRes.status === 'fulfilled' && customerRes.value.success && customerRes.value.data) {
        setTotalCustomersCount(customerRes.value.data.total || 24);
      }

      if (legalRes.status === 'fulfilled' && legalRes.value.success && legalRes.value.data) {
        setLegalPeriods(legalRes.value.data || []);
      }

      if (
        receivableRes.status === 'fulfilled' &&
        receivableRes.value.success &&
        receivableRes.value.data
      ) {
        const summary = receivableRes.value.data;
        const outstanding = Number(summary.totalOverdue || summary.totalOutstanding || 0);
        if (outstanding > 0 || (summary.counts?.total ?? 0) > 0) {
          setTotalOverdueDebt(outstanding);
          setOverdueDebtCount(summary.counts?.overdueCount ?? 0);
        }
      }

      if (
        approvalRes.status === 'fulfilled' &&
        approvalRes.value.success &&
        approvalRes.value.data
      ) {
        setPendingApprovals(approvalRes.value.data.items || []);
        setPendingApprovalsCount(
          approvalRes.value.data.pendingCount ?? approvalRes.value.data.total ?? 0
        );
      }
    } catch {
      // Fallback
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData();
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
    setSelectedPeriod(`Hôm nay (${String(currentDay).padStart(2, '0')}/${String(currentMonth).padStart(2, '0')}/${currentYear})`);
    setShowCalendar(false);
  };

  const handleSelectCurrentMonth = () => {
    setViewYear(currentYear);
    setViewMonth(currentMonth);
    setSelectedPeriod(`Tháng ${currentMonth}/${currentYear}`);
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
      if (!res.success) {
        alert(res.message || 'Không thể xuất file báo cáo Excel');
      }
    } finally {
      setIsExportingReport(false);
    }
  };

  return (
    <DashboardContent
      onNavigate={onNavigate}
      representativeName={representativeName}
      isLoading={isLoading}
      isExportingReport={isExportingReport}
      onRefresh={fetchDashboardData}
      onExportReport={handleExportReport}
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
    />
  );
};
