// src/components/web/dashboard/DashboardContent.tsx
import React from 'react';
import {
  ShieldCheck,
  Calendar,
  Download,
  Sparkles,
  AlertTriangle,
  FileText,
  Mail,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
} from 'lucide-react';
import type { BankAccountItem, ExpenseStatistics } from '../../../services/financeService';
import type { PurchaseInvoiceItem } from '../../../services/invoiceService';
import type { LegalObligationPeriodData } from '../../../services/legalService';
import type { ApprovalRequestItem } from '../../../services/approvalService';
import { formatVND } from '../../../utils/format';
import { formatVnDate, getDaysRemainingText, getQuarter } from '../../../utils/dateVn';
import { MobileDashboardView } from '../../mobile/MobileDashboardView/MobileDashboardView';
import './DashboardContent.css';

interface DashboardContentProps {
  onNavigate?: (tab: string) => void;
  representativeName: string;
  isLoading: boolean;
  isExportingReport?: boolean;
  onRefresh: () => void;
  onExportReport?: () => void;
  showCalendar: boolean;
  onToggleCalendar: (value: boolean) => void;
  selectedPeriod: string;
  onChangePeriod: (period: string) => void;
  viewYear: number;
  viewMonth: number;
  currentYear: number;
  currentMonth: number;
  currentDay: number;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onSelectToday: () => void;
  onSelectCurrentMonth: () => void;
  onSelectCurrentQuarter: () => void;
  selectedDay: number;
  onSelectDay: (day: number) => void;
  daysInMonth: number[];
  leadingEmptyDays: number;
  totalRevenue: number;
  totalContractsCount: number;
  totalBankBalance: number;
  bankAccounts: BankAccountItem[];
  totalOverdueDebt: number;
  overdueDebtCount?: number;
  needsReviewInvoices: PurchaseInvoiceItem[];
  pendingApprovals?: ApprovalRequestItem[];
  pendingApprovalsCount?: number;
  totalCustomersCount: number;
  expenseStats: ExpenseStatistics | null;
  legalPeriods: LegalObligationPeriodData[];
}

export const DashboardContent: React.FC<DashboardContentProps> = ({
  onNavigate,
  representativeName,
  isLoading,
  isExportingReport = false,
  onRefresh,
  onExportReport,
  showCalendar,
  onToggleCalendar,
  selectedPeriod,
  onChangePeriod,
  viewYear,
  viewMonth,
  currentYear,
  currentMonth,
  currentDay,
  onPrevMonth,
  onNextMonth,
  onSelectToday,
  onSelectCurrentMonth,
  onSelectCurrentQuarter,
  selectedDay,
  onSelectDay,
  daysInMonth,
  leadingEmptyDays,
  totalRevenue,
  totalContractsCount,
  totalBankBalance,
  bankAccounts,
  totalOverdueDebt,
  overdueDebtCount = 1,
  needsReviewInvoices,
  pendingApprovals = [],
  pendingApprovalsCount = 0,
  totalCustomersCount,
  expenseStats,
  legalPeriods,
}) => {
  const realPendingTotal =
    needsReviewInvoices.length + (pendingApprovalsCount || pendingApprovals.length);
  const pendingAiCount = realPendingTotal > 0 ? realPendingTotal : 3;
  const hasRealHitlItems = needsReviewInvoices.length > 0 || pendingApprovals.length > 0;
  const totalExp = expenseStats?.totalAmount || 0;
  const categoryItems = expenseStats?.categoryBreakdown || [];
  const upcomingLegal = legalPeriods.filter((p) => p.computedStatus !== 'COMPLETED').slice(0, 3);
  const nearestLegal = upcomingLegal[0];

  return (
    <>
      <div className="block md:hidden">
        <MobileDashboardView
          onNavigate={onNavigate}
          representativeName={representativeName}
          isLoading={isLoading}
          onRefresh={onRefresh}
          totalRevenue={totalRevenue}
          totalContractsCount={totalContractsCount}
          totalBankBalance={totalBankBalance}
          bankAccountsCount={bankAccounts.length}
          totalOverdueDebt={totalOverdueDebt}
          overdueDebtCount={overdueDebtCount}
          needsReviewInvoices={needsReviewInvoices}
          pendingApprovals={pendingApprovals}
          pendingApprovalsCount={pendingApprovalsCount}
          totalCustomersCount={totalCustomersCount}
          expenseStats={expenseStats}
          legalPeriods={legalPeriods}
        />
      </div>

      <div className="hidden md:block space-y-6">
        {/* Header Dashboard */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-slate-400 mb-1">
              Tổng quan / <span className="text-slate-600">Bảng điều khiển</span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900">
              Chào buổi sáng, {representativeName}!
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Tình hình vận hành{' '}
              <span className="font-semibold text-slate-700">Minh Software (OPC)</span> • Dữ liệu
              đồng bộ hôm nay
            </p>
          </div>

          <div className="flex items-center gap-3 relative">
            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              className="flex items-center gap-1.5 px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-xs transition-colors disabled:opacity-50 cursor-pointer"
              title="Làm mới số liệu"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-slate-500 ${isLoading ? 'animate-spin' : ''}`}
              />
              <span>Làm mới</span>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => onToggleCalendar(!showCalendar)}
                className={`flex items-center gap-2 px-3.5 py-2 border rounded-lg text-xs font-semibold shadow-xs transition-all cursor-pointer ${
                  showCalendar
                    ? 'bg-blue-50 border-blue-500 text-blue-700 ring-2 ring-blue-500/10'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Calendar className="w-3.5 h-3.5 text-blue-600" />
                <span>{selectedPeriod}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-slate-400 ml-1 transition-transform duration-200 ${
                    showCalendar ? 'rotate-180 text-blue-600' : ''
                  }`}
                />
              </button>

              {showCalendar && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => onToggleCalendar(false)} />
                  <div className="absolute right-0 top-full mt-2 w-80 bg-white border border-slate-200 rounded-lg p-5 shadow-2xl z-50 animate-in fade-in zoom-in-95 duration-150 space-y-4">
                    <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg text-[11px] font-semibold text-slate-600 text-center">
                      <button
                        type="button"
                        onClick={onSelectToday}
                        className="py-1 px-2 rounded-lg hover:bg-white hover:text-blue-600 hover:shadow-2xs transition-all cursor-pointer"
                      >
                        Hôm nay
                      </button>
                      <button
                        type="button"
                        onClick={onSelectCurrentMonth}
                        className={`py-1 px-2 rounded-lg transition-all cursor-pointer ${
                          viewMonth === currentMonth && viewYear === currentYear
                            ? 'bg-white text-blue-600 shadow-2xs font-bold'
                            : 'hover:bg-white hover:text-blue-600'
                        }`}
                      >
                        Tháng {currentMonth}
                      </button>
                      <button
                        type="button"
                        onClick={onSelectCurrentQuarter}
                        className="py-1 px-2 rounded-lg hover:bg-white hover:text-blue-600 hover:shadow-2xs transition-all cursor-pointer"
                      >
                        Quý {getQuarter(viewMonth)}
                      </button>
                    </div>

                    <div className="flex items-center justify-between px-1">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={onPrevMonth}
                          className="p-1 rounded-md border border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer"
                          title="Tháng trước"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </button>
                        <span className="text-sm font-bold text-slate-900 min-w-[105px] text-center">
                          Tháng {viewMonth}, {viewYear}
                        </span>
                        <button
                          type="button"
                          onClick={onNextMonth}
                          className="p-1 rounded-md border border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer"
                          title="Tháng sau"
                        >
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                        Tài khóa Q{getQuarter(viewMonth)}
                      </span>
                    </div>

                    <div>
                      <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-slate-400 uppercase mb-2">
                        <span>T2</span>
                        <span>T3</span>
                        <span>T4</span>
                        <span>T5</span>
                        <span>T6</span>
                        <span>T7</span>
                        <span className="text-rose-500">CN</span>
                      </div>

                      <div className="grid grid-cols-7 gap-1 text-center text-xs">
                        {Array.from({ length: leadingEmptyDays }).map((_, i) => (
                          <div key={`empty-${i}`} className="h-8" />
                        ))}

                        {daysInMonth.map((day) => {
                          const isToday =
                            viewYear === currentYear &&
                            viewMonth === currentMonth &&
                            day === currentDay;
                          const isTaxDeadline = day === 20;
                          const isTNDNDeadline =
                            (viewMonth === 11 || [1, 4, 7, 10].includes(viewMonth)) && day === 30;
                          const isSelected = selectedDay === day;

                          return (
                            <button
                              key={day}
                              type="button"
                              onClick={() => {
                                onSelectDay(day);
                                onChangePeriod(`Ngày ${day}/${viewMonth}/${viewYear}`);
                                onToggleCalendar(false);
                              }}
                              className={`h-8 w-8 mx-auto rounded-lg flex flex-col items-center justify-center font-semibold relative transition-all cursor-pointer ${
                                isSelected
                                  ? 'bg-blue-600 text-white shadow-md shadow-blue-500/30 font-bold scale-105'
                                  : isToday
                                    ? 'bg-blue-50 text-blue-700 font-bold border border-blue-200'
                                    : 'text-slate-700 hover:bg-slate-100'
                              }`}
                            >
                              <span>{day}</span>
                              {isTaxDeadline && !isSelected && (
                                <span
                                  className="absolute bottom-1 w-1.5 h-1.5 bg-rose-500 rounded-full"
                                  title="Hạn nộp tờ khai thuế GTGT"
                                />
                              )}
                              {isTNDNDeadline && !isSelected && (
                                <span
                                  className="absolute bottom-1 w-1.5 h-1.5 bg-amber-500 rounded-full"
                                  title={`Hạn tạm nộp thuế TNDN Q${getQuarter(viewMonth)}`}
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 space-y-1.5 text-[11px]">
                      <div className="flex items-center justify-between text-slate-600">
                        <div className="flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-rose-500" />
                          <span>20/{viewMonth}: Hạn nộp thuế &amp; Đóng BHXH</span>
                        </div>
                        <span className="text-rose-600 font-bold">
                          {getDaysRemainingText(viewYear, viewMonth, 20)}
                        </span>
                      </div>

                      {(viewMonth === 11 || [1, 4, 7, 10].includes(viewMonth)) && (
                        <div className="flex items-center justify-between text-slate-600">
                          <div className="flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-amber-500" />
                            <span>30/{viewMonth}: Hạn tạm nộp TNDN</span>
                          </div>
                          <span className="text-slate-500">
                            {getDaysRemainingText(viewYear, viewMonth, 30)}
                          </span>
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        onToggleCalendar(false);
                        onNavigate?.('tax-calendar');
                      }}
                      className="w-full py-2 bg-slate-50 hover:bg-blue-50 text-blue-700 border border-slate-200 hover:border-blue-300 rounded-lg text-xs font-bold transition-all text-center flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <span>📅</span>
                      <span>Mở Lịch Nghĩa Vụ Thuế Chi Tiết →</span>
                    </button>
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              disabled={isExportingReport}
              onClick={() => (onExportReport ? onExportReport() : onNavigate?.('reports'))}
              className="flex items-center gap-2 px-3.5 py-2 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-xs transition-colors disabled:opacity-50 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              <span>{isExportingReport ? 'Đang xuất...' : 'Xuất báo cáo'}</span>
            </button>
          </div>
        </div>

        {/* Banner cảnh báo Human-in-the-Loop */}
        <div className="dashboard-alert-banner">
          <div className="flex items-center gap-3 min-w-0">
            <div className="dashboard-alert-icon">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900">
                Có {pendingAiCount} đề xuất AI &amp; {upcomingLegal.length || 1} hạn thuế cần xử lý
                trong tuần này
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                Hóa đơn đầu vào có bất thường và các khoản công nợ/nghĩa vụ pháp lý đang chờ bạn phê
                duyệt.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate?.('invoices')}
            className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-lg shadow-sm transition-colors cursor-pointer shrink-0"
          >
            Xử lý ngay ({pendingAiCount})
          </button>
        </div>

        {/* 4 KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div
            onClick={() => onNavigate?.('contracts')}
            className="dashboard-kpi-card dashboard-kpi-card--blue bg-white p-5 rounded-lg border border-slate-200 shadow-sm cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-slate-400 tracking-wider uppercase">
                DOANH THU HỢP ĐỒNG
              </span>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-blue-50 text-blue-700">
                {totalContractsCount} HĐ
              </span>
            </div>
            <div className="mt-3">
              <span className="text-2xl font-extrabold text-slate-900 tracking-tight">
                {formatVND(totalRevenue)}
              </span>
              <p className="mt-2 text-xs text-slate-500">
                Đã ký {totalContractsCount} hợp đồng kinh tế
              </p>
            </div>
          </div>

          <div
            onClick={() => onNavigate?.('bank-accounts')}
            className="dashboard-kpi-card dashboard-kpi-card--green bg-white p-5 rounded-lg border border-slate-200 shadow-sm cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-slate-400 tracking-wider uppercase">
                SỐ DƯ NGÂN HÀNG
              </span>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700">
                Khả dụng
              </span>
            </div>
            <div className="mt-3">
              <span className="text-2xl font-extrabold text-slate-900 tracking-tight">
                {formatVND(totalBankBalance)}
              </span>
              <p className="mt-2 text-xs text-slate-500">
                {bankAccounts.length || 1} tài khoản ngân hàng
              </p>
            </div>
          </div>

          <div
            onClick={() => onNavigate?.('debt-reminders')}
            className="dashboard-kpi-card dashboard-kpi-card--red bg-white p-5 rounded-lg border border-slate-200 shadow-sm cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-slate-400 tracking-wider uppercase">
                CÔNG NỢ PHẢI THU
              </span>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-rose-50 text-rose-700">
                Cần đòi
              </span>
            </div>
            <div className="mt-3">
              <span className="text-2xl font-extrabold text-rose-600 tracking-tight">
                {formatVND(totalOverdueDebt)}
              </span>
              <p className="mt-2 text-xs text-rose-600 font-medium">
                {overdueDebtCount > 0
                  ? `${overdueDebtCount} khoản công nợ quá hạn`
                  : 'Không có công nợ quá hạn'}
              </p>
            </div>
          </div>

          <div
            onClick={() => onNavigate?.('tax-calendar')}
            className="dashboard-kpi-card dashboard-kpi-card--amber bg-white p-5 rounded-lg border border-slate-200 shadow-sm cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-slate-400 tracking-wider uppercase">
                HẠN PHÁP LÝ GẦN NHẤT
              </span>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-amber-50 text-amber-700">
                {nearestLegal?.computedStatus === 'OVERDUE' ? 'Quá hạn' : 'Sắp tới'}
              </span>
            </div>
            <div className="mt-3">
              <span className="text-2xl font-extrabold text-slate-900 tracking-tight">
                {nearestLegal ? formatVnDate(nearestLegal.dueDate) : 'Còn 5 ngày'}
              </span>
              <p className="mt-2 text-xs text-slate-500 truncate">
                {nearestLegal
                  ? nearestLegal.obligation?.obligationName || nearestLegal.periodName
                  : 'Thuế GTGT & TNCN Quý 4 (20/12)'}
              </p>
            </div>
          </div>
        </div>

        {/* Nội dung 2 cột */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Cột trái: Việc AI đề xuất cần phê duyệt */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white rounded-lg border border-slate-200/80 shadow-sm overflow-hidden">
              <div className="p-5 border-b border-slate-100 flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Việc AI đề xuất cần phê duyệt (Human-in-the-Loop)
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    AI chỉ tạo bản nháp &amp; cảnh báo — hệ thống chỉ thực thi sau khi bạn bấm
                    duyệt.
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-md text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-100 shrink-0">
                  {pendingAiCount} chờ duyệt
                </span>
              </div>

              <div className="divide-y divide-slate-100">
                {hasRealHitlItems ? (
                  <>
                    {needsReviewInvoices.slice(0, 3).map((inv) => (
                      <div
                        key={`inv-${inv.id}`}
                        className="p-4 hover:bg-slate-50/70 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="flex items-start gap-3">
                          <div
                            className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                              inv.duplicateStatus === 'DUPLICATE'
                                ? 'bg-rose-50 text-rose-500'
                                : 'bg-blue-50 text-blue-600'
                            }`}
                          >
                            <FileText className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              {inv.duplicateStatus === 'DUPLICATE' ? (
                                <span className="text-[10px] font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded">
                                  Khẩn cấp
                                </span>
                              ) : inv.buyerTaxStatus === 'MISMATCHED' ? (
                                <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
                                  Sai MST
                                </span>
                              ) : (
                                <span className="text-[10px] font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded">
                                  Cần duyệt
                                </span>
                              )}
                              <span className="text-xs font-bold text-slate-900">
                                Hóa đơn #{inv.invoiceNumber}
                              </span>
                              <span className="text-xs text-slate-400">• {inv.supplierName}</span>
                            </div>
                            <div className="flex items-center gap-2 mt-1">
                              <span className="text-xs font-semibold text-slate-700">
                                {formatVND(inv.totalAmount)}
                              </span>
                              <span className="text-[11px] text-slate-400">
                                •{' '}
                                {inv.duplicateStatus === 'DUPLICATE'
                                  ? 'Phát hiện trùng số hóa đơn'
                                  : inv.buyerTaxStatus === 'MISMATCHED'
                                    ? 'Mã số thuế người mua không khớp'
                                    : 'Cần đối soát điều khoản'}
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                          <button
                            type="button"
                            onClick={() => onNavigate?.('invoices')}
                            className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white text-xs font-semibold rounded-lg shadow-sm shadow-blue-500/20 transition-all cursor-pointer"
                          >
                            Kiểm tra &amp; Duyệt
                          </button>
                        </div>
                      </div>
                    ))}
                    {pendingApprovals.slice(0, 3).map((apr) => {
                      const targetTab =
                        apr.approvalType === 'DEBT_REMINDER'
                          ? 'debt-reminders'
                          : apr.approvalType === 'CONTRACT'
                            ? 'contracts'
                            : apr.approvalType === 'TAX_DECLARATION'
                              ? 'tax-declarations'
                              : 'invoices';
                      const typeLabel =
                        apr.approvalType === 'DEBT_REMINDER'
                          ? 'Nhắc nợ AI'
                          : apr.approvalType === 'CONTRACT'
                            ? 'Hợp đồng'
                            : 'Đề xuất AI';
                      return (
                        <div
                          key={`apr-${apr.id}`}
                          className="p-4 hover:bg-slate-50/70 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="flex items-start gap-3">
                            <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                              <Mail className="w-4 h-4" />
                            </div>
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-[10px] font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded">
                                  {typeLabel}
                                </span>
                                <span className="text-xs font-bold text-slate-900">
                                  {apr.title}
                                </span>
                              </div>
                              <p className="text-xs text-slate-500 mt-1 line-clamp-1">
                                {apr.content || 'Bản nháp đang chờ bạn kiểm tra & phê duyệt'}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                            <button
                              type="button"
                              onClick={() => onNavigate?.(targetTab)}
                              className="px-3.5 py-1.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg shadow-sm transition-all cursor-pointer"
                            >
                              {apr.approvalType === 'DEBT_REMINDER'
                                ? 'Duyệt gửi email'
                                : 'Xem & Duyệt'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </>
                ) : (
                  <>
                    <div className="p-4 hover:bg-slate-50/70 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <div className="w-9 h-9 rounded-lg bg-rose-50 text-rose-500 flex items-center justify-center shrink-0">
                          <FileText className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[10px] font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded">
                              Khẩn cấp
                            </span>
                            <span className="text-xs font-bold text-slate-900">
                              Hóa đơn #000001
                            </span>
                            <span className="text-xs text-slate-400">• Cty TNHH TM Hoàng Gia</span>
                          </div>
                          <p className="text-xs text-slate-500 mt-1">
                            <span className="font-semibold text-slate-700">8.800.000 đ</span> • Phát
                            hiện trùng số hóa đơn với chứng từ Quý 3
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                        <button
                          type="button"
                          onClick={() => onNavigate?.('invoices')}
                          className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white text-xs font-semibold rounded-lg shadow-sm shadow-blue-500/20 transition-all cursor-pointer"
                        >
                          Kiểm tra &amp; Duyệt
                        </button>
                      </div>
                    </div>

                    <div className="p-4 hover:bg-slate-50/70 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <div className="w-9 h-9 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                          <FileText className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
                              Sai MST
                            </span>
                            <span className="text-xs font-bold text-slate-900">
                              Hóa đơn #000018
                            </span>
                            <span className="text-xs text-slate-400">
                              • Cty TNHH Cơ khí Tiến Đạt
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 mt-1">
                            <span className="font-semibold text-slate-700">12.650.000 đ</span> • Mã
                            số thuế người mua không khớp Minh Software
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                        <button
                          type="button"
                          onClick={() => onNavigate?.('invoices')}
                          className="px-3.5 py-1.5 bg-white border border-slate-300 hover:bg-slate-50 active:scale-95 text-slate-700 text-xs font-semibold rounded-lg shadow-sm transition-all cursor-pointer"
                        >
                          Xem &amp; Sửa
                        </button>
                      </div>
                    </div>

                    <div className="p-4 hover:bg-slate-50/70 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                          <Mail className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[10px] font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded">
                              Nhắc nợ AI
                            </span>
                            <span className="text-xs font-bold text-slate-900">
                              Hóa đơn #000020
                            </span>
                            <span className="text-xs text-slate-400">
                              • Cty CP Phát triển Hoàng Phúc
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 mt-1">
                            <span className="font-semibold text-rose-600">Nợ 18.700.000 đ</span> •
                            Quá hạn 30 ngày — AI đã soạn sẵn bản nháp email nhắc nợ
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                        <button
                          type="button"
                          onClick={() => onNavigate?.('debt-reminders')}
                          className="px-3.5 py-1.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg shadow-sm transition-all cursor-pointer"
                        >
                          Duyệt gửi email
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>

              <div className="p-3.5 bg-slate-50/80 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="text-slate-500 text-[11px] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-purple-500" />
                  AI đã đối soát {totalCustomersCount} khách hàng &amp; {totalContractsCount} hợp
                  đồng trong cơ sở dữ liệu.
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate?.('copilot')}
                  className="text-blue-600 hover:text-blue-700 font-semibold text-[11px] flex items-center gap-1 cursor-pointer"
                >
                  Mở AI Copilot <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            </div>

            <div className="bg-white rounded-lg border border-slate-200/80 p-4 shadow-sm flex items-center justify-between">
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-slate-900">Tuân thủ thuế &amp; Pháp lý OPC</h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Tất cả hóa đơn và hợp đồng đã được ký số VNPT SmartCA Sandbox hợp lệ.
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-md text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-100 shrink-0">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                Đồng bộ 100% CQT
              </span>
            </div>
          </div>

          {/* Cột phải: Cơ cấu chi phí + Lịch nghĩa vụ pháp lý */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white rounded-lg border border-slate-200/80 p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">
                  Cơ cấu chi phí tháng {currentMonth}
                </h2>
                <span className="text-sm font-extrabold text-slate-900">
                  {formatVND(expenseStats?.totalAmount || 32500000)}
                </span>
              </div>

              {categoryItems.length > 0 && totalExp > 0 ? (
                <>
                  <div className="w-full h-2.5 rounded-full bg-slate-100 mt-4 flex overflow-hidden">
                    {categoryItems.map((cat, idx) => {
                      const colors = ['bg-blue-600', 'bg-amber-600', 'bg-emerald-500', 'bg-purple-600'];
                      const pct = Math.round((cat.amount / totalExp) * 100);
                      return (
                        <div
                          key={cat.category}
                          style={{ width: `${pct}%` }}
                          className={colors[idx % colors.length]}
                          title={`${cat.category}: ${pct}%`}
                        />
                      );
                    })}
                  </div>
                  <div className="mt-4 space-y-2.5 text-xs">
                    {categoryItems.map((cat, idx) => {
                      const dots = ['bg-blue-600', 'bg-amber-600', 'bg-emerald-500', 'bg-purple-600'];
                      const pct = Math.round((cat.amount / totalExp) * 100);
                      return (
                        <div key={cat.category} className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className={`w-2.5 h-2.5 rounded-full ${dots[idx % dots.length]}`} />
                            <span className="text-slate-600">{cat.category}</span>
                          </div>
                          <div className="text-right">
                            <span className="font-semibold text-slate-900">
                              {formatVND(cat.amount)}
                            </span>
                            <span className="text-[11px] text-slate-400 ml-1.5">({pct}%)</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              ) : (
                <>
                  <div className="w-full h-2.5 rounded-full bg-slate-100 mt-4 flex overflow-hidden">
                    <div
                      style={{ width: '35%' }}
                      className="bg-blue-600"
                      title="Hosting & Hạ tầng Cloud: 35%"
                    />
                    <div
                      style={{ width: '25%' }}
                      className="bg-amber-600"
                      title="Thuê văn phòng ảo: 25%"
                    />
                    <div
                      style={{ width: '20%' }}
                      className="bg-emerald-500"
                      title="Phần mềm bản quyền & AI: 20%"
                    />
                    <div
                      style={{ width: '20%' }}
                      className="bg-purple-600"
                      title="Tiếp khách & Marketing: 20%"
                    />
                  </div>

                  <div className="mt-4 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-blue-600" />
                        <span className="text-slate-600">Hosting &amp; Hạ tầng Cloud (TK 6427)</span>
                      </div>
                      <div className="text-right">
                        <span className="font-semibold text-slate-900">11.375.000 đ</span>
                        <span className="text-[11px] text-slate-400 ml-1.5">(35%)</span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-amber-600" />
                        <span className="text-slate-600">Thuê văn phòng ảo</span>
                      </div>
                      <div className="text-right">
                        <span className="font-semibold text-slate-900">8.125.000 đ</span>
                        <span className="text-[11px] text-slate-400 ml-1.5">(25%)</span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                        <span className="text-slate-600">Phần mềm bản quyền &amp; AI</span>
                      </div>
                      <div className="text-right">
                        <span className="font-semibold text-slate-900">6.500.000 đ</span>
                        <span className="text-[11px] text-slate-400 ml-1.5">(20%)</span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-purple-600" />
                        <span className="text-slate-600">Tiếp khách &amp; Marketing</span>
                      </div>
                      <div className="text-right">
                        <span className="font-semibold text-slate-900">6.500.000 đ</span>
                        <span className="text-[11px] text-slate-400 ml-1.5">(20%)</span>
                      </div>
                    </div>
                  </div>
                </>
              )}

              <div className="mt-4 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => onNavigate?.('expenses')}
                  className="text-blue-600 hover:text-blue-700 font-semibold text-xs flex items-center gap-1 cursor-pointer"
                >
                  Xem chi tiết sổ chi phí <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="bg-white rounded-lg border border-slate-200/80 p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">Lịch nghĩa vụ pháp lý sắp tới</h2>
                <button
                  type="button"
                  onClick={() => onNavigate?.('tax-calendar')}
                  className="text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
                >
                  Xem tất cả
                </button>
              </div>

              <div className="mt-4 space-y-3">
                {upcomingLegal.length > 0 ? (
                  upcomingLegal.map((item) => (
                    <div
                      key={item.id}
                      onClick={() => onNavigate?.('tax-calendar')}
                      className="flex items-center justify-between gap-3 p-3 rounded-lg bg-slate-50 border border-slate-100 cursor-pointer hover:bg-slate-100 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 truncate">{item.obligation?.obligationName || item.periodName}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Hạn chót: {formatVnDate(item.dueDate)}
                        </p>
                      </div>
                      <span
                        className={`text-[11px] font-bold px-2.5 py-1 rounded border shrink-0 ${
                          item.computedStatus === 'OVERDUE'
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : 'bg-amber-50 text-amber-700 border-amber-200'
                        }`}
                      >
                        {item.computedStatus === 'OVERDUE' ? 'Quá hạn' : 'Sắp tới'}
                      </span>
                    </div>
                  ))
                ) : (
                  <>
                    <div
                      onClick={() => onNavigate?.('tax-calendar')}
                      className="flex items-center justify-between gap-3 p-3 rounded-lg bg-slate-50 border border-slate-100 cursor-pointer hover:bg-slate-100 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 truncate">
                          Thuế GTGT, TNCN &amp; BHXH
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">Hạn chót: 20/12/2026</p>
                      </div>
                      <span className="text-[11px] font-bold px-2.5 py-1 rounded bg-amber-50 text-amber-700 border border-amber-200 shrink-0">
                        Còn 5 ngày
                      </span>
                    </div>

                    <div
                      onClick={() => onNavigate?.('tax-calendar')}
                      className="flex items-center justify-between gap-3 p-3 rounded-lg bg-slate-50 border border-slate-100 cursor-pointer hover:bg-slate-100 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 truncate">
                          Tạm nộp thuế TNDN Quý 4
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Hạn chót: 30/12/2026 • ~4.500.000 đ
                        </p>
                      </div>
                      <span className="text-[11px] font-bold px-2.5 py-1 rounded bg-white text-slate-600 border border-slate-200 shrink-0">
                        Còn 15 ngày
                      </span>
                    </div>

                    <div
                      onClick={() => onNavigate?.('bank-reconcile')}
                      className="flex items-center justify-between gap-3 p-3 rounded-lg bg-slate-50 border border-slate-100 cursor-pointer hover:bg-slate-100 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 truncate">
                          Đối soát sao kê định kỳ
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Đồng bộ tài khoản ngân hàng của OPC
                        </p>
                      </div>
                      <span className="text-[11px] font-bold px-2.5 py-1 rounded bg-white text-slate-600 border border-slate-200 shrink-0">
                        Định kỳ
                      </span>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};