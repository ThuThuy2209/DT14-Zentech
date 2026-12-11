// src/pages/reports/ReportsPage.tsx
import React, { useCallback, useEffect, useState } from 'react';
import {
  exportReportExcel,
  getContractsReport,
  getInvoicesReport,
  getLegalObligationsReport,
  getOverviewReport,
  getReceivablesReport,
} from '../../services/reportService';
import type { ReportsBundle, ReportsFilterState, ReportTabKey } from './reports.types';
import { ReportsContent } from '../../components/web/reports/ReportsContent';
import { getTodayVnIso } from '../../utils/dateVn';

interface ReportsPageProps {
  onNavigate?: (tab: string) => void;
}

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
    invoices: null,
    receivables: null,
    contracts: null,
    legal: null,
  });
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => setToastMessage(null), 3500);
  };

  const loadActiveReport = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    const commonParams = {
      fromDate: filters.fromDate || undefined,
      toDate: filters.toDate || undefined,
      status: filters.status || undefined,
      invoiceType: activeTab === 'INVOICES' ? filters.invoiceType : undefined,
    };

    try {
      if (activeTab === 'OVERVIEW') {
        const res = await getOverviewReport(commonParams);
        if (res.success && res.data) {
          setData((prev) => ({ ...prev, overview: res.data ?? null }));
        } else {
          setErrorMessage(res.message || 'Không thể tải báo cáo tổng quan');
        }
      } else if (activeTab === 'INVOICES') {
        const res = await getInvoicesReport(commonParams);
        if (res.success && res.data) {
          setData((prev) => ({ ...prev, invoices: res.data ?? null }));
        } else {
          setErrorMessage(res.message || 'Không thể tải báo cáo hóa đơn');
        }
      } else if (activeTab === 'RECEIVABLES') {
        const res = await getReceivablesReport(commonParams);
        if (res.success && res.data) {
          setData((prev) => ({ ...prev, receivables: res.data ?? null }));
        } else {
          setErrorMessage(res.message || 'Không thể tải báo cáo công nợ');
        }
      } else if (activeTab === 'CONTRACTS') {
        const res = await getContractsReport(commonParams);
        if (res.success && res.data) {
          setData((prev) => ({ ...prev, contracts: res.data ?? null }));
        } else {
          setErrorMessage(res.message || 'Không thể tải báo cáo hợp đồng');
        }
      } else {
        const res = await getLegalObligationsReport(commonParams);
        if (res.success && res.data) {
          setData((prev) => ({ ...prev, legal: res.data ?? null }));
        } else {
          setErrorMessage(res.message || 'Không thể tải báo cáo nghĩa vụ pháp lý');
        }
      }
    } catch {
      setErrorMessage('Lỗi kết nối tới máy chủ khi tải báo cáo.');
    } finally {
      setIsLoading(false);
    }
  }, [activeTab, filters]);

  useEffect(() => {
    void loadActiveReport();
  }, [loadActiveReport]);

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
        showToast(res.message || 'Xuất file Excel thành công!');
      } else {
        setErrorMessage(res.message || 'Không thể xuất file Excel');
      }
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
      onRefresh={() => void loadActiveReport()}
      onExportExcel={() => void handleExportExcel()}
      isLoading={isLoading}
      isExporting={isExporting}
      errorMessage={errorMessage}
      toastMessage={toastMessage}
      data={data}
      onBackToDashboard={() => onNavigate?.('dashboard')}
    />
  );
};
