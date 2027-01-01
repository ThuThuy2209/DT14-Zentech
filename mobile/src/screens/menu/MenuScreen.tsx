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
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { useNavigation, type CompositeNavigationProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AppButton, AppCard, ScreenHeader, StatusBadge, UserAvatar } from '../../components/common';
import { useAuth } from '../../context/AuthContext';
import { useBadges } from '../../context/BadgeContext';
import type { MainStackParamList, MainTabParamList } from '../../navigation/RootNavigator';
import { getSystemConfig, type SystemConfigData } from '../../services/authService';
import { COLORS } from '../../theme/colors';
import { FONT_SIZE, RADIUS, SPACING } from '../../theme/tokens';
import { getNameInitials } from '../../utils/format';
import { getApiBaseUrl, setApiBaseUrlOverride } from '../../utils/storage';

interface MenuModuleItem {
  key?: string;
  label: string;
  subtitle: string;
  route: Exclude<keyof MainStackParamList, 'MainTabs'> | 'Approvals';
  financeTab?: 'ledger' | 'reconcile' | 'bank';
  icon: keyof typeof Ionicons.glyphMap;
  showPendingApprovals?: boolean;
}

const MENU_GROUPS: { title: string; items: MenuModuleItem[] }[] = [
  {
    title: 'Kinh doanh',
    items: [
      {
        label: 'Kinh doanh',
        subtitle: 'Dịch vụ, khách hàng, báo giá, HĐ & nghiệm thu',
        route: 'BusinessHub',
        icon: 'briefcase-outline',
      },
    ],
  },
  {
    title: 'Tài chính',
    items: [
      {
        label: 'Công nợ',
        subtitle: 'Khoản quá hạn và nhắc nợ',
        route: 'DebtReminders',
        icon: 'time-outline',
      },
    ],
  },
  {
    title: 'Ngân hàng và quỹ',
    items: [
      {
        key: 'Finance-ledger',
        label: 'Sổ Thu–Chi',
        subtitle: 'Sổ giao dịch thu–chi & chi khác',
        route: 'Finance',
        financeTab: 'ledger',
        icon: 'wallet-outline',
      },
      {
        key: 'Finance-reconcile',
        label: 'Đối chiếu sao kê',
        subtitle: 'Nạp sao kê & khớp giao dịch',
        route: 'Finance',
        financeTab: 'reconcile',
        icon: 'swap-horizontal-outline',
      },
    ],
  },
  {
    title: 'Thuế và pháp lý',
    items: [
      {
        label: 'Lịch nghĩa vụ pháp lý & Tờ khai thuế',
        subtitle: 'Lịch pháp lý, BHXH và tờ khai 01/GTGT',
        route: 'TaxCalendar',
        icon: 'calendar-outline',
      },
    ],
  },
  {
    title: 'Hộp thư và tài liệu',
    items: [
      {
        label: 'Hộp thư Email',
        subtitle: 'Đồng bộ thư đến & đẩy OCR',
        route: 'Emails',
        icon: 'mail-outline',
      },
      {
        label: 'Kho tài liệu',
        subtitle: 'Lưu trữ chứng từ và hợp đồng',
        route: 'Documents',
        icon: 'folder-open-outline',
      },
    ],
  },
  {
    title: 'Kiểm soát',
    items: [
      {
        label: 'Chờ phê duyệt',
        subtitle: 'Hóa đơn, nhắc nợ & hồ sơ cần duyệt',
        route: 'Approvals',
        icon: 'checkbox-outline',
        showPendingApprovals: true,
      },
      {
        label: 'Nhật ký hoạt động',
        subtitle: 'Lịch sử thao tác hệ thống',
        route: 'ActivityLogs',
        icon: 'time-outline',
      },
    ],
  },
];

type MenuNav = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList, 'Menu'>,
  NativeStackNavigationProp<MainStackParamList>
>;

export const MenuScreen: React.FC = () => {
  const navigation = useNavigation<MenuNav>();
  const { user, company, signOut, refreshSession } = useAuth();
  const { pendingApprovals } = useBadges();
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

        {MENU_GROUPS.map((group) => (
          <AppCard key={group.title} style={styles.listCard}>
            <Text style={styles.listTitle}>{group.title}</Text>
            {group.items.map((item, idx) => (
              <TouchableOpacity
                key={item.key || item.route}
                activeOpacity={0.78}
                onPress={() => {
                  if (item.route === 'Approvals') {
                    navigation.navigate('Approvals');
                  } else if (item.route === 'Finance') {
                    navigation.navigate('Finance', { initialTab: item.financeTab || 'ledger' });
                  } else {
                    navigation.navigate(item.route);
                  }
                }}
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
                  {item.showPendingApprovals && pendingApprovals > 0 && (
                    <StatusBadge label={`${pendingApprovals} chờ`} tone="warning" />
                  )}
                  <Ionicons name="chevron-forward" size={16} color={COLORS.textMuted} />
                </View>
              </TouchableOpacity>
            ))}
          </AppCard>
        ))}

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

        <View style={styles.logoutFooter}>
          <AppButton
            title={isLoggingOut ? 'Đang đăng xuất...' : 'Đăng xuất'}
            variant="danger"
            fullWidth
            isLoading={isLoggingOut}
            onPress={handleConfirmLogout}
            leftIcon={<Ionicons name="log-out-outline" size={18} color={COLORS.textInverse} />}
          />
          <Text style={styles.versionText}>
            Phiên bản v{sysConfig?.version || '1.0.0'}
          </Text>
        </View>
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
    fontSize: 12.5,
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
  logoutFooter: { gap: 8, alignItems: 'center' },
  versionText: {
    fontSize: FONT_SIZE.xs,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
});
