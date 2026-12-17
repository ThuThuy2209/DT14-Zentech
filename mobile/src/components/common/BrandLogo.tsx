// src/components/common/BrandLogo.tsx
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { ClipPath, Defs, G, Polygon, Rect } from 'react-native-svg';
import { COLORS } from '../../theme/colors';
import { FONT_SIZE } from '../../theme/tokens';

interface BrandLogoProps {
  variant?: 'light' | 'dark';
  subtitle?: string;
  compact?: boolean;
}

/**
 * Biểu trưng OPC SmartOffice (khối chữ OPC lồng 3D chuẩn SVG đồng nhất 100% với bản Web).
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({
  variant = 'light',
  subtitle = 'Minh Software (OPC)',
  compact = false,
}) => {
  const isDark = variant === 'dark';
  const iconSize = compact ? 30 : isDark ? 34 : 38;

  return (
    <View style={styles.row}>
      <View style={[styles.iconBox, { width: iconSize, height: iconSize }]}>
        <Svg
          width={iconSize}
          height={iconSize}
          viewBox={isDark ? '0 0 32 32' : '0 0 40 40'}
          fill="none"
        >
          <Defs>
            <ClipPath id="opcBrandClip">
              <Rect width="32" height="32" rx="3.5" />
            </ClipPath>
          </Defs>
          {!isDark && <Rect width="40" height="40" rx="8" fill="#145A32" />}
          <G
            transform={isDark ? undefined : 'translate(4, 4)'}
            clipPath="url(#opcBrandClip)"
          >
            <Polygon points="0,0 16.4,0 6,6.2 6,13.8 0,17.4" fill="#FFFFFF" />
            <Polygon points="22.8,0 32,0 32,18.2 26,14.6 26,8 17.8,3.1" fill="#50D07D" />
            <Polygon points="16.6,3.8 8.8,8.5 8.8,12.8 16.6,17.4" fill="#FFFFFF" />
            <Polygon points="0,20.6 6,17 6,32 0,32" fill="#FFFFFF" />
            <Polygon points="8.8,16 14.6,19.4 14.6,32 8.8,32" fill="#50D07D" />
            <Polygon points="17.4,21.2 23.2,17.7 23.2,32 17.4,32" fill="#FFFFFF" />
            <Polygon points="26,18.4 32,22 32,32 26,32" fill="#50D07D" />
          </G>
        </Svg>
      </View>

      <View style={styles.textWrap}>
        <View style={styles.titleRow}>
          <Text
            numberOfLines={1}
            style={[
              styles.opcText,
              compact && styles.titleCompact,
              { color: isDark ? '#76E0B2' : COLORS.primaryAccent },
            ]}
          >
            OPC{' '}
          </Text>
          <Text
            numberOfLines={1}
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
              { color: isDark ? 'rgba(220,252,231,0.78)' : COLORS.textMuted },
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
    flexShrink: 1,
  },
  iconBox: {
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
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
    fontWeight: '700',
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
