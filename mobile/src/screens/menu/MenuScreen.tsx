// src/screens/menu/MenuScreen.tsx
import React, { useEffect, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AppButton, AppCard, ScreenHeader, StatusBadge, UserAvatar } from '../../components/common';
import { useAuth } from '../../context/AuthContext';
import { useBadges } from '../../context/BadgeContext';
import type { MainStackParamList } from '../../navigation/RootNavigator';
import { COLORS } from '../../theme/colors';
import { FONT_SIZE, RADIUS, SPACING } from '../../theme/tokens';
import { getApiBaseUrl, setApiBaseUrlOverride } from '../../utils/storage';

const ACTIVE_MODULES: {
  label: string;
  subtitle: string;
  route: Exclude<keyof MainStackParamList, 'MainTabs'>;
  icon: keyof typeof Ionicons.glyphMap;
  showUnread?: boolean;
}[] = [
  {
    label: 'Thông báo & Cảnh báo',
    subtitle: 'Cảnh báo công nợ, thuế và phê duyệt',
    route: 'Notifications',
    icon: 'notifications-outline',
    showUnread: true,
  },
  {
    label: 'Báo cáo & Biểu đồ thống kê',
    subtitle: '5 nhóm biểu đồ Thu – Chi, Hóa đơn, Công nợ, Hợp đồng & Pháp lý',
    route: 'Reports',
    icon: 'bar-chart-outline',
  },
  {
    label: 'Khách hàng, Báo giá & Hợp đồng',
    subtitle: 'Danh bạ đối tác, gửi báo giá và ký số Sandbox',
    route: 'BusinessHub',
    icon: 'briefcase-outline',
  },
  {
    label: 'Công nợ & Nhắc nợ',
    subtitle: 'Theo dõi khoản quá hạn, ghi nhận thu tiền & nhắc nợ',
    route: 'DebtReminders',
    icon: 'time-outline',
  },
  {
    label: 'Tài chính & Chi phí',
    subtitle: 'Số dư ngân hàng, giao dịch sao kê và sổ chi phí',
    route: 'Finance',
    icon: 'wallet-outline',
  },
  {
    label: 'Lịch pháp lý & Tờ khai thuế',
    subtitle: 'Kỳ nghĩa vụ pháp lý và Tờ khai GTGT 01/GTGT',
    route: 'TaxCalendar',
    icon: 'calendar-outline',
  },
  {
    label: 'Trợ lý OPC SmartOffice',
    subtitle: 'Tra cứu nhanh dòng tiền, công nợ và thuế thời gian thực',
    route: 'Copilot',
    icon: 'sparkles-outline',
  },
  {
    label: 'Hồ sơ doanh nghiệp & Bảo mật',
    subtitle: 'Cập nhật thông tin pháp nhân và đổi mật khẩu',
    route: 'Profile',
    icon: 'person-circle-outline',
  },
];

type StackNav = NativeStackNavigationProp<MainStackParamList>;

export const MenuScreen: React.FC = () => {
  const navigation = useNavigation<StackNav>();
  const { user, company, signOut, refreshSession } = useAuth();
  const { unreadNotifications } = useBadges();
  const [apiUrl, setApiUrl] = useState<string>('');
  const [editingServer, setEditingServer] = useState<boolean>(false);
  const [draftApiUrl, setDraftApiUrl] = useState<string>('');
  const [isLoggingOut, setIsLoggingOut] = useState<boolean>(false);

  useEffect(() => {
    void getApiBaseUrl().then((url) => {
      setApiUrl(url);
      setDraftApiUrl(url);
    });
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
      <ScreenHeader title="Danh mục & Hồ sơ" subtitle="Toàn bộ phân hệ OPC SmartOffice" />

      <ScrollView contentContainerStyle={styles.content}>
        <TouchableOpacity activeOpacity={0.82} onPress={() => navigation.navigate('Profile')}>
          <AppCard style={styles.profileCard}>
            <UserAvatar size="lg" showOnlineDot />
            <View style={styles.profileInfo}>
              <Text style={styles.name}>
                {company?.representative || user?.fullName || user?.username || 'Anh Minh'}
              </Text>
              <Text style={styles.role} numberOfLines={2}>
                {company?.companyName || 'Công ty TNHH Một thành viên Minh Software'}
              </Text>
              <Text style={styles.meta}>
                MST: {company?.taxCode || '0319002001'} • Chạm để sửa hồ sơ
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
          </AppCard>
        </TouchableOpacity>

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
                <View style={styles.rowTextWrap}>
                  <Text style={styles.rowLabel}>{item.label}</Text>
                  <Text style={styles.rowSub} numberOfLines={1}>
                    {item.subtitle}
                  </Text>
                </View>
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

        <AppCard style={styles.serverCard}>
          <View style={styles.serverHead}>
            <View style={styles.serverRow}>
              <Ionicons name="server-outline" size={16} color={COLORS.primary} />
              <Text style={styles.serverTitle}>Máy chủ đang kết nối</Text>
            </View>
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => setEditingServer((prev) => !prev)}
            >
              <Text style={styles.serverEditLink}>
                {editingServer ? 'Thu gọn' : 'Đổi IP'}
              </Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.serverUrl}>{apiUrl || 'Đang tải...'}</Text>

          {editingServer && (
            <View style={styles.serverEditBox}>
              <TextInput
                value={draftApiUrl}
                onChangeText={setDraftApiUrl}
                placeholder="Ví dụ: 192.168.110.179"
                placeholderTextColor={COLORS.textMuted}
                autoCapitalize="none"
                autoCorrect={false}
                style={styles.serverInput}
              />
              <View style={styles.serverBtns}>
                <AppButton
                  title="Tự nhận IP LAN"
                  variant="secondary"
                  onPress={async () => {
                    const next = await setApiBaseUrlOverride('');
                    setApiUrl(next);
                    setDraftApiUrl(next);
                    await refreshSession();
                    Alert.alert('Đã đồng bộ IP', `Đang dùng máy chủ:\n${next}`);
                  }}
                  style={styles.flexBtn}
                />
                <AppButton
                  title="Lưu IP"
                  onPress={async () => {
                    const next = await setApiBaseUrlOverride(draftApiUrl);
                    setApiUrl(next);
                    setDraftApiUrl(next);
                    setEditingServer(false);
                    await refreshSession();
                    Alert.alert('Thành công', `Đã chuyển máy chủ sang:\n${next}`);
                  }}
                  style={styles.flexBtn}
                />
              </View>
            </View>
          )}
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
  meta: { fontSize: FONT_SIZE.xs, color: COLORS.primary, fontWeight: '600', marginTop: 4 },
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
    paddingVertical: 11,
    gap: 8,
  },
  listRowBorder: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  listRowLeft: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, flex: 1 },
  rowTextWrap: { flex: 1 },
  rowRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rowIcon: {
    width: 34,
    height: 34,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLabel: { fontSize: FONT_SIZE.md, fontWeight: '700', color: COLORS.textPrimary },
  rowSub: { fontSize: FONT_SIZE.xs, color: COLORS.textMuted, marginTop: 1 },
  serverCard: { gap: 8 },
  serverHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  serverRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
  serverTitle: { fontSize: FONT_SIZE.sm, fontWeight: '700', color: COLORS.textPrimary },
  serverEditLink: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.primary },
  serverUrl: { fontSize: FONT_SIZE.xs, color: COLORS.textMuted },
  serverEditBox: { gap: 8, marginTop: 4 },
  serverInput: {
    minHeight: 40,
    paddingHorizontal: SPACING.md,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.md,
    fontSize: FONT_SIZE.sm,
    color: COLORS.textPrimary,
  },
  serverBtns: { flexDirection: 'row', gap: 8 },
  flexBtn: { flex: 1 },
});
