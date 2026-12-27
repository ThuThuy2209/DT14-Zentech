// src/components/web/finance/CashflowLedgerTab.tsx
import React from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  History,
  Paperclip,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {
  getBankTransactionAmountSummary,
  getConfirmedReconciliations,
  resolveStatementAccountLabel,
  type AutoMatchSuggestion,
  type BankAccountItem,
  type BankStatementItem,
  type BankTransactionItem,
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
  source: 'RECEIVABLE' | 'EXPENSE' | 'PURCHASE_INVOICE';
  numericId?: number;
  direction: 'INCOME' | 'EXPENSE';
  title: string;
  description: string;
  dateIso: string;
  dateDisplay: string;
  channel: CashChannel | 'UNKNOWN';
  amount: number;
  matchedAmount?: number;
  reconcileStatus: 'MATCHED' | 'PARTIAL' | 'PENDING' | 'NOT_NEEDED';
  expenseStatus?: string;
  paymentStatus?: string;
}

export interface MiscCashFormState {
  category: string;
  description: string;
  amount: string;
  date: string;
  expenseStatus: 'PAID' | 'UNPAID';
  file: File | null;
}

interface CashflowLedgerTabProps {
  mode?: 'cashflow' | 'reconcile';
  entries: UnifiedLedgerEntry[];
  filter: LedgerFilterKey;
  onChangeFilter: (filter: LedgerFilterKey) => void;
  page?: number;
  totalItems?: number;
  totalPages?: number;
  onChangePage?: (page: number) => void;
  isLoading: boolean;
  isAutoMatching: boolean;
  bankAccounts: BankAccountItem[];
  bankTransactions: BankTransactionItem[];
  bankStatements: BankStatementItem[];
  autoMatchSuggestions: AutoMatchSuggestion[];
  onRunAutoMatch: () => void;
  onConfirmAutoMatch: (
    transactionId: number,
    suggestion: AutoMatchSuggestion['suggestions'][number],
    overrideAmount?: number,
    isManual?: boolean
  ) => void;
  onRejectAutoMatch: (
    transactionId: number,
    suggestion?: AutoMatchSuggestion['suggestions'][number]
  ) => void;
  onRollbackReconciliation: (id: number) => void;
  onOpenExpenseDetail: (id: number) => void;
  onDeleteExpense: (id: number) => void;
  onMarkExpensePaid: (id: number) => void;
  onOpenStatementDetail?: (stmt: BankStatementItem) => void;
  onDeleteStatement: (id: number) => void;
  onOpenTransactionDetail?: (tx: BankTransactionItem) => void;
  onOpenSuggestMatch?: (
    tx: BankTransactionItem,
    excludeSuggestion?: AutoMatchSuggestion['suggestions'][number]
  ) => void;
  onOpenCompensatingEntry?: (tx: BankTransactionItem) => void;
  onOpenReconcileHistory?: () => void;
  reconcileStatusFilter?: 'ALL' | 'UNRECONCILED' | 'PARTIALLY_RECONCILED' | 'RECONCILED';
  reconcileTypeFilter?: 'ALL' | 'IN' | 'OUT';
  reconcileStatementFilter?: string;
  reconcileSearch?: string;
  reconcilePage?: number;
  reconcileTotalItems?: number;
  reconcileTotalPages?: number;
  onChangeReconcileStatusFilter?: (
    status: 'ALL' | 'UNRECONCILED' | 'PARTIALLY_RECONCILED' | 'RECONCILED'
  ) => void;
  onChangeReconcileTypeFilter?: (type: 'ALL' | 'IN' | 'OUT') => void;
  onChangeReconcileStatementFilter?: (statementId: string) => void;
  onChangeReconcileSearch?: (value: string) => void;
  onChangeReconcilePage?: (page: number) => void;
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

export const CashflowLedgerTab: React.FC<CashflowLedgerTabProps> = ({
  mode = 'reconcile',
  entries,
  filter,
  onChangeFilter,
  page = 1,
  totalItems = entries.length,
  totalPages = 1,
  onChangePage,
  isLoading,
  isAutoMatching,
  bankAccounts,
  bankTransactions,
  bankStatements,
  autoMatchSuggestions,
  onRunAutoMatch,
  onConfirmAutoMatch,
  onRejectAutoMatch,
  onRollbackReconciliation,
  onOpenExpenseDetail,
  onDeleteExpense,
  onMarkExpensePaid,
  onOpenStatementDetail,
  onDeleteStatement,
  onOpenTransactionDetail,
  onOpenSuggestMatch,
  onOpenCompensatingEntry,
  onOpenReconcileHistory,
  reconcileStatusFilter = 'ALL',
  reconcileTypeFilter = 'ALL',
  reconcileStatementFilter = 'ALL',
  reconcileSearch = '',
  reconcilePage = 1,
  reconcileTotalItems = bankTransactions.length,
  reconcileTotalPages = 1,
  onChangeReconcileStatusFilter,
  onChangeReconcileTypeFilter,
  onChangeReconcileStatementFilter,
  onChangeReconcileSearch,
  onChangeReconcilePage,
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
  const [partialTxId, setPartialTxId] = React.useState<number | null>(null);
  const [partialAmountInput, setPartialAmountInput] = React.useState<string>('');

  const findSuggestion = (txId: number): AutoMatchSuggestion | undefined =>
    autoMatchSuggestions.find((item) => item.transactionId === txId);

  return (
    <div className="space-y-5">
      {/* 1. Sổ giao dịch Thu – Chi (chỉ hiển thị ở mục Sổ Thu–Chi) */}
      {mode === 'cashflow' && (
        <section className="cashflow-card">
          <div className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-[15px] font-bold text-slate-900 whitespace-nowrap">
              Sổ giao dịch Thu – Chi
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
                  const isPartialExpense =
                    entry.source === 'EXPENSE' && entry.reconcileStatus === 'PARTIAL';
                  const isMatchedExpense =
                    entry.source === 'EXPENSE' && entry.reconcileStatus === 'MATCHED';
                  const isUnpaidExpense =
                    entry.source === 'EXPENSE' &&
                    entry.expenseStatus === 'UNPAID' &&
                    !isPartialExpense &&
                    !isMatchedExpense;
                  const isPendingPayment =
                    entry.source === 'RECEIVABLE' && entry.paymentStatus === 'PENDING';
                  const displayAmount = isPartialExpense
                    ? Number(entry.matchedAmount ?? 0)
                    : entry.amount;
                  const showPartialRatio =
                    isPartialExpense && displayAmount < entry.amount - 0.005;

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
                          {isPendingPayment && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                              Chưa cộng Tổng Thu
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {entry.dateDisplay}
                          {entry.description ? ` · ${entry.description}` : ''}
                        </div>
                      </td>
                      <td className="text-center">
                        {entry.channel === 'UNKNOWN' ? (
                          <span className="text-xs text-slate-400">—</span>
                        ) : (
                          <span
                            className={`cashflow-channel-pill ${
                              entry.channel === 'BANK'
                                ? 'cashflow-channel-pill--bank'
                                : 'cashflow-channel-pill--cash'
                            }`}
                          >
                            {entry.channel === 'BANK' ? 'Ngân hàng' : 'Tiền mặt'}
                          </span>
                        )}
                      </td>
                      <td
                        className={`text-right text-[13px] font-bold tabular-nums whitespace-nowrap ${
                          isIncome ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        <div>
                          {isIncome ? `+${formatVND(displayAmount)}` : `-${formatVND(displayAmount)}`}
                        </div>
                        {showPartialRatio && (
                          <div className="text-[10.5px] font-medium text-slate-500 mt-0.5">
                            / {formatVND(entry.amount)}
                          </div>
                        )}
                      </td>
                      <td className="text-center">
                        {entry.reconcileStatus === 'MATCHED' ? (
                          <span className="cashflow-status-badge cashflow-status-badge--matched">
                            Đã khớp
                          </span>
                        ) : entry.reconcileStatus === 'PARTIAL' ? (
                          <span className="cashflow-status-badge text-sky-700">
                            Đối chiếu 1 phần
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
                        {entry.source === 'EXPENSE' && entry.numericId ? (
                          <div className="opc-actions">
                            <button
                              type="button"
                              onClick={() => onOpenExpenseDetail(entry.numericId!)}
                              className="opc-link opc-link--muted"
                            >
                              Chi tiết
                            </button>
                            {isUnpaidExpense && (
                              <button
                                type="button"
                                onClick={() => onMarkExpensePaid(entry.numericId!)}
                                className="opc-link"
                                title="Đánh dấu đã thanh toán"
                              >
                                Đã chi
                              </button>
                            )}
                            {!isPartialExpense && !isMatchedExpense && (
                              <button
                                type="button"
                                onClick={() => onDeleteExpense(entry.numericId!)}
                                className="opc-link opc-link--danger"
                              >
                                Xóa
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-300 px-1.5">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {onChangePage && (
          <div className="px-5 py-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-600">
            <span>
              Trang <strong>{page}</strong> / <strong>{Math.max(1, totalPages)}</strong> • Tổng{' '}
              <strong>{totalItems}</strong> giao dịch
            </span>
            <div className="inline-flex items-center gap-2">
              <button
                type="button"
                onClick={() => onChangePage(page - 1)}
                disabled={page <= 1 || isLoading}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Trước</span>
              </button>
              <button
                type="button"
                onClick={() => onChangePage(page + 1)}
                disabled={page >= Math.max(1, totalPages) || isLoading}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
              >
                <span>Sau</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </section>
      )}

      {/* 2. Dữ liệu Sao kê Ngân hàng (.xlsx/.csv) (chỉ hiển thị ở mục Đối chiếu sao kê) */}
      {mode === 'reconcile' && (
      <section className="cashflow-card">
        <div className="px-5 py-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-bold text-slate-900">
                Dữ liệu Sao kê Ngân hàng (.xlsx/.csv)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Khớp lệnh với hóa đơn / khoản chi hoặc tạo bù giao dịch bị sót
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {onOpenReconcileHistory && (
                <button
                  type="button"
                  onClick={onOpenReconcileHistory}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                >
                  <History className="w-3.5 h-3.5" />
                  <span>Lịch sử đối chiếu</span>
                </button>
              )}
              <button
                type="button"
                onClick={onRunAutoMatch}
                disabled={isAutoMatching}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#197a42] hover:bg-[#145a32] disabled:opacity-60 text-white text-xs font-bold rounded-lg shadow-sm transition-colors cursor-pointer"
              >
                <Sparkles className={`w-3.5 h-3.5 ${isAutoMatching ? 'animate-pulse' : ''}`} />
                <span>{isAutoMatching ? 'Đang quét...' : 'Gợi ý đối chiếu'}</span>
              </button>
            </div>
          </div>

          {(onChangeReconcileStatusFilter || onChangeReconcileTypeFilter || onChangeReconcileSearch) && (
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 pt-2 border-t border-slate-100">
              <div className="flex flex-wrap items-center gap-1.5">
                {onChangeReconcileStatusFilter &&
                  (
                    [
                      { key: 'ALL', label: 'Tất cả' },
                      { key: 'UNRECONCILED', label: 'Chờ đối chiếu' },
                      { key: 'PARTIALLY_RECONCILED', label: 'Đối chiếu 1 phần' },
                      { key: 'RECONCILED', label: 'Đã đối chiếu' },
                    ] as const
                  ).map((pill) => (
                    <button
                      key={pill.key}
                      type="button"
                      onClick={() => onChangeReconcileStatusFilter(pill.key)}
                      className={`cashflow-filter-pill ${
                        reconcileStatusFilter === pill.key ? 'cashflow-filter-pill--active' : ''
                      }`}
                    >
                      {pill.label}
                    </button>
                  ))}
                {onChangeReconcileTypeFilter &&
                  (
                    [
                      { key: 'IN', label: 'Tiền vào' },
                      { key: 'OUT', label: 'Tiền ra' },
                    ] as const
                  ).map((pill) => (
                    <button
                      key={pill.key}
                      type="button"
                      onClick={() =>
                        onChangeReconcileTypeFilter(
                          reconcileTypeFilter === pill.key ? 'ALL' : pill.key
                        )
                      }
                      className={`cashflow-filter-pill ${
                        reconcileTypeFilter === pill.key ? 'cashflow-filter-pill--active' : ''
                      }`}
                    >
                      {pill.label}
                    </button>
                  ))}
              </div>

              {(onChangeReconcileStatementFilter || onChangeReconcileSearch) && (
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  {onChangeReconcileStatementFilter && bankStatements.length > 0 && (
                    <select
                      value={reconcileStatementFilter}
                      onChange={(e) => onChangeReconcileStatementFilter(e.target.value)}
                      className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md outline-none focus:border-[#197a42] max-w-full sm:max-w-[230px]"
                      aria-label="Lọc theo file sao kê"
                    >
                      <option value="ALL">Tất cả file sao kê</option>
                      {bankStatements.map((stmt) => (
                        <option key={stmt.id} value={String(stmt.id)}>
                          {stmt.fileName}
                        </option>
                      ))}
                    </select>
                  )}
                  {onChangeReconcileSearch && (
                    <div className="relative w-full sm:w-56">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={reconcileSearch}
                        onChange={(e) => onChangeReconcileSearch(e.target.value)}
                        placeholder="Tìm nội dung hoặc mã GD..."
                        className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-md outline-none focus:border-[#197a42]"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {isLoading && bankTransactions.length === 0 ? (
          <div className="px-5 py-8 text-center text-xs text-slate-400 border-t border-slate-100">
            Đang tải dữ liệu sao kê ngân hàng...
          </div>
        ) : bankTransactions.length === 0 ? (
          <div className="px-5 py-10 text-center border-t border-slate-100 space-y-3">
            <p className="text-xs text-slate-500">
              {reconcileSearch ||
              reconcileStatusFilter !== 'ALL' ||
              reconcileTypeFilter !== 'ALL' ||
              reconcileStatementFilter !== 'ALL'
                ? 'Không có giao dịch sao kê nào phù hợp bộ lọc.'
                : 'Chưa có dòng giao dịch sao kê ngân hàng nào được nạp.'}
            </p>
            {!reconcileSearch &&
              reconcileStatusFilter === 'ALL' &&
              reconcileTypeFilter === 'ALL' &&
              reconcileStatementFilter === 'ALL' && (
              <button
                type="button"
                onClick={onOpenUploadModal}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-md cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Nạp file sao kê (.xlsx/.csv)</span>
              </button>
            )}
          </div>
        ) : (
          <div>
            {bankTransactions.map((tx) => {
              const { isMoneyIn, amount } = getBankTransactionAmountSummary(tx);
              const refCode = tx.referenceCode || tx.referenceNumber || `SK-${tx.id}`;
              const bankName = tx.statement?.bankAccount?.bankName;
              const confirmedRecs = getConfirmedReconciliations(tx);
              const singleConfirmedRec = confirmedRecs.length === 1 ? confirmedRecs[0] : null;
              const matchItem = findSuggestion(tx.id);
              const topSuggestion =
                matchItem?.matchStatus === 'UNMATCHED_MONEY_OUT' ||
                matchItem?.matchStatus === 'UNMATCHED_MONEY_IN'
                  ? undefined
                  : matchItem?.suggestions?.[0];
              const otherMatchesCount = matchItem?.otherMatchesCount ?? 0;
              const isPartialOpen = partialTxId === tx.id;
              const maxSugAmt = Number(topSuggestion?.suggestedAmount ?? topSuggestion?.amount ?? 0);
              const parsedPartialAmt = Number(partialAmountInput);
              const partialExceedsMax =
                Number.isFinite(parsedPartialAmt) && maxSugAmt > 0 && parsedPartialAmt > maxSugAmt + 0.005;
              const partialValid =
                Number.isFinite(parsedPartialAmt) && parsedPartialAmt > 0 && !partialExceedsMax;
              const isDuplicate = tx.duplicateStatus === 'DUPLICATE';
              const isFullyReconciled = tx.reconciliationStatus === 'RECONCILED';
              const isPartial = tx.reconciliationStatus === 'PARTIALLY_RECONCILED';

              return (
                <div key={tx.id} className="cashflow-stmt-row">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-[13px] font-semibold text-slate-900 break-words">
                        {tx.description || 'Giao dịch ngân hàng'}
                      </p>
                      {isDuplicate && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                          <AlertTriangle className="w-3 h-3" />
                          Trùng lặp
                        </span>
                      )}
                      {isPartial && (
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-sky-50 text-sky-700 border border-sky-200">
                          Đối chiếu 1 phần
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {formatVnDate(tx.transactionDate)} · Mã: {refCode}
                      {bankName ? ` · ${bankName}` : ''}
                    </p>

                    {!isFullyReconciled && !isDuplicate && topSuggestion && (
                      <div className="mt-2 space-y-2 bg-emerald-50/70 border border-emerald-200 rounded-md px-3 py-2 text-[11px] text-emerald-900">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium">
                            Gợi ý: <strong>{topSuggestion.description}</strong>
                            {Number(topSuggestion.document?.suggestedInstallment || 0) > 0 && (
                              <span className="ml-1.5 inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-sky-50 text-sky-700 border border-sky-200">
                                Đợt {Number(topSuggestion.document?.suggestedInstallment)}
                              </span>
                            )}
                            {topSuggestion.matchScore > 0 ? ` (${topSuggestion.matchScore}%)` : ''}
                            {topSuggestion.reasons?.[0] ? ` · ${topSuggestion.reasons[0]}` : ''}
                            {maxSugAmt > 0 ? ` · Đề xuất: ${formatVND(maxSugAmt)}` : ''}
                          </span>
                          <div className="inline-flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setPartialTxId(null);
                                onConfirmAutoMatch(tx.id, topSuggestion);
                              }}
                              className="px-2 py-0.5 bg-[#197a42] hover:bg-[#145a32] text-white font-bold rounded cursor-pointer"
                            >
                              Xác nhận đối chiếu
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (isPartialOpen) {
                                  setPartialTxId(null);
                                } else {
                                  setPartialTxId(tx.id);
                                  setPartialAmountInput(maxSugAmt > 0 ? String(maxSugAmt) : '');
                                }
                              }}
                              className="px-2 py-0.5 bg-white hover:bg-sky-50 text-sky-700 border border-sky-200 font-semibold rounded cursor-pointer"
                            >
                              Đối chiếu 1 phần
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setPartialTxId(null);
                                onRejectAutoMatch(tx.id, topSuggestion);
                              }}
                              className="px-2 py-0.5 bg-white hover:bg-rose-50 text-rose-600 border border-rose-200 font-semibold rounded cursor-pointer"
                            >
                              Từ chối
                            </button>
                            {otherMatchesCount > 0 && onOpenSuggestMatch && (
                              <button
                                type="button"
                                onClick={() => onOpenSuggestMatch(tx, topSuggestion)}
                                className="px-1.5 py-0.5 text-[11px] font-semibold text-emerald-800 hover:underline cursor-pointer"
                              >
                                Xem {otherMatchesCount} gợi ý khác
                              </button>
                            )}
                          </div>
                        </div>

                        {isPartialOpen && (
                          <div className="flex flex-wrap items-center gap-2 pt-1.5 border-t border-emerald-200/80">
                            <label className="font-semibold text-emerald-900">Số tiền khớp:</label>
                            <input
                              type="number"
                              min={1}
                              max={maxSugAmt > 0 ? maxSugAmt : undefined}
                              step="any"
                              value={partialAmountInput}
                              onChange={(e) => setPartialAmountInput(e.target.value)}
                              className={`w-36 px-2 py-1 text-xs bg-white border rounded outline-none tabular-nums ${
                                partialExceedsMax
                                  ? 'border-rose-400 focus:border-rose-500'
                                  : 'border-emerald-300 focus:border-[#197a42]'
                              }`}
                            />
                            <button
                              type="button"
                              disabled={!partialValid}
                              onClick={() => {
                                if (!partialValid) return;
                                onConfirmAutoMatch(tx.id, topSuggestion, parsedPartialAmt, true);
                                setPartialTxId(null);
                              }}
                              className="px-2.5 py-1 bg-[#197a42] hover:bg-[#145a32] disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold rounded cursor-pointer"
                            >
                              Lưu đối chiếu
                            </button>
                            <button
                              type="button"
                              onClick={() => setPartialTxId(null)}
                              className="px-2 py-1 bg-white hover:bg-slate-50 text-slate-600 border border-slate-200 font-semibold rounded cursor-pointer"
                            >
                              Hủy
                            </button>
                            {partialExceedsMax && (
                              <span className="text-[10.5px] font-semibold text-rose-600">
                                Vượt quá tối đa ({formatVND(maxSugAmt)})
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {!isFullyReconciled &&
                      !isDuplicate &&
                      matchItem?.matchStatus === 'UNMATCHED_MONEY_OUT' && (
                        <div className="mt-2 inline-flex flex-wrap items-center gap-2 bg-amber-50/80 border border-amber-200 rounded-md px-3 py-1.5 text-[11px] text-amber-900">
                          <span className="font-medium">
                            Chưa tìm thấy chứng từ khớp
                            {matchItem.remainingAmount != null && isPartial
                              ? ` (còn lại ${formatVND(matchItem.remainingAmount)})`
                              : ''}
                          </span>
                          {onOpenCompensatingEntry && (
                            <button
                              type="button"
                              onClick={() => onOpenCompensatingEntry(tx)}
                              className="px-2 py-0.5 bg-[#197a42] hover:bg-[#145a32] text-white font-bold rounded cursor-pointer"
                            >
                              + Tạo phiếu Chi bù
                            </button>
                          )}
                          {otherMatchesCount > 0 && onOpenSuggestMatch && (
                            <button
                              type="button"
                              onClick={() => onOpenSuggestMatch(tx)}
                              className="px-1.5 py-0.5 text-[11px] font-semibold text-amber-800 hover:underline cursor-pointer"
                            >
                              Xem {otherMatchesCount} gợi ý khác
                            </button>
                          )}
                        </div>
                      )}

                    {!isFullyReconciled &&
                      !isDuplicate &&
                      matchItem?.matchStatus === 'UNMATCHED_MONEY_IN' && (
                        <div className="mt-2 inline-flex flex-wrap items-center gap-2 bg-slate-50 border border-slate-200 rounded-md px-3 py-1.5 text-[11px] text-slate-600">
                          <span>Chưa có HĐ bán khớp — kiểm tra ở Hóa đơn / Công nợ.</span>
                          {otherMatchesCount > 0 && onOpenSuggestMatch && (
                            <button
                              type="button"
                              onClick={() => onOpenSuggestMatch(tx)}
                              className="px-1.5 py-0.5 text-[11px] font-semibold text-[#197a42] hover:underline cursor-pointer"
                            >
                              Xem {otherMatchesCount} gợi ý khác
                            </button>
                          )}
                        </div>
                      )}
                  </div>

                  <div className="flex flex-col sm:items-end shrink-0 gap-1.5">
                    <span
                      className={`text-[13px] font-bold tabular-nums whitespace-nowrap ${
                        isMoneyIn ? 'text-emerald-600' : 'text-rose-600'
                      }`}
                    >
                      {isMoneyIn ? `+${formatVND(amount)}` : `-${formatVND(amount)}`}
                    </span>

                    {confirmedRecs.length === 0 && isFullyReconciled && (
                      <span className="text-[11px] font-semibold text-emerald-700 whitespace-nowrap">
                        Đã đối chiếu
                      </span>
                    )}

                    <div className="opc-actions flex-wrap">
                      {onOpenTransactionDetail && (
                        <button
                          type="button"
                          onClick={() => onOpenTransactionDetail(tx)}
                          className="opc-link opc-link--muted"
                        >
                          Chi tiết
                        </button>
                      )}
                      {singleConfirmedRec && (
                        <button
                          type="button"
                          onClick={() => onRollbackReconciliation(singleConfirmedRec.id)}
                          className="opc-link opc-link--danger"
                          title="Hủy kết quả đối chiếu"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Hủy đối chiếu</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {onChangeReconcilePage && (
          <div className="px-5 py-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-600">
            <span>
              Trang <strong>{reconcilePage}</strong> /{' '}
              <strong>{Math.max(1, reconcileTotalPages)}</strong> • Tổng{' '}
              <strong>{reconcileTotalItems}</strong> giao dịch
            </span>
            <div className="inline-flex items-center gap-2">
              <button
                type="button"
                onClick={() => onChangeReconcilePage(reconcilePage - 1)}
                disabled={reconcilePage <= 1 || isLoading}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Trước</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeReconcilePage(reconcilePage + 1)}
                disabled={reconcilePage >= Math.max(1, reconcileTotalPages) || isLoading}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
              >
                <span>Sau</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Danh sách tệp sao kê đã tải lên */}
        {bankStatements.length > 0 && (
          <div className="border-t border-slate-200 bg-slate-50/70 px-5 py-3.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
              Tệp sao kê đã tải lên ({bankStatements.length})
            </p>
            <div className="space-y-2">
              {bankStatements.map((stmt) => {
                const txCount = stmt._count?.transactions ?? stmt.totalTransactions ?? 0;
                const dateRaw = stmt.importedAt || stmt.uploadedAt;
                const accountLabel = resolveStatementAccountLabel(stmt, bankAccounts);
                return (
                  <div
                    key={stmt.id}
                    className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-lg px-3.5 py-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <FileSpreadsheet className="w-4 h-4 text-[#197a42] shrink-0" />
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-800 truncate">{stmt.fileName}</p>
                        <p className="text-[11px] text-slate-500">
                          {accountLabel} · {txCount} giao dịch
                          {dateRaw ? ` · ${formatVnDateTime(dateRaw)}` : ''}
                        </p>
                      </div>
                    </div>
                    <div className="opc-actions">
                      {onOpenStatementDetail && (
                        <button
                          type="button"
                          onClick={() => onOpenStatementDetail(stmt)}
                          className="opc-link opc-link--muted"
                        >
                          Chi tiết
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDeleteStatement(stmt.id)}
                        className="opc-link opc-link--danger"
                        title="Xóa đợt sao kê"
                      >
                        Xóa
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>
      )}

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
                    readOnly={Boolean(linkedBankTxLabel)}
                    placeholder="VD: 150000"
                    value={miscForm.amount}
                    onChange={(e) => {
                      if (linkedBankTxLabel) return;
                      onChangeMiscForm((prev) => ({ ...prev, amount: e.target.value }));
                    }}
                    className={`w-full px-3 py-2 text-xs border rounded-md outline-none tabular-nums ${
                      linkedBankTxLabel
                        ? 'bg-slate-100 border-slate-200 text-slate-700 cursor-not-allowed'
                        : 'bg-white border-slate-200 focus:border-[#197a42]'
                    }`}
                  />
                  {linkedBankTxLabel && (
                    <p className="text-[10.5px] text-slate-500 mt-1">
                      Bắt buộc bằng đúng số dư còn lại của giao dịch sao kê.
                    </p>
                  )}
                </div>
              </div>

              {/* Ngày chi & Trạng thái thanh toán */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Ngày chi
                  </label>
                  <input
                    type="date"
                    required
                    value={miscForm.date}
                    onChange={(e) => onChangeMiscForm((prev) => ({ ...prev, date: e.target.value }))}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-md outline-none focus:border-[#197a42]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Trạng thái chi
                  </label>
                  <select
                    value={linkedBankTxLabel ? 'PAID' : miscForm.expenseStatus}
                    disabled={Boolean(linkedBankTxLabel)}
                    onChange={(e) =>
                      onChangeMiscForm((prev) => ({
                        ...prev,
                        expenseStatus: e.target.value === 'UNPAID' ? 'UNPAID' : 'PAID',
                      }))
                    }
                    className={`w-full px-3 py-2 text-xs border border-slate-200 rounded-md outline-none ${
                      linkedBankTxLabel
                        ? 'bg-slate-100 text-slate-700 cursor-not-allowed'
                        : 'bg-white focus:border-[#197a42]'
                    }`}
                  >
                    <option value="PAID">Đã thanh toán</option>
                    <option value="UNPAID">Chưa thanh toán (chưa cộng Tổng Chi)</option>
                  </select>
                </div>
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

              {/* Tài liệu đính kèm (tùy chọn) */}
              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5">
                  <Paperclip className="w-3.5 h-3.5 text-slate-500" />
                  <span>Tài liệu đính kèm</span>
                  <span className="text-[11px] font-normal text-slate-400">(không bắt buộc)</span>
                </label>
                {miscForm.file ? (
                  <div className="flex items-center justify-between gap-2 px-3 py-2 bg-emerald-50/60 border border-emerald-200 rounded-md text-xs">
                    <span className="truncate font-medium text-emerald-900">
                      {miscForm.file.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => onChangeMiscForm((prev) => ({ ...prev, file: null }))}
                      className="text-slate-400 hover:text-rose-600 p-0.5 rounded cursor-pointer shrink-0"
                      title="Gỡ tệp"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.xls,.xlsx,.csv,.txt"
                    onChange={(e) =>
                      onChangeMiscForm((prev) => ({
                        ...prev,
                        file: e.target.files?.[0] || null,
                      }))
                    }
                    className="block w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border file:border-slate-200 file:text-xs file:font-semibold file:bg-slate-50 file:text-slate-700 hover:file:bg-slate-100 cursor-pointer"
                  />
                )}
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
                    Chưa có tài khoản ngân hàng nào. Vui lòng thêm tài khoản tại mục Tài khoản ngân hàng trước khi nạp sao kê.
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
