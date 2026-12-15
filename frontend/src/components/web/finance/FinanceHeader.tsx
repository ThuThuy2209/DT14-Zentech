// src/components/web/finance/FinanceHeader.tsx
import React from 'react';
import {
  Download,
  Plus,
  CheckCircle2,
  AlertCircle,
  X,
  Upload,
} from 'lucide-react';
import type { ExpenseStatistics } from '../../../services/financeService';
import type { ReceivableSummary } from '../../../services/receivableService';
import type { ApiNoticeState, MainTabType } from '../../../pages/finance/finance.types';
import { Skeleton } from '../../common';
import './FinanceHeader.css';

interface FinanceHeaderProps {
  mainTab: MainTabType;
  onChangeTab: (tab: MainTabType) => void;
  onNavigate?: (tab: string) => void;
  isLoading?: boolean;
  expenseStats: ExpenseStatistics | null;
  expensesCount: number;
  receivableSummary?: ReceivableSummary | null;
  apiNotice: ApiNoticeState | null;
  onDismissNotice: () => void;
  onOpenCreateExpense: () => void;
  onOpenCreateBankAccount?: () => void;
  onOpenUploadModal?: () => void;
  onExportExcel: () => void;
  formatVND: (num: number) => string;
}

const TAB_META: Record<
  MainTabType,
  { group: string; title: string; subtitle: string }
> = {
  bank: {
    group: 'TÀI CHÍNH',
    title: 'Tài khoản ngân hàng',
    subtitle: 'Số dư & quản lý tài khoản doanh nghiệp',
  },
  reconcile: {
    group: 'TÀI CHÍNH',
    title: 'Đối chiếu sao kê',
    subtitle: 'Tự động khớp giao dịch ngân hàng với hóa đơn',
  },
  debt: {
    group: 'TÀI CHÍNH',
    title: 'Công nợ & Nhắc nợ',
    subtitle: 'Theo dõi khoản phải thu & duyệt email AI nhắc nợ',
  },
  expenses: {
    group: 'KẾ TOÁN',
    title: 'Quản lý Chi phí',
    subtitle: 'Sổ phiếu chi & phân loại tài khoản TT 133',
  },
};

export const FinanceHeader: React.FC<FinanceHeaderProps> = ({
  mainTab,
  onNavigate,
  isLoading = false,
  expenseStats,
  expensesCount,
  receivableSummary = null,
  apiNotice,
  onDismissNotice,
  onOpenCreateExpense,
  onOpenCreateBankAccount,
  onOpenUploadModal,
  onExportExcel,
  formatVND,
}) => {
  const meta = TAB_META[mainTab];

  return (
    <>
      {/* 1. Header Trang & Các nút thao tác */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-slate-400 mb-1">
            {meta.group} / <span className="text-slate-700">{meta.title}</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900">{meta.title}</h1>
          <p className="text-xs text-slate-500 mt-1">{meta.subtitle}</p>
        </div>

        <div className="flex items-center gap-3">
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="px-3.5 py-2 bg-white border border-slate-200 rounded-md text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-sm transition-colors cursor-pointer"
            >
              ← Về Tổng quan
            </button>
          )}

          {mainTab === 'expenses' && (
            <>
              <button
                type="button"
                onClick={onExportExcel}
                className="flex items-center gap-2 px-3.5 py-2 bg-white border border-slate-200 rounded-md text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-sm transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-slate-500" />
                <span>Xuất Excel</span>
              </button>
              <button
                type="button"
                onClick={onOpenCreateExpense}
                className="flex items-center gap-2 px-4 py-2 bg-[#197a42] hover:bg-[#145a32] text-white rounded-md text-xs font-bold shadow-sm shadow-[#197a42]/20 transition-all cursor-pointer"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>Tạo phiếu chi mới</span>
              </button>
            </>
          )}

          {mainTab === 'reconcile' && (
            <button
              type="button"
              onClick={onOpenUploadModal}
              className="flex items-center gap-2 px-4 py-2 bg-[#197a42] hover:bg-[#145a32] text-white rounded-md text-xs font-bold shadow-sm shadow-[#197a42]/20 transition-all cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>Tải file sao kê (.xlsx/.csv)</span>
            </button>
          )}

          {mainTab === 'bank' && (
            <>
              <button
                type="button"
                onClick={onOpenUploadModal}
                className="flex items-center gap-2 px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-md text-xs font-semibold shadow-sm transition-colors cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-slate-500" />
                <span>Nhập sao kê</span>
              </button>
              {onOpenCreateBankAccount && (
                <button
                  type="button"
                  onClick={onOpenCreateBankAccount}
                  className="flex items-center gap-2 px-4 py-2 bg-[#197a42] hover:bg-[#145a32] text-white rounded-md text-xs font-bold shadow-sm shadow-[#197a42]/20 transition-all cursor-pointer"
                >
                  <Plus className="w-4 h-4 stroke-[2.5]" />
                  <span>Thêm tài khoản</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Thông báo API Toast */}
      {apiNotice && (
        <div
          className={`p-3.5 rounded-md text-xs flex items-center justify-between shadow-sm animate-in fade-in duration-200 ${
            apiNotice.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-rose-50 text-rose-800 border border-rose-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {apiNotice.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600" />
            )}
            <span className="font-semibold">{apiNotice.message}</span>
          </div>
          <button
            type="button"
            onClick={onDismissNotice}
            className="text-slate-400 hover:text-slate-600 p-0.5 rounded cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 2. Hàng 3 Thẻ chỉ số riêng theo từng màn hình */}
      {mainTab === 'expenses' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="finance-kpi-card bg-white p-4 rounded-lg border border-zinc-200 shadow-xs">
            <p className="text-xs font-semibold text-zinc-500">Tổng chi phí ghi sổ</p>
            <p className="text-2xl font-extrabold text-zinc-900 mt-1.5">
              {isLoading && !expenseStats ? <Skeleton width="62%" height={26} /> : formatVND(expenseStats?.totalAmount || 0)}
            </p>
          </div>
          <div className="finance-kpi-card bg-white p-4 rounded-lg border border-zinc-200 shadow-xs">
            <p className="text-xs font-semibold text-zinc-500">Đã thanh toán</p>
            <p className="text-2xl font-extrabold text-zinc-900 mt-1.5">
              {isLoading && !expenseStats ? <Skeleton width="62%" height={26} /> : formatVND(expenseStats?.paidAmount || 0)}
            </p>
          </div>
          <div className="finance-kpi-card bg-white p-4 rounded-lg border border-zinc-200 shadow-xs">
            <p className="text-xs font-semibold text-zinc-500">Số phiếu chi</p>
            <p className="text-2xl font-extrabold text-zinc-900 mt-1.5">
              {isLoading && !expenseStats ? <Skeleton width="45%" height={26} /> : `${expensesCount} phiếu chi`}
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="finance-kpi-card bg-white p-4 rounded-lg border border-zinc-200 shadow-xs">
            <p className="text-xs font-semibold text-zinc-500">Tổng công nợ phải thu</p>
            <p className="text-2xl font-extrabold text-zinc-900 mt-1.5">
              {isLoading && !receivableSummary ? <Skeleton width="62%" height={26} /> : formatVND(receivableSummary?.totalOutstanding || 0)}
            </p>
          </div>
          <div className="finance-kpi-card bg-white p-4 rounded-lg border border-zinc-200 shadow-xs">
            <p className="text-xs font-semibold text-zinc-500">Công nợ quá hạn</p>
            <p className="text-2xl font-extrabold text-rose-700 mt-1.5">
              {isLoading && !receivableSummary ? <Skeleton width="58%" height={26} /> : formatVND(receivableSummary?.totalOverdue || 0)}
            </p>
          </div>
          <div className="finance-kpi-card bg-white p-4 rounded-lg border border-zinc-200 shadow-xs">
            <p className="text-xs font-semibold text-zinc-500">Chi phí đã ghi sổ</p>
            <p className="text-2xl font-extrabold text-zinc-900 mt-1.5">
              {isLoading && !expenseStats ? <Skeleton width="62%" height={26} /> : formatVND(expenseStats?.totalAmount || 0)}
            </p>
          </div>
        </div>
      )}
    </>
  );
};