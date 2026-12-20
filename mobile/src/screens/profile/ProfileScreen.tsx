// src/screens/profile/ProfileScreen.tsx
import React, { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import {
  AppButton,
  AppCard,
  AppModal,
  ScreenHeader,
  StatusBadge,
  UserAvatar,
} from '../../components/common';
import { useAuth } from '../../context/AuthContext';
import { changePassword, updateCompany } from '../../services/authService';
import { COLORS } from '../../theme/colors';
import { FONT_SIZE, RADIUS, SPACING } from '../../theme/tokens';
import { getNameInitials } from '../../utils/format';

export const ProfileScreen: React.FC = () => {
  const navigation = useNavigation();
  const { user, company, refreshSession } = useAuth();

  const [companyName, setCompanyName] = useState<string>(company?.companyName || '');
  const [representative, setRepresentative] = useState<string>(
    company?.representative || user?.fullName || ''
  );
  const [phone, setPhone] = useState<string>(company?.phone || '');
  const [email, setEmail] = useState<string>(company?.email || user?.email || '');
  const [address, setAddress] = useState<string>(company?.address || '');
  const [isSavingInfo, setIsSavingInfo] = useState<boolean>(false);

  const [currentPassword, setCurrentPassword] = useState<string>('');
  const [newPassword, setNewPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [isChangingPass, setIsChangingPass] = useState<boolean>(false);
  const [licenseOpen, setLicenseOpen] = useState<boolean>(false);

  useEffect(() => {
    if (company) {
      setCompanyName(company.companyName || '');
      setRepresentative(company.representative || user?.fullName || '');
      setPhone(company.phone || '');
      setEmail(company.email || user?.email || '');
      setAddress(company.address || '');
    }
  }, [company, user?.email, user?.fullName]);

  const handleSaveCompany = async () => {
    if (!companyName.trim()) {
      Alert.alert('Thiếu thông tin', 'Tên doanh nghiệp không được để trống.');
      return;
    }
    setIsSavingInfo(true);
    try {
      const res = await updateCompany({
        companyName: companyName.trim(),
        representative: representative.trim() || undefined,
        phone: phone.trim() || undefined,
        email: email.trim() || undefined,
        address: address.trim() || undefined,
      });
      if (res.success) {
        await refreshSession();
        Alert.alert('Thành công', 'Đã cập nhật thông tin pháp lý doanh nghiệp!');
      } else {
        Alert.alert('Lỗi', res.message || 'Không thể cập nhật thông tin.');
      }
    } finally {
      setIsSavingInfo(false);
    }
  };

  const handleChangePassword = async () => {
    if (!currentPassword || !newPassword) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập đầy đủ mật khẩu hiện tại và mật khẩu mới.');
      return;
    }
    if (newPassword.length < 6) {
      Alert.alert('Mật khẩu quá ngắn', 'Mật khẩu mới cần ít nhất 6 ký tự.');
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert('Không khớp', 'Xác nhận mật khẩu mới không trùng khớp.');
      return;
    }
    setIsChangingPass(true);
    try {
      const res = await changePassword({ currentPassword, newPassword });
      if (res.success) {
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        Alert.alert('Thành công', 'Đã đổi mật khẩu tài khoản thành công!');
      } else {
        Alert.alert('Lỗi', res.message || 'Đổi mật khẩu thất bại. Kiểm tra lại mật khẩu cũ.');
      }
    } finally {
      setIsChangingPass(false);
    }
  };

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Hồ sơ & Bảo mật"
        subtitle="Pháp nhân & tài khoản"
        onPressBack={() => navigation.goBack()}
      />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <AppCard style={styles.bannerWrapCard}>
            <View style={styles.bannerCard}>
              <UserAvatar
                size="lg"
                showOnlineDot
                initials={getNameInitials(representative || user?.username, 'DN')}
              />
              <View style={styles.flex}>
                <Text style={styles.name}>
                  {representative || user?.username || 'Chủ doanh nghiệp'}
                </Text>
                <Text style={styles.role}>Chủ sở hữu &amp; Giám đốc (OPC)</Text>
                <View style={{ marginTop: 6 }}>
                  <StatusBadge
                    label={`MST: ${company?.taxCode || 'Chưa cập nhật'}`}
                    tone="primary"
                  />
                </View>
              </View>
            </View>
            <AppButton
              title="Xem giấy phép ĐKKD điện tử"
              variant="secondary"
              onPress={() => setLicenseOpen(true)}
              fullWidth
              leftIcon={<Ionicons name="document-text-outline" size={16} color={COLORS.primary} />}
            />
          </AppCard>

          <AppCard style={styles.formCard}>
            <View style={styles.sectionHead}>
              <Ionicons name="business-outline" size={18} color={COLORS.primary} />
              <Text style={styles.sectionTitle}>Thông tin doanh nghiệp</Text>
            </View>

            <Text style={styles.label}>Tên doanh nghiệp *</Text>
            <TextInput
              value={companyName}
              onChangeText={setCompanyName}
              style={styles.input}
            />

            <Text style={styles.label}>Người đại diện pháp luật</Text>
            <TextInput
              value={representative}
              onChangeText={setRepresentative}
              style={styles.input}
            />

            <Text style={styles.label}>Số điện thoại</Text>
            <TextInput
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              style={styles.input}
            />

            <Text style={styles.label}>Email doanh nghiệp</Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              style={styles.input}
            />

            <Text style={styles.label}>Địa chỉ trụ sở</Text>
            <TextInput
              value={address}
              onChangeText={setAddress}
              multiline
              style={[styles.input, { minHeight: 68 }]}
              textAlignVertical="top"
            />

            <AppButton
              title={isSavingInfo ? 'Đang lưu...' : 'Lưu thông tin'}
              isLoading={isSavingInfo}
              onPress={() => void handleSaveCompany()}
              fullWidth
              style={{ marginTop: 6 }}
            />
          </AppCard>

          <AppCard style={styles.formCard}>
            <View style={styles.sectionHead}>
              <Ionicons name="key-outline" size={18} color={COLORS.primary} />
              <Text style={styles.sectionTitle}>Đổi mật khẩu đăng nhập</Text>
            </View>

            <Text style={styles.label}>Mật khẩu hiện tại *</Text>
            <TextInput
              value={currentPassword}
              onChangeText={setCurrentPassword}
              secureTextEntry
              autoCapitalize="none"
              style={styles.input}
            />

            <Text style={styles.label}>Mật khẩu mới *</Text>
            <TextInput
              value={newPassword}
              onChangeText={setNewPassword}
              secureTextEntry
              autoCapitalize="none"
              style={styles.input}
            />

            <Text style={styles.label}>Xác nhận mật khẩu mới *</Text>
            <TextInput
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry
              autoCapitalize="none"
              style={styles.input}
            />

            <AppButton
              title={isChangingPass ? 'Đang cập nhật...' : 'Cập nhật mật khẩu'}
              variant="secondary"
              isLoading={isChangingPass}
              onPress={() => void handleChangePassword()}
              fullWidth
              style={{ marginTop: 6 }}
            />
          </AppCard>

          <AppCard style={styles.hitlCard}>
            <View style={styles.sectionHead}>
              <Ionicons name="shield-checkmark-outline" size={18} color={COLORS.primary} />
              <Text style={styles.sectionTitle}>Quy trình kiểm soát &amp; phê duyệt</Text>
            </View>
            <Text style={styles.hitlDesc}>
              100% quyết định pháp lý và giao dịch tài chính đều qua bước duyệt của chủ doanh
              nghiệp ({representative || user?.username || 'Chủ doanh nghiệp'}), bảo đảm an toàn
              pháp lý cao nhất cho doanh nghiệp một thành viên.
            </Text>
          </AppCard>
        </ScrollView>
      </KeyboardAvoidingView>

      <AppModal
        visible={licenseOpen}
        title="Giấy chứng nhận ĐKKD"
        subtitle="Bản sao điện tử từ Cổng Dịch vụ công Quốc gia"
        onClose={() => setLicenseOpen(false)}
        footer={<AppButton title="Đóng" onPress={() => setLicenseOpen(false)} fullWidth />}
      >
        <View style={styles.licHead}>
          <Text style={styles.licNational}>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</Text>
          <Text style={styles.licMotto}>Độc lập - Tự do - Hạnh phúc</Text>
          <Text style={styles.licTitle}>GIẤY CHỨNG NHẬN ĐĂNG KÝ DOANH NGHIỆP</Text>
          <Text style={styles.licMotto}>CÔNG TY TRÁCH NHIỆM HỮU HẠN MỘT THÀNH VIÊN</Text>
        </View>

        <View style={styles.licBody}>
          <View style={styles.licRow}>
            <Text style={styles.licKey}>Mã số doanh nghiệp</Text>
            <Text style={styles.licVal}>
              {company?.taxCode || 'Chưa cập nhật'} (Cấp theo ĐKKD)
            </Text>
          </View>
          <View style={styles.licRow}>
            <Text style={styles.licKey}>Tên công ty</Text>
            <Text style={styles.licVal}>
              {companyName || 'Doanh nghiệp OPC'}
            </Text>
          </View>
          <View style={styles.licRow}>
            <Text style={styles.licKey}>Địa chỉ trụ sở</Text>
            <Text style={styles.licVal}>
              {address || 'Đang cập nhật địa chỉ trụ sở'}
            </Text>
          </View>
          <View style={styles.licRow}>
            <Text style={styles.licKey}>Người đại diện pháp luật</Text>
            <Text style={styles.licVal}>
              {representative || user?.username || 'Chủ doanh nghiệp'} (Giám đốc)
            </Text>
          </View>
          <View style={styles.licRow}>
            <Text style={styles.licKey}>Tư cách pháp nhân</Text>
            <Text style={styles.licVal}>
              Doanh nghiệp một thành viên hoạt động hợp pháp tại Việt Nam
            </Text>
          </View>
        </View>
      </AppModal>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  flex: { flex: 1 },
  content: { padding: SPACING.lg, gap: SPACING.lg, paddingBottom: 36 },
  bannerWrapCard: { gap: SPACING.md },
  bannerCard: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  name: { fontSize: FONT_SIZE.lg, fontWeight: '800', color: COLORS.textPrimary },
  hitlCard: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primaryBorder,
    gap: 6,
  },
  hitlDesc: { fontSize: FONT_SIZE.xs, color: COLORS.textSecondary, lineHeight: 18 },
  licHead: {
    alignItems: 'center',
    backgroundColor: COLORS.primarySoft,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    padding: SPACING.md,
    gap: 3,
  },
  licNational: { fontSize: 10.5, fontWeight: '800', color: COLORS.primary, textAlign: 'center' },
  licMotto: { fontSize: 10.5, color: COLORS.textSecondary, textAlign: 'center' },
  licTitle: {
    fontSize: FONT_SIZE.sm,
    fontWeight: '800',
    color: COLORS.textPrimary,
    textAlign: 'center',
    marginTop: 4,
  },
  licBody: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    gap: 8,
    backgroundColor: COLORS.surfaceMuted,
  },
  licRow: { gap: 2 },
  licKey: { fontSize: FONT_SIZE.xs, color: COLORS.textMuted, fontWeight: '700' },
  licVal: { fontSize: FONT_SIZE.xs, color: COLORS.textPrimary, fontWeight: '600', lineHeight: 18 },
  role: { fontSize: FONT_SIZE.xs, color: COLORS.textSecondary, marginTop: 2 },
  formCard: { gap: 8 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  sectionTitle: { fontSize: FONT_SIZE.md, fontWeight: '800', color: COLORS.textPrimary },
  label: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textSecondary, marginTop: 2 },
  input: {
    minHeight: 42,
    paddingHorizontal: SPACING.md,
    paddingVertical: 8,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.md,
    fontSize: FONT_SIZE.sm,
    color: COLORS.textPrimary,
  },
});
