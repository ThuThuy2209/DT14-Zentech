// src/components/web/finance/FinanceHeader.tsx
import React from 'react';
import {
  Download,
  Plus,
  Upload,
} from 'lucide-react';
import type { ExpenseStatistics } from '../../../services/financeService';
import type { ReceivableSummary } from '../../../services/receivableService';
import type { MainTabType } from '../../../pages/finance/finance.types';
import { Skeleton } from '../../common';
import './FinanceHeader.css';

export interface LedgerSummary {
  totalIn: number;
  totalOut: number;
  netCashflow: number;
  bankNet: number;
  cashNet: number;
}

export interface BankReconcileSummary {
  totalTx: number;
  reconciledTx: number;
  pendingTx: number;
}

interface FinanceHeaderProps {
  mainTab: MainTabType;
  onChangeTab: (tab: MainTabType) => void;
  isLoading?: boolean;
  expenseStats: ExpenseStatistics | null;
  expensesCount: number;
  receivableSummary?: ReceivableSummary | null;
  ledgerSummary?: LedgerSummary;
  bankReconcileSummary?: BankReconcileSummary;
  onOpenCreateExpense: () => void;
  onOpenCreateBankAccount?: () => void;
  onOpenUploadModal?: () => void;
  onOpenMiscCashModal?: () => void;
  onExportExcel: () => void;
  formatVND: (num: number) => string;
}

const TAB_META: Record<MainTabType, { group: string; breadcrumb: string; title: string }> = {
  bank: {
    group: 'NGÂN HÀNG VÀ QUỸ',
    breadcrumb: 'Tài khoản ngân hàng',
    title: 'Tài khoản ngân hàng',
  },
  cashflow: {
    group: 'NGÂN HÀNG VÀ QUỸ',
    breadcrumb: 'Sổ Thu–Chi',
    title: 'Sổ Thu–Chi',
  },
  reconcile: {
    group: 'NGÂN HÀNG VÀ QUỸ',
    breadcrumb: 'Đối chiếu sao kê',
    title: 'Đối chiếu sao kê ngân hàng',
  },
  debt: {
    group: 'TÀI CHÍNH',
    breadcrumb: 'Công nợ & Nhắc nợ',
    title: 'Công nợ & Nhắc nợ',
  },
  expenses: {
    group: 'NGÂN HÀNG VÀ QUỸ',
    breadcrumb: 'Sổ Thu–Chi',
    title: 'Sổ Thu–Chi',
  },
};

export const FinanceHeader: React.FC<FinanceHeaderProps> = ({
  mainTab,
  isLoading = false,
  expenseStats,
  expensesCount,
  receivableSummary = null,
  ledgerSummary = { totalIn: 0, totalOut: 0, netCashflow: 0, bankNet: 0, cashNet: 0 },
  bankReconcileSummary = { totalTx: 0, reconciledTx: 0, pendingTx: 0 },
  onOpenCreateExpense,
  onOpenCreateBankAccount,
  onOpenUploadModal,
  onOpenMiscCashModal,
  onExportExcel,
  formatVND,
}) => {
  const meta = TAB_META[mainTab];

  return (
    <>
      {/* 1. Header Trang & Các nút thao tác */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 uppercase">{meta.title}</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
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

          {mainTab === 'cashflow' && onOpenMiscCashModal && (
            <button
              type="button"
              onClick={onOpenMiscCashModal}
              className="flex items-center gap-1.5 px-4 py-2 bg-[#197a42] hover:bg-[#145a32] text-white rounded-md text-xs font-bold shadow-sm shadow-[#197a42]/20 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Ghi nhận chi khác</span>
            </button>
          )}

          {mainTab === 'reconcile' && (
            <button
              type="button"
              onClick={onOpenUploadModal}
              className="flex items-center gap-2 px-4 py-2 bg-[#197a42] hover:bg-[#145a32] text-white rounded-md text-xs font-bold shadow-sm shadow-[#197a42]/20 transition-all cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>Nạp file sao kê (.xlsx/.csv)</span>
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

      {/* 2. Hàng thẻ chỉ số riêng theo từng màn hình */}
      {mainTab === 'cashflow' ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="finance-kpi-card bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
            <p className="text-xs font-semibold text-slate-500">Tổng Thu (HĐ bán)</p>
            <p className="text-2xl font-extrabold text-emerald-600 mt-1.5 tabular-nums">
              {isLoading ? <Skeleton width="68%" height={26} /> : `+${formatVND(ledgerSummary.totalIn)}`}
            </p>
          </div>
          <div className="finance-kpi-card bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
            <p className="text-xs font-semibold text-slate-500">Tổng Chi (HĐ mua + Khoản chi)</p>
            <p className="text-2xl font-extrabold text-rose-600 mt-1.5 tabular-nums">
              {isLoading ? <Skeleton width="68%" height={26} /> : `-${formatVND(ledgerSummary.totalOut)}`}
            </p>
          </div>
          <div className="finance-kpi-card bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
            <p className="text-xs font-semibold text-slate-500">Dòng tiền ròng</p>
            <p
              className={`text-2xl font-extrabold mt-1.5 tabular-nums ${
                ledgerSummary.netCashflow >= 0 ? 'text-emerald-700' : 'text-rose-600'
              }`}
            >
              {isLoading ? (
                <Skeleton width="68%" height={26} />
              ) : (
                `${ledgerSummary.netCashflow >= 0 ? '+' : '-'}${formatVND(Math.abs(ledgerSummary.netCashflow))}`
              )}
            </p>
          </div>
        </div>
      ) : mainTab === 'reconcile' ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="finance-kpi-card bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
            <p className="text-xs font-semibold text-slate-500">Tổng dòng sao kê</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1.5 tabular-nums">
              {isLoading ? <Skeleton width="45%" height={26} /> : `${bankReconcileSummary.totalTx} GD`}
            </p>
          </div>
          <div className="finance-kpi-card bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
            <p className="text-xs font-semibold text-slate-500">Đã đối chiếu</p>
            <p className="text-2xl font-extrabold text-emerald-600 mt-1.5 tabular-nums">
              {isLoading ? <Skeleton width="45%" height={26} /> : `${bankReconcileSummary.reconciledTx} GD`}
            </p>
          </div>
          <div className="finance-kpi-card bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
            <p className="text-xs font-semibold text-slate-500">Chờ đối chiếu</p>
            <p className="text-2xl font-extrabold text-amber-600 mt-1.5 tabular-nums">
              {isLoading ? <Skeleton width="45%" height={26} /> : `${bankReconcileSummary.pendingTx} GD`}
            </p>
          </div>
        </div>
      ) : mainTab === 'expenses' ? (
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
      ) : mainTab === 'debt' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="finance-kpi-card bg-white p-4 rounded-lg border border-zinc-200 shadow-xs">
            <p className="text-xs font-semibold text-zinc-500">Tổng công nợ phải thu</p>
            <p className="text-2xl font-extrabold text-zinc-900 mt-1.5 tabular-nums">
              {isLoading && !receivableSummary ? (
                <Skeleton width="62%" height={26} />
              ) : (
                formatVND(Number(receivableSummary?.totalInvoiced || 0))
              )}
            </p>
          </div>
          <div className="finance-kpi-card bg-white p-4 rounded-lg border border-zinc-200 shadow-xs">
            <p className="text-xs font-semibold text-zinc-500">Đã thu</p>
            <p className="text-2xl font-extrabold text-emerald-600 mt-1.5 tabular-nums">
              {isLoading && !receivableSummary ? (
                <Skeleton width="58%" height={26} />
              ) : (
                formatVND(Number(receivableSummary?.totalCollected || 0))
              )}
            </p>
          </div>
          <div className="finance-kpi-card bg-white p-4 rounded-lg border border-zinc-200 shadow-xs">
            <p className="text-xs font-semibold text-zinc-500">Chưa đến hạn</p>
            <p className="text-2xl font-extrabold text-zinc-900 mt-1.5 tabular-nums">
              {isLoading && !receivableSummary ? (
                <Skeleton width="62%" height={26} />
              ) : (
                formatVND(
                  Math.max(
                    0,
                    Number(receivableSummary?.totalOutstanding || 0) -
                      Number(receivableSummary?.totalOverdue || 0)
                  )
                )
              )}
            </p>
          </div>
          <div className="finance-kpi-card bg-rose-50/40 p-4 rounded-lg border border-rose-200 shadow-xs">
            <p className="text-xs font-semibold text-rose-700">Quá hạn</p>
            <p className="text-2xl font-extrabold text-rose-600 mt-1.5 tabular-nums">
              {isLoading && !receivableSummary ? (
                <Skeleton width="62%" height={26} />
              ) : (
                formatVND(Number(receivableSummary?.totalOverdue || 0))
              )}
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="finance-kpi-card bg-white p-4 rounded-lg border border-zinc-200 shadow-xs">
            <p className="text-xs font-semibold text-zinc-500">Tổng đã xuất hóa đơn</p>
            <p className="text-2xl font-extrabold text-zinc-900 mt-1.5 tabular-nums">
              {isLoading && !receivableSummary ? <Skeleton width="62%" height={26} /> : formatVND(Number(receivableSummary?.totalInvoiced || 0))}
            </p>
          </div>
          <div className="finance-kpi-card bg-white p-4 rounded-lg border border-zinc-200 shadow-xs">
            <p className="text-xs font-semibold text-zinc-500">Đã thu về</p>
            <p className="text-2xl font-extrabold text-emerald-600 mt-1.5 tabular-nums">
              {isLoading && !receivableSummary ? <Skeleton width="58%" height={26} /> : formatVND(Number(receivableSummary?.totalCollected || 0))}
            </p>
          </div>
          <div className="finance-kpi-card bg-white p-4 rounded-lg border border-zinc-200 shadow-xs">
            <p className="text-xs font-semibold text-zinc-500">Còn phải thu / Quá hạn</p>
            <p className="text-2xl font-extrabold text-rose-700 mt-1.5 tabular-nums">
              {isLoading && !receivableSummary ? <Skeleton width="62%" height={26} /> : formatVND(Number(receivableSummary?.totalOutstanding || 0))}
            </p>
          </div>
        </div>
      )}
    </>
  );
};