// src/components/common/ScreenHeader.tsx
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../../theme/colors';
import { FONT_SIZE, SPACING } from '../../theme/tokens';
import { BrandLogo } from './BrandLogo';
import { UserAvatar } from './UserAvatar';

interface ScreenHeaderProps {
  title?: string;
  subtitle?: string;
  showBrand?: boolean;
  onPressAvatar?: () => void;
  rightSlot?: React.ReactNode;
}

export const ScreenHeader: React.FC<ScreenHeaderProps> = ({
  title,
  subtitle,
  showBrand = false,
  onPressAvatar,
  rightSlot,
}) => {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.container, { paddingTop: Math.max(insets.top, 12) + 8 }]}>
      <View style={styles.left}>
        {showBrand ? (
          <BrandLogo variant="dark" subtitle={subtitle} compact={false} />
        ) : (
          <View>
            <Text numberOfLines={1} style={styles.title}>
              {title}
            </Text>
            {Boolean(subtitle) && (
              <Text numberOfLines={1} style={styles.subtitle}>
                {subtitle}
              </Text>
            )}
          </View>
        )}
      </View>

      <View style={styles.right}>
        {rightSlot}
        {onPressAvatar && (
          <TouchableOpacity activeOpacity={0.8} onPress={onPressAvatar}>
            <UserAvatar size="sm" showOnlineDot />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  left: {
    flex: 1,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  title: {
    color: COLORS.textInverse,
    fontSize: FONT_SIZE.xl,
    fontWeight: '800',
  },
  subtitle: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: FONT_SIZE.xs,
    marginTop: 2,
  },
});
