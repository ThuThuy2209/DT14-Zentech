// src/components/common/UserAvatar.tsx
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../../theme/colors';
import { RADIUS } from '../../theme/tokens';

interface UserAvatarProps {
  initials?: string;
  size?: 'sm' | 'md' | 'lg';
  showOnlineDot?: boolean;
}

const SIZE_MAP = {
  sm: { box: 32, font: 12, dot: 8 },
  md: { box: 40, font: 14, dot: 10 },
  lg: { box: 56, font: 18, dot: 12 },
} as const;

/**
 * Avatar tròn hiển thị chữ cái viết tắt tên đại diện doanh nghiệp OPC.
 */
export const UserAvatar: React.FC<UserAvatarProps> = ({
  initials = 'DN',
  size = 'md',
  showOnlineDot = false,
}) => {
  const dim = SIZE_MAP[size];

  return (
    <View style={[styles.wrap, { width: dim.box, height: dim.box }]}>
      <View style={[styles.circle, { width: dim.box, height: dim.box }]}>
        <Text style={[styles.initials, { fontSize: dim.font }]}>{initials}</Text>
      </View>
      {showOnlineDot && (
        <View style={[styles.dot, { width: dim.dot, height: dim.dot }]} />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    position: 'relative',
  },
  circle: {
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.primaryAccent,
    borderWidth: 1.5,
    borderColor: COLORS.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    color: COLORS.textInverse,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  dot: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    borderRadius: RADIUS.full,
    backgroundColor: '#22C55E',
    borderWidth: 1.5,
    borderColor: COLORS.surface,
  },
});
