// src/components/common/BrandLogo.tsx
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../../theme/colors';
import { FONT_SIZE, RADIUS } from '../../theme/tokens';

interface BrandLogoProps {
  variant?: 'light' | 'dark';
  subtitle?: string;
  compact?: boolean;
}

/**
 * Biểu trưng OPC SmartOffice đồng nhất giữa Web và Mobile.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({
  variant = 'light',
  subtitle = 'Minh Software (OPC)',
  compact = false,
}) => {
  const isDark = variant === 'dark';

  return (
    <View style={styles.row}>
      <View
        style={[
          styles.mark,
          compact && styles.markCompact,
          isDark ? styles.markOnDark : styles.markOnLight,
        ]}
      >
        <View style={styles.barsWrap}>
          <View style={[styles.bar, styles.barLeft, { backgroundColor: '#FFFFFF' }]} />
          <View style={[styles.bar, styles.barMid, { backgroundColor: '#6EE7B7' }]} />
          <View style={[styles.bar, styles.barRight, { backgroundColor: '#FFFFFF' }]} />
        </View>
      </View>

      <View style={styles.textWrap}>
        <View style={styles.titleRow}>
          <Text
            style={[
              styles.opcText,
              compact && styles.titleCompact,
              { color: isDark ? '#6EE7B7' : COLORS.primary },
            ]}
          >
            OPC{' '}
          </Text>
          <Text
            style={[
              styles.brandText,
              compact && styles.titleCompact,
              { color: isDark ? COLORS.textInverse : COLORS.textPrimary },
            ]}
          >
            SmartOffice
          </Text>
        </View>
        {!compact && Boolean(subtitle) && (
          <Text
            numberOfLines={1}
            style={[
              styles.subtitle,
              { color: isDark ? 'rgba(255,255,255,0.78)' : COLORS.textMuted },
            ]}
          >
            {subtitle}
          </Text>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  mark: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.lg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 6,
  },
  markCompact: {
    width: 32,
    height: 32,
    padding: 5,
  },
  markOnLight: {
    backgroundColor: COLORS.primary,
  },
  markOnDark: {
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
  },
  barsWrap: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 3,
    height: 20,
  },
  bar: {
    width: 5,
    borderRadius: 2,
  },
  barLeft: {
    height: 12,
  },
  barMid: {
    height: 19,
  },
  barRight: {
    height: 15,
  },
  textWrap: {
    flexShrink: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  opcText: {
    fontSize: FONT_SIZE.lg,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  brandText: {
    fontSize: FONT_SIZE.lg,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  titleCompact: {
    fontSize: 15,
  },
  subtitle: {
    fontSize: FONT_SIZE.xs,
    fontWeight: '500',
    marginTop: 1,
  },
});
