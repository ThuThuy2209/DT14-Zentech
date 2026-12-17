// src/screens/finance/ReconcileSection.tsx
import React from 'react';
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
import type { AutoMatchItem, ReconciliationItem } from '../../services/financeService';
import { COLORS } from '../../theme/colors';
import { FONT_SIZE, RADIUS, SPACING } from '../../theme/tokens';
import { formatVnDate, formatVnDateTime } from '../../utils/dateVn';
import { formatVND } from '../../utils/format';

interface ReconcileSectionProps {
  autoMatches: AutoMatchItem[];
  history: ReconciliationItem[];
  isLoading: boolean;
  processingTxId: number | null;
  rollingBackId: number | null;
  onScanAutoMatch: () => void;
  onConfirmMatch: (item: AutoMatchItem) => void;
  onRejectMatch: (item: AutoMatchItem) => void;
  onRollback: (reconciliationId: number) => void;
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
  if (rec.salesInvoice) return `HĐ bán ${rec.salesInvoice.invoiceNumber}`;
  if (rec.purchaseInvoice) {
    return `HĐ mua ${rec.purchaseInvoice.invoiceNumber} (${rec.purchaseInvoice.supplierName || ''})`;
  }
  if (rec.expense) {
    return `${rec.expense.category}: ${rec.expense.description || ''}`;
  }
  return `Giao dịch #${rec.transactionId}`;
};

export const ReconcileSection: React.FC<ReconcileSectionProps> = ({
  autoMatches,
  history,
  isLoading,
  processingTxId,
  rollingBackId,
  onScanAutoMatch,
  onConfirmMatch,
  onRejectMatch,
  onRollback,
}) => {
  if (isLoading) {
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
      <AppButton
        title="Quét tự động đối chiếu sao kê"
        onPress={onScanAutoMatch}
        fullWidth
        leftIcon={<Ionicons name="sparkles-outline" size={17} color={COLORS.textInverse} />}
      />

      <Text style={styles.sectionTitle}>Đề xuất khớp tự động ({autoMatches.length})</Text>
      {autoMatches.length === 0 ? (
        <EmptyState
          icon="checkmark-done-outline"
          title="Chưa có đề xuất đối chiếu mới"
          description="Tải sao kê ngân hàng ở tab Tài khoản NH rồi quét tự động để khớp hóa đơn."
        />
      ) : (
        autoMatches.map((item) => {
          const tx = item.transaction;
          const best = item.bestMatch;
          const credit = Number(tx.creditAmount || 0);
          const debit = Number(tx.debitAmount || 0);
          const isIn = credit > 0 || tx.type === 'CREDIT';
          const txAmt = Math.max(credit, debit, Math.abs(Number(tx.amount) || 0));
          const isBusy = processingTxId === tx.id;

          return (
            <AppCard key={tx.id} style={styles.card}>
              <View style={styles.rowBetween}>
                <StatusBadge
                  label={`${MATCH_TARGET_LABELS[best.type] || best.type} • ${best.confidence}`}
                  tone={getConfidenceTone(best.confidence)}
                />
                <Text style={styles.dateText}>{formatVnDate(tx.transactionDate)}</Text>
              </View>

              <Text style={styles.txDesc} numberOfLines={2}>
                {tx.description}
              </Text>
              <Text style={[styles.txAmt, { color: isIn ? COLORS.success : COLORS.danger }]}>
                {isIn ? '+' : '-'}
                {formatVND(txAmt)}
              </Text>

              <View style={styles.matchBox}>
                <Text style={styles.matchTitle}>{getTargetTitle(best)}</Text>
                <Text style={styles.matchAmt}>
                  Đề xuất gạch nợ: {formatVND(best.suggestedAmount)}
                </Text>
                {best.reasons.slice(0, 2).map((r, idx) => (
                  <Text key={idx} style={styles.reasonText}>
                    • {r}
                  </Text>
                ))}
              </View>

              <View style={styles.actionsRow}>
                <TouchableOpacity
                  disabled={isBusy}
                  onPress={() => onRejectMatch(item)}
                  style={[styles.btn, styles.btnDanger]}
                >
                  <Ionicons name="close-outline" size={14} color={COLORS.danger} />
                  <Text style={styles.btnDangerText}>Bỏ qua</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  disabled={isBusy}
                  onPress={() => onConfirmMatch(item)}
                  style={[styles.btn, styles.btnPrimary]}
                >
                  <Ionicons name="checkmark-outline" size={14} color={COLORS.textInverse} />
                  <Text style={styles.btnPrimaryText}>
                    {isBusy ? 'Đang lưu...' : 'Khớp & Gạch nợ'}
                  </Text>
                </TouchableOpacity>
              </View>
            </AppCard>
          );
        })
      )}

      <Text style={styles.sectionTitle}>Lịch sử đối chiếu ({history.length})</Text>
      {history.length === 0 ? (
        <EmptyState icon="swap-horizontal-outline" title="Chưa có lịch sử đối chiếu" />
      ) : (
        history.map((rec) => {
          const isConfirmed = rec.matchStatus === 'CONFIRMED';
          return (
            <AppCard key={rec.id} style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.matchTitle} numberOfLines={2}>
                  {getHistoryTargetLabel(rec)}
                </Text>
                <StatusBadge
                  label={isConfirmed ? 'Đã khớp' : rec.matchStatus === 'REJECTED' ? 'Từ chối' : rec.matchStatus}
                  tone={isConfirmed ? 'success' : 'danger'}
                />
              </View>
              <View style={styles.rowBetween}>
                <Text style={styles.dateText}>
                  {formatVnDateTime(rec.confirmedAt || rec.transaction?.transactionDate)}
                </Text>
                <Text style={styles.histAmt}>{formatVND(rec.matchedAmount)}</Text>
              </View>
              {isConfirmed && (
                <TouchableOpacity
                  disabled={rollingBackId === rec.id}
                  onPress={() => onRollback(rec.id)}
                  style={[styles.btn, styles.btnWarn, { marginTop: 4 }]}
                >
                  <Ionicons name="arrow-undo-outline" size={14} color={COLORS.warning} />
                  <Text style={styles.btnWarnText}>
                    {rollingBackId === rec.id ? 'Đang hoàn tác...' : 'Hoàn tác đối chiếu'}
                  </Text>
                </TouchableOpacity>
              )}
            </AppCard>
          );
        })
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { gap: SPACING.md },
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
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  dateText: { fontSize: FONT_SIZE.xs, color: COLORS.textMuted },
  txDesc: { fontSize: FONT_SIZE.sm, fontWeight: '700', color: COLORS.textPrimary },
  txAmt: { fontSize: FONT_SIZE.md, fontWeight: '800' },
  matchBox: {
    padding: SPACING.sm,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    gap: 3,
  },
  matchTitle: { flex: 1, fontSize: FONT_SIZE.xs, fontWeight: '800', color: COLORS.textPrimary },
  matchAmt: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.primary },
  reasonText: { fontSize: 11, color: COLORS.textSecondary },
  histAmt: { fontSize: FONT_SIZE.sm, fontWeight: '800', color: COLORS.primary },
  actionsRow: { flexDirection: 'row', gap: 8, marginTop: 2 },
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
  btnWarn: { backgroundColor: COLORS.warningBg, borderColor: COLORS.warningBorder },
  btnPrimaryText: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textInverse },
  btnDangerText: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.danger },
  btnWarnText: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.warning },
});
