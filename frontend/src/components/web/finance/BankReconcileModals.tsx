// src/components/web/finance/BankReconcileModals.tsx
import React, { useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  RefreshCw,
  RotateCcw,
  X,
} from 'lucide-react';
import {
  getBankTransactionAmountSummary,
  getBankTransactionRemainingAmount,
  getReconciliationTargetLabel,
  resolveStatementAccountLabel,
  type AutoMatchSuggestion,
  type BankAccountItem,
  type BankStatementItem,
  type BankTransactionItem,
  type ReconciliationItem,
  type SuggestionInstallmentItem,
} from '../../../services/financeService';
import { formatVnDate, formatVnDateTime } from '../../../utils/dateVn';

function parseInstallmentProgress(
  doc?: Record<string, unknown>
): SuggestionInstallmentItem[] {
  const raw = doc?.installmentProgress;
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (item): item is SuggestionInstallmentItem =>
      Boolean(item) &&
      typeof item === 'object' &&
      typeof (item as SuggestionInstallmentItem).installment === 'number'
  );
}

function getConfidenceBadge(confidence?: string): { label: string; cls: string } {
  const upper = String(confidence || '').toUpperCase();
  if (upper === 'HIGH') {
    return {
      label: 'Độ tin cậy cao',
      cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    };
  }
  if (upper === 'MEDIUM') {
    return {
      label: 'Trung bình',
      cls: 'bg-amber-50 text-amber-700 border-amber-200',
    };
  }
  return {
    label: 'Thấp',
    cls: 'bg-slate-100 text-slate-600 border-slate-200',
  };
}

interface SuggestMatchModalProps {
  isOpen: boolean;
  isLoading: boolean;
  transaction: BankTransactionItem | null;
  suggestions: AutoMatchSuggestion['suggestions'];
  onClose: () => void;
  onConfirm: (
    transactionId: number,
    suggestion: AutoMatchSuggestion['suggestions'][number],
    matchedAmount: number,
    installment?: number | null
  ) => void;
  onReject: (
    transactionId: number,
    suggestion: AutoMatchSuggestion['suggestions'][number]
  ) => void;
  onOpenCompensatingEntry: (tx: BankTransactionItem) => void;
  formatVND: (num: number) => string;
}

export const SuggestMatchModal: React.FC<SuggestMatchModalProps> = ({
  isOpen,
  isLoading,
  transaction,
  suggestions,
  onClose,
  onConfirm,
  onReject,
  onOpenCompensatingEntry,
  formatVND,
}) => {
  const [customAmounts, setCustomAmounts] = useState<Record<string, string>>({});
  const [selectedInstallments, setSelectedInstallments] = useState<Record<string, number | null>>(
    {}
  );

  if (!isOpen) return null;

  const txInfo = transaction ? getBankTransactionAmountSummary(transaction) : null;
  const remainingTx = transaction ? getBankTransactionRemainingAmount(transaction) : 0;
  const isDuplicate = transaction?.duplicateStatus === 'DUPLICATE';

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[680px] max-h-[90vh] bg-white border border-slate-300 rounded-md shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">Gợi ý đối chiếu giao dịch</h3>
            {transaction && (
              <p className="text-xs text-slate-500 mt-0.5">
                {formatVnDate(transaction.transactionDate)} ·{' '}
                {transaction.referenceCode || transaction.referenceNumber || `SK-${transaction.id}`}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 p-1 rounded cursor-pointer"
            aria-label="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {transaction && txInfo && (
            <div className="p-3.5 rounded-md bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <div className="min-w-0">
                <div className="font-semibold text-slate-900 break-words">
                  {transaction.description || 'Giao dịch ngân hàng'}
                </div>
                {isDuplicate && (
                  <div className="inline-flex items-center gap-1 mt-1 text-[11px] font-semibold text-rose-700">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Giao dịch cảnh báo trùng lặp (DUPLICATE), không thể đối chiếu.</span>
                  </div>
                )}
              </div>
              <div
                className={`text-sm font-bold tabular-nums whitespace-nowrap ${
                  txInfo.isMoneyIn ? 'text-emerald-600' : 'text-rose-600'
                }`}
              >
                {txInfo.isMoneyIn ? `+${formatVND(txInfo.amount)}` : `-${formatVND(txInfo.amount)}`}
              </div>
            </div>
          )}

          {isLoading ? (
            <div className="py-10 text-center text-xs text-slate-500">
              <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-[#197a42]" />
              Đang tìm chứng từ gợi ý...
            </div>
          ) : suggestions.length === 0 ? (
            <div className="p-6 border border-dashed border-slate-200 rounded-md bg-slate-50/70 text-center space-y-3">
              <p className="text-xs text-slate-500">
                Chưa tìm thấy hóa đơn hoặc khoản chi phù hợp để gợi ý cho giao dịch này.
              </p>
              {transaction && txInfo && !txInfo.isMoneyIn && !isDuplicate && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenCompensatingEntry(transaction);
                  }}
                  className="opc-link"
                >
                  + Tạo phiếu Chi bù
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {suggestions.map((sug, idx) => {
                const badge = getConfidenceBadge(sug.confidence);
                const key = `${sug.type || 'DOC'}-${String(sug.document?.id ?? sug.documentId ?? idx)}`;
                const doc = sug.document;
                const defaultAmt = Number(sug.suggestedAmount ?? sug.amount ?? 0);
                const installmentProgress =
                  sug.type === 'SALES_INVOICE' ? parseInstallmentProgress(doc) : [];
                const matchedPendingId = doc?.pendingPaymentId
                  ? Number(doc.pendingPaymentId)
                  : undefined;
                const pendingPaymentInst = doc?.pendingPaymentInstallment
                  ? Number(doc.pendingPaymentInstallment)
                  : undefined;
                const suggestedInst = doc?.suggestedInstallment
                  ? Number(doc.suggestedInstallment)
                  : null;
                const hasPendingInstLock = Boolean(matchedPendingId && pendingPaymentInst);
                const selectedInstNo: number | null =
                  sug.type !== 'SALES_INVOICE'
                    ? null
                    : hasPendingInstLock
                      ? pendingPaymentInst!
                      : key in selectedInstallments
                        ? selectedInstallments[key]
                        : suggestedInst;
                const selectedInst = selectedInstNo
                  ? installmentProgress.find((i) => i.installment === selectedInstNo)
                  : undefined;
                const debt = Number(doc?.outstandingAmount ?? defaultAmt);
                const capByTx = remainingTx > 0 ? remainingTx : defaultAmt;
                const computeMaxForInst = (inst?: SuggestionInstallmentItem): number => {
                  if (inst && inst.remainingAmount > 0.01) {
                    return Math.min(
                      capByTx,
                      inst.remainingAmount,
                      debt > 0 ? debt : inst.remainingAmount
                    );
                  }
                  if (sug.type === 'SALES_INVOICE' && remainingTx > 0 && debt > 0) {
                    return Math.min(remainingTx, debt);
                  }
                  return defaultAmt;
                };
                const maxAmt = computeMaxForInst(selectedInst);
                const inputVal = customAmounts[key] ?? String(defaultAmt);
                const parsedAmt = Number(inputVal);
                const exceedsMax =
                  Number.isFinite(parsedAmt) && maxAmt > 0 && parsedAmt > maxAmt + 0.005;
                const validAmt = Number.isFinite(parsedAmt) && parsedAmt > 0 && !exceedsMax;

                return (
                  <div
                    key={key}
                    className="p-3.5 rounded-md border border-slate-200 bg-white space-y-2.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[13px] font-bold text-slate-900">
                            {sug.description}
                          </span>
                          {selectedInstNo && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold border bg-sky-50 text-sky-700 border-sky-200">
                              Đợt {selectedInstNo}
                            </span>
                          )}
                          <span
                            className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold border ${badge.cls}`}
                          >
                            {badge.label}
                          </span>
                        </div>
                        {sug.reasons && sug.reasons.length > 0 && (
                          <ul className="mt-1 space-y-0.5 text-[11px] text-slate-600 list-disc list-inside">
                            {sug.reasons.map((r, i) => (
                              <li key={i}>{r}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                      <div className="text-xs font-semibold text-slate-600 tabular-nums whitespace-nowrap">
                        Gợi ý: <strong className="text-slate-900">{formatVND(defaultAmt)}</strong>
                      </div>
                    </div>

                    {sug.type === 'SALES_INVOICE' &&
                      (hasPendingInstLock || installmentProgress.length > 0) && (
                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 text-[11px]">
                          {hasPendingInstLock ? (
                            <span className="inline-flex items-center px-2 py-1 rounded bg-sky-50 border border-sky-200 text-sky-800 font-semibold">
                              Khớp khoản chờ sao kê #{matchedPendingId} (Đợt {pendingPaymentInst})
                            </span>
                          ) : (
                            <>
                              <label className="font-semibold text-slate-600 whitespace-nowrap">
                                Đợt thanh toán:
                              </label>
                              <select
                                value={selectedInstNo ? String(selectedInstNo) : ''}
                                onChange={(e) => {
                                  const nextInstNo = e.target.value
                                    ? Number(e.target.value)
                                    : null;
                                  const nextInst = nextInstNo
                                    ? installmentProgress.find(
                                        (item) => item.installment === nextInstNo
                                      )
                                    : undefined;
                                  const nextMax = computeMaxForInst(nextInst);
                                  setSelectedInstallments((prev) => ({
                                    ...prev,
                                    [key]: nextInstNo,
                                  }));
                                  setCustomAmounts((prev) => ({
                                    ...prev,
                                    [key]: String(nextMax),
                                  }));
                                }}
                                className="px-2 py-1 text-xs bg-white border border-slate-200 rounded outline-none focus:border-[#197a42] max-w-full"
                              >
                                <option value="">Không gắn đợt (tự phân bổ FIFO)</option>
                                {installmentProgress.map((inst) => {
                                  const isPaidInst = inst.remainingAmount <= 0.01;
                                  return (
                                    <option
                                      key={inst.installment}
                                      value={String(inst.installment)}
                                      disabled={isPaidInst}
                                    >
                                      {`Đợt ${inst.installment} — còn ${formatVND(inst.remainingAmount)}${inst.dueDate ? ` (hạn ${formatVnDate(inst.dueDate)})` : ''}${isPaidInst ? ' [Đã thu đủ]' : ''}`}
                                    </option>
                                  );
                                })}
                              </select>
                            </>
                          )}
                        </div>
                      )}

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-slate-100">
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-2">
                          <label className="text-[11px] font-semibold text-slate-600 whitespace-nowrap">
                            Số tiền khớp:
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={maxAmt > 0 ? maxAmt : undefined}
                            step="any"
                            value={inputVal}
                            onChange={(e) =>
                              setCustomAmounts((prev) => ({ ...prev, [key]: e.target.value }))
                            }
                            className={`w-36 px-2.5 py-1 text-xs border rounded outline-none tabular-nums ${
                              exceedsMax
                                ? 'border-rose-400 bg-rose-50/40 focus:border-rose-500'
                                : 'border-slate-200 focus:border-[#197a42]'
                            }`}
                          />
                        </div>
                        {exceedsMax && (
                          <span className="text-[10.5px] font-semibold text-rose-600">
                            {selectedInst
                              ? `Vượt quá số tiền còn lại của Đợt ${selectedInst.installment} (${formatVND(maxAmt)}). Hãy tách làm 2 lần đối chiếu.`
                              : `Vượt quá số tiền tối đa (${formatVND(maxAmt)})`}
                          </span>
                        )}
                      </div>

                      <div className="opc-actions">
                        <button
                          type="button"
                          disabled={isDuplicate || !validAmt || !transaction}
                          onClick={() =>
                            transaction &&
                            onConfirm(
                              transaction.id,
                              sug,
                              parsedAmt,
                              sug.type === 'SALES_INVOICE' ? selectedInstNo : undefined
                            )
                          }
                          className="opc-link"
                        >
                          Xác nhận đối chiếu
                        </button>
                        <button
                          type="button"
                          disabled={!transaction}
                          onClick={() => transaction && onReject(transaction.id, sug)}
                          className="opc-link opc-link--danger"
                        >
                          Từ chối
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-200 flex items-center justify-between gap-2">
          <div>
            {transaction && txInfo && !txInfo.isMoneyIn && !isDuplicate && suggestions.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenCompensatingEntry(transaction);
                }}
                className="opc-link opc-link--muted"
              >
                + Tạo phiếu Chi bù
              </button>
            )}
          </div>
          <button type="button" onClick={onClose} className="opc-link opc-link--muted">
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};

interface BankTransactionDetailModalProps {
  isOpen: boolean;
  isLoading: boolean;
  transaction: BankTransactionItem | null;
  onClose: () => void;
  onRollbackReconciliation: (id: number, isRejected?: boolean) => void;
  formatVND: (num: number) => string;
}

export const BankTransactionDetailModal: React.FC<BankTransactionDetailModalProps> = ({
  isOpen,
  isLoading,
  transaction,
  onClose,
  onRollbackReconciliation,
  formatVND,
}) => {
  if (!isOpen) return null;

  const info = transaction ? getBankTransactionAmountSummary(transaction) : null;
  const recs = transaction?.reconciliations || [];
  const recStatus = transaction?.reconciliationStatus;
  const statusLabel =
    recStatus === 'RECONCILED'
      ? 'Đã đối chiếu'
      : recStatus === 'PARTIALLY_RECONCILED'
        ? 'Đối chiếu 1 phần'
        : 'Chờ đối chiếu';

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[640px] max-h-[90vh] bg-white border border-slate-300 rounded-md shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base font-bold text-slate-900">Chi tiết giao dịch sao kê</h3>
              {transaction && (
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold border ${
                    recStatus === 'RECONCILED'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : recStatus === 'PARTIALLY_RECONCILED'
                        ? 'bg-sky-50 text-sky-700 border-sky-200'
                        : 'bg-amber-50 text-amber-700 border-amber-200'
                  }`}
                >
                  {statusLabel}
                </span>
              )}
              {transaction?.duplicateStatus === 'DUPLICATE' && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                  <AlertTriangle className="w-3 h-3" />
                  Trùng lặp
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 p-1 rounded cursor-pointer"
            aria-label="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {isLoading && !transaction ? (
            <div className="py-10 text-center text-xs text-slate-500">
              <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-[#197a42]" />
              Đang tải chi tiết giao dịch...
            </div>
          ) : !transaction || !info ? (
            <p className="py-8 text-center text-xs text-slate-400">
              Không tìm thấy thông tin giao dịch.
            </p>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 bg-slate-50 border border-slate-200 rounded-md text-xs">
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-500">Số tiền</div>
                  <div
                    className={`mt-0.5 text-sm font-bold tabular-nums ${
                      info.isMoneyIn ? 'text-emerald-600' : 'text-rose-600'
                    }`}
                  >
                    {info.isMoneyIn ? `+${formatVND(info.amount)}` : `-${formatVND(info.amount)}`}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-500">
                    Số dư sau giao dịch
                  </div>
                  <div className="mt-0.5 font-semibold text-slate-900 tabular-nums">
                    {transaction.balanceAfter != null
                      ? formatVND(Number(transaction.balanceAfter))
                      : '—'}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-500">
                    Ngày giao dịch
                  </div>
                  <div className="mt-0.5 font-semibold text-slate-900">
                    {formatVnDate(transaction.transactionDate)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-500">Mã tham chiếu</div>
                  <div className="mt-0.5 font-mono font-semibold text-slate-800 break-all">
                    {transaction.referenceCode ||
                      transaction.externalTransactionId ||
                      transaction.referenceNumber ||
                      `SK-${transaction.id}`}
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <div className="text-[10px] font-bold uppercase text-slate-500">Nội dung</div>
                  <div className="mt-0.5 font-medium text-slate-800 break-words">
                    {transaction.description || '—'}
                  </div>
                </div>
                {transaction.statement && (
                  <div className="sm:col-span-2">
                    <div className="text-[10px] font-bold uppercase text-slate-500">
                      Tệp sao kê / Tài khoản
                    </div>
                    <div className="mt-0.5 font-medium text-slate-800">
                      {[
                        transaction.statement.fileName,
                        transaction.statement.bankAccount
                          ? `${transaction.statement.bankAccount.bankName} · ${transaction.statement.bankAccount.accountNumber}`
                          : '',
                      ]
                        .filter(Boolean)
                        .join(' — ') || '—'}
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-800">
                  Các lần đối chiếu ({recs.length})
                </div>
                {recs.length === 0 ? (
                  <div className="p-4 border border-dashed border-slate-200 rounded-md bg-slate-50/70 text-center text-xs text-slate-500">
                    Giao dịch này chưa có bản ghi đối chiếu nào.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {recs.map((rec) => {
                      const status = rec.matchStatus || rec.status;
                      const isConfirmed = status === 'CONFIRMED';
                      return (
                        <div
                          key={rec.id}
                          className="p-3 rounded-md border border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-semibold text-slate-900">
                                {getReconciliationTargetLabel(rec)}
                              </span>
                              {rec.installment && rec.installment > 0 && (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold border bg-sky-50 text-sky-700 border-sky-200">
                                  Đợt {rec.installment}
                                </span>
                              )}
                              <span
                                className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold border ${
                                  isConfirmed
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-rose-50 text-rose-700 border-rose-200'
                                }`}
                              >
                                {isConfirmed ? 'Đã xác nhận' : 'Đã từ chối'}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              {isConfirmed ? `${formatVND(Number(rec.matchedAmount) || 0)} · ` : ''}
                              {rec.notes || '—'}
                            </div>
                          </div>
                          {(isConfirmed || status === 'REJECTED') && (
                            <button
                              type="button"
                              onClick={() => onRollbackReconciliation(rec.id, !isConfirmed)}
                              className="opc-link opc-link--danger"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>{isConfirmed ? 'Hủy đối chiếu' : 'Hoàn tác từ chối'}</span>
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-200 flex justify-end">
          <button type="button" onClick={onClose} className="opc-link opc-link--muted">
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};

interface BankStatementDetailModalProps {
  isOpen: boolean;
  isLoading: boolean;
  statement: BankStatementItem | null;
  bankAccounts: BankAccountItem[];
  onClose: () => void;
}

export const BankStatementDetailModal: React.FC<BankStatementDetailModalProps> = ({
  isOpen,
  isLoading,
  statement,
  bankAccounts,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[540px] max-h-[90vh] bg-white border border-slate-300 rounded-md shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <FileSpreadsheet className="w-5 h-5 text-[#197a42] shrink-0" />
            <h3 className="text-base font-bold text-slate-900 truncate">Chi tiết đợt sao kê</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 p-1 rounded cursor-pointer"
            aria-label="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 py-4">
          {isLoading && !statement ? (
            <div className="py-10 text-center text-xs text-slate-500">
              <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-[#197a42]" />
              Đang tải chi tiết đợt sao kê...
            </div>
          ) : !statement ? (
            <p className="py-8 text-center text-xs text-slate-400">
              Không tìm thấy thông tin đợt sao kê.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 bg-slate-50 border border-slate-200 rounded-md text-xs">
              <div className="sm:col-span-2">
                <div className="text-[10px] font-bold uppercase text-slate-500">Tên tệp</div>
                <div className="mt-0.5 font-semibold text-slate-900 break-all">
                  {statement.fileName}
                </div>
              </div>
              <div className="sm:col-span-2">
                <div className="text-[10px] font-bold uppercase text-slate-500">
                  Tài khoản ngân hàng
                </div>
                <div className="mt-0.5 font-semibold text-slate-900">
                  {resolveStatementAccountLabel(statement, bankAccounts)}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-500">Kỳ sao kê</div>
                <div className="mt-0.5 font-semibold text-slate-900">
                  {statement.periodStart || statement.periodEnd
                    ? `${statement.periodStart ? formatVnDate(statement.periodStart) : '—'} → ${
                        statement.periodEnd ? formatVnDate(statement.periodEnd) : '—'
                      }`
                    : '—'}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-500">Số giao dịch</div>
                <div className="mt-0.5 font-bold text-slate-900 tabular-nums">
                  {statement._count?.transactions ?? statement.totalTransactions ?? 0} giao dịch
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-500">Trạng thái</div>
                <div className="mt-0.5 font-semibold text-emerald-700">
                  {statement.importStatus || statement.status || '—'}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-500">Người tải lên</div>
                <div className="mt-0.5 font-semibold text-slate-900">
                  {statement.importer?.fullName || statement.importer?.username || '—'}
                </div>
              </div>
              <div className="sm:col-span-2">
                <div className="text-[10px] font-bold uppercase text-slate-500">Thời gian nạp</div>
                <div className="mt-0.5 font-medium text-slate-800">
                  {statement.importedAt || statement.uploadedAt
                    ? formatVnDateTime(statement.importedAt || statement.uploadedAt)
                    : '—'}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-200 flex justify-end">
          <button type="button" onClick={onClose} className="opc-link opc-link--muted">
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};

interface ReconciliationHistoryModalProps {
  isOpen: boolean;
  isLoading: boolean;
  items: ReconciliationItem[];
  bankStatements: BankStatementItem[];
  statementFilter: string;
  statusFilter: 'ALL' | 'CONFIRMED' | 'REJECTED';
  page: number;
  totalItems: number;
  totalPages: number;
  onChangeStatementFilter: (statementId: string) => void;
  onChangeStatusFilter: (status: 'ALL' | 'CONFIRMED' | 'REJECTED') => void;
  onChangePage: (page: number) => void;
  onRollbackReconciliation: (id: number, isRejected?: boolean) => void;
  onClose: () => void;
  formatVND: (num: number) => string;
}

export const ReconciliationHistoryModal: React.FC<ReconciliationHistoryModalProps> = ({
  isOpen,
  isLoading,
  items,
  bankStatements,
  statementFilter,
  statusFilter,
  page,
  totalItems,
  totalPages,
  onChangeStatementFilter,
  onChangeStatusFilter,
  onChangePage,
  onRollbackReconciliation,
  onClose,
  formatVND,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[760px] max-h-[90vh] bg-white border border-slate-300 rounded-md shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-base font-bold text-slate-900">Lịch sử đối chiếu</h3>
            <button
              type="button"
              onClick={onClose}
              className="text-slate-400 hover:text-slate-700 p-1 rounded cursor-pointer"
              aria-label="Đóng"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="inline-flex flex-wrap items-center gap-1.5">
              {(
                [
                  { key: 'ALL', label: 'Tất cả' },
                  { key: 'CONFIRMED', label: 'Đã xác nhận' },
                  { key: 'REJECTED', label: 'Đã từ chối' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => onChangeStatusFilter(opt.key)}
                  className={`cashflow-filter-pill ${
                    statusFilter === opt.key ? 'cashflow-filter-pill--active' : ''
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {bankStatements.length > 0 && (
              <select
                value={statementFilter}
                onChange={(e) => onChangeStatementFilter(e.target.value)}
                className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md outline-none focus:border-[#197a42] max-w-full sm:max-w-[260px]"
                aria-label="Lọc lịch sử theo file sao kê"
              >
                <option value="ALL">Tất cả file sao kê</option>
                {bankStatements.map((stmt) => (
                  <option key={stmt.id} value={String(stmt.id)}>
                    {stmt.fileName}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {isLoading ? (
            <div className="py-10 text-center text-xs text-slate-500">
              <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-[#197a42]" />
              Đang tải lịch sử đối chiếu...
            </div>
          ) : items.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              Chưa có lịch sử đối chiếu phù hợp bộ lọc.
            </div>
          ) : (
            <div className="space-y-2">
              {items.map((rec) => {
                const status = rec.matchStatus || rec.status;
                const isConfirmed = status === 'CONFIRMED';
                return (
                  <div
                    key={rec.id}
                    className="p-3 rounded-md border border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-slate-900">
                          GD #{rec.transactionId} → {getReconciliationTargetLabel(rec)}
                        </span>
                        {rec.installment && rec.installment > 0 && (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold border bg-sky-50 text-sky-700 border-sky-200">
                            Đợt {rec.installment}
                          </span>
                        )}
                        <span
                          className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold border ${
                            isConfirmed
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-rose-50 text-rose-700 border-rose-200'
                          }`}
                        >
                          {isConfirmed ? 'Đã xác nhận' : 'Đã từ chối'}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 break-words">
                        {rec.transaction?.statement?.fileName
                          ? `${rec.transaction.statement.fileName} · `
                          : ''}
                        {isConfirmed ? `${formatVND(Number(rec.matchedAmount) || 0)} · ` : ''}
                        {rec.confirmedAt ? `${formatVnDateTime(rec.confirmedAt)} · ` : ''}
                        {rec.notes || '—'}
                      </div>
                    </div>
                    {(isConfirmed || status === 'REJECTED') && (
                      <button
                        type="button"
                        onClick={() => onRollbackReconciliation(rec.id, !isConfirmed)}
                        className="opc-link opc-link--danger"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>{isConfirmed ? 'Hủy đối chiếu' : 'Hoàn tác từ chối'}</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-600">
          <span>
            Trang <strong>{page}</strong> / <strong>{Math.max(1, totalPages)}</strong> • Tổng{' '}
            <strong>{totalItems}</strong> bản ghi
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
      </div>
    </div>
  );
};
