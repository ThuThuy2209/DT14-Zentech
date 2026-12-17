import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppCard, SkeletonBox, StatusBadge } from '../common';
import type { WeeklyFinancialSummaryResult } from '../../services/reportService';
import { COLORS } from '../../theme/colors';
import { FONT_SIZE, RADIUS, SPACING } from '../../theme/tokens';
import { formatCompactVND } from '../../utils/format';

interface WeeklyAiSummaryCardProps {
  summary: WeeklyFinancialSummaryResult | null;
  isLoading: boolean;
  onRefresh: () => void;
}

export const WeeklyAiSummaryCard: React.FC<WeeklyAiSummaryCardProps> = ({
  summary,
  isLoading,
  onRefresh,
}) => {
  return (
    <AppCard style={styles.card}>
      <View style={styles.header}>
        <View style={styles.titleWrap}>
          <View style={styles.iconBox}>
            <Ionicons name="sparkles" size={16} color={COLORS.textInverse} />
          </View>
          <View style={styles.titleTexts}>
            <Text style={styles.title}>Giám đốc Tài chính AI</Text>
            <Text style={styles.sub} numberOfLines={1}>
              {summary?.period ? `Kỳ: ${summary.period}` : 'Tóm tắt dòng tiền & rủi ro tuần'}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          activeOpacity={0.8}
          disabled={isLoading}
          onPress={onRefresh}
          style={[styles.refreshBtn, isLoading && { opacity: 0.6 }]}
        >
          <Ionicons name="refresh" size={14} color={COLORS.primary} />
          <Text style={styles.refreshText}>{isLoading ? 'Đang tạo...' : 'Phân tích'}</Text>
        </TouchableOpacity>
      </View>

      {isLoading && !summary ? (
        <View style={styles.skeletonWrap}>
          <SkeletonBox width="100%" height={56} />
          <SkeletonBox width="85%" height={14} />
          <SkeletonBox width="70%" height={14} />
        </View>
      ) : !summary ? (
        <Text style={styles.emptyText}>
          Chạm “Phân tích” để tạo bản tin nhận định tài chính AI trong tuần.
        </Text>
      ) : (
        <View style={styles.body}>
          <View style={styles.badgeRow}>
            <StatusBadge
              label={summary.source === 'AI_SERVICE' ? 'AI Gemini' : 'Tổng hợp dự phòng'}
              tone={summary.source === 'AI_SERVICE' ? 'success' : 'warning'}
            />
            <Text style={styles.marginText}>
              Biên LN: {summary.keyMetrics.profitMargin}
            </Text>
          </View>

          <Text style={styles.execText}>{summary.executiveSummary}</Text>

          <View style={styles.miniMetrics}>
            <View style={styles.miniBox}>
              <Text style={styles.miniLabel}>Dòng tiền ròng</Text>
              <Text
                style={[
                  styles.miniVal,
                  {
                    color:
                      summary.keyMetrics.netCashflow >= 0 ? COLORS.success : COLORS.danger,
                  },
                ]}
              >
                {formatCompactVND(summary.keyMetrics.netCashflow)}
              </Text>
            </View>
            <View style={styles.miniBox}>
              <Text style={styles.miniLabel}>Nợ quá hạn</Text>
              <Text style={[styles.miniVal, { color: COLORS.danger }]}>
                {summary.keyMetrics.overdueCount} khoản (
                {formatCompactVND(summary.keyMetrics.overdueTotalAmount)})
              </Text>
            </View>
          </View>

          {summary.risksAndAlerts.length > 0 && (
            <View style={styles.riskBox}>
              <View style={styles.sectionHead}>
                <Ionicons name="warning-outline" size={14} color={COLORS.danger} />
                <Text style={[styles.sectionTitle, { color: COLORS.danger }]}>
                  Rủi ro &amp; Cảnh báo
                </Text>
              </View>
              {summary.risksAndAlerts.map((item, idx) => (
                <Text key={idx} style={styles.bulletText}>
                  • {item}
                </Text>
              ))}
            </View>
          )}

          {summary.actionRecommendations.length > 0 && (
            <View style={styles.actionBox}>
              <View style={styles.sectionHead}>
                <Ionicons name="checkmark-circle-outline" size={14} color={COLORS.primary} />
                <Text style={[styles.sectionTitle, { color: COLORS.primary }]}>
                  Đề xuất hành động
                </Text>
              </View>
              {summary.actionRecommendations.map((item, idx) => (
                <Text key={idx} style={styles.bulletText}>
                  • {item}
                </Text>
              ))}
            </View>
          )}

          <Text style={styles.disclaimer}>{summary.disclaimer}</Text>
        </View>
      )}
    </AppCard>
  );
};

const styles = StyleSheet.create({
  card: {
    borderColor: COLORS.primaryBorder,
    gap: SPACING.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  titleWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconBox: {
    width: 32,
    height: 32,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  titleTexts: { flex: 1, flexShrink: 1 },
  title: { fontSize: FONT_SIZE.md, fontWeight: '800', color: COLORS.textPrimary },
  sub: { fontSize: FONT_SIZE.xs, color: COLORS.textMuted, marginTop: 1 },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  refreshText: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.primary },
  skeletonWrap: { gap: 8 },
  emptyText: { fontSize: FONT_SIZE.xs, color: COLORS.textSecondary },
  body: { gap: SPACING.sm },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  marginText: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textSecondary },
  execText: {
    fontSize: FONT_SIZE.xs,
    lineHeight: 19,
    color: COLORS.textPrimary,
    backgroundColor: COLORS.surfaceMuted,
    padding: SPACING.sm,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  miniMetrics: { flexDirection: 'row', gap: 8 },
  miniBox: {
    flex: 1,
    padding: SPACING.sm,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  miniLabel: { fontSize: 10.5, color: COLORS.textMuted, fontWeight: '600' },
  miniVal: { fontSize: FONT_SIZE.xs, fontWeight: '800', marginTop: 2 },
  riskBox: {
    padding: SPACING.sm,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.dangerBg,
    borderWidth: 1,
    borderColor: COLORS.dangerBorder,
    gap: 4,
  },
  actionBox: {
    padding: SPACING.sm,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    gap: 4,
  },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  sectionTitle: { fontSize: FONT_SIZE.xs, fontWeight: '800' },
  bulletText: { fontSize: FONT_SIZE.xs, color: COLORS.textPrimary, lineHeight: 17 },
  disclaimer: {
    fontSize: 10.5,
    color: COLORS.textMuted,
    fontStyle: 'italic',
    lineHeight: 14,
  },
});
