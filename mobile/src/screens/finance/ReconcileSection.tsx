// src/screens/finance/ReconcileSection.tsx
import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  AppButton,
  AppCard,
  EmptyState,
  SkeletonBox,
  StatusBadge,
  type BadgeTone,
} from '../../components/common';
import type {
  AutoMatchItem,
  BankStatementItem,
  BankTransactionItem,
  ReconciliationItem,
} from '../../services/financeService';
import { COLORS } from '../../theme/colors';
import { FONT_SIZE, RADIUS, SPACING } from '../../theme/tokens';
import { formatVnDate, formatVnDateTime } from '../../utils/dateVn';
import { formatVND } from '../../utils/format';

interface ReconcileSectionProps {
  transactions: BankTransactionItem[];
  statements: BankStatementItem[];
  autoMatches: AutoMatchItem[];
  history: ReconciliationItem[];
  linkedBankTxLabels: Record<string, string>;
  isLoading: boolean;
  isAutoMatching: boolean;
  processingTxId: number | null;
  rollingBackId: number | null;
  onScanAutoMatch: () => void;
  onConfirmMatch: (
    item: AutoMatchItem,
    selectedInstallment?: number,
    overrideAmount?: number
  ) => void;
  onRejectMatch: (item: AutoMatchItem) => void;
  onRollback: (reconciliationId: number) => void;
  onOpenCompensatingExpense: (tx: BankTransactionItem) => void;
  onGoToDebt: () => void;
  onDeleteStatement: (stmt: BankStatementItem) => void;
  onOpenUploadStmt: () => void;
}

const MATCH_TARGET_LABELS: Record<string, string> = {
  SALES_INVOICE: 'HĐ bán ra',
  PURCHASE_INVOICE: 'HĐ mua vào',
  EXPENSE: 'Khoản chi',
};

const getConfidenceTone = (conf: string): BadgeTone => {
  if (conf === 'HIGH') return 'success';
  if (conf === 'MEDIUM') return 'warning';
  return 'neutral';
};

const getTargetTitle = (match: AutoMatchItem['bestMatch']): string => {
  const doc = match.document;
  if (match.type === 'SALES_INVOICE') {
    return `${doc.invoiceNumber || `#${doc.id}`} • ${doc.customer?.customerName || 'Khách hàng'}`;
  }
  if (match.type === 'PURCHASE_INVOICE') {
    return `${doc.invoiceNumber || `#${doc.id}`} • ${doc.supplierName || 'Nhà cung cấp'}`;
  }
  return `${doc.category || 'Chi phí'} • ${doc.description || `#${doc.id}`}`;
};

const getHistoryTargetLabel = (rec: ReconciliationItem): string => {
  const instSuffix = rec.installment ? ` · Đợt ${rec.installment}` : '';
  if (rec.salesInvoice?.invoiceNumber) {
    return `HĐ ${rec.salesInvoice.invoiceNumber}${instSuffix}`;
  }
  if (rec.purchaseInvoice?.invoiceNumber) {
    return `HĐ mua ${rec.purchaseInvoice.invoiceNumber}`;
  }
  if (rec.expense?.id) return `Chi phí ${rec.expense.id}`;
  return `Đối chiếu ${rec.id}`;
};

function getTxAmounts(tx: BankTransactionItem): { isMoneyIn: boolean; amount: number } {
  const credit = Number(tx.creditAmount ?? 0);
  const debit = Number(tx.debitAmount ?? 0);
  if (credit > 0 || debit > 0) {
    return credit >= debit
      ? { isMoneyIn: true, amount: credit }
      : { isMoneyIn: false, amount: debit };
  }
  const fallback = Math.abs(Number(tx.amount ?? 0));
  return {
    isMoneyIn: String(tx.type || '').toUpperCase() === 'CREDIT',
    amount: fallback,
  };
}

export const ReconcileSection: React.FC<ReconcileSectionProps> = ({
  transactions,
  statements,
  autoMatches,
  history,
  linkedBankTxLabels,
  isLoading,
  isAutoMatching,
  processingTxId,
  rollingBackId,
  onScanAutoMatch,
  onConfirmMatch,
  onRejectMatch,
  onRollback,
  onOpenCompensatingExpense,
  onGoToDebt,
  onDeleteStatement,
  onOpenUploadStmt,
}) => {
  const [selectedInstByTx, setSelectedInstByTx] = useState<Record<number, number>>({});

  const findConfirmedRec = (tx: BankTransactionItem): ReconciliationItem | undefined => {
    const inline = (tx.reconciliations || []).find((r) => r.matchStatus === 'CONFIRMED');
    if (inline) return inline;
    return history.find((r) => r.transactionId === tx.id && r.matchStatus === 'CONFIRMED');
  };

  const findMatch = (txId: number): AutoMatchItem | undefined =>
    autoMatches.find((m) => m.transaction?.id === txId);

  if (isLoading && transactions.length === 0) {
    return (
      <View style={styles.wrap}>
        <AppCard>
          <SkeletonBox height={72} />
        </AppCard>
        <AppCard>
          <SkeletonBox height={72} />
        </AppCard>
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      <AppCard style={styles.headerCard}>
        <View style={styles.headerRow}>
          <View style={styles.headerTextWrap}>
            <Text style={styles.cardTitle}>Dữ liệu Sao kê Ngân hàng</Text>
            <Text style={styles.cardSub}>
              Khớp lệnh với Sổ Thu–Chi hoặc tạo bù giao dịch chi bị sót
            </Text>
          </View>
        </View>
        <AppButton
          title={isAutoMatching ? 'Đang đối chiếu...' : 'Khớp tự động'}
          isLoading={isAutoMatching}
          onPress={onScanAutoMatch}
          fullWidth
          leftIcon={<Ionicons name="sparkles-outline" size={16} color={COLORS.textInverse} />}
        />
      </AppCard>

      {transactions.length === 0 ? (
        <EmptyState
          icon="document-text-outline"
          title="Chưa có giao dịch sao kê nào"
          description="Nạp file sao kê Excel/CSV để đối chiếu tự động hoặc lập phiếu chi bù."
          actionLabel="Nạp file sao kê"
          onAction={onOpenUploadStmt}
        />
      ) : (
        transactions.map((tx) => {
          const { isMoneyIn, amount } = getTxAmounts(tx);
          const refCode = tx.referenceCode || tx.referenceNumber || `SK-${tx.id}`;
          const bankName = tx.statement?.bankAccount?.bankName;
          const confirmedRec = findConfirmedRec(tx);
          const matchItem = findMatch(tx.id);
          const localCompLabel = linkedBankTxLabels[String(tx.id)];
          const isBusy = processingTxId === tx.id;

          return (
            <AppCard key={tx.id} style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.txDesc} numberOfLines={2}>
                  {tx.description || `Giao dịch ngân hàng #${tx.id}`}
                </Text>
                <Text style={[styles.txAmt, { color: isMoneyIn ? COLORS.success : COLORS.danger }]}>
                  {isMoneyIn ? '+' : '-'}
                  {formatVND(amount)}
                </Text>
              </View>

              <Text style={styles.dateText}>
                {formatVnDate(tx.transactionDate)} • Mã: {refCode}
                {bankName ? ` • ${bankName}` : ''}
              </Text>

              {!confirmedRec && matchItem && (() => {
                const instList =
                  matchItem.bestMatch.type === 'SALES_INVOICE' &&
                  Array.isArray(matchItem.bestMatch.document.installments)
                    ? matchItem.bestMatch.document.installments
                    : [];
                const defaultInst =
                  matchItem.bestMatch.document.suggestedInstallment ??
                  instList.find((i) => i.status !== 'PAID' && i.remainingAmount > 0.01)
                    ?.installment;
                const activeInstNo = selectedInstByTx[tx.id] ?? defaultInst ?? undefined;
                const activeInstObj = instList.find((i) => i.installment === activeInstNo);
                const confirmAmt = activeInstObj
                  ? Math.min(Number(activeInstObj.remainingAmount) || amount, amount)
                  : matchItem.bestMatch.suggestedAmount;

                return (
                  <View style={styles.matchBox}>
                    <View style={styles.rowBetween}>
                      <StatusBadge
                        label={`${MATCH_TARGET_LABELS[matchItem.bestMatch.type] || matchItem.bestMatch.type} • ${matchItem.bestMatch.confidence}`}
                        tone={getConfidenceTone(matchItem.bestMatch.confidence)}
                      />
                      {activeInstNo != null && (
                        <StatusBadge label={`Đợt ${activeInstNo}`} tone="primary" />
                      )}
                    </View>
                    <Text style={styles.matchTitle}>{getTargetTitle(matchItem.bestMatch)}</Text>
                    <Text style={styles.matchAmt}>
                      Đề xuất gạch nợ: {formatVND(confirmAmt)}
                    </Text>
                    {instList.length > 0 && (
                      <View style={styles.instPickWrap}>
                        <Text style={styles.instPickLabel}>Chọn đợt thanh toán:</Text>
                        <View style={styles.instPickRow}>
                          {instList.map((inst) => {
                            const isPaid = inst.status === 'PAID' || inst.remainingAmount <= 0.01;
                            const isSelected = activeInstNo === inst.installment;
                            const isOverdue = Boolean(inst.isOverdue) && !isPaid;
                            return (
                              <TouchableOpacity
                                key={inst.installment}
                                disabled={isPaid}
                                activeOpacity={0.8}
                                onPress={() =>
                                  setSelectedInstByTx((prev) => ({
                                    ...prev,
                                    [tx.id]: inst.installment,
                                  }))
                                }
                                style={[
                                  styles.instChip,
                                  isPaid && styles.instChipPaid,
                                  isSelected && styles.instChipSelected,
                                  !isPaid && !isSelected && isOverdue && styles.instChipOverdue,
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.instChipText,
                                    isSelected && styles.instChipTextSelected,
                                    !isPaid && !isSelected && isOverdue && { color: COLORS.danger },
                                  ]}
                                >
                                  Đợt {inst.installment} ({inst.percentage}%)
                                  {isPaid
                                    ? ' ✓'
                                    : isOverdue
                                      ? ` · QH ${inst.overdueDays ?? 0}n`
                                      : ''}
                                </Text>
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                      </View>
                    )}
                    {matchItem.bestMatch.reasons.slice(0, 2).map((r, idx) => (
                      <Text key={idx} style={styles.reasonText}>
                        • {r}
                      </Text>
                    ))}
                    <View style={styles.actionsRow}>
                      <TouchableOpacity
                        disabled={isBusy}
                        onPress={() => onRejectMatch(matchItem)}
                        style={[styles.btn, styles.btnDanger]}
                      >
                        <Ionicons name="close-outline" size={14} color={COLORS.danger} />
                        <Text style={styles.btnDangerText}>Từ chối</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        disabled={isBusy}
                        onPress={() => onConfirmMatch(matchItem, activeInstNo, confirmAmt)}
                        style={[styles.btn, styles.btnPrimary]}
                      >
                        <Ionicons name="checkmark-outline" size={14} color={COLORS.textInverse} />
                        <Text style={styles.btnPrimaryText}>
                          {isBusy ? 'Đang lưu...' : 'Xác nhận khớp'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })()}

              <View style={styles.statusFootRow}>
                {confirmedRec ? (
                  <>
                    <Text style={styles.matchedText}>
                      Khớp với {getHistoryTargetLabel(confirmedRec)}
                    </Text>
                    <TouchableOpacity
                      disabled={rollingBackId === confirmedRec.id}
                      onPress={() => onRollback(confirmedRec.id)}
                      style={styles.rollbackLink}
                      hitSlop={8}
                    >
                      <Ionicons name="arrow-undo-outline" size={13} color={COLORS.danger} />
                      <Text style={styles.rollbackText}>
                        {rollingBackId === confirmedRec.id ? 'Đang hủy...' : 'Hủy khớp'}
                      </Text>
                    </TouchableOpacity>
                  </>
                ) : tx.reconciliationStatus === 'RECONCILED' ? (
                  <Text style={styles.matchedText}>Đã đối chiếu</Text>
                ) : localCompLabel ? (
                  <Text style={styles.matchedText}>Đã lập phiếu bù ({localCompLabel})</Text>
                ) : isMoneyIn ? (
                  <TouchableOpacity onPress={onGoToDebt} hitSlop={8}>
                    <Text style={styles.debtLinkText}>Đối chiếu ở Công nợ →</Text>
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity onPress={() => onOpenCompensatingExpense(tx)} hitSlop={8}>
                    <Text style={styles.compLinkText}>+ Tạo phiếu Chi bù</Text>
                  </TouchableOpacity>
                )}
              </View>
            </AppCard>
          );
        })
      )}

      {statements.length > 0 && (
        <View style={styles.stmtSection}>
          <Text style={styles.sectionTitle}>Tệp sao kê đã tải lên ({statements.length})</Text>
          {statements.map((st) => {
            const txCount = st._count?.transactions ?? st.totalTransactions ?? 0;
            const dateRaw = st.importedAt || st.uploadedAt;
            const accLabel = st.bankAccount
              ? `${st.bankAccount.bankName} • ${st.bankAccount.accountNumber}`
              : `TK #${st.accountId ?? st.bankAccountId ?? ''}`;
            return (
              <AppCard key={st.id} style={styles.stmtCard}>
                <View style={styles.rowBetween}>
                  <View style={styles.stmtInfo}>
                    <Ionicons name="document-outline" size={16} color={COLORS.primary} />
                    <Text style={styles.stmtName} numberOfLines={1}>
                      {st.fileName}
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => onDeleteStatement(st)} hitSlop={8}>
                    <Ionicons name="trash-outline" size={16} color={COLORS.danger} />
                  </TouchableOpacity>
                </View>
                <Text style={styles.dateText}>
                  {accLabel} • {txCount} GD
                  {dateRaw ? ` • ${formatVnDateTime(dateRaw)}` : ''}
                </Text>
              </AppCard>
            );
          })}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { gap: SPACING.md },
  headerCard: { padding: SPACING.md, gap: SPACING.sm },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerTextWrap: { flex: 1, gap: 2 },
  cardTitle: { fontSize: FONT_SIZE.md, fontWeight: '800', color: COLORS.textPrimary },
  cardSub: { fontSize: FONT_SIZE.xs, color: COLORS.textMuted },
  sectionTitle: {
    fontSize: FONT_SIZE.xs,
    fontWeight: '800',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginTop: 4,
  },
  card: { padding: SPACING.md, gap: 6 },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  dateText: { fontSize: FONT_SIZE.xs, color: COLORS.textMuted },
  txDesc: {
    flex: 1,
    flexShrink: 1,
    fontSize: FONT_SIZE.sm,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  txAmt: { flexShrink: 0, fontSize: FONT_SIZE.sm, fontWeight: '800' },
  matchBox: {
    padding: SPACING.sm,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    gap: 4,
    marginTop: 2,
  },
  matchTitle: { fontSize: FONT_SIZE.xs, fontWeight: '800', color: COLORS.textPrimary },
  matchAmt: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.primary },
  reasonText: { fontSize: 11, color: COLORS.textSecondary },
  actionsRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  btn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  btnPrimary: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  btnDanger: { backgroundColor: COLORS.dangerBg, borderColor: COLORS.dangerBorder },
  btnPrimaryText: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textInverse },
  instPickWrap: { gap: 4, marginTop: 2 },
  instPickLabel: { fontSize: 11, fontWeight: '700', color: COLORS.textSecondary },
  instPickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  instChip: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
  },
  instChipSelected: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primary,
  },
  instChipOverdue: {
    backgroundColor: COLORS.dangerBg,
    borderColor: COLORS.dangerBorder,
  },
  instChipPaid: {
    opacity: 0.5,
    backgroundColor: COLORS.surfaceMuted,
  },
  instChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  instChipTextSelected: {
    color: COLORS.primary,
  },
  btnDangerText: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.danger },
  statusFootRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  matchedText: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.success },
  rollbackLink: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  rollbackText: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.danger },
  compLinkText: { fontSize: FONT_SIZE.xs, fontWeight: '800', color: '#B45309' },
  debtLinkText: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.info },
  stmtSection: { gap: SPACING.sm, marginTop: 4 },
  stmtCard: { padding: SPACING.md, gap: 4 },
  stmtInfo: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  stmtName: { flex: 1, fontSize: FONT_SIZE.sm, fontWeight: '700', color: COLORS.textPrimary },
});
