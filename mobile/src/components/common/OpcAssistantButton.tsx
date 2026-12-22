// src/components/common/OpcAssistantButton.tsx
import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import type { MainStackParamList } from '../../navigation/RootNavigator';
import { RADIUS } from '../../theme/tokens';

interface OpcAssistantButtonProps {
  onPress?: () => void;
}

/**
 * Nút biểu tượng Trợ lý thông minh OPC nổi bật trên thanh Header xanh
 * (tương tự trợ lý nhanh trên header ngân hàng số, chạm để mở ngay màn hình Trợ lý OPC).
 */
export const OpcAssistantButton: React.FC<OpcAssistantButtonProps> = ({ onPress }) => {
  const navigation = useNavigation<NativeStackNavigationProp<MainStackParamList>>();

  const handlePress = () => {
    if (onPress) {
      onPress();
      return;
    }
    navigation.navigate('Gemini');
  };

  return (
    <TouchableOpacity
      activeOpacity={0.82}
      onPress={handlePress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel="Mở Trợ lý Gemini"
      style={styles.btn}
    >
      <Svg width={28} height={28} viewBox="0 0 28 28" fill="none">
        {/* Ăng-ten trợ lý */}
        <Path
          d="M13 3.5V6.5"
          stroke="#145A32"
          strokeWidth={2}
          strokeLinecap="round"
        />
        <Circle cx={13} cy={2.8} r={1.6} fill="#197A42" />

        {/* Tai nghe hai bên */}
        <Rect x={2} y={12} width={2.6} height={6} rx={1.3} fill="#197A42" />
        <Rect x={21.4} y={12} width={2.6} height={6} rx={1.3} fill="#197A42" />

        {/* Đầu trợ lý thông minh */}
        <Rect
          x={4.5}
          y={6.8}
          width={17}
          height={14.8}
          rx={4.5}
          fill="#145A32"
        />

        {/* Màn hình kính visor */}
        <Rect
          x={6.8}
          y={9.6}
          width={12.4}
          height={6.6}
          rx={2.6}
          fill="#ECFDF3"
        />

        {/* Đôi mắt thân thiện */}
        <Circle cx={10.3} cy={12.9} r={1.35} fill="#145A32" />
        <Circle cx={15.7} cy={12.9} r={1.35} fill="#145A32" />

        {/* Nụ cười nhẹ */}
        <Path
          d="M10.5 18.4C11.3 19.2 14.7 19.2 15.5 18.4"
          stroke="#76E0B2"
          strokeWidth={1.6}
          strokeLinecap="round"
        />

        {/* Ngôi sao AI lấp lánh góc trên phải */}
        <Path
          d="M23.5 2L24.35 4.45L26.8 5.3L24.35 6.15L23.5 8.6L22.65 6.15L20.2 5.3L22.65 4.45L23.5 2Z"
          fill="#F59E0B"
        />
      </Svg>
      <View style={styles.liveDot} />
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  btn: {
    width: 52,
    height: 52,
    borderRadius: RADIUS.full,
    backgroundColor: '#ECFDF3',
    borderWidth: 2,
    borderColor: '#76E0B2',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    elevation: 6,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
  },
  liveDot: {
    position: 'absolute',
    bottom: 1,
    right: 1,
    width: 12,
    height: 12,
    borderRadius: RADIUS.full,
    backgroundColor: '#22C55E',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
});
