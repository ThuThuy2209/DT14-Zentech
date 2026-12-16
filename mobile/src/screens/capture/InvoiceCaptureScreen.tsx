// src/screens/capture/InvoiceCaptureScreen.tsx
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppCard, ScreenHeader } from '../../components/common';
import { COLORS } from '../../theme/colors';
import { FONT_SIZE, RADIUS, SPACING } from '../../theme/tokens';

export const InvoiceCaptureScreen: React.FC = () => {
  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Chụp & Tải hóa đơn OCR"
        subtitle="Chụp ảnh trực tiếp hoặc chọn PDF/Ảnh từ thiết bị"
      />
      <View style={styles.body}>
        <AppCard style={styles.card}>
          <View style={styles.iconBox}>
            <Ionicons name="camera-outline" size={28} color={COLORS.primary} />
          </View>
          <Text style={styles.title}>Camera trích xuất hóa đơn (Giai đoạn 3)</Text>
          <Text style={styles.desc}>
            Hỗ trợ mở Camera điện thoại chụp hóa đơn giấy hoặc chọn tệp PDF/Ảnh gửi trực tiếp lên
            hệ thống AI OCR để tự động kiểm tra MST và phát hiện trùng lặp.
          </Text>
        </AppCard>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  body: { padding: SPACING.lg },
  card: { alignItems: 'center', paddingVertical: SPACING.xxl, gap: SPACING.sm },
  iconBox: {
    width: 56,
    height: 56,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  title: { fontSize: FONT_SIZE.lg, fontWeight: '700', color: COLORS.textPrimary },
  desc: {
    fontSize: FONT_SIZE.sm,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 20,
  },
});
