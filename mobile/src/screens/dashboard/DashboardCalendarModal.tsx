// src/screens/dashboard/DashboardCalendarModal.tsx
import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppButton, AppModal } from '../../components/common';
import { COLORS } from '../../theme/colors';
import { FONT_SIZE, RADIUS, SPACING } from '../../theme/tokens';
import {
  buildMonthGridCells,
  getDaysInMonth,
  getDaysRemainingText,
  getQuarter,
  stepMonth,
} from '../../utils/dateVn';

interface Props {
  visible: boolean;
  selectedPeriod: string;
  onSelectPeriod: (label: string) => void;
  onClose: () => void;
  onOpenTaxCalendar: () => void;
}

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

export const DashboardCalendarModal: React.FC<Props> = ({
  visible,
  selectedPeriod,
  onSelectPeriod,
  onClose,
  onOpenTaxCalendar,
}) => {
  const now = new Date();
  const [viewYear, setViewYear] = useState<number>(now.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(now.getMonth() + 1);
  const [selectedDay, setSelectedDay] = useState<number>(now.getDate());

  const cells = useMemo(() => buildMonthGridCells(viewYear, viewMonth, now), [viewYear, viewMonth]);
  const hasTndn = viewMonth === 11 || [1, 4, 7, 10].includes(viewMonth);

  const handleStepMonth = (delta: -1 | 1) => {
    const next = stepMonth(viewYear, viewMonth, delta);
    setViewYear(next.year);
    setViewMonth(next.month);
    const maxD = getDaysInMonth(next.year, next.month);
    if (selectedDay > maxD) setSelectedDay(maxD);
  };

  return (
    <AppModal
      visible={visible}
      title="Lịch kỳ & Mốc nghĩa vụ thuế"
      subtitle={`Tháng ${viewMonth}/${viewYear} • Tài khóa Q${getQuarter(viewMonth)}`}
      onClose={onClose}
      footer={
        <View style={styles.footerCol}>
          <AppButton
            title="Mở Lịch Nghĩa Vụ Thuế & BHXH →"
            onPress={() => {
              onClose();
              onOpenTaxCalendar();
            }}
            fullWidth
          />
          <AppButton title="Đóng" variant="secondary" onPress={onClose} fullWidth />
        </View>
      }
    >
      {/* Chọn nhanh Hôm nay / Tháng / Quý */}
      <View style={styles.quickTabs}>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => {
            const d = new Date();
            setViewYear(d.getFullYear());
            setViewMonth(d.getMonth() + 1);
            setSelectedDay(d.getDate());
            onSelectPeriod(`Hôm nay (${d.getDate()}/${d.getMonth() + 1})`);
            onClose();
          }}
          style={[
            styles.quickBtn,
            selectedPeriod.startsWith('Hôm nay') && styles.quickBtnActive,
          ]}
        >
          <Text
            style={[
              styles.quickText,
              selectedPeriod.startsWith('Hôm nay') && styles.quickTextActive,
            ]}
          >
            Hôm nay
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => {
            onSelectPeriod(`Tháng ${viewMonth}/${viewYear}`);
            onClose();
          }}
          style={[
            styles.quickBtn,
            selectedPeriod.startsWith('Tháng') && styles.quickBtnActive,
          ]}
        >
          <Text
            style={[
              styles.quickText,
              selectedPeriod.startsWith('Tháng') && styles.quickTextActive,
            ]}
          >
            Tháng {viewMonth}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => {
            onSelectPeriod(`Quý ${getQuarter(viewMonth)}/${viewYear}`);
            onClose();
          }}
          style={[
            styles.quickBtn,
            selectedPeriod.startsWith('Quý') && styles.quickBtnActive,
          ]}
        >
          <Text
            style={[
              styles.quickText,
              selectedPeriod.startsWith('Quý') && styles.quickTextActive,
            ]}
          >
            Quý {getQuarter(viewMonth)}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Điều hướng tháng */}
      <View style={styles.monthBar}>
        <TouchableOpacity onPress={() => handleStepMonth(-1)} style={styles.navBtn} hitSlop={6}>
          <Ionicons name="chevron-back" size={16} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.monthTitle}>
          Tháng {viewMonth}, {viewYear}
        </Text>
        <TouchableOpacity onPress={() => handleStepMonth(1)} style={styles.navBtn} hitSlop={6}>
          <Ionicons name="chevron-forward" size={16} color={COLORS.textPrimary} />
        </TouchableOpacity>
      </View>

      {/* Tiêu đề thứ */}
      <View style={styles.weekRow}>
        {WEEKDAYS.map((wd, idx) => (
          <Text
            key={wd}
            style={[styles.weekCell, idx === 6 && { color: COLORS.danger }]}
          >
            {wd}
          </Text>
        ))}
      </View>

      {/* Lưới ngày */}
      <View style={styles.daysGrid}>
        {cells.map((c, idx) => {
          if (!c.isCurrentMonth) {
            return <View key={`empty-${idx}`} style={styles.dayCell} />;
          }
          const isSelected = c.day === selectedDay;
          return (
            <TouchableOpacity
              key={`day-${c.day}`}
              activeOpacity={0.78}
              onPress={() => {
                setSelectedDay(c.day);
                onSelectPeriod(`Ngày ${c.day}/${viewMonth}/${viewYear}`);
              }}
              style={[
                styles.dayCell,
                c.isToday && !isSelected && styles.dayToday,
                isSelected && styles.daySelected,
              ]}
            >
              <Text
                style={[
                  styles.dayNum,
                  c.isToday && !isSelected && styles.dayNumToday,
                  isSelected && styles.dayNumSelected,
                ]}
              >
                {c.day}
              </Text>
              {c.isUrgent && !isSelected && <View style={[styles.dot, { backgroundColor: COLORS.danger }]} />}
              {c.isDue && !c.isUrgent && !isSelected && (
                <View style={[styles.dot, { backgroundColor: COLORS.warning }]} />
              )}
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Chú thích hạn nộp */}
      <View style={styles.legendBox}>
        <View style={styles.legendRow}>
          <View style={styles.legendLeft}>
            <View style={[styles.legendSwatch, { backgroundColor: COLORS.danger }]} />
            <Text style={styles.legendText}>20/{viewMonth}: Hạn nộp thuế &amp; Đóng BHXH</Text>
          </View>
          <Text style={[styles.legendCount, { color: COLORS.danger }]}>
            {getDaysRemainingText(viewYear, viewMonth, 20, now)}
          </Text>
        </View>

        {hasTndn && (
          <View style={styles.legendRow}>
            <View style={styles.legendLeft}>
              <View style={[styles.legendSwatch, { backgroundColor: COLORS.warning }]} />
              <Text style={styles.legendText}>30/{viewMonth}: Hạn tạm nộp TNDN</Text>
            </View>
            <Text style={styles.legendCount}>
              {getDaysRemainingText(viewYear, viewMonth, 30, now)}
            </Text>
          </View>
        )}
      </View>
    </AppModal>
  );
};

const styles = StyleSheet.create({
  footerCol: { gap: 8 },
  quickTabs: {
    flexDirection: 'row',
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.md,
    padding: 4,
    gap: 4,
  },
  quickBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
  },
  quickBtnActive: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.primaryBorder },
  quickText: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textSecondary },
  quickTextActive: { color: COLORS.primary },
  monthBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  navBtn: {
    width: 32,
    height: 32,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surface,
  },
  monthTitle: { fontSize: FONT_SIZE.md, fontWeight: '800', color: COLORS.textPrimary },
  weekRow: { flexDirection: 'row', marginTop: 4 },
  weekCell: {
    width: '14.28%',
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  daysGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  dayCell: {
    width: '14.28%',
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS.sm,
  },
  dayToday: {
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  daySelected: { backgroundColor: COLORS.primary },
  dayNum: { fontSize: FONT_SIZE.xs, fontWeight: '600', color: COLORS.textPrimary },
  dayNumToday: { color: COLORS.primary, fontWeight: '800' },
  dayNumSelected: { color: COLORS.textInverse, fontWeight: '800' },
  dot: { width: 5, height: 5, borderRadius: RADIUS.full, marginTop: 1 },
  legendBox: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: SPACING.sm,
    marginTop: 4,
    gap: 6,
  },
  legendRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  legendLeft: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
  legendSwatch: { width: 8, height: 8, borderRadius: 2 },
  legendText: { fontSize: FONT_SIZE.xs, color: COLORS.textSecondary, flexShrink: 1 },
  legendCount: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textSecondary },
});
