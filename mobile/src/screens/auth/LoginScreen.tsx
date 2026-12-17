// src/screens/auth/LoginScreen.tsx
import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppButton, AppCard, BrandLogo } from '../../components/common';
import { useAuth } from '../../context/AuthContext';
import { COLORS } from '../../theme/colors';
import { FONT_SIZE, RADIUS, SPACING } from '../../theme/tokens';
import {
  getApiBaseUrl,
  getRememberedUsername,
  setApiBaseUrlOverride,
  setRememberedUsername,
} from '../../utils/storage';

export const LoginScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const { signIn } = useAuth();

  const [usernameOrEmail, setUsernameOrEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [rememberAccount, setRememberAccount] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>('');

  const [showServerConfig, setShowServerConfig] = useState<boolean>(false);
  const [serverUrl, setServerUrl] = useState<string>('');
  const [serverSavedNotice, setServerSavedNotice] = useState<string>('');

  useEffect(() => {
    const loadSaved = async () => {
      const [savedUser, currentApi] = await Promise.all([
        getRememberedUsername(),
        getApiBaseUrl(),
      ]);
      if (savedUser) setUsernameOrEmail(savedUser);
      setServerUrl(currentApi);
    };
    void loadSaved();
  }, []);

  const handleSaveServerUrl = async () => {
    const saved = await setApiBaseUrlOverride(serverUrl);
    setServerUrl(saved);
    setServerSavedNotice(`Đã áp dụng: ${saved}`);
    setErrorMessage('');
  };

  const handleSubmit = async () => {
    if (!usernameOrEmail.trim()) {
      setErrorMessage('Vui lòng nhập tên đăng nhập hoặc email.');
      return;
    }
    if (!password) {
      setErrorMessage('Vui lòng nhập mật khẩu.');
      return;
    }

    setErrorMessage('');
    setIsSubmitting(true);
    try {
      if (rememberAccount) {
        await setRememberedUsername(usernameOrEmail);
      } else {
        await setRememberedUsername('');
      }

      const res = await signIn({ usernameOrEmail, password });
      if (!res.success) {
        setErrorMessage(res.message || 'Đăng nhập thất bại. Vui lòng kiểm tra lại thông tin.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <View style={styles.root}>
      {/* Thanh tiêu đề trên cùng đồng bộ phong cách chính quy OPC SmartOffice */}
      <View style={[styles.topBand, { paddingTop: Math.max(insets.top, 14) + 10 }]}>
        <BrandLogo
          variant="dark"
          subtitle="Văn phòng số thông minh cho OPC"
        />
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom, 20) + 20 },
          ]}
          keyboardShouldPersistTaps="handled"
        >
          <AppCard style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={styles.lockBadge}>
                <Ionicons name="lock-closed-outline" size={22} color={COLORS.primary} />
              </View>
              <Text style={styles.heading}>Đăng nhập hệ thống</Text>
              <Text style={styles.subheading}>
                Kết nối sổ sách kế toán, hóa đơn OCR và phê duyệt di động
              </Text>
            </View>

            {Boolean(errorMessage) && (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle-outline" size={18} color={COLORS.danger} />
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            )}

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>TÊN ĐĂNG NHẬP HOẶC EMAIL</Text>
              <View style={styles.inputWrap}>
                <Ionicons name="person-outline" size={18} color={COLORS.textMuted} />
                <TextInput
                  value={usernameOrEmail}
                  onChangeText={setUsernameOrEmail}
                  placeholder="Nhập tên đăng nhập hoặc email"
                  placeholderTextColor={COLORS.textMuted}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="email-address"
                  returnKeyType="next"
                  style={styles.input}
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>MẬT KHẨU</Text>
              <View style={styles.inputWrap}>
                <Ionicons name="key-outline" size={18} color={COLORS.textMuted} />
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Nhập mật khẩu"
                  placeholderTextColor={COLORS.textMuted}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  returnKeyType="done"
                  onSubmitEditing={() => void handleSubmit()}
                  style={styles.input}
                />
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => setShowPassword((prev) => !prev)}
                  hitSlop={8}
                >
                  <Ionicons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={19}
                    color={COLORS.textMuted}
                  />
                </TouchableOpacity>
              </View>
            </View>

            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => setRememberAccount((prev) => !prev)}
              style={styles.rememberRow}
            >
              <View style={[styles.checkbox, rememberAccount && styles.checkboxChecked]}>
                {rememberAccount && (
                  <Ionicons name="checkmark" size={13} color={COLORS.textInverse} />
                )}
              </View>
              <Text style={styles.rememberText}>Ghi nhớ đăng nhập trên thiết bị này</Text>
            </TouchableOpacity>

            <AppButton
              title={isSubmitting ? 'Đang xác thực...' : 'Đăng nhập vào hệ thống'}
              onPress={() => void handleSubmit()}
              isLoading={isSubmitting}
              fullWidth
              style={styles.submitBtn}
              leftIcon={
                <Ionicons name="log-in-outline" size={18} color={COLORS.textInverse} />
              }
            />

            <View style={styles.divider} />

            {/* Cấu hình nhanh địa chỉ máy chủ LAN khi chạy Expo Go trên điện thoại thật */}
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => setShowServerConfig((prev) => !prev)}
              style={styles.serverToggle}
            >
              <View style={styles.serverToggleLeft}>
                <Ionicons name="server-outline" size={15} color={COLORS.textSecondary} />
                <Text style={styles.serverToggleText}>Cấu hình địa chỉ máy chủ LAN</Text>
              </View>
              <Ionicons
                name={showServerConfig ? 'chevron-up' : 'chevron-down'}
                size={16}
                color={COLORS.textMuted}
              />
            </TouchableOpacity>

            {showServerConfig && (
              <View style={styles.serverBox}>
                <Text style={styles.serverHint}>
                  Khi test trên iPhone/Android (Expo Go), nhập IP Wi-Fi máy tính chạy Backend cổng
                  8080:
                </Text>
                <TextInput
                  value={serverUrl}
                  onChangeText={(val) => {
                    setServerUrl(val);
                    setServerSavedNotice('');
                  }}
                  placeholder="http://192.168.1.100:8080/api/v1"
                  placeholderTextColor={COLORS.textMuted}
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={styles.serverInput}
                />
                <AppButton
                  title="Áp dụng địa chỉ máy chủ"
                  variant="secondary"
                  onPress={() => void handleSaveServerUrl()}
                />
                <AppButton
                  title="Tự động nhận lại IP mặc định"
                  variant="ghost"
                  onPress={async () => {
                    const resetUrl = await setApiBaseUrlOverride('');
                    setServerUrl(resetUrl);
                    setServerSavedNotice(`Đã đặt lại tự động: ${resetUrl}`);
                    setErrorMessage('');
                  }}
                />
                {Boolean(serverSavedNotice) && (
                  <Text style={styles.serverSaved}>{serverSavedNotice}</Text>
                )}
              </View>
            )}
          </AppCard>

          <Text style={styles.footerText}>
            OPC SmartOffice Mobile • Minh Software (OPC)
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  flex: {
    flex: 1,
  },
  topBand: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.xl,
    paddingBottom: SPACING.xl,
  },
  scrollContent: {
    padding: SPACING.lg,
    paddingTop: SPACING.xl,
  },
  card: {
    padding: SPACING.xl,
  },
  cardHeader: {
    alignItems: 'center',
    marginBottom: SPACING.xl,
  },
  lockBadge: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.md,
  },
  heading: {
    fontSize: FONT_SIZE.xxl,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  subheading: {
    fontSize: FONT_SIZE.sm,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 18,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.dangerBg,
    borderWidth: 1,
    borderColor: COLORS.dangerBorder,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    marginBottom: SPACING.lg,
  },
  errorText: {
    flex: 1,
    fontSize: FONT_SIZE.sm,
    color: COLORS.danger,
    fontWeight: '600',
  },
  fieldGroup: {
    marginBottom: SPACING.lg,
  },
  label: {
    fontSize: FONT_SIZE.xs,
    fontWeight: '700',
    color: COLORS.textSecondary,
    letterSpacing: 0.4,
    marginBottom: 6,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 46,
    paddingHorizontal: SPACING.md,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.lg,
  },
  input: {
    flex: 1,
    fontSize: FONT_SIZE.md,
    color: COLORS.textPrimary,
    paddingVertical: 10,
  },
  rememberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: SPACING.xl,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: RADIUS.sm,
    borderWidth: 1.5,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surface,
  },
  checkboxChecked: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  rememberText: {
    fontSize: FONT_SIZE.sm,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  submitBtn: {
    marginBottom: SPACING.md,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: SPACING.md,
  },
  serverToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  serverToggleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  serverToggleText: {
    fontSize: FONT_SIZE.sm,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  serverBox: {
    marginTop: SPACING.md,
    padding: SPACING.md,
    backgroundColor: COLORS.background,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: SPACING.sm,
  },
  serverHint: {
    fontSize: FONT_SIZE.xs,
    color: COLORS.textMuted,
    lineHeight: 16,
  },
  serverInput: {
    minHeight: 42,
    paddingHorizontal: SPACING.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.md,
    fontSize: FONT_SIZE.sm,
    color: COLORS.textPrimary,
  },
  serverSaved: {
    fontSize: FONT_SIZE.xs,
    color: COLORS.success,
    fontWeight: '600',
  },
  footerText: {
    textAlign: 'center',
    fontSize: FONT_SIZE.xs,
    color: COLORS.textMuted,
    marginTop: SPACING.xl,
  },
});
