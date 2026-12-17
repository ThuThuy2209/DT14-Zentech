// src/components/charts/MobileCharts.tsx
import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { COLORS } from '../../theme/colors';
import { FONT_SIZE, RADIUS, SPACING } from '../../theme/tokens';
import { formatCompactVND, formatVND } from '../../utils/format';
import { AppCard } from '../common/AppCard';

export interface BarChartDatum {
  label: string;
  value: number;
  color?: string;
  secondaryValue?: number;
  secondaryColor?: string;
}

export interface ChartMetricItem {
  label: string;
  value: string;
  tone?: 'green' | 'rose' | 'default';
}

interface VerticalBarChartCardProps {
  title: string;
  subtitle?: string;
  badgeLabel?: string;
  items: BarChartDatum[];
  seriesLegend?: {
    primaryLabel: string;
    primaryColor: string;
    secondaryLabel: string;
    secondaryColor: string;
  };
  valueType?: 'currency' | 'count';
  countUnit?: string;
  emptyMessage?: string;
  metrics?: ChartMetricItem[];
  footerLink?: { label: string; onPress: () => void };
}

const formatAxisTick = (val: number, valueType: 'currency' | 'count'): string => {
  if (valueType === 'count') return String(Math.round(val));
  if (val === 0) return '0';
  const sign = val < 0 ? '-' : '';
  const abs = Math.abs(val);
  if (abs >= 1_000_000_000) return `${sign}${(abs / 1_000_000_000).toFixed(1).replace(/\.0$/, '')}tỷ`;
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(1).replace(/\.0$/, '')}tr`;
  if (abs >= 1_000) return `${sign}${Math.round(abs / 1_000)}k`;
  return `${sign}${Math.round(abs)}`;
};

const formatFullValue = (
  val: number,
  valueType: 'currency' | 'count',
  countUnit = 'mục'
): string => {
  if (valueType === 'count') return `${Math.round(val)} ${countUnit}`;
  return formatVND(val);
};

export const VerticalBarChartCard: React.FC<VerticalBarChartCardProps> = ({
  title,
  subtitle,
  badgeLabel,
  items,
  seriesLegend,
  valueType = 'currency',
  countUnit = 'mục',
  emptyMessage = 'Chưa có số liệu để hiển thị biểu đồ.',
  metrics,
  footerLink,
}) => {
  const [canvasWidth, setCanvasWidth] = useState<number>(300);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  const hasData = items.some(
    (it) => (Number(it.value) || 0) !== 0 || (Number(it.secondaryValue) || 0) !== 0
  );

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = Math.floor(e.nativeEvent.layout.width);
    if (w > 120 && Math.abs(w - canvasWidth) > 2) {
      setCanvasWidth(w);
    }
  };

  const allValues = items.flatMap((it) =>
    seriesLegend ? [it.value || 0, it.secondaryValue || 0] : [it.value || 0]
  );
  const rawMax = Math.max(0, ...allValues);
  const rawMin = Math.min(0, ...allValues);
  const maxBound = rawMax === 0 && rawMin === 0 ? 1 : rawMax > 0 ? rawMax * 1.12 : 0;
  const minBound = rawMin < 0 ? rawMin * 1.15 : 0;
  const range = Math.max(1, maxBound - minBound);

  const svgHeight = 168;
  const padTop = 12;
  const padBottom = 10;
  const plotHeight = svgHeight - padTop - padBottom;
  const yAxisWidth = valueType === 'currency' ? 48 : 30;
  const plotWidth = Math.max(160, canvasWidth - yAxisWidth - 4);
  const groupWidth = items.length > 0 ? plotWidth / items.length : plotWidth;
  const zeroY = padTop + ((maxBound - 0) / range) * plotHeight;

  const gridSteps = [0, 0.33, 0.66, 1];
  const activeItem = selectedIdx !== null ? items[selectedIdx] : null;

  return (
    <AppCard style={styles.card}>
      <View style={styles.headRow}>
        <View style={styles.headTextWrap}>
          <Text style={styles.cardTitle}>{title}</Text>
          {Boolean(subtitle) && <Text style={styles.cardSub}>{subtitle}</Text>}
        </View>
        {Boolean(badgeLabel) && (
          <View style={styles.chip}>
            <Text style={styles.chipText} numberOfLines={1}>
              {badgeLabel}
            </Text>
          </View>
        )}
      </View>

      {seriesLegend && (
        <View style={styles.seriesLegendRow}>
          <View style={styles.seriesLegendItem}>
            <View style={[styles.dot, { backgroundColor: seriesLegend.primaryColor }]} />
            <Text style={styles.seriesLegendLabel}>{seriesLegend.primaryLabel}</Text>
          </View>
          <View style={styles.seriesLegendItem}>
            <View style={[styles.dot, { backgroundColor: seriesLegend.secondaryColor }]} />
            <Text style={styles.seriesLegendLabel}>{seriesLegend.secondaryLabel}</Text>
          </View>
        </View>
      )}

      {activeItem && hasData && (
        <View style={styles.inspectBar}>
          <Text style={styles.inspectTitle}>{activeItem.label}:</Text>
          {seriesLegend ? (
            <Text style={styles.inspectVal}>
              {seriesLegend.primaryLabel} {formatFullValue(activeItem.value, valueType, countUnit)} •{' '}
              {seriesLegend.secondaryLabel}{' '}
              {formatFullValue(activeItem.secondaryValue || 0, valueType, countUnit)}
            </Text>
          ) : (
            <Text style={styles.inspectVal}>
              {formatFullValue(activeItem.value, valueType, countUnit)}
            </Text>
          )}
        </View>
      )}

      {hasData ? (
        <View onLayout={handleLayout} style={styles.chartWrap}>
          <Svg width={canvasWidth} height={svgHeight}>
            {/* Lưới ngang & Nhãn trục Y */}
            {gridSteps.map((step, idx) => {
              const val = maxBound - step * range;
              const y = padTop + step * plotHeight;
              return (
                <G key={`grid-${idx}`}>
                  <Line
                    x1={yAxisWidth}
                    y1={y}
                    x2={canvasWidth - 2}
                    y2={y}
                    stroke={ COLORS.border }
                    strokeWidth={1}
                    strokeDasharray="3,3"
                  />
                  <SvgText
                    x={yAxisWidth - 6}
                    y={y + 3.5}
                    fontSize="10"
                    fill={COLORS.textMuted}
                    textAnchor="end"
                  >
                    {formatAxisTick(val, valueType)}
                  </SvgText>
                </G>
              );
            })}

            {/* Đường chuẩn 0 */}
            <Line
              x1={yAxisWidth}
              y1={zeroY}
              x2={canvasWidth - 2}
              y2={zeroY}
              stroke={COLORS.borderStrong}
              strokeWidth={1.2}
            />

            {/* Các cột dữ liệu */}
            {items.map((item, idx) => {
              const centerX = yAxisWidth + idx * groupWidth + groupWidth / 2;
              const isSelected = selectedIdx === idx;

              if (seriesLegend) {
                const singleW = Math.min(20, Math.max(8, groupWidth * 0.28));
                const gap = 4;
                const val1 = Number(item.value) || 0;
                const val2 = Number(item.secondaryValue) || 0;

                const h1 = Math.max(2, (Math.abs(val1) / range) * plotHeight);
                const y1 = val1 >= 0 ? zeroY - h1 : zeroY;
                const h2 = Math.max(2, (Math.abs(val2) / range) * plotHeight);
                const y2 = val2 >= 0 ? zeroY - h2 : zeroY;

                return (
                  <G key={item.label} onPress={() => setSelectedIdx(isSelected ? null : idx)}>
                    {isSelected && (
                      <Rect
                        x={yAxisWidth + idx * groupWidth + 2}
                        y={padTop}
                        width={Math.max(8, groupWidth - 4)}
                        height={plotHeight}
                        rx={4}
                        fill="rgba(25, 122, 66, 0.08)"
                      />
                    )}
                    <Rect
                      x={centerX - singleW - gap / 2}
                      y={y1}
                      width={singleW}
                      height={val1 === 0 ? 1.5 : h1}
                      rx={3}
                      fill={item.color || seriesLegend.primaryColor}
                    />
                    <Rect
                      x={centerX + gap / 2}
                      y={y2}
                      width={singleW}
                      height={val2 === 0 ? 1.5 : h2}
                      rx={3}
                      fill={item.secondaryColor || seriesLegend.secondaryColor}
                    />
                  </G>
                );
              }

              const barW = Math.min(34, Math.max(14, groupWidth * 0.52));
              const val = Number(item.value) || 0;
              const barH = Math.max(2, (Math.abs(val) / range) * plotHeight);
              const barY = val >= 0 ? zeroY - barH : zeroY;

              return (
                <G key={item.label} onPress={() => setSelectedIdx(isSelected ? null : idx)}>
                  {isSelected && (
                    <Rect
                      x={yAxisWidth + idx * groupWidth + 2}
                      y={padTop}
                      width={Math.max(8, groupWidth - 4)}
                      height={plotHeight}
                      rx={4}
                      fill="rgba(25, 122, 66, 0.08)"
                    />
                  )}
                  <Rect
                    x={centerX - barW / 2}
                    y={barY}
                    width={barW}
                    height={val === 0 ? 1.5 : barH}
                    rx={3.5}
                    fill={item.color || COLORS.primaryAccent}
                  />
                </G>
              );
            })}
          </Svg>

          {/* Nhãn trục X (bấm vào nhãn cũng chọn cột) */}
          <View style={[styles.xLabelsRow, { paddingLeft: yAxisWidth }]}>
            {items.map((item, idx) => {
              const isSelected = selectedIdx === idx;
              return (
                <TouchableOpacity
                  key={item.label}
                  activeOpacity={0.75}
                  onPress={() => setSelectedIdx(isSelected ? null : idx)}
                  style={styles.xLabelCell}
                >
                  <Text
                    numberOfLines={1}
                    style={[styles.xLabelText, isSelected && styles.xLabelTextActive]}
                  >
                    {item.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      ) : (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>{emptyMessage}</Text>
        </View>
      )}

      {metrics && metrics.length > 0 && (
        <View style={styles.metricsRow}>
          {metrics.map((m) => (
            <View key={m.label} style={styles.metricBox}>
              <Text style={styles.metricLabel} numberOfLines={1}>
                {m.label}
              </Text>
              <Text
                numberOfLines={1}
                style={[
                  styles.metricVal,
                  m.tone === 'green' && { color: COLORS.primaryAccent },
                  m.tone === 'rose' && { color: COLORS.danger },
                ]}
              >
                {m.value}
              </Text>
            </View>
          ))}
        </View>
      )}

      {footerLink && (
        <TouchableOpacity
          activeOpacity={0.78}
          onPress={footerLink.onPress}
          style={styles.footerLinkBtn}
        >
          <Text style={styles.footerLinkText}>{footerLink.label}</Text>
          <Ionicons name="arrow-forward" size={14} color={COLORS.primary} />
        </TouchableOpacity>
      )}
    </AppCard>
  );
};

export interface DonutSliceDatum {
  name: string;
  value: number;
  color: string;
}

interface DonutChartCardProps {
  title: string;
  subtitle?: string;
  badgeLabel?: string;
  centerLabel?: string;
  centerValue?: string;
  slices: DonutSliceDatum[];
  valueType?: 'currency' | 'count';
  countUnit?: string;
  emptyMessage?: string;
  footerLink?: { label: string; onPress: () => void };
}

const describeDonutSector = (
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  startAngle: number,
  endAngle: number
): string => {
  const start = startAngle - Math.PI / 2;
  const end = endAngle - Math.PI / 2;
  const x1 = cx + outerR * Math.cos(start);
  const y1 = cy + outerR * Math.sin(start);
  const x2 = cx + outerR * Math.cos(end);
  const y2 = cy + outerR * Math.sin(end);
  const x3 = cx + innerR * Math.cos(end);
  const y3 = cy + innerR * Math.sin(end);
  const x4 = cx + innerR * Math.cos(start);
  const y4 = cy + innerR * Math.sin(start);
  const largeArc = endAngle - startAngle > Math.PI ? 1 : 0;

  return [
    `M ${x1.toFixed(2)} ${y1.toFixed(2)}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`,
    `L ${x3.toFixed(2)} ${y3.toFixed(2)}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 0 ${x4.toFixed(2)} ${y4.toFixed(2)}`,
    'Z',
  ].join(' ');
};

export const DonutChartCard: React.FC<DonutChartCardProps> = ({
  title,
  subtitle,
  badgeLabel,
  centerLabel,
  centerValue,
  slices,
  valueType = 'currency',
  countUnit = 'mục',
  emptyMessage = 'Chưa có dữ liệu phân bổ.',
  footerLink,
}) => {
  const [selectedName, setSelectedName] = useState<string | null>(null);

  const total = slices.reduce((sum, s) => sum + Math.max(0, Number(s.value) || 0), 0);
  const activeSlices = slices.filter((s) => (Number(s.value) || 0) > 0);

  const size = 148;
  const cx = size / 2;
  const cy = size / 2;
  const outerR = 64;
  const innerR = 41;
  const gapAngle = activeSlices.length > 1 ? 0.035 : 0;

  let cursor = 0;
  const sectors = activeSlices.map((s) => {
    const ratio = total > 0 ? s.value / total : 0;
    const sweep = ratio * Math.PI * 2;
    const start = cursor + gapAngle / 2;
    const end = Math.max(start + 0.02, cursor + sweep - gapAngle / 2);
    cursor += sweep;
    return {
      ...s,
      pct: Math.round(ratio * 100),
      start,
      end,
    };
  });

  const selectedSlice = sectors.find((s) => s.name === selectedName) || null;

  return (
    <AppCard style={styles.card}>
      <View style={styles.headRow}>
        <View style={styles.headTextWrap}>
          <Text style={styles.cardTitle}>{title}</Text>
          {Boolean(subtitle) && <Text style={styles.cardSub}>{subtitle}</Text>}
        </View>
        {Boolean(badgeLabel) && (
          <View style={styles.chip}>
            <Text style={styles.chipText} numberOfLines={1}>
              {badgeLabel}
            </Text>
          </View>
        )}
      </View>

      {activeSlices.length > 0 && total > 0 ? (
        <View style={styles.donutSection}>
          <View style={styles.donutSvgBox}>
            <Svg width={size} height={size}>
              {sectors.length === 1 ? (
                <Circle
                  cx={cx}
                  cy={cy}
                  r={(outerR + innerR) / 2}
                  stroke={sectors[0]!.color}
                  strokeWidth={outerR - innerR}
                  fill="none"
                />
              ) : (
                sectors.map((sec) => {
                  const dimmed = Boolean(selectedName && selectedName !== sec.name);
                  return (
                    <Path
                      key={sec.name}
                      d={describeDonutSector(cx, cy, innerR, outerR, sec.start, sec.end)}
                      fill={sec.color}
                      opacity={dimmed ? 0.38 : 1}
                      onPress={() =>
                        setSelectedName((prev) => (prev === sec.name ? null : sec.name))
                      }
                    />
                  );
                })
              )}
            </Svg>
            <View style={styles.donutCenter} pointerEvents="none">
              <Text style={styles.donutCenterLabel} numberOfLines={1}>
                {selectedSlice ? selectedSlice.name : centerLabel || 'Tổng cộng'}
              </Text>
              <Text style={styles.donutCenterVal} numberOfLines={1}>
                {selectedSlice
                  ? `${selectedSlice.pct}%`
                  : centerValue ||
                    (valueType === 'currency'
                      ? formatCompactVND(total)
                      : `${total} ${countUnit}`)}
              </Text>
            </View>
          </View>

          <View style={styles.legendList}>
            {slices.map((s) => {
              const val = Math.max(0, Number(s.value) || 0);
              const pct = total > 0 ? Math.round((val / total) * 100) : 0;
              const isSelected = selectedName === s.name;
              return (
                <TouchableOpacity
                  key={s.name}
                  activeOpacity={0.78}
                  onPress={() =>
                    val > 0 && setSelectedName((prev) => (prev === s.name ? null : s.name))
                  }
                  style={[styles.legendRow, isSelected && styles.legendRowActive]}
                >
                  <View style={styles.legendLeft}>
                    <View style={[styles.dot, { backgroundColor: s.color }]} />
                    <Text style={styles.legendName} numberOfLines={1}>
                      {s.name}
                    </Text>
                  </View>
                  <Text style={styles.legendVal}>
                    {formatFullValue(val, valueType, countUnit)}
                    {total > 0 ? <Text style={styles.legendPct}> ({pct}%)</Text> : null}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      ) : (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>{emptyMessage}</Text>
        </View>
      )}

      {footerLink && (
        <TouchableOpacity
          activeOpacity={0.78}
          onPress={footerLink.onPress}
          style={styles.footerLinkBtn}
        >
          <Text style={styles.footerLinkText}>{footerLink.label}</Text>
          <Ionicons name="arrow-forward" size={14} color={COLORS.primary} />
        </TouchableOpacity>
      )}
    </AppCard>
  );
};

interface HorizontalBarChartCardProps {
  title: string;
  subtitle?: string;
  badgeLabel?: string;
  items: { label: string; value: number; color?: string }[];
  emptyMessage?: string;
}

export const HorizontalBarChartCard: React.FC<HorizontalBarChartCardProps> = ({
  title,
  subtitle,
  badgeLabel,
  items,
  emptyMessage = 'Chưa có dữ liệu xếp hạng.',
}) => {
  const maxVal = Math.max(1, ...items.map((i) => Number(i.value) || 0));

  return (
    <AppCard style={styles.card}>
      <View style={styles.headRow}>
        <View style={styles.headTextWrap}>
          <Text style={styles.cardTitle}>{title}</Text>
          {Boolean(subtitle) && <Text style={styles.cardSub}>{subtitle}</Text>}
        </View>
        {Boolean(badgeLabel) && (
          <View style={styles.chip}>
            <Text style={styles.chipText} numberOfLines={1}>
              {badgeLabel}
            </Text>
          </View>
        )}
      </View>

      {items.length > 0 ? (
        <View style={styles.hBarList}>
          {items.map((it) => {
            const pct = Math.max(4, Math.min(100, Math.round(((Number(it.value) || 0) / maxVal) * 100)));
            return (
              <View key={it.label} style={styles.hBarItem}>
                <View style={styles.hBarHead}>
                  <Text style={styles.hBarLabel} numberOfLines={1}>
                    {it.label}
                  </Text>
                  <Text style={styles.hBarVal}>{formatVND(it.value)}</Text>
                </View>
                <View style={styles.hBarTrack}>
                  <View
                    style={[
                      styles.hBarFill,
                      { width: `${pct}%`, backgroundColor: it.color || COLORS.danger },
                    ]}
                  />
                </View>
              </View>
            );
          })}
        </View>
      ) : (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>{emptyMessage}</Text>
        </View>
      )}
    </AppCard>
  );
};

const styles = StyleSheet.create({
  card: {
    gap: SPACING.md,
  },
  headRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  headTextWrap: {
    flex: 1,
    flexShrink: 1,
  },
  cardTitle: {
    fontSize: FONT_SIZE.md,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  cardSub: {
    fontSize: FONT_SIZE.xs,
    color: COLORS.textMuted,
    marginTop: 2,
    lineHeight: 16,
  },
  chip: {
    flexShrink: 0,
    maxWidth: '46%',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  chipText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primary,
  },
  seriesLegendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.lg,
  },
  seriesLegendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  seriesLegendLabel: {
    fontSize: FONT_SIZE.xs,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  inspectBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  inspectTitle: {
    fontSize: FONT_SIZE.xs,
    fontWeight: '800',
    color: COLORS.primary,
  },
  inspectVal: {
    fontSize: FONT_SIZE.xs,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  chartWrap: {
    width: '100%',
  },
  xLabelsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  xLabelCell: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 2,
    paddingVertical: 3,
  },
  xLabelText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  xLabelTextActive: {
    color: COLORS.primary,
    fontWeight: '800',
  },
  metricsRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    paddingTop: SPACING.sm,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  metricBox: {
    flex: 1,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.md,
    paddingHorizontal: 8,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  metricLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  metricVal: {
    fontSize: FONT_SIZE.xs,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 2,
  },
  donutSection: {
    alignItems: 'center',
    gap: SPACING.md,
  },
  donutSvgBox: {
    width: 148,
    height: 148,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  donutCenter: {
    position: 'absolute',
    width: 74,
    alignItems: 'center',
    justifyContent: 'center',
  },
  donutCenterLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: COLORS.textMuted,
    textAlign: 'center',
  },
  donutCenterVal: {
    fontSize: FONT_SIZE.sm,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 1,
    textAlign: 'center',
  },
  legendList: {
    width: '100%',
    gap: 6,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingVertical: 5,
    paddingHorizontal: 8,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceMuted,
  },
  legendRowActive: {
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  legendLeft: {
    flex: 1,
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  dot: {
    width: 9,
    height: 9,
    borderRadius: RADIUS.full,
    flexShrink: 0,
  },
  legendName: {
    flex: 1,
    flexShrink: 1,
    fontSize: FONT_SIZE.xs,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  legendVal: {
    flexShrink: 0,
    fontSize: FONT_SIZE.xs,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  legendPct: {
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  hBarList: {
    gap: 10,
  },
  hBarItem: {
    gap: 4,
  },
  hBarHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  hBarLabel: {
    flex: 1,
    flexShrink: 1,
    fontSize: FONT_SIZE.xs,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  hBarVal: {
    flexShrink: 0,
    fontSize: FONT_SIZE.xs,
    fontWeight: '800',
    color: COLORS.danger,
  },
  hBarTrack: {
    height: 8,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceMuted,
    overflow: 'hidden',
  },
  hBarFill: {
    height: '100%',
    borderRadius: RADIUS.sm,
  },
  emptyBox: {
    paddingVertical: SPACING.xl,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: FONT_SIZE.xs,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 18,
  },
  footerLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
    paddingTop: SPACING.sm,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  footerLinkText: {
    fontSize: FONT_SIZE.xs,
    fontWeight: '700',
    color: COLORS.primary,
  },
});
