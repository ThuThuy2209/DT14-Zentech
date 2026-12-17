// src/pages/reports/ReportsPage.tsx
import React, { useCallback, useEffect, useState } from 'react';
import {
  exportReportExcel,
  getContractsReport,
  getInvoicesReport,
  getLegalObligationsReport,
  getOverviewReport,
  getReceivablesReport,
  getWeeklySummaryReport,
} from '../../services/reportService';
import type { ReportsBundle, ReportsFilterState, ReportTabKey } from './reports.types';
import { ReportsContent } from '../../components/web/reports/ReportsContent';
import { getTodayVnIso } from '../../utils/dateVn';
import { notifyError, notifySuccess } from '../../utils/notify';

interface ReportsPageProps {
  onNavigate?: (tab: string) => void;
}

const REPORT_ERROR_LABELS: Record<ReportTabKey, string> = {
  OVERVIEW: 'Không thể tải báo cáo tổng quan.',
  INVOICES: 'Không thể tải báo cáo hóa đơn.',
  RECEIVABLES: 'Không thể tải báo cáo công nợ.',
  CONTRACTS: 'Không thể tải báo cáo hợp đồng.',
  LEGAL_OBLIGATIONS: 'Không thể tải báo cáo nghĩa vụ pháp lý.',
};

export const ReportsPage: React.FC<ReportsPageProps> = ({ onNavigate }) => {
  const [activeTab, setActiveTab] = useState<ReportTabKey>('OVERVIEW');
  const [filters, setFilters] = useState<ReportsFilterState>({
    fromDate: '',
    toDate: '',
    status: '',
    invoiceType: 'ALL',
  });
  const [data, setData] = useState<ReportsBundle>({
    overview: null,
    weeklySummary: null,
    invoices: null,
    receivables: null,
    contracts: null,
    legal: null,
  });
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isLoadingWeeklySummary, setIsLoadingWeeklySummary] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadWeeklySummary = useCallback(
    async (showFeedback = false) => {
      setIsLoadingWeeklySummary(true);
      try {
        const res = await getWeeklySummaryReport({
          fromDate: filters.fromDate || undefined,
          toDate: filters.toDate || undefined,
        });
        if (res.success && res.data) {
          setData((prev) => ({ ...prev, weeklySummary: res.data ?? null }));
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
    [filters.fromDate, filters.toDate]
  );

  // Tải dữ liệu đúng nhóm báo cáo đang mở theo bộ lọc hiện tại
  const loadActiveReport = useCallback(
    async (showFeedback = false) => {
      setIsLoading(true);
      setErrorMessage(null);

      const commonParams = {
        fromDate: filters.fromDate || undefined,
        toDate: filters.toDate || undefined,
        status: filters.status || undefined,
        invoiceType: activeTab === 'INVOICES' ? filters.invoiceType : undefined,
      };

      try {
        let ok = false;
        let errMsg = REPORT_ERROR_LABELS[activeTab];

        if (activeTab === 'OVERVIEW') {
          const res = await getOverviewReport(commonParams);
          ok = !!(res.success && res.data);
          if (ok) setData((prev) => ({ ...prev, overview: res.data ?? null }));
          else if (res.message) errMsg = res.message;
        } else if (activeTab === 'INVOICES') {
          const res = await getInvoicesReport(commonParams);
          ok = !!(res.success && res.data);
          if (ok) setData((prev) => ({ ...prev, invoices: res.data ?? null }));
          else if (res.message) errMsg = res.message;
        } else if (activeTab === 'RECEIVABLES') {
          const res = await getReceivablesReport(commonParams);
          ok = !!(res.success && res.data);
          if (ok) setData((prev) => ({ ...prev, receivables: res.data ?? null }));
          else if (res.message) errMsg = res.message;
        } else if (activeTab === 'CONTRACTS') {
          const res = await getContractsReport(commonParams);
          ok = !!(res.success && res.data);
          if (ok) setData((prev) => ({ ...prev, contracts: res.data ?? null }));
          else if (res.message) errMsg = res.message;
        } else {
          const res = await getLegalObligationsReport(commonParams);
          ok = !!(res.success && res.data);
          if (ok) setData((prev) => ({ ...prev, legal: res.data ?? null }));
          else if (res.message) errMsg = res.message;
        }

        if (!ok) {
          setErrorMessage(errMsg);
          if (showFeedback) void notifyError(errMsg);
        } else if (showFeedback) {
          void notifySuccess('Đã cập nhật dữ liệu báo cáo mới nhất.');
        }
      } catch {
        const msg = 'Lỗi kết nối tới máy chủ khi tải báo cáo.';
        setErrorMessage(msg);
        if (showFeedback) void notifyError(msg);
      } finally {
        setIsLoading(false);
      }
    },
    [activeTab, filters]
  );

  useEffect(() => {
    void loadActiveReport(false);
  }, [loadActiveReport]);

  useEffect(() => {
    if (activeTab === 'OVERVIEW') {
      void loadWeeklySummary(false);
    }
  }, [activeTab, loadWeeklySummary]);

  const handleTabChange = (tab: ReportTabKey) => {
    setActiveTab(tab);
    setFilters((prev) => ({ ...prev, status: '' }));
  };

  const handleApplyPreset = (preset: 'month' | 'quarter' | 'year' | 'all') => {
    if (preset === 'all') {
      setFilters((prev) => ({ ...prev, fromDate: '', toDate: '' }));
      return;
    }

    const todayIso = getTodayVnIso();
    const [yearStr, monthStr] = todayIso.split('-');
    const year = Number(yearStr);
    const month = Number(monthStr);

    if (preset === 'month') {
      const lastDay = new Date(year, month, 0).getDate();
      setFilters((prev) => ({
        ...prev,
        fromDate: `${yearStr}-${monthStr}-01`,
        toDate: `${yearStr}-${monthStr}-${String(lastDay).padStart(2, '0')}`,
      }));
      return;
    }

    if (preset === 'quarter') {
      const qStartMonth = Math.floor((month - 1) / 3) * 3 + 1;
      const qEndMonth = qStartMonth + 2;
      const lastDay = new Date(year, qEndMonth, 0).getDate();
      setFilters((prev) => ({
        ...prev,
        fromDate: `${yearStr}-${String(qStartMonth).padStart(2, '0')}-01`,
        toDate: `${yearStr}-${String(qEndMonth).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`,
      }));
      return;
    }

    setFilters((prev) => ({
      ...prev,
      fromDate: `${yearStr}-01-01`,
      toDate: `${yearStr}-12-31`,
    }));
  };

  const handleExportExcel = async () => {
    setIsExporting(true);
    setErrorMessage(null);
    try {
      const res = await exportReportExcel(activeTab, {
        fromDate: filters.fromDate || undefined,
        toDate: filters.toDate || undefined,
        status: filters.status || undefined,
        invoiceType: activeTab === 'INVOICES' ? filters.invoiceType : undefined,
      });
      if (res.success) {
        void notifySuccess(res.message || 'Xuất file Excel thành công!');
      } else {
        const errMsg = res.message || 'Không thể xuất file Excel.';
        setErrorMessage(errMsg);
        void notifyError(errMsg);
      }
    } catch {
      const errMsg = 'Lỗi kết nối khi xuất file Excel.';
      setErrorMessage(errMsg);
      void notifyError(errMsg);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <ReportsContent
      activeTab={activeTab}
      onChangeTab={handleTabChange}
      filters={filters}
      onChangeFilters={setFilters}
      onApplyPreset={handleApplyPreset}
      onRefresh={() => void loadActiveReport(true)}
      onRefreshWeeklySummary={() => void loadWeeklySummary(true)}
      onExportExcel={() => void handleExportExcel()}
      isLoading={isLoading}
      isLoadingWeeklySummary={isLoadingWeeklySummary}
      isExporting={isExporting}
      errorMessage={errorMessage}
      data={data}
      onBackToDashboard={() => onNavigate?.('dashboard')}
    />
  );
};
