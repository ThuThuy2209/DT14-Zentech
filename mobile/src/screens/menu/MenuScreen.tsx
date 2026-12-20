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
import { getSystemConfig, type SystemConfigData } from '../../services/authService';
import { COLORS } from '../../theme/colors';
import { FONT_SIZE, RADIUS, SPACING } from '../../theme/tokens';
import { getNameInitials } from '../../utils/format';
import { getApiBaseUrl, setApiBaseUrlOverride } from '../../utils/storage';

const ACTIVE_MODULES: {
  label: string;
  subtitle: string;
  route: Exclude<keyof MainStackParamList, 'MainTabs'>;
  icon: keyof typeof Ionicons.glyphMap;
  showUnread?: boolean;
}[] = [
  {
    label: 'Báo cáo & Biểu đồ',
    subtitle: 'Thu chi, công nợ và hợp đồng',
    route: 'Reports',
    icon: 'bar-chart-outline',
  },
  {
    label: 'Kinh doanh',
    subtitle: 'Khách hàng, dịch vụ, báo giá & HĐ',
    route: 'BusinessHub',
    icon: 'briefcase-outline',
  },
  {
    label: 'Công nợ & Nhắc nợ',
    subtitle: 'Khoản quá hạn và thu tiền',
    route: 'DebtReminders',
    icon: 'time-outline',
  },
  {
    label: 'Tài chính & Chi phí',
    subtitle: 'Ngân hàng và sổ chi phí',
    route: 'Finance',
    icon: 'wallet-outline',
  },
  {
    label: 'Pháp lý & Thuế',
    subtitle: 'Lịch nghĩa vụ và tờ khai GTGT',
    route: 'TaxCalendar',
    icon: 'calendar-outline',
  },
  {
    label: 'Kho tài liệu',
    subtitle: 'Lưu trữ chứng từ và hợp đồng',
    route: 'Documents',
    icon: 'folder-open-outline',
  },
  {
    label: 'Hộp thư Email (IMAP)',
    subtitle: 'Đồng bộ thư đến & đẩy OCR',
    route: 'Emails',
    icon: 'mail-outline',
  },
  {
    label: 'Nhật ký hoạt động',
    subtitle: 'Lịch sử thao tác hệ thống',
    route: 'ActivityLogs',
    icon: 'list-outline',
  },
  {
    label: 'Cài đặt & Cấu hình',
    subtitle: 'Quy tắc HITL, Sandbox & Webhook',
    route: 'Settings',
    icon: 'settings-outline',
  },
  {
    label: 'Thông báo',
    subtitle: 'Cảnh báo hạn thuế, công nợ',
    route: 'Notifications',
    icon: 'notifications-outline',
    showUnread: true,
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
  const [sysConfig, setSysConfig] = useState<SystemConfigData | null>(null);

  useEffect(() => {
    void getApiBaseUrl().then((url) => {
      setApiUrl(url);
      setDraftApiUrl(url);
    });
    void getSystemConfig().then((res) => {
      if (res.success && res.data) {
        setSysConfig(res.data);
      }
    });
  }, []);

  const handleConfirmLogout = () => {
    Alert.alert('Đăng xuất?', 'Bạn muốn đăng xuất khỏi tài khoản hiện tại?', [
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
    ]);
  };

  return (
    <View style={styles.root}>
      <ScreenHeader title="Danh mục & Hồ sơ" subtitle="Quản trị & nghiệp vụ" />

      <ScrollView contentContainerStyle={styles.content}>
        <TouchableOpacity activeOpacity={0.82} onPress={() => navigation.navigate('Profile')}>
          <AppCard style={styles.profileCard}>
            <UserAvatar
              size="lg"
              showOnlineDot
              initials={getNameInitials(
                company?.representative || user?.fullName || user?.username,
                'DN'
              )}
            />
            <View style={styles.profileInfo}>
              <Text style={styles.name} numberOfLines={1}>
                {company?.representative || user?.fullName || user?.username || 'Chủ doanh nghiệp'}
              </Text>
              <Text style={styles.role} numberOfLines={1}>
                {company?.companyName || 'Doanh nghiệp OPC'}
              </Text>
              <Text style={styles.meta} numberOfLines={1}>
                MST: {company?.taxCode || 'Chưa cập nhật'} • Hồ sơ &amp; Bảo mật
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
          </AppCard>
        </TouchableOpacity>

        <AppCard style={styles.listCard}>
          <Text style={styles.listTitle}>Phân hệ nghiệp vụ</Text>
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
                  <Text style={styles.rowLabel} numberOfLines={1}>
                    {item.label}
                  </Text>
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
          <View style={styles.serverRow}>
            <Ionicons name="shield-checkmark-outline" size={16} color={COLORS.primary} />
            <Text style={styles.serverTitle}>Thông tin hệ thống &amp; Phê duyệt</Text>
          </View>
          <View style={styles.sysGrid}>
            <View style={styles.sysRow}>
              <Text style={styles.sysKey}>Phiên bản</Text>
              <Text style={styles.sysVal}>
                {sysConfig?.systemName || 'OPC SmartOffice'} ({sysConfig?.version || 'v1.0'})
              </Text>
            </View>
            <View style={styles.sysRow}>
              <Text style={styles.sysKey}>Năm tài chính</Text>
              <Text style={styles.sysVal}>
                {sysConfig?.fiscalYear || new Date().getFullYear()} • {sysConfig?.currency || 'VND'}
              </Text>
            </View>
            <View style={styles.sysRow}>
              <Text style={styles.sysKey}>Người duyệt HITL</Text>
              <Text style={styles.sysVal}>
                {company?.representative || user?.fullName || user?.username || 'Chủ doanh nghiệp'} (Giám đốc)
              </Text>
            </View>
            {sysConfig?.modules && Object.keys(sysConfig.modules).length > 0 && (
              <View style={styles.sysRow}>
                <Text style={styles.sysKey}>Phân hệ kích hoạt</Text>
                <Text style={styles.sysVal}>{Object.keys(sysConfig.modules).length} module</Text>
              </View>
            )}
          </View>
        </AppCard>

        <AppCard style={styles.serverCard}>
          <View style={styles.serverHead}>
            <View style={styles.serverRow}>
              <Ionicons name="server-outline" size={16} color={COLORS.primary} />
              <Text style={styles.serverTitle}>Máy chủ kết nối</Text>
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
          <Text style={styles.serverUrl} numberOfLines={1}>
            {apiUrl || 'Đang tải...'}
          </Text>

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
                  title="Tự nhận IP"
                  variant="secondary"
                  onPress={async () => {
                    const next = await setApiBaseUrlOverride('');
                    setApiUrl(next);
                    setDraftApiUrl(next);
                    await refreshSession();
                    Alert.alert('Đã đồng bộ IP', `Máy chủ:\n${next}`);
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
                    Alert.alert('Thành công', `Máy chủ:\n${next}`);
                  }}
                  style={styles.flexBtn}
                />
              </View>
            </View>
          )}
        </AppCard>

        <AppButton
          title={isLoggingOut ? 'Đang đăng xuất...' : 'Đăng xuất'}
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
  profileInfo: { flex: 1, flexShrink: 1 },
  name: { fontSize: FONT_SIZE.lg, fontWeight: '800', color: COLORS.textPrimary },
  role: { fontSize: FONT_SIZE.xs, color: COLORS.textSecondary, marginTop: 2 },
  meta: { fontSize: FONT_SIZE.xs, color: COLORS.primary, fontWeight: '700', marginTop: 4 },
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
  listRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    flex: 1,
    flexShrink: 1,
  },
  rowTextWrap: { flex: 1, flexShrink: 1 },
  rowRight: { flexShrink: 0, flexDirection: 'row', alignItems: 'center', gap: 6 },
  rowIcon: {
    width: 34,
    height: 34,
    flexShrink: 0,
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
  sysGrid: {
    marginTop: 2,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.sm,
    gap: 6,
  },
  sysRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sysKey: { fontSize: FONT_SIZE.xs, color: COLORS.textMuted },
  sysVal: {
    fontSize: FONT_SIZE.xs,
    fontWeight: '700',
    color: COLORS.textPrimary,
    flexShrink: 1,
    textAlign: 'right',
  },
});
