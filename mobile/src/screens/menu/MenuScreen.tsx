// src/screens/menu/MenuScreen.tsx
import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AppButton, AppCard, ScreenHeader, StatusBadge, UserAvatar } from '../../components/common';
import { useAuth } from '../../context/AuthContext';
import { useBadges } from '../../context/BadgeContext';
import type { MainStackParamList } from '../../navigation/RootNavigator';
import { COLORS } from '../../theme/colors';
import { FONT_SIZE, RADIUS, SPACING } from '../../theme/tokens';
import { getApiBaseUrl } from '../../utils/storage';

const ACTIVE_MODULES: {
  label: string;
  route: Exclude<keyof MainStackParamList, 'MainTabs'>;
  icon: keyof typeof Ionicons.glyphMap;
  showUnread?: boolean;
}[] = [
  { label: 'Thông báo & Cảnh báo', route: 'Notifications', icon: 'notifications-outline', showUnread: true },
  { label: 'Công nợ & Nhắc nợ', route: 'DebtReminders', icon: 'time-outline' },
  { label: 'Tài chính & Chi phí', route: 'Finance', icon: 'wallet-outline' },
  { label: 'Lịch pháp lý & Tờ khai thuế', route: 'TaxCalendar', icon: 'calendar-outline' },
  { label: 'Trợ lý OPC SmartOffice', route: 'Copilot', icon: 'sparkles-outline' },
];

const UPCOMING_MODULES: {
  label: string;
  stage: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { label: 'Khách hàng, Báo giá & Hợp đồng', stage: 'GĐ 5', icon: 'briefcase-outline' },
  { label: 'Cập nhật hồ sơ & Đổi mật khẩu', stage: 'GĐ 5', icon: 'person-circle-outline' },
];

type StackNav = NativeStackNavigationProp<MainStackParamList>;

export const MenuScreen: React.FC = () => {
  const navigation = useNavigation<StackNav>();
  const { user, company, signOut } = useAuth();
  const { unreadNotifications } = useBadges();
  const [apiUrl, setApiUrl] = useState<string>('');
  const [isLoggingOut, setIsLoggingOut] = useState<boolean>(false);

  useEffect(() => {
    void getApiBaseUrl().then(setApiUrl);
  }, []);

  const handleConfirmLogout = () => {
    Alert.alert(
      'Đăng xuất hệ thống?',
      'Bạn có chắc chắn muốn đăng xuất khỏi ứng dụng OPC SmartOffice?',
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Đăng xuất',
          style: 'destructive',
          onPress: async () => {
            setIsLoggingOut(true);
            try {
              await signOut();
            } finally {
              setIsLoggingOut(false);
            }
          },
        },
      ]
    );
  };

  return (
    <View style={styles.root}>
      <ScreenHeader title="Danh mục & Hồ sơ" subtitle="Tài khoản và các phân hệ OPC SmartOffice" />

      <ScrollView contentContainerStyle={styles.content}>
        <AppCard style={styles.profileCard}>
          <UserAvatar size="lg" showOnlineDot />
          <View style={styles.profileInfo}>
            <Text style={styles.name}>{user?.fullName || user?.username || 'Anh Minh'}</Text>
            <Text style={styles.role} numberOfLines={2}>
              {company?.companyName || 'Công ty TNHH Một thành viên Minh Software'}
            </Text>
            <Text style={styles.meta}>
              MST: {company?.taxCode || '0319002001'} • {user?.email || company?.email || '—'}
            </Text>
          </View>
        </AppCard>

        <AppCard style={styles.listCard}>
          <Text style={styles.listTitle}>Phân hệ vận hành &amp; Tra cứu</Text>
          {ACTIVE_MODULES.map((item, idx) => (
            <TouchableOpacity
              key={item.route}
              activeOpacity={0.78}
              onPress={() => navigation.navigate(item.route)}
              style={[styles.listRow, idx > 0 && styles.listRowBorder]}
            >
              <View style={styles.listRowLeft}>
                <View style={styles.rowIcon}>
                  <Ionicons name={item.icon} size={18} color={COLORS.primary} />
                </View>
                <Text style={styles.rowLabel}>{item.label}</Text>
              </View>
              <View style={styles.rowRight}>
                {item.showUnread && unreadNotifications > 0 && (
                  <StatusBadge label={`${unreadNotifications} mới`} tone="danger" />
                )}
                <Ionicons name="chevron-forward" size={16} color={COLORS.textMuted} />
              </View>
            </TouchableOpacity>
          ))}
        </AppCard>

        <AppCard style={styles.listCard}>
          <Text style={styles.listTitle}>Các phân hệ tiếp theo</Text>
          {UPCOMING_MODULES.map((item, idx) => (
            <View
              key={item.label}
              style={[styles.listRow, idx > 0 && styles.listRowBorder]}
            >
              <View style={styles.listRowLeft}>
                <View style={styles.rowIcon}>
                  <Ionicons name={item.icon} size={18} color={COLORS.primary} />
                </View>
                <Text style={styles.rowLabel}>{item.label}</Text>
              </View>
              <View style={styles.stagePill}>
                <Text style={styles.stagePillText}>{item.stage}</Text>
              </View>
            </View>
          ))}
        </AppCard>

        <AppCard style={styles.serverCard}>
          <View style={styles.serverRow}>
            <Ionicons name="server-outline" size={16} color={COLORS.primary} />
            <Text style={styles.serverTitle}>Máy chủ đang kết nối</Text>
          </View>
          <Text style={styles.serverUrl}>{apiUrl || 'Đang tải...'}</Text>
        </AppCard>

        <AppButton
          title={isLoggingOut ? 'Đang đăng xuất...' : 'Đăng xuất khỏi thiết bị'}
          variant="danger"
          fullWidth
          isLoading={isLoggingOut}
          onPress={handleConfirmLogout}
          leftIcon={<Ionicons name="log-out-outline" size={18} color={COLORS.textInverse} />}
        />
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: SPACING.lg, gap: SPACING.lg, paddingBottom: 32 },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  profileInfo: { flex: 1 },
  name: { fontSize: FONT_SIZE.lg, fontWeight: '800', color: COLORS.textPrimary },
  role: { fontSize: FONT_SIZE.sm, color: COLORS.textSecondary, marginTop: 2 },
  meta: { fontSize: FONT_SIZE.xs, color: COLORS.textMuted, marginTop: 4 },
  listCard: { paddingVertical: SPACING.md },
  listTitle: {
    fontSize: FONT_SIZE.xs,
    fontWeight: '700',
    color: COLORS.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: SPACING.sm,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  listRowBorder: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  listRowLeft: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, flex: 1 },
  rowRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rowIcon: {
    width: 32,
    height: 32,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLabel: { fontSize: FONT_SIZE.md, fontWeight: '600', color: COLORS.textPrimary },
  stagePill: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  stagePillText: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textSecondary },
  serverCard: { gap: 6 },
  serverRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  serverTitle: { fontSize: FONT_SIZE.sm, fontWeight: '700', color: COLORS.textPrimary },
  serverUrl: { fontSize: FONT_SIZE.xs, color: COLORS.textMuted },
});
