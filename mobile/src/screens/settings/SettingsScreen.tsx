// src/screens/settings/SettingsScreen.tsx
import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AppButton, AppCard, ScreenHeader, SkeletonBox, StatusBadge } from '../../components/common';
import { useAuth } from '../../context/AuthContext';
import type { MainStackParamList } from '../../navigation/RootNavigator';
import { getSystemConfig, type SystemConfigData } from '../../services/authService';
import { COLORS } from '../../theme/colors';
import { FONT_SIZE, RADIUS, SPACING } from '../../theme/tokens';
import { getJsonStorage, getScopedStorageKey, setJsonStorage, STORAGE_KEYS } from '../../utils/storage';

type SettingsTab = 'rules' | 'sandbox';
type StackNav = NativeStackNavigationProp<MainStackParamList>;

interface SettingsRulesConfig {
  hitlEnabled: boolean;
  debtThreshold: number;
  vatRate: string;
  reconcileFrequency: string;
}

const DEFAULT_RULES: SettingsRulesConfig = {
  hitlEnabled: true,
  debtThreshold: 30,
  vatRate: '10% (Dịch vụ & Sản phẩm CNTT)',
  reconcileFrequency: 'Hàng ngày lúc 08:00 sáng',
};

const VAT_RATE_OPTIONS = [
  '10% (Dịch vụ & Sản phẩm CNTT)',
  '8% (Thuế suất ưu đãi theo NQ)',
  '0% (Dịch vụ phần mềm xuất khẩu)',
  'Không chịu thuế',
];

const RECONCILE_FREQ_OPTIONS = [
  'Hàng ngày lúc 08:00 sáng',
  'Mỗi 6 tiếng một lần',
  'Mỗi tuần một lần (Thứ Hai)',
  'Chỉ đối soát thủ công',
];

const MODULE_LABELS: Record<string, string> = {
  customers: 'Khách hàng',
  quotes: 'Báo giá',
  contracts: 'Hợp đồng',
  salesInvoices: 'Hóa đơn bán ra',
  receivables: 'Công nợ phải thu',
  digitalSigningSandbox: 'Ký số Sandbox',
};

export const SettingsScreen: React.FC = () => {
  const navigation = useNavigation<StackNav>();
  const { user, company } = useAuth();
  const rulesStorageKey = getScopedStorageKey(STORAGE_KEYS.SETTINGS_RULES, company?.id, user?.id);

  const [tab, setTab] = useState<SettingsTab>('rules');
  const [rules, setRules] = useState<SettingsRulesConfig>(DEFAULT_RULES);
  const [isSavingRules, setIsSavingRules] = useState<boolean>(false);

  const [systemConfig, setSystemConfig] = useState<SystemConfigData | null>(null);
  const [isLoadingSys, setIsLoadingSys] = useState<boolean>(false);
  const [webhookRotatedCount, setWebhookRotatedCount] = useState<number>(0);

  const loadSystemConfig = useCallback(async (showFeedback = false) => {
    setIsLoadingSys(true);
    try {
      const res = await getSystemConfig();
      if (res.success && res.data) {
        setSystemConfig(res.data);
        if (showFeedback) {
          Alert.alert(
            'Kết nối ổn định',
            `${res.data.systemName} v${res.data.version} (Năm tài chính ${res.data.fiscalYear}) đang hoạt động bình thường.`
          );
        }
      } else if (showFeedback) {
        Alert.alert('Lỗi', res.message || 'Không thể kiểm tra cấu hình hệ thống.');
      }
    } finally {
      setIsLoadingSys(false);
    }
  }, []);

  useEffect(() => {
    void getJsonStorage<SettingsRulesConfig>(rulesStorageKey, DEFAULT_RULES).then((saved) =>
      setRules(saved)
    );
    void loadSystemConfig(false);
  }, [loadSystemConfig, rulesStorageKey]);

  const handleSaveRules = async () => {
    setIsSavingRules(true);
    try {
      await setJsonStorage(rulesStorageKey, rules);
      Alert.alert('Thành công', 'Đã lưu quy tắc kiểm soát & tự động hóa!');
    } finally {
      setIsSavingRules(false);
    }
  };

  const modulesList = systemConfig?.modules ? Object.entries(systemConfig.modules) : [];
  const docInboxEmail = company?.email || user?.email || 'Chưa cấu hình email doanh nghiệp';

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Cài đặt & Cấu hình"
        subtitle="Quy tắc HITL & Sandbox"
        onPressBack={() => navigation.goBack()}
      />

      <View style={styles.tabSwitch}>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => setTab('rules')}
          style={[styles.tabBtn, tab === 'rules' && styles.tabBtnActive]}
        >
          <Ionicons
            name="shield-checkmark-outline"
            size={15}
            color={tab === 'rules' ? COLORS.primary : COLORS.textMuted}
          />
          <Text style={[styles.tabText, tab === 'rules' && styles.tabTextActive]}>
            Quy tắc phê duyệt
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => setTab('sandbox')}
          style={[styles.tabBtn, tab === 'sandbox' && styles.tabBtnActive]}
        >
          <Ionicons
            name="hardware-chip-outline"
            size={15}
            color={tab === 'sandbox' ? COLORS.primary : COLORS.textMuted}
          />
          <Text style={[styles.tabText, tab === 'sandbox' && styles.tabTextActive]}>
            Hệ thống &amp; Sandbox
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {tab === 'rules' ? (
          <>
            <AppCard style={styles.card}>
              <View style={styles.hitlHead}>
                <View style={styles.flex}>
                  <View style={styles.rowGap}>
                    <Text style={styles.cardTitle}>Quy trình kiểm soát HITL</Text>
                    <StatusBadge
                      label={rules.hitlEnabled ? 'Đang Bật' : 'Đang Tắt'}
                      tone={rules.hitlEnabled ? 'success' : 'neutral'}
                    />
                  </View>
                  <Text style={styles.descText}>
                    Bắt buộc chủ doanh nghiệp ({company?.representative || user?.fullName || 'Chủ doanh nghiệp'}) duyệt
                    thủ công trước khi gửi email nhắc nợ hoặc chốt tờ khai thuế.
                  </Text>
                </View>
                <Switch
                  value={rules.hitlEnabled}
                  onValueChange={(v) => setRules((prev) => ({ ...prev, hitlEnabled: v }))}
                  trackColor={{ false: COLORS.borderStrong, true: COLORS.primaryAccent }}
                  thumbColor={COLORS.surface}
                />
              </View>
            </AppCard>

            <AppCard style={styles.card}>
              <Text style={styles.label}>Ngưỡng cảnh báo công nợ quá hạn (ngày)</Text>
              <TextInput
                value={String(rules.debtThreshold)}
                onChangeText={(v) =>
                  setRules((prev) => ({
                    ...prev,
                    debtThreshold: Math.max(1, Number(v.replace(/[^\d]/g, '')) || 30),
                  }))
                }
                keyboardType="numeric"
                style={styles.input}
              />
              <Text style={styles.hintText}>
                Tự động soạn thảo bản nháp nhắc nợ khi hóa đơn trễ hạn theo ngưỡng cài đặt.
              </Text>

              <Text style={styles.label}>Thuế suất GTGT mặc định</Text>
              <View style={styles.optionStack}>
                {VAT_RATE_OPTIONS.map((opt) => {
                  const active = rules.vatRate === opt;
                  return (
                    <TouchableOpacity
                      key={opt}
                      onPress={() => setRules((prev) => ({ ...prev, vatRate: opt }))}
                      style={[styles.optionRow, active && styles.optionRowActive]}
                    >
                      <Text style={[styles.optionText, active && styles.optionTextActive]}>
                        {opt}
                      </Text>
                      {active && <Ionicons name="checkmark-circle" size={16} color={COLORS.primary} />}
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.label}>Tần suất đối chiếu hóa đơn</Text>
              <View style={styles.optionStack}>
                {RECONCILE_FREQ_OPTIONS.map((opt) => {
                  const active = rules.reconcileFrequency === opt;
                  return (
                    <TouchableOpacity
                      key={opt}
                      onPress={() => setRules((prev) => ({ ...prev, reconcileFrequency: opt }))}
                      style={[styles.optionRow, active && styles.optionRowActive]}
                    >
                      <Text style={[styles.optionText, active && styles.optionTextActive]}>
                        {opt}
                      </Text>
                      {active && <Ionicons name="checkmark-circle" size={16} color={COLORS.primary} />}
                    </TouchableOpacity>
                  );
                })}
              </View>

              <AppButton
                title="Cập nhật quy tắc"
                isLoading={isSavingRules}
                onPress={() => void handleSaveRules()}
                fullWidth
                style={{ marginTop: 8 }}
              />
            </AppCard>

            <AppCard style={styles.card}>
              <Text style={styles.cardTitle}>Lối tắt cấu hình nghiệp vụ</Text>
              <View style={styles.shortcutRow}>
                <AppButton
                  title="Dịch vụ & Đơn giá"
                  variant="secondary"
                  onPress={() => navigation.navigate('BusinessHub')}
                  style={styles.flex}
                />
                <AppButton
                  title="Nhật ký hoạt động"
                  variant="secondary"
                  onPress={() => navigation.navigate('ActivityLogs')}
                  style={styles.flex}
                />
              </View>
            </AppCard>
          </>
        ) : (
          <>
            <AppCard style={styles.card}>
              <View style={styles.rowBetween}>
                <View style={styles.flex}>
                  <Text style={styles.cardTitle}>
                    {systemConfig?.systemName || 'OPC SmartOffice'}
                  </Text>
                  <Text style={styles.hintText}>
                    Phiên bản {systemConfig?.version || '1.0.0'} • Năm tài chính{' '}
                    {systemConfig?.fiscalYear || new Date().getFullYear()} •{' '}
                    {systemConfig?.currency || 'VND'}
                  </Text>
                </View>
                <TouchableOpacity
                  activeOpacity={0.8}
                  disabled={isLoadingSys}
                  onPress={() => void loadSystemConfig(true)}
                  style={styles.checkBtn}
                >
                  <Ionicons name="refresh-outline" size={14} color={COLORS.primary} />
                  <Text style={styles.checkBtnText}>
                    {isLoadingSys ? 'Kiểm tra...' : 'Kiểm tra'}
                  </Text>
                </TouchableOpacity>
              </View>

              {isLoadingSys && modulesList.length === 0 ? (
                <SkeletonBox height={52} />
              ) : (
                <View style={styles.modulesGrid}>
                  {modulesList.map(([key, st]) => (
                    <View key={key} style={styles.modulePill}>
                      <Text style={styles.moduleName}>{MODULE_LABELS[key] || key}</Text>
                      <StatusBadge
                        label={st === 'ENABLED' ? 'Đang bật' : 'Hoạt động'}
                        tone="success"
                      />
                    </View>
                  ))}
                </View>
              )}
            </AppCard>

            <AppCard style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.cardTitle}>VNPT-CA Cloud (Ký số Sandbox)</Text>
                <StatusBadge label="Đã kết nối" tone="success" />
              </View>
              <View style={styles.kvBox}>
                <Text style={styles.kvLine}>Mã thiết bị: TOKEN-OPC-2026</Text>
                <Text style={styles.kvLine}>Hiệu lực đến: 15/09/2028</Text>
                <Text style={styles.kvLine}>Chứng thư: Hợp chuẩn Bộ TT&amp;TT</Text>
              </View>
            </AppCard>

            <AppCard style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.cardTitle}>Hóa đơn điện tử (TCT)</Text>
                <StatusBadge label="Đã kết nối" tone="success" />
              </View>
              <View style={styles.kvBox}>
                <Text style={styles.kvLine}>Tiêu chuẩn: Nghị định 123/2020/NĐ-CP</Text>
                <Text style={styles.kvLine}>Mẫu số ký hiệu: 1C26TMM • Truyền T-VAN</Text>
              </View>
            </AppCard>

            <AppCard style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.cardTitle}>Hộp thư nhận chứng từ</Text>
                <StatusBadge label="Tự động nhận" tone="primary" />
              </View>
              <Text style={styles.inboxEmail}>{docInboxEmail}</Text>
              <Text style={styles.hintText}>
                Chuyển tiếp hóa đơn PDF/XML vào địa chỉ này để hệ thống tự động bóc tách OCR.
              </Text>
              <AppButton
                title="Chia sẻ địa chỉ nhận chứng từ"
                variant="secondary"
                onPress={() =>
                  void Share.share({
                    message: `Địa chỉ email nhận chứng từ hóa đơn của ${company?.companyName || 'OPC SmartOffice'}: ${docInboxEmail}`,
                  })
                }
              />
            </AppCard>

            <AppCard style={styles.card}>
              <View style={styles.rowBetween}>
                <View style={styles.flex}>
                  <Text style={styles.cardTitle}>Mã kết nối thanh toán (Webhook)</Text>
                  <Text style={styles.hintText}>
                    ••••••••••••••••••••••••••••
                    {webhookRotatedCount > 0 ? ` (Đã cấp mới #${webhookRotatedCount})` : ''}
                  </Text>
                </View>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => {
                    setWebhookRotatedCount((c) => c + 1);
                    Alert.alert('Thành công', 'Đã cấp mới mã xác thực Webhook Sandbox.');
                  }}
                  style={styles.checkBtn}
                >
                  <Text style={styles.checkBtnText}>Tạo mới</Text>
                </TouchableOpacity>
              </View>
            </AppCard>
          </>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  flex: { flex: 1 },
  tabSwitch: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    gap: SPACING.sm,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  tabBtnActive: { backgroundColor: COLORS.primarySoft, borderColor: COLORS.primaryAccent },
  tabText: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textMuted },
  tabTextActive: { color: COLORS.primary },
  content: { padding: SPACING.lg, gap: SPACING.md, paddingBottom: 32 },
  card: { padding: SPACING.md, gap: 8 },
  hitlHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardTitle: { fontSize: FONT_SIZE.sm, fontWeight: '800', color: COLORS.textPrimary },
  descText: { fontSize: FONT_SIZE.xs, color: COLORS.textSecondary, lineHeight: 17, marginTop: 4 },
  label: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textSecondary, marginTop: 4 },
  hintText: { fontSize: FONT_SIZE.xs, color: COLORS.textMuted, lineHeight: 17 },
  input: {
    minHeight: 42,
    paddingHorizontal: SPACING.md,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.md,
    fontSize: FONT_SIZE.sm,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  optionStack: { gap: 6 },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
  },
  optionRowActive: { backgroundColor: COLORS.primarySoft, borderColor: COLORS.primaryBorder },
  optionText: { fontSize: FONT_SIZE.xs, fontWeight: '600', color: COLORS.textSecondary },
  optionTextActive: { color: COLORS.primary, fontWeight: '700' },
  shortcutRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  checkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    backgroundColor: COLORS.primarySoft,
  },
  checkBtnText: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.primary },
  modulesGrid: { gap: 8, marginTop: 4 },
  modulePill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    paddingVertical: 8,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  moduleName: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textPrimary },
  kvBox: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.md,
    padding: SPACING.sm,
    gap: 4,
  },
  kvLine: { fontSize: FONT_SIZE.xs, color: COLORS.textSecondary },
  inboxEmail: { fontSize: FONT_SIZE.sm, fontWeight: '800', color: COLORS.primary },
});
