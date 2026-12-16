// src/screens/invoices/InvoicesScreen.tsx
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppCard, ScreenHeader } from '../../components/common';
import { COLORS } from '../../theme/colors';
import { FONT_SIZE, RADIUS, SPACING } from '../../theme/tokens';

export const InvoicesScreen: React.FC = () => {
  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Hóa đơn & Chứng từ"
        subtitle="Đầu vào OCR và hóa đơn bán ra"
      />
      <View style={styles.body}>
        <AppCard style={styles.card}>
          <View style={styles.iconBox}>
            <Ionicons name="receipt-outline" size={26} color={COLORS.primary} />
          </View>
          <Text style={styles.title}>Phân hệ Hóa đơn (Giai đoạn 3)</Text>
          <Text style={styles.desc}>
            Hiển thị danh sách hóa đơn mua vào cần kiểm tra, cảnh báo trùng số / sai MST và hóa đơn
            bán ra đồng bộ thời gian thực.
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
    width: 52,
    height: 52,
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
