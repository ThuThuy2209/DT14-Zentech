// src/screens/approvals/ApprovalsScreen.tsx
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppCard, ScreenHeader } from '../../components/common';
import { COLORS } from '../../theme/colors';
import { FONT_SIZE, RADIUS, SPACING } from '../../theme/tokens';

export const ApprovalsScreen: React.FC = () => {
  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Trung tâm Phê duyệt"
        subtitle="Duyệt công nợ, tờ khai thuế, hợp đồng & gửi Email"
      />
      <View style={styles.body}>
        <AppCard style={styles.card}>
          <View style={styles.iconBox}>
            <Ionicons name="checkmark-done-outline" size={26} color={COLORS.primary} />
          </View>
          <Text style={styles.title}>Phê duyệt tập trung (Giai đoạn 2)</Text>
          <Text style={styles.desc}>
            Rà soát các hồ sơ chờ duyệt, bấm Phê duyệt / Từ chối có lý do hoặc gửi Email thông báo
            ngay trên điện thoại.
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
