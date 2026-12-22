// src/components/web/finance/CashflowLedgerTab.tsx
import React from 'react';
import {
  Check,
  FileSpreadsheet,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  AutoMatchSuggestion,
  BankAccountItem,
  BankStatementItem,
  BankTransactionItem,
  ReconciliationItem,
} from '../../../services/financeService';
import {
  EXPENSE_CATEGORIES,
  type CashChannel,
} from '../../../utils/cashLedgerExtras';
import { formatVnDate, formatVnDateTime } from '../../../utils/dateVn';
import { SkeletonTableRows } from '../../common';
import './CashflowLedgerTab.css';

export type LedgerFilterKey = 'all' | 'bank' | 'cash' | 'pending';

export interface UnifiedLedgerEntry {
  key: string;
  source: 'RECEIVABLE' | 'EXPENSE';
  numericId?: number;
  direction: 'INCOME' | 'EXPENSE';
  title: string;
  description: string;
  dateIso: string;
  dateDisplay: string;
  channel: CashChannel;
  amount: number;
  reconcileStatus: 'MATCHED' | 'PENDING' | 'NOT_NEEDED';
  expenseStatus?: string;
}

export interface MiscCashFormState {
  channel: CashChannel;
  category: string;
  description: string;
  amount: string;
  date: string;
  expenseStatus: 'PAID' | 'UNPAID';
}

interface CashflowLedgerTabProps {
  entries: UnifiedLedgerEntry[];
  filter: LedgerFilterKey;
  onChangeFilter: (filter: LedgerFilterKey) => void;
  isLoading: boolean;
  isAutoMatching: boolean;
  bankAccounts: BankAccountItem[];
  bankTransactions: BankTransactionItem[];
  bankStatements: BankStatementItem[];
  autoMatchSuggestions: AutoMatchSuggestion[];
  apiReconcileItems: ReconciliationItem[];
  linkedBankTxLabels: Record<string, string>;
  onRunAutoMatch: () => void;
  onConfirmAutoMatch: (
    transactionId: number,
    suggestion: AutoMatchSuggestion['suggestions'][number]
  ) => void;
  onRejectAutoMatch: (transactionId: number) => void;
  onRollbackReconciliation: (id: number) => void;
  onDeleteExpense: (id: number) => void;
  onMarkExpensePaid: (id: number) => void;
  onDeleteStatement: (id: number) => void;
  onOpenCompensatingEntry: (tx: BankTransactionItem) => void;
  onGoToDebt?: () => void;
  isMiscModalOpen: boolean;
  linkedBankTxLabel: string | null;
  miscForm: MiscCashFormState;
  isSubmittingMisc: boolean;
  onChangeMiscForm: (updater: (prev: MiscCashFormState) => MiscCashFormState) => void;
  onCloseMiscModal: () => void;
  onSubmitMiscForm: (e: React.FormEvent) => void;
  showUploadModal: boolean;
  uploadAccountId: string;
  uploadFile: File | null;
  isUploadingStatement: boolean;
  onChangeUploadAccountId: (id: string) => void;
  onChangeUploadFile: (file: File | null) => void;
  onCloseUploadModal: () => void;
  onSubmitUpload: (e: React.FormEvent) => void;
  onOpenUploadModal: () => void;
  formatVND: (num: number) => string;
}

function getTxAmounts(tx: BankTransactionItem): { credit: number; debit: number } {
  const credit = Number(tx.creditAmount ?? 0);
  const debit = Number(tx.debitAmount ?? 0);
  if (credit > 0 || debit > 0) return { credit, debit };
  const fallback = Number(tx.amount ?? 0);
  if (String(tx.type).toUpperCase() === 'CREDIT') return { credit: fallback, debit: 0 };
  if (String(tx.type).toUpperCase() === 'DEBIT') return { credit: 0, debit: fallback };
  return { credit: 0, debit: 0 };
}

function getReconciliationLabel(rec: ReconciliationItem): string {
  if (rec.salesInvoice?.invoiceNumber) return `HĐ ${rec.salesInvoice.invoiceNumber}`;
  if (rec.purchaseInvoice?.invoiceNumber) return `HĐ mua ${rec.purchaseInvoice.invoiceNumber}`;
  if (rec.expense?.id) return `Chi phí #${rec.expense.id}`;
  return `Đối chiếu #${rec.id}`;
}

export const CashflowLedgerTab: React.FC<CashflowLedgerTabProps> = ({
  entries,
  filter,
  onChangeFilter,
  isLoading,
  isAutoMatching,
  bankAccounts,
  bankTransactions,
  bankStatements,
  autoMatchSuggestions,
  apiReconcileItems,
  linkedBankTxLabels,
  onRunAutoMatch,
  onConfirmAutoMatch,
  onRejectAutoMatch,
  onRollbackReconciliation,
  onDeleteExpense,
  onMarkExpensePaid,
  onDeleteStatement,
  onOpenCompensatingEntry,
  onGoToDebt,
  isMiscModalOpen,
  linkedBankTxLabel,
  miscForm,
  isSubmittingMisc,
  onChangeMiscForm,
  onCloseMiscModal,
  onSubmitMiscForm,
  showUploadModal,
  uploadAccountId,
  uploadFile,
  isUploadingStatement,
  onChangeUploadAccountId,
  onChangeUploadFile,
  onCloseUploadModal,
  onSubmitUpload,
  onOpenUploadModal,
  formatVND,
}) => {
  const findConfirmedRec = (tx: BankTransactionItem): ReconciliationItem | undefined => {
    const inline = (tx.reconciliations || []).find(
      (r) => (r.matchStatus || r.status) === 'CONFIRMED'
    );
    if (inline) return inline;
    return apiReconcileItems.find(
      (r) => r.transactionId === tx.id && (r.matchStatus || r.status) === 'CONFIRMED'
    );
  };

  const findSuggestion = (txId: number): AutoMatchSuggestion | undefined =>
    autoMatchSuggestions.find((item) => item.transactionId === txId && item.suggestions?.length > 0);

  return (
    <div className="space-y-5">
      {/* 1. Sổ giao dịch Thu – Chi (Tự động tổng hợp) */}
      <section className="cashflow-card">
        <div className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-[15px] font-bold text-slate-900">
            Sổ giao dịch Thu – Chi (Tự động tổng hợp)
          </h2>
          <div className="cashflow-filter-group">
            {(
              [
                { key: 'all', label: 'Tất cả' },
                { key: 'bank', label: 'Ngân hàng' },
                { key: 'cash', label: 'Tiền mặt' },
                { key: 'pending', label: 'Chờ đối chiếu' },
              ] as const
            ).map((pill) => (
              <button
                key={pill.key}
                type="button"
                onClick={() => onChangeFilter(pill.key)}
                className={`cashflow-filter-pill ${
                  filter === pill.key ? 'cashflow-filter-pill--active' : ''
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="cashflow-table">
            <thead>
              <tr>
                <th>NGÀY / NGUỒN</th>
                <th className="text-center">KÊNH</th>
                <th className="text-right">SỐ TIỀN</th>
                <th className="text-center">ĐỐI CHIẾU</th>
                <th className="text-right">THAO TÁC</th>
              </tr>
            </thead>
            <tbody>
              {isLoading && entries.length === 0 ? (
                <SkeletonTableRows rows={5} cols={5} />
              ) : entries.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-xs text-slate-400">
                    Chưa có giao dịch phù hợp bộ lọc. Bấm &ldquo;+ Ghi nhận chi khác&rdquo; hoặc thu công nợ để thêm giao dịch mới.
                  </td>
                </tr>
              ) : (
                entries.map((entry) => {
                  const isIncome = entry.direction === 'INCOME';
                  const isUnpaidExpense =
                    entry.source === 'EXPENSE' && entry.expenseStatus === 'UNPAID';

                  return (
                    <tr key={entry.key}>
                      <td className="min-w-[230px]">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[13px] font-semibold text-slate-900">
                            {entry.title}
                          </span>
                          {isUnpaidExpense && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                              Chưa thanh toán
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {entry.dateDisplay}
                          {entry.description ? ` · ${entry.description}` : ''}
                        </div>
                      </td>
                      <td className="text-center">
                        <span
                          className={`cashflow-channel-pill ${
                            entry.channel === 'BANK'
                              ? 'cashflow-channel-pill--bank'
                              : 'cashflow-channel-pill--cash'
                          }`}
                        >
                          {entry.channel === 'BANK' ? 'Ngân hàng' : 'Tiền mặt'}
                        </span>
                      </td>
                      <td
                        className={`text-right text-[13px] font-bold tabular-nums whitespace-nowrap ${
                          isIncome ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        {isIncome ? `+${formatVND(entry.amount)}` : `-${formatVND(entry.amount)}`}
                      </td>
                      <td className="text-center">
                        {entry.reconcileStatus === 'MATCHED' ? (
                          <span className="cashflow-status-badge cashflow-status-badge--matched">
                            Đã khớp
                          </span>
                        ) : entry.reconcileStatus === 'PENDING' ? (
                          <span className="cashflow-status-badge cashflow-status-badge--pending">
                            Chờ sao kê
                          </span>
                        ) : (
                          <span className="cashflow-status-badge cashflow-status-badge--none">
                            Không cần
                          </span>
                        )}
                      </td>
                      <td className="text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1">
                          {isUnpaidExpense && entry.numericId && (
                            <button
                              type="button"
                              onClick={() => onMarkExpensePaid(entry.numericId!)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded transition-colors cursor-pointer"
                              title="Đánh dấu đã thanh toán"
                            >
                              <Check className="w-3 h-3" />
                              <span>Đã chi</span>
                            </button>
                          )}
                          {entry.source === 'EXPENSE' && entry.numericId && (
                            <button
                              type="button"
                              onClick={() => onDeleteExpense(entry.numericId!)}
                              className="p-1.5 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                              title="Xóa khoản chi"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {entry.source === 'RECEIVABLE' && (
                            <span className="text-[11px] text-slate-300 px-1.5">—</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* 2. Dữ liệu Sao kê Ngân hàng (.xlsx/.csv) */}
      <section className="cashflow-card">
        <div className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-bold text-slate-900">
              Dữ liệu Sao kê Ngân hàng (.xlsx/.csv)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Khớp lệnh với Sổ Thu–Chi hoặc tạo bù giao dịch bị sót
            </p>
          </div>
          <button
            type="button"
            onClick={onRunAutoMatch}
            disabled={isAutoMatching}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#197a42] hover:bg-[#145a32] disabled:opacity-60 text-white text-xs font-bold rounded-lg shadow-sm transition-colors cursor-pointer shrink-0"
          >
            <Sparkles className={`w-3.5 h-3.5 ${isAutoMatching ? 'animate-pulse' : ''}`} />
            <span>{isAutoMatching ? 'Đang đối chiếu...' : 'Khớp tự động'}</span>
          </button>
        </div>

        {isLoading && bankTransactions.length === 0 ? (
          <div className="px-5 py-8 text-center text-xs text-slate-400 border-t border-slate-100">
            Đang tải dữ liệu sao kê ngân hàng...
          </div>
        ) : bankTransactions.length === 0 ? (
          <div className="px-5 py-10 text-center border-t border-slate-100 space-y-3">
            <p className="text-xs text-slate-500">
              Chưa có dòng giao dịch sao kê ngân hàng nào được nạp.
            </p>
            <button
              type="button"
              onClick={onOpenUploadModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-md cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Nạp file sao kê (.xlsx/.csv)</span>
            </button>
          </div>
        ) : (
          <div>
            {bankTransactions.map((tx) => {
              const { credit, debit } = getTxAmounts(tx);
              const isMoneyIn = credit >= debit && credit > 0;
              const amount = isMoneyIn ? credit : debit;
              const refCode = tx.referenceCode || tx.referenceNumber || `SK-${tx.id}`;
              const bankName = tx.statement?.bankAccount?.bankName;
              const confirmedRec = findConfirmedRec(tx);
              const matchItem = findSuggestion(tx.id);
              const topSuggestion = matchItem?.suggestions?.[0];
              const localCompLabel = linkedBankTxLabels[String(tx.id)];

              return (
                <div key={tx.id} className="cashflow-stmt-row">
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-semibold text-slate-900 break-words">
                      {tx.description || `Giao dịch ngân hàng #${tx.id}`}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {formatVnDate(tx.transactionDate)} · Mã: {refCode}
                      {bankName ? ` · ${bankName}` : ''}
                    </p>

                    {!confirmedRec && topSuggestion && (
                      <div className="mt-2 inline-flex flex-wrap items-center gap-2 bg-emerald-50/70 border border-emerald-200 rounded-md px-2.5 py-1.5 text-[11px] text-emerald-900">
                        <span className="font-medium">
                          Gợi ý: {topSuggestion.description}
                          {topSuggestion.matchScore > 0 ? ` (${topSuggestion.matchScore}%)` : ''}
                        </span>
                        <button
                          type="button"
                          onClick={() => onConfirmAutoMatch(tx.id, topSuggestion)}
                          className="px-2 py-0.5 bg-[#197a42] hover:bg-[#145a32] text-white font-bold rounded cursor-pointer"
                        >
                          Xác nhận khớp
                        </button>
                        <button
                          type="button"
                          onClick={() => onRejectAutoMatch(tx.id)}
                          className="px-2 py-0.5 bg-white hover:bg-rose-50 text-rose-600 border border-rose-200 font-semibold rounded cursor-pointer"
                        >
                          Từ chối
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col sm:items-end shrink-0 gap-1">
                    <span
                      className={`text-[13px] font-bold tabular-nums whitespace-nowrap ${
                        isMoneyIn ? 'text-emerald-600' : 'text-rose-600'
                      }`}
                    >
                      {isMoneyIn ? `+${formatVND(amount)}` : `-${formatVND(amount)}`}
                    </span>

                    {confirmedRec ? (
                      <div className="inline-flex items-center gap-2">
                        <span className="text-xs font-bold text-emerald-700 whitespace-nowrap">
                          Khớp với {getReconciliationLabel(confirmedRec)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onRollbackReconciliation(confirmedRec.id)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:text-rose-700 hover:underline cursor-pointer"
                          title="Hủy kết quả đối chiếu"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Hủy khớp</span>
                        </button>
                      </div>
                    ) : tx.reconciliationStatus === 'RECONCILED' ? (
                      <span className="text-xs font-bold text-emerald-700 whitespace-nowrap">
                        Đã đối chiếu
                      </span>
                    ) : localCompLabel ? (
                      <span className="text-xs font-bold text-emerald-700 whitespace-nowrap">
                        Đã lập phiếu bù ({localCompLabel})
                      </span>
                    ) : isMoneyIn ? (
                      onGoToDebt ? (
                        <button
                          type="button"
                          onClick={onGoToDebt}
                          className="text-xs font-semibold text-sky-700 hover:text-sky-800 hover:underline cursor-pointer whitespace-nowrap text-left sm:text-right"
                        >
                          Đối chiếu ở Công nợ →
                        </button>
                      ) : (
                        <span className="text-[11px] text-slate-500 whitespace-nowrap">
                          Thu qua hóa đơn / công nợ
                        </span>
                      )
                    ) : (
                      <button
                        type="button"
                        onClick={() => onOpenCompensatingEntry(tx)}
                        className="text-xs font-bold text-amber-600 hover:text-amber-700 hover:underline cursor-pointer whitespace-nowrap text-left sm:text-right"
                      >
                        + Tạo phiếu Chi bù
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Danh sách tệp sao kê đã tải lên (giữ đầy đủ tính năng xóa đợt sao kê) */}
        {bankStatements.length > 0 && (
          <div className="border-t border-slate-200 bg-slate-50/70 px-5 py-3.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
              Tệp sao kê đã tải lên ({bankStatements.length})
            </p>
            <div className="space-y-2">
              {bankStatements.map((stmt) => {
                const txCount = stmt._count?.transactions ?? stmt.totalTransactions ?? 0;
                const dateRaw = stmt.importedAt || stmt.uploadedAt;
                const accountLabel = stmt.bankAccount
                  ? `${stmt.bankAccount.bankName} · ${stmt.bankAccount.accountNumber}`
                  : `TK #${stmt.accountId ?? stmt.bankAccountId}`;
                return (
                  <div
                    key={stmt.id}
                    className="flex items-center justify-between gap-3 bg-white border border-slate-200 rounded-lg px-3.5 py-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileSpreadsheet className="w-4 h-4 text-[#197a42] shrink-0" />
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-800 truncate">{stmt.fileName}</p>
                        <p className="text-[11px] text-slate-500">
                          {accountLabel} · {txCount} giao dịch
                          {dateRaw ? ` · ${formatVnDateTime(dateRaw)}` : ''}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteStatement(stmt.id)}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 rounded transition-colors cursor-pointer shrink-0"
                      title="Xóa đợt sao kê"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Xóa</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Modal 1: Ghi nhận chi khác */}
      {isMiscModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={onCloseMiscModal}
        >
          <div
            className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {linkedBankTxLabel ? 'Tạo phiếu Chi bù từ sao kê' : 'Ghi nhận chi khác'}
                </h3>
                {linkedBankTxLabel ? (
                  <p className="text-[11px] text-emerald-700 font-medium mt-0.5 truncate max-w-[380px]">
                    Từ sao kê: {linkedBankTxLabel}
                  </p>
                ) : (
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Dành cho các khoản mua sắm, chi tiêu phát sinh không có hóa đơn
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={onCloseMiscModal}
                className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                aria-label="Đóng"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={onSubmitMiscForm} className="p-5 space-y-4">
              {/* Kênh thanh toán & Ngày */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Kênh thanh toán
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => onChangeMiscForm((prev) => ({ ...prev, channel: 'CASH' }))}
                      className={`py-1.5 rounded-md text-xs font-semibold border cursor-pointer ${
                        miscForm.channel === 'CASH'
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      Tiền mặt
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeMiscForm((prev) => ({ ...prev, channel: 'BANK' }))}
                      className={`py-1.5 rounded-md text-xs font-semibold border cursor-pointer ${
                        miscForm.channel === 'BANK'
                          ? 'bg-sky-700 text-white border-sky-700'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      Ngân hàng
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Ngày chi
                  </label>
                  <input
                    type="date"
                    required
                    value={miscForm.date}
                    onChange={(e) => onChangeMiscForm((prev) => ({ ...prev, date: e.target.value }))}
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-md outline-none focus:border-[#197a42]"
                  />
                </div>
              </div>

              {/* Danh mục & Số tiền */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Hạng mục
                  </label>
                  <select
                    value={miscForm.category}
                    onChange={(e) =>
                      onChangeMiscForm((prev) => ({ ...prev, category: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-md outline-none focus:border-[#197a42]"
                  >
                    {EXPENSE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Số tiền (VNĐ)
                  </label>
                  <input
                    type="number"
                    min={1}
                    step="any"
                    required
                    placeholder="VD: 150000"
                    value={miscForm.amount}
                    onChange={(e) =>
                      onChangeMiscForm((prev) => ({ ...prev, amount: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-md outline-none focus:border-[#197a42]"
                  />
                </div>
              </div>

              {/* Trạng thái thanh toán */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Trạng thái chi
                </label>
                <select
                  value={miscForm.expenseStatus}
                  onChange={(e) =>
                    onChangeMiscForm((prev) => ({
                      ...prev,
                      expenseStatus: e.target.value === 'UNPAID' ? 'UNPAID' : 'PAID',
                    }))
                  }
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-md outline-none focus:border-[#197a42]"
                >
                  <option value="PAID">Đã thanh toán</option>
                  <option value="UNPAID">Chưa thanh toán (ghi nhận công nợ chi)</option>
                </select>
              </div>

              {/* Diễn giải */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Diễn giải <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  value={miscForm.description}
                  onChange={(e) =>
                    onChangeMiscForm((prev) => ({ ...prev, description: e.target.value }))
                  }
                  placeholder="VD: Mua nước uống tiếp khách, đồ dùng văn phòng, gửi xe, mua vật tư lẻ không có hóa đơn..."
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-md outline-none focus:border-[#197a42] resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={onCloseMiscModal}
                  className="px-4 py-2 rounded-md text-xs font-semibold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingMisc}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-bold text-white bg-[#197a42] hover:bg-[#145a32] disabled:opacity-60 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isSubmittingMisc ? 'Đang lưu...' : 'Lưu khoản chi'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: Nạp file sao kê (.xlsx/.csv) */}
      {showUploadModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={onCloseUploadModal}
        >
          <div
            className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Nạp file sao kê ngân hàng</h3>
              <button
                type="button"
                onClick={onCloseUploadModal}
                className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                aria-label="Đóng"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={onSubmitUpload} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Tài khoản ngân hàng
                </label>
                {bankAccounts.length === 0 ? (
                  <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-md px-3 py-2">
                    Chưa có tài khoản ngân hàng nào. Vui lòng thêm tài khoản tại mục Hồ sơ trước khi nạp sao kê.
                  </p>
                ) : (
                  <select
                    required
                    value={uploadAccountId}
                    onChange={(e) => onChangeUploadAccountId(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-md outline-none focus:border-[#197a42]"
                  >
                    {bankAccounts.map((acc) => (
                      <option key={acc.id} value={String(acc.id)}>
                        {acc.bankName} — {acc.accountNumber} ({acc.accountHolder})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Tệp sao kê (.xlsx, .xls, .csv)
                </label>
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  required
                  onChange={(e) => onChangeUploadFile(e.target.files?.[0] || null)}
                  className="w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border file:border-slate-200 file:text-xs file:font-semibold file:bg-slate-50 file:text-slate-700 hover:file:bg-slate-100"
                />
                {uploadFile && (
                  <p className="text-[11px] text-emerald-700 font-medium mt-1.5">
                    Đã chọn: {uploadFile.name}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={onCloseUploadModal}
                  className="px-4 py-2 rounded-md text-xs font-semibold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isUploadingStatement || bankAccounts.length === 0}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-bold text-white bg-[#197a42] hover:bg-[#145a32] disabled:opacity-60 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{isUploadingStatement ? 'Đang nạp...' : 'Tải lên & bóc tách'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
