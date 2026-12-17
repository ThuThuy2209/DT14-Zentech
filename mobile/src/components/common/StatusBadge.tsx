// src/components/common/StatusBadge.tsx
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../../theme/colors';
import { FONT_SIZE, RADIUS } from '../../theme/tokens';

export type BadgeTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'primary';

interface StatusBadgeProps {
  label: string;
  tone?: BadgeTone;
}

const TONE_MAP: Record<BadgeTone, { bg: string; border: string; text: string }> = {
  primary: { bg: COLORS.primarySoft, border: COLORS.primaryBorder, text: COLORS.primary },
  success: { bg: COLORS.successBg, border: COLORS.successBorder, text: COLORS.success },
  warning: { bg: COLORS.warningBg, border: COLORS.warningBorder, text: COLORS.warning },
  danger: { bg: COLORS.dangerBg, border: COLORS.dangerBorder, text: COLORS.danger },
  info: { bg: COLORS.infoBg, border: COLORS.infoBorder, text: COLORS.info },
  neutral: { bg: COLORS.surfaceMuted, border: COLORS.border, text: COLORS.textSecondary },
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({ label, tone = 'neutral' }) => {
  const palette = TONE_MAP[tone];
  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: palette.bg, borderColor: palette.border },
      ]}
    >
      <Text style={[styles.text, { color: palette.text }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    flexShrink: 0,
    maxWidth: '100%',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  text: {
    fontSize: FONT_SIZE.xs,
    fontWeight: '700',
  },
});
