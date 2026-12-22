// src/screens/profile/ProfileScreen.tsx
import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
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
import * as DocumentPicker from 'expo-document-picker';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import {
  AppButton,
  AppCard,
  AppModal,
  ScreenHeader,
  StatusBadge,
  UserAvatar,
} from '../../components/common';
import { useAuth } from '../../context/AuthContext';
import { changePassword, getSystemConfig, updateCompany } from '../../services/authService';
import {
  deleteDocument,
  getDocuments,
  uploadMobileDocument,
  type DocumentItem,
} from '../../services/documentService';
import {
  createBankAccount,
  deleteBankAccount,
  getBankAccounts,
  updateBankAccount,
  updateBankAccountStatus,
  type BankAccountItem,
} from '../../services/financeService';
import {
  BANK_ACCOUNT_ROLE_LABELS,
  getBankAccountRole,
  loadBankAccountRoles,
  removeBankAccountRole,
  setBankAccountRoleExclusive,
  type BankAccountRole,
  type BankRoleMap,
} from '../../utils/bankAccountRoles';
import { COLORS } from '../../theme/colors';
import { FONT_SIZE, RADIUS, SPACING } from '../../theme/tokens';
import { getNameInitials } from '../../utils/format';

const ROLE_OPTIONS: BankAccountRole[] = ['NORMAL', 'DEFAULT_PURCHASE', 'DEFAULT_SALES'];

const getRoleBadgeTone = (role: BankAccountRole): 'neutral' | 'warning' | 'success' => {
  if (role === 'DEFAULT_PURCHASE') return 'warning';
  if (role === 'DEFAULT_SALES') return 'success';
  return 'neutral';
};

export const ProfileScreen: React.FC = () => {
  const navigation = useNavigation();
  const { user, company, refreshSession, signOut } = useAuth();

  const [companyName, setCompanyName] = useState<string>(company?.companyName || '');
  const [representative, setRepresentative] = useState<string>(
    company?.representative || user?.fullName || ''
  );
  const [phone, setPhone] = useState<string>(company?.phone || '');
  const [email, setEmail] = useState<string>(company?.email || user?.email || '');
  const [address, setAddress] = useState<string>(company?.address || '');
  const [appVersion, setAppVersion] = useState<string>('1.0.0');

  const [isInfoOpen, setIsInfoOpen] = useState<boolean>(true);
  const [isLegalOpen, setIsLegalOpen] = useState<boolean>(true);
  const [isBankOpen, setIsBankOpen] = useState<boolean>(true);

  const [editInfoOpen, setEditInfoOpen] = useState<boolean>(false);
  const [isSavingInfo, setIsSavingInfo] = useState<boolean>(false);

  const [passwordOpen, setPasswordOpen] = useState<boolean>(false);
  const [currentPassword, setCurrentPassword] = useState<string>('');
  const [newPassword, setNewPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [isChangingPass, setIsChangingPass] = useState<boolean>(false);

  const [licenseOpen, setLicenseOpen] = useState<boolean>(false);
  const [isLoggingOut, setIsLoggingOut] = useState<boolean>(false);

  // Giấy tờ pháp lý (LEGAL_EVIDENCE)
  const [legalDocs, setLegalDocs] = useState<DocumentItem[]>([]);
  const [legalUploadOpen, setLegalUploadOpen] = useState<boolean>(false);
  const [legalDocName, setLegalDocName] = useState<string>('');
  const [pickedLegalFile, setPickedLegalFile] = useState<{
    uri: string;
    name: string;
    mimeType: string;
  } | null>(null);
  const [isUploadingLegal, setIsUploadingLegal] = useState<boolean>(false);

  // Tài khoản ngân hàng + vai trò mặc định mua/bán duy nhất
  const [bankAccounts, setBankAccounts] = useState<BankAccountItem[]>([]);
  const [bankRoleMap, setBankRoleMap] = useState<BankRoleMap>({});
  const [bankModalOpen, setBankModalOpen] = useState<boolean>(false);
  const [editingBank, setEditingBank] = useState<BankAccountItem | null>(null);
  const [bankName, setBankName] = useState<string>('');
  const [accountNumber, setAccountNumber] = useState<string>('');
  const [accountHolder, setAccountHolder] = useState<string>('');
  const [bankStatus, setBankStatus] = useState<'ACTIVE' | 'INACTIVE'>('ACTIVE');
  const [bankRole, setBankRole] = useState<BankAccountRole>('NORMAL');
  const [isSavingBank, setIsSavingBank] = useState<boolean>(false);

  useEffect(() => {
    if (company) {
      setCompanyName(company.companyName || '');
      setRepresentative(company.representative || user?.fullName || '');
      setPhone(company.phone || '');
      setEmail(company.email || user?.email || '');
      setAddress(company.address || '');
    }
  }, [company, user?.email, user?.fullName]);

  const loadExtraData = useCallback(async () => {
    const [sysRes, docRes, bankRes, roles] = await Promise.all([
      getSystemConfig(),
      getDocuments({ documentType: 'LEGAL_EVIDENCE', limit: 50 }),
      getBankAccounts(),
      loadBankAccountRoles(company?.id, user?.id),
    ]);
    if (sysRes.success && sysRes.data?.version) {
      setAppVersion(sysRes.data.version);
    }
    if (docRes.success && docRes.data?.items) {
      setLegalDocs(docRes.data.items);
    }
    if (bankRes.success && bankRes.data?.items) {
      setBankAccounts(bankRes.data.items);
    }
    setBankRoleMap(roles);
  }, [company?.id, user?.id]);

  useFocusEffect(
    useCallback(() => {
      void loadExtraData();
    }, [loadExtraData])
  );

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
        setEditInfoOpen(false);
        Alert.alert('Thành công', 'Đã cập nhật thông tin doanh nghiệp!');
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
        setPasswordOpen(false);
        Alert.alert('Thành công', 'Đã đổi mật khẩu tài khoản thành công!');
      } else {
        Alert.alert('Lỗi', res.message || 'Đổi mật khẩu thất bại. Kiểm tra lại mật khẩu cũ.');
      }
    } finally {
      setIsChangingPass(false);
    }
  };

  const handlePickLegalFile = async () => {
    const result = await DocumentPicker.getDocumentAsync({
      type: '*/*',
      copyToCacheDirectory: true,
    });
    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    setPickedLegalFile({
      uri: asset.uri,
      name: asset.name || 'giay-to-phap-ly',
      mimeType: asset.mimeType || 'application/octet-stream',
    });
    if (!legalDocName.trim()) {
      setLegalDocName(asset.name || '');
    }
  };

  const handleUploadLegalDoc = async () => {
    if (!pickedLegalFile) {
      Alert.alert('Thiếu tệp', 'Vui lòng chọn tệp giấy tờ pháp lý.');
      return;
    }
    setIsUploadingLegal(true);
    try {
      const res = await uploadMobileDocument({
        uri: pickedLegalFile.uri,
        name: pickedLegalFile.name,
        mimeType: pickedLegalFile.mimeType,
        documentName: legalDocName.trim() || pickedLegalFile.name,
        documentType: 'LEGAL_EVIDENCE',
      });
      if (res.success) {
        setLegalUploadOpen(false);
        setLegalDocName('');
        setPickedLegalFile(null);
        await loadExtraData();
        Alert.alert('Thành công', 'Đã tải lên giấy tờ pháp lý!');
      } else {
        Alert.alert('Lỗi', res.message || 'Không thể tải lên giấy tờ.');
      }
    } finally {
      setIsUploadingLegal(false);
    }
  };

  const handleDeleteLegalDoc = (doc: DocumentItem) => {
    Alert.alert('Xóa giấy tờ?', `Bạn có chắc muốn xóa "${doc.documentName}"?`, [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: async () => {
          const res = await deleteDocument(doc.id);
          if (res.success) {
            setLegalDocs((prev) => prev.filter((item) => item.id !== doc.id));
          } else {
            Alert.alert('Lỗi', res.message || 'Không thể xóa giấy tờ này.');
          }
        },
      },
    ]);
  };

  const openCreateBankModal = () => {
    setEditingBank(null);
    setBankName('');
    setAccountNumber('');
    setAccountHolder(companyName || representative || '');
    setBankStatus('ACTIVE');
    setBankRole('NORMAL');
    setBankModalOpen(true);
  };

  const openEditBankModal = (acc: BankAccountItem) => {
    setEditingBank(acc);
    setBankName(acc.bankName);
    setAccountNumber(acc.accountNumber);
    setAccountHolder(acc.accountHolder);
    setBankStatus(acc.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE');
    setBankRole(getBankAccountRole(acc.id, bankRoleMap));
    setBankModalOpen(true);
  };

  const handleSelectBankRole = async (acc: BankAccountItem, nextRole: BankAccountRole) => {
    const { nextMap, replacedAccountId } = await setBankAccountRoleExclusive(
      acc.id,
      nextRole,
      company?.id,
      user?.id
    );
    setBankRoleMap(nextMap);
    if (replacedAccountId !== null) {
      const oldAcc = bankAccounts.find((a) => a.id === replacedAccountId);
      Alert.alert(
        'Đã cập nhật loại tài khoản',
        `${acc.bankName} là "${BANK_ACCOUNT_ROLE_LABELS[nextRole]}"${
          oldAcc ? `. ${oldAcc.bankName} đã chuyển về Bình thường.` : '.'
        }`
      );
    }
  };

  const handleSaveBankAccount = async () => {
    const cleanName = bankName.trim();
    const cleanNum = accountNumber.trim();
    const cleanHolder = accountHolder.trim();

    if (cleanName.length < 3) {
      Alert.alert('Lỗi nhập liệu', 'Tên ngân hàng phải có ít nhất 3 ký tự.');
      return;
    }
    if (!/^\d{6,20}$/.test(cleanNum)) {
      Alert.alert('Lỗi nhập liệu', 'Số tài khoản chỉ được gồm từ 6 đến 20 chữ số.');
      return;
    }
    if (cleanHolder.length < 2) {
      Alert.alert('Lỗi nhập liệu', 'Tên chủ tài khoản phải có ít nhất 2 ký tự.');
      return;
    }

    setIsSavingBank(true);
    try {
      const payload = {
        bankName: cleanName,
        accountNumber: cleanNum,
        accountHolder: cleanHolder,
        currency: 'VND',
        status: bankStatus,
      };
      const res = editingBank
        ? await updateBankAccount(editingBank.id, payload)
        : await createBankAccount(payload);

      if (res.success && res.data) {
        const { nextMap } = await setBankAccountRoleExclusive(
          res.data.id,
          bankRole,
          company?.id,
          user?.id
        );
        setBankRoleMap(nextMap);
        setBankModalOpen(false);
        await loadExtraData();
        Alert.alert('Thành công', `${editingBank ? 'Cập nhật' : 'Thêm'} tài khoản thành công!`);
      } else {
        Alert.alert('Lỗi', res.message || 'Không thể lưu tài khoản ngân hàng.');
      }
    } finally {
      setIsSavingBank(false);
    }
  };

  const handleToggleBankStatus = (acc: BankAccountItem) => {
    const nextStatus = acc.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    Alert.alert(
      nextStatus === 'INACTIVE' ? 'Ngừng sử dụng tài khoản?' : 'Kích hoạt lại tài khoản?',
      `${acc.bankName} (${acc.accountNumber})`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Xác nhận',
          style: nextStatus === 'INACTIVE' ? 'destructive' : 'default',
          onPress: async () => {
            const res = await updateBankAccountStatus(acc.id, nextStatus);
            if (res.success) {
              await loadExtraData();
            } else {
              Alert.alert('Lỗi', res.message || 'Không thể cập nhật trạng thái.');
            }
          },
        },
      ]
    );
  };

  const handleDeleteBank = (acc: BankAccountItem) => {
    Alert.alert('Xóa tài khoản ngân hàng?', `${acc.bankName} (${acc.accountNumber})`, [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: async () => {
          const res = await deleteBankAccount(acc.id);
          if (res.success) {
            const nextMap = await removeBankAccountRole(acc.id, company?.id, user?.id);
            setBankRoleMap(nextMap);
            await loadExtraData();
          } else {
            Alert.alert('Lỗi', res.message || 'Không thể xóa tài khoản đã có sao kê.');
          }
        },
      },
    ]);
  };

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

  const displayName = representative || user?.fullName || user?.username || 'Chủ doanh nghiệp';

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Hồ sơ"
        showAssistant={false}
        onPressBack={() => navigation.goBack()}
      />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {/* 1. Banner chính */}
          <AppCard style={styles.bannerWrapCard}>
            <View style={styles.bannerCard}>
              <UserAvatar
                size="lg"
                showOnlineDot
                initials={getNameInitials(displayName, 'DN')}
              />
              <View style={styles.flex}>
                <Text style={styles.name}>{displayName}</Text>
                <View style={styles.tagWrap}>
                  <StatusBadge label="Chủ doanh nghiệp một thành viên (OPC)" tone="primary" />
                </View>
              </View>
            </View>
            <AppButton
              title="Chỉnh sửa đăng nhập"
              onPress={() => setPasswordOpen(true)}
              fullWidth
              leftIcon={<Ionicons name="key-outline" size={16} color={COLORS.textInverse} />}
            />
          </AppCard>

          {/* 2. Khung Thông tin cá nhân (thu gọn / sổ ra) */}
          <AppCard style={styles.sectionCard}>
            <View style={styles.sectionHeadRow}>
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => setIsInfoOpen((prev) => !prev)}
                style={styles.collapseBtn}
              >
                <Ionicons
                  name={isInfoOpen ? 'chevron-down' : 'chevron-up'}
                  size={18}
                  color={COLORS.textMuted}
                />
                <Ionicons name="person-circle-outline" size={18} color={COLORS.primary} />
                <Text style={styles.sectionTitle}>Thông tin cá nhân</Text>
              </TouchableOpacity>
              {isInfoOpen && (
                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={() => setEditInfoOpen(true)}
                  style={styles.smallActionBtn}
                >
                  <Ionicons name="pencil-outline" size={13} color={COLORS.primary} />
                  <Text style={styles.smallActionText}>Chỉnh sửa</Text>
                </TouchableOpacity>
              )}
            </View>

            {isInfoOpen && (
              <View style={styles.infoList}>
                <View style={styles.infoBox}>
                  <Text style={styles.infoLabel}>HỌ VÀ TÊN ĐẦY ĐỦ</Text>
                  <Text style={styles.infoValue}>{displayName}</Text>
                </View>
                <View style={styles.infoBox}>
                  <Text style={styles.infoLabel}>CHỨC DANH PHÁP NHÂN</Text>
                  <Text style={styles.infoValue}>Người đại diện theo pháp luật kiêm Giám đốc</Text>
                </View>
                <View style={styles.infoBox}>
                  <Text style={styles.infoLabel}>ĐỊNH DANH PHÁP LÝ &amp; MST</Text>
                  <Text style={styles.infoValue}>
                    {company?.taxCode ? `MST-${company.taxCode}` : 'Đã xác thực định danh'}
                  </Text>
                </View>
                <View style={styles.infoBox}>
                  <Text style={styles.infoLabel}>SỐ ĐIỆN THOẠI LIÊN LẠC</Text>
                  <Text style={styles.infoValue}>{phone || 'Chưa cập nhật'}</Text>
                </View>
                <View style={styles.infoBox}>
                  <Text style={styles.infoLabel}>THƯ ĐIỆN TỬ CÔNG TÁC</Text>
                  <Text style={styles.infoValue}>{email || 'Chưa cập nhật'}</Text>
                </View>
                <View style={styles.infoBox}>
                  <Text style={styles.infoLabel}>PHÁP NHÂN TRỰC THUỘC</Text>
                  <Text style={styles.infoValue}>{companyName || 'Doanh nghiệp OPC'}</Text>
                </View>
                <View style={styles.infoBox}>
                  <Text style={styles.infoLabel}>ĐỊA CHỈ TRỤ SỞ CÔNG TÁC CHÍNH</Text>
                  <Text style={styles.infoValue}>{address || 'Chưa cập nhật'}</Text>
                </View>
              </View>
            )}
          </AppCard>

          {/* 3. Khung Giấy tờ pháp lý (tách riêng, thu gọn / sổ ra) */}
          <AppCard style={styles.sectionCard}>
            <View style={styles.sectionHeadRow}>
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => setIsLegalOpen((prev) => !prev)}
                style={styles.collapseBtn}
              >
                <Ionicons
                  name={isLegalOpen ? 'chevron-down' : 'chevron-up'}
                  size={18}
                  color={COLORS.textMuted}
                />
                <Ionicons name="document-text-outline" size={18} color={COLORS.primary} />
                <Text style={styles.sectionTitle}>Giấy tờ pháp lý</Text>
              </TouchableOpacity>
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => setLegalUploadOpen(true)}
                style={styles.smallActionBtn}
              >
                <Ionicons name="add" size={14} color={COLORS.primary} />
                <Text style={styles.smallActionText}>Thêm</Text>
              </TouchableOpacity>
            </View>

            {isLegalOpen && (
              <View style={styles.docList}>
                <View style={styles.docItem}>
                  <View style={styles.docLeft}>
                    <Ionicons name="document-text-outline" size={18} color={COLORS.primary} />
                    <Text style={styles.docName} numberOfLines={2}>
                      Giấy chứng nhận đăng ký doanh nghiệp (ĐKKD)
                    </Text>
                  </View>
                  <TouchableOpacity
                    activeOpacity={0.75}
                    onPress={() => setLicenseOpen(true)}
                    style={styles.smallActionBtn}
                  >
                    <Ionicons name="eye-outline" size={13} color={COLORS.primary} />
                    <Text style={styles.smallActionText}>Xem</Text>
                  </TouchableOpacity>
                </View>

                {legalDocs.map((doc) => (
                  <View key={doc.id} style={styles.docItem}>
                    <View style={styles.docLeft}>
                      <Ionicons name="document-outline" size={18} color={COLORS.textSecondary} />
                      <Text style={styles.docName} numberOfLines={2}>
                        {doc.documentName}
                      </Text>
                    </View>
                    <TouchableOpacity
                      activeOpacity={0.75}
                      onPress={() => handleDeleteLegalDoc(doc)}
                      style={styles.iconBtn}
                    >
                      <Ionicons name="trash-outline" size={16} color={COLORS.danger} />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}
          </AppCard>

          {/* 4. Khung Tài khoản ngân hàng (thu gọn / sổ ra + vai trò loại trừ) */}
          <AppCard style={styles.sectionCard}>
            <View style={styles.sectionHeadRow}>
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => setIsBankOpen((prev) => !prev)}
                style={styles.collapseBtn}
              >
                <Ionicons
                  name={isBankOpen ? 'chevron-down' : 'chevron-up'}
                  size={18}
                  color={COLORS.textMuted}
                />
                <Ionicons name="business-outline" size={18} color={COLORS.primary} />
                <Text style={styles.sectionTitle}>Tài khoản ngân hàng</Text>
              </TouchableOpacity>
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={openCreateBankModal}
                style={[styles.smallActionBtn, styles.smallActionBtnPrimary]}
              >
                <Ionicons name="add" size={14} color={COLORS.textInverse} />
                <Text style={[styles.smallActionText, styles.smallActionTextInverse]}>Thêm</Text>
              </TouchableOpacity>
            </View>

            {isBankOpen && (
              bankAccounts.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Text style={styles.emptyText}>Chưa có tài khoản ngân hàng nào.</Text>
                </View>
              ) : (
                <View style={styles.bankList}>
                  {bankAccounts.map((acc) => {
                    const role = getBankAccountRole(acc.id, bankRoleMap);
                    const isActive = acc.status === 'ACTIVE';
                    return (
                      <View key={acc.id} style={styles.bankCard}>
                        <View style={styles.bankTopRow}>
                          <View style={styles.flexShrink}>
                            <Text style={styles.bankName}>{acc.bankName}</Text>
                            <Text style={styles.bankNum}>{acc.accountNumber}</Text>
                            <Text style={styles.bankHolder}>{acc.accountHolder}</Text>
                          </View>
                          <StatusBadge
                            label={isActive ? 'Đang dùng' : 'Ngừng'}
                            tone={isActive ? 'success' : 'neutral'}
                          />
                        </View>

                        <View style={styles.roleBadgeRow}>
                          <StatusBadge
                            label={BANK_ACCOUNT_ROLE_LABELS[role]}
                            tone={getRoleBadgeTone(role)}
                          />
                        </View>

                        <View style={styles.roleChipsRow}>
                          {ROLE_OPTIONS.map((opt) => {
                            const selected = role === opt;
                            return (
                              <TouchableOpacity
                                key={opt}
                                activeOpacity={0.78}
                                onPress={() => void handleSelectBankRole(acc, opt)}
                                style={[
                                  styles.roleChip,
                                  selected && styles.roleChipActive,
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.roleChipText,
                                    selected && styles.roleChipTextActive,
                                  ]}
                                >
                                  {BANK_ACCOUNT_ROLE_LABELS[opt]}
                                </Text>
                              </TouchableOpacity>
                            );
                          })}
                        </View>

                        <View style={styles.bankActionsRow}>
                          <TouchableOpacity
                            activeOpacity={0.75}
                            onPress={() => handleToggleBankStatus(acc)}
                          >
                            <Text style={styles.inlineLink}>
                              {isActive ? 'Ngừng sử dụng' : 'Kích hoạt'}
                            </Text>
                          </TouchableOpacity>
                          <View style={styles.docRightBtns}>
                            <TouchableOpacity
                              activeOpacity={0.75}
                              onPress={() => openEditBankModal(acc)}
                              style={styles.iconBtn}
                            >
                              <Ionicons name="pencil-outline" size={15} color={COLORS.textSecondary} />
                            </TouchableOpacity>
                            <TouchableOpacity
                              activeOpacity={0.75}
                              onPress={() => handleDeleteBank(acc)}
                              style={styles.iconBtn}
                            >
                              <Ionicons name="trash-outline" size={15} color={COLORS.danger} />
                            </TouchableOpacity>
                          </View>
                        </View>
                      </View>
                    );
                  })}
                </View>
              )
            )}
          </AppCard>

          {/* 5. Cuối trang căn giữa: Đăng xuất + Phiên bản */}
          <View style={styles.bottomFooter}>
            <AppButton
              title={isLoggingOut ? 'Đang đăng xuất...' : 'Đăng xuất'}
              variant="danger"
              isLoading={isLoggingOut}
              onPress={handleConfirmLogout}
              style={styles.logoutBtn}
              leftIcon={<Ionicons name="log-out-outline" size={18} color={COLORS.textInverse} />}
            />
            <Text style={styles.versionText}>Phiên bản v{appVersion}</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Modal Chỉnh sửa thông tin */}
      <AppModal
        visible={editInfoOpen}
        title="Chỉnh sửa thông tin doanh nghiệp"
        onClose={() => setEditInfoOpen(false)}
        footer={
          <AppButton
            title={isSavingInfo ? 'Đang lưu...' : 'Lưu thay đổi'}
            isLoading={isSavingInfo}
            onPress={() => void handleSaveCompany()}
            fullWidth
          />
        }
      >
        <Text style={styles.label}>Tên doanh nghiệp *</Text>
        <TextInput value={companyName} onChangeText={setCompanyName} style={styles.input} />
        <Text style={styles.label}>Người đại diện pháp luật</Text>
        <TextInput value={representative} onChangeText={setRepresentative} style={styles.input} />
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
      </AppModal>

      {/* Modal Chỉnh sửa đăng nhập (Đổi mật khẩu) */}
      <AppModal
        visible={passwordOpen}
        title="Chỉnh sửa đăng nhập"
        subtitle="Đổi mật khẩu tài khoản đăng nhập hệ thống"
        onClose={() => setPasswordOpen(false)}
        footer={
          <AppButton
            title={isChangingPass ? 'Đang cập nhật...' : 'Cập nhật mật khẩu'}
            isLoading={isChangingPass}
            onPress={() => void handleChangePassword()}
            fullWidth
          />
        }
      >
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
      </AppModal>

      {/* Modal Xem giấy phép ĐKKD điện tử */}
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
            <Text style={styles.licVal}>{company?.taxCode || 'Chưa cập nhật'} (Cấp theo ĐKKD)</Text>
          </View>
          <View style={styles.licRow}>
            <Text style={styles.licKey}>Tên công ty</Text>
            <Text style={styles.licVal}>{companyName || 'Doanh nghiệp OPC'}</Text>
          </View>
          <View style={styles.licRow}>
            <Text style={styles.licKey}>Địa chỉ trụ sở</Text>
            <Text style={styles.licVal}>{address || 'Đang cập nhật'}</Text>
          </View>
          <View style={styles.licRow}>
            <Text style={styles.licKey}>Người đại diện pháp luật</Text>
            <Text style={styles.licVal}>{displayName} (Giám đốc)</Text>
          </View>
        </View>
      </AppModal>

      {/* Modal Tải lên giấy tờ pháp lý */}
      <AppModal
        visible={legalUploadOpen}
        title="Thêm giấy tờ pháp lý"
        onClose={() => setLegalUploadOpen(false)}
        footer={
          <AppButton
            title={isUploadingLegal ? 'Đang tải lên...' : 'Tải lên'}
            isLoading={isUploadingLegal}
            onPress={() => void handleUploadLegalDoc()}
            fullWidth
          />
        }
      >
        <Text style={styles.label}>Tên giấy tờ</Text>
        <TextInput
          value={legalDocName}
          onChangeText={setLegalDocName}
          placeholder="VD: Giấy phép ĐKKD bản scan"
          placeholderTextColor={COLORS.textMuted}
          style={styles.input}
        />
        <AppButton
          title={pickedLegalFile ? `Đã chọn: ${pickedLegalFile.name}` : 'Chọn tệp PDF / Ảnh'}
          variant="secondary"
          onPress={() => void handlePickLegalFile()}
          fullWidth
          leftIcon={<Ionicons name="attach-outline" size={16} color={COLORS.primary} />}
        />
      </AppModal>

      {/* Modal Thêm / Sửa Tài khoản ngân hàng */}
      <AppModal
        visible={bankModalOpen}
        title={editingBank ? 'Cập nhật tài khoản ngân hàng' : 'Thêm tài khoản ngân hàng'}
        subtitle="Mỗi doanh nghiệp chỉ có 1 mặc định mua vào và 1 mặc định bán ra"
        onClose={() => setBankModalOpen(false)}
        footer={
          <AppButton
            title={isSavingBank ? 'Đang lưu...' : 'Lưu tài khoản'}
            isLoading={isSavingBank}
            onPress={() => void handleSaveBankAccount()}
            fullWidth
          />
        }
      >
        <Text style={styles.label}>Tên ngân hàng *</Text>
        <TextInput
          value={bankName}
          onChangeText={setBankName}
          placeholder="VD: Vietcombank"
          placeholderTextColor={COLORS.textMuted}
          style={styles.input}
        />
        <Text style={styles.label}>Số tài khoản *</Text>
        <TextInput
          value={accountNumber}
          onChangeText={setAccountNumber}
          keyboardType="number-pad"
          placeholder="6–20 chữ số"
          placeholderTextColor={COLORS.textMuted}
          style={styles.input}
        />
        <Text style={styles.label}>Tên chủ tài khoản *</Text>
        <TextInput value={accountHolder} onChangeText={setAccountHolder} style={styles.input} />
        <Text style={styles.label}>Loại tài khoản</Text>
        <View style={styles.roleChipsRow}>
          {ROLE_OPTIONS.map((opt) => {
            const selected = bankRole === opt;
            return (
              <TouchableOpacity
                key={opt}
                activeOpacity={0.78}
                onPress={() => setBankRole(opt)}
                style={[styles.roleChip, selected && styles.roleChipActive]}
              >
                <Text style={[styles.roleChipText, selected && styles.roleChipTextActive]}>
                  {BANK_ACCOUNT_ROLE_LABELS[opt]}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
        <Text style={styles.label}>Trạng thái</Text>
        <View style={styles.roleChipsRow}>
          {(['ACTIVE', 'INACTIVE'] as const).map((st) => {
            const selected = bankStatus === st;
            return (
              <TouchableOpacity
                key={st}
                activeOpacity={0.78}
                onPress={() => setBankStatus(st)}
                style={[styles.roleChip, selected && styles.roleChipActive]}
              >
                <Text style={[styles.roleChipText, selected && styles.roleChipTextActive]}>
                  {st === 'ACTIVE' ? 'Đang hoạt động' : 'Ngừng sử dụng'}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </AppModal>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  flex: { flex: 1 },
  flexShrink: { flex: 1, flexShrink: 1 },
  content: { padding: SPACING.lg, gap: SPACING.md, paddingBottom: 36 },
  bannerWrapCard: { gap: SPACING.md },
  bannerCard: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  name: { fontSize: FONT_SIZE.lg, fontWeight: '800', color: COLORS.textPrimary },
  tagWrap: { marginTop: 6, alignSelf: 'flex-start' },
  sectionCard: { gap: SPACING.md },
  sectionHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  collapseBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    flexShrink: 1,
  },
  sectionTitle: {
    fontSize: FONT_SIZE.md,
    fontWeight: '800',
    color: COLORS.textPrimary,
    flexShrink: 1,
  },
  smallActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
  },
  smallActionBtnPrimary: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  smallActionText: {
    fontSize: FONT_SIZE.xs,
    fontWeight: '700',
    color: COLORS.primary,
  },
  smallActionTextInverse: {
    color: COLORS.textInverse,
  },
  infoList: { gap: 8 },
  infoBox: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.sm + 2,
    gap: 3,
  },
  infoLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.textMuted,
    letterSpacing: 0.4,
  },
  infoValue: {
    fontSize: FONT_SIZE.sm,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  docList: { gap: 8 },
  docItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  docLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    flexShrink: 1,
  },
  docName: {
    flex: 1,
    fontSize: FONT_SIZE.xs,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  docRightBtns: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  iconBtn: {
    width: 30,
    height: 30,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyBox: {
    padding: SPACING.lg,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
  },
  emptyText: { fontSize: FONT_SIZE.xs, color: COLORS.textMuted },
  bankList: { gap: 10 },
  bankCard: {
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 8,
  },
  bankTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  bankName: { fontSize: FONT_SIZE.sm, fontWeight: '800', color: COLORS.textPrimary },
  bankNum: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.primary, marginTop: 2 },
  bankHolder: { fontSize: 11, color: COLORS.textSecondary, marginTop: 1 },
  roleBadgeRow: { alignSelf: 'flex-start' },
  roleChipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  roleChip: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
  },
  roleChipActive: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primary,
  },
  roleChipText: { fontSize: 11, fontWeight: '600', color: COLORS.textSecondary },
  roleChipTextActive: { color: COLORS.primary, fontWeight: '700' },
  bankActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  inlineLink: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.primary },
  bottomFooter: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: SPACING.md,
  },
  logoutBtn: { minWidth: 180 },
  versionText: { fontSize: FONT_SIZE.xs, color: COLORS.textMuted, fontWeight: '600' },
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
