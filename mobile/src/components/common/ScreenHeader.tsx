// src/components/common/ScreenHeader.tsx
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../../theme/colors';
import { FONT_SIZE, RADIUS, SPACING } from '../../theme/tokens';
import { BrandLogo } from './BrandLogo';
import { OpcAssistantButton } from './OpcAssistantButton';
import { UserAvatar } from './UserAvatar';

interface ScreenHeaderProps {
  title?: string;
  subtitle?: string;
  showBrand?: boolean;
  /** Hiển thị biểu tượng Trợ lý OPC ở góc phải thanh Header (mặc định tắt vì đã có bong bóng nổi) */
  showAssistant?: boolean;
  onPressBack?: () => void;
  onPressAvatar?: () => void;
  avatarInitials?: string;
  rightSlot?: React.ReactNode;
}

export const ScreenHeader: React.FC<ScreenHeaderProps> = ({
  title,
  subtitle,
  showBrand = false,
  showAssistant = false,
  onPressBack,
  onPressAvatar,
  avatarInitials,
  rightSlot,
}) => {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.container, { paddingTop: Math.max(insets.top, 12) + 8 }]}>
      <View style={styles.left}>
        {onPressBack && (
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={onPressBack}
            style={styles.backBtn}
            hitSlop={8}
          >
            <Ionicons name="arrow-back" size={20} color={COLORS.textInverse} />
          </TouchableOpacity>
        )}

        {showBrand ? (
          <BrandLogo variant="dark" subtitle={subtitle} compact={false} />
        ) : (
          <View style={styles.titleWrap}>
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
        {showAssistant && <OpcAssistantButton />}
        {rightSlot}
        {onPressAvatar && (
          <TouchableOpacity activeOpacity={0.8} onPress={onPressAvatar}>
            <UserAvatar size="sm" initials={avatarInitials} showOnlineDot />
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
    gap: SPACING.sm,
  },
  left: {
    flex: 1,
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  backBtn: {
    width: 34,
    height: 34,
    flexShrink: 0,
    borderRadius: RADIUS.md,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleWrap: {
    flex: 1,
    flexShrink: 1,
  },
  right: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    color: COLORS.textInverse,
    fontSize: FONT_SIZE.xl,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  subtitle: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: FONT_SIZE.xs,
    marginTop: 1,
  },
});
