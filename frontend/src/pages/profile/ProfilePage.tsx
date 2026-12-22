// src/pages/profile/ProfilePage.tsx
import React, { useState, useEffect, useCallback } from 'react';
import {
  logout,
  getCompany,
  updateCompany,
  changePassword,
  getProfile,
  getSystemConfig,
  type SystemConfigData,
} from '../../services/authService';
import {
  BANK_ACCOUNTS_UPDATED_EVENT,
  getBankAccounts,
  type BankAccountItem,
} from '../../services/financeService';
import { ProfileContent } from '../../components/web/profile/ProfileContent';
import { confirmAction, notifyError, notifySuccess } from '../../utils/notify';
import { setStoredCompany } from '../../utils/authStorage';
import { notifyTenantUpdated } from '../../utils/tenantContext';

interface ProfilePageProps {
  onNavigate?: (tab: string) => void;
  onLogout?: () => void;
}

export const ProfilePage: React.FC<ProfilePageProps> = ({ onNavigate, onLogout }) => {
  const [showEditModal, setShowEditModal] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [showLicenseModal, setShowLicenseModal] = useState(false);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [fullName, setFullName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [taxCode, setTaxCode] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [systemConfig, setSystemConfig] = useState<SystemConfigData | null>(null);
  const [isLoadingSystemConfig, setIsLoadingSystemConfig] = useState(false);
  const [activeBankAccounts, setActiveBankAccounts] = useState<BankAccountItem[]>([]);

  const loadBankAccounts = useCallback(async () => {
    try {
      const res = await getBankAccounts();
      if (res.success && res.data?.items) {
        setActiveBankAccounts(res.data.items.filter((acc) => acc.status === 'ACTIVE'));
      }
    } catch {
      // Giữ nguyên danh sách hiện tại nếu tạm lỗi kết nối
    }
  }, []);

  const loadSystemConfig = useCallback(async (notifyResult = false) => {
    setIsLoadingSystemConfig(true);
    try {
      const res = await getSystemConfig();
      if (res.success && res.data) {
        setSystemConfig(res.data);
        if (notifyResult) {
          void notifySuccess(
            `Hệ thống ${res.data.systemName} v${res.data.version} (Năm tài chính ${res.data.fiscalYear}) đang hoạt động ổn định!`
          );
        }
      } else if (notifyResult) {
        void notifyError(res.message || 'Không thể kiểm tra cấu hình hệ thống.');
      }
    } catch {
      if (notifyResult) {
        void notifyError('Không thể kết nối máy chủ để kiểm tra cấu hình.');
      }
    } finally {
      setIsLoadingSystemConfig(false);
    }
  }, []);

  useEffect(() => {
    async function loadData() {
      setIsInitialLoading(true);
      try {
        const [profileRes, compRes, sysRes, bankRes] = await Promise.allSettled([
          getProfile(),
          getCompany(),
          getSystemConfig(),
          getBankAccounts(),
        ]);
        if (
          profileRes.status === 'fulfilled' &&
          profileRes.value.success &&
          profileRes.value.data
        ) {
          const userFullName =
            profileRes.value.data.user?.fullName || profileRes.value.data.fullName;
          if (userFullName) setFullName(userFullName);
        }
        if (compRes.status === 'fulfilled' && compRes.value.success && compRes.value.data) {
          const comp = compRes.value.data;
          if (comp.companyName) setCompanyName(comp.companyName);
          if (comp.taxCode) setTaxCode(comp.taxCode);
          if (comp.address) setAddress(comp.address);
          if (comp.email) setEmail(comp.email);
          if (comp.phone) setPhone(comp.phone);
          if (comp.representative) setFullName(comp.representative);
          setStoredCompany(comp);
          notifyTenantUpdated();
        }
        if (sysRes.status === 'fulfilled' && sysRes.value.success && sysRes.value.data) {
          setSystemConfig(sysRes.value.data);
        }
        if (
          bankRes.status === 'fulfilled' &&
          bankRes.value.success &&
          bankRes.value.data?.items
        ) {
          setActiveBankAccounts(
            bankRes.value.data.items.filter((acc) => acc.status === 'ACTIVE')
          );
        }
      } catch (err) {
        console.error('Lỗi khi tải dữ liệu hồ sơ:', err);
      } finally {
        setIsInitialLoading(false);
      }
    }
    void loadData();
  }, []);

  useEffect(() => {
    const syncBankAccounts = () => {
      void loadBankAccounts();
    };
    window.addEventListener(BANK_ACCOUNTS_UPDATED_EVENT, syncBankAccounts);
    window.addEventListener('focus', syncBankAccounts);
    return () => {
      window.removeEventListener(BANK_ACCOUNTS_UPDATED_EVENT, syncBankAccounts);
      window.removeEventListener('focus', syncBankAccounts);
    };
  }, [loadBankAccounts]);

  const handleUpdateCompany = async () => {
    setIsSubmitting(true);
    try {
      const res = await updateCompany({ companyName, taxCode, address, email, phone, representative: fullName });
      if (res.success) {
        if (res.data) {
          setStoredCompany(res.data);
          notifyTenantUpdated();
        }
        setShowEditModal(false);
        void notifySuccess('Cập nhật thông tin doanh nghiệp thành công!');
      } else {
        void notifyError(res.message || 'Cập nhật thất bại');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleChangePassword = async () => {
    if (!currentPassword || !newPassword) {
      void notifyError('Vui lòng nhập đầy đủ mật khẩu hiện tại và mật khẩu mới');
      return;
    }
    if (newPassword !== confirmPassword) {
      void notifyError('Mật khẩu mới và xác nhận mật khẩu không khớp');
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await changePassword({ currentPassword, newPassword });
      if (res.success) {
        setShowPasswordModal(false);
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        void notifySuccess('Đã đổi mật khẩu thành công!');
      } else {
        void notifyError(res.message || 'Đổi mật khẩu thất bại, kiểm tra lại mật khẩu cũ');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLogout = async () => {
    const ok = await confirmAction({
      title: 'Đăng xuất hệ thống?',
      text: 'Bạn có chắc chắn muốn đăng xuất khỏi phiên làm việc hiện tại?',
      confirmText: 'Đăng xuất',
      isDanger: true,
    });
    if (ok) {
      await logout();
      if (onLogout) {
        onLogout();
      } else {
        window.location.reload();
      }
    }
  };

  return (
    <ProfileContent
      fullName={fullName}
      setFullName={setFullName}
      companyName={companyName}
      setCompanyName={setCompanyName}
      taxCode={taxCode}
      setTaxCode={setTaxCode}
      phone={phone}
      setPhone={setPhone}
      email={email}
      setEmail={setEmail}
      address={address}
      setAddress={setAddress}
      isInitialLoading={isInitialLoading}
      isSubmitting={isSubmitting}
      showEditModal={showEditModal}
      setShowEditModal={setShowEditModal}
      showPasswordModal={showPasswordModal}
      setShowPasswordModal={setShowPasswordModal}
      showLicenseModal={showLicenseModal}
      setShowLicenseModal={setShowLicenseModal}
      currentPassword={currentPassword}
      setCurrentPassword={setCurrentPassword}
      newPassword={newPassword}
      setNewPassword={setNewPassword}
      confirmPassword={confirmPassword}
      setConfirmPassword={setConfirmPassword}
      onUpdateCompany={handleUpdateCompany}
      onChangePassword={handleChangePassword}
      onLogout={handleLogout}
      systemConfig={systemConfig}
      isLoadingSystemConfig={isLoadingSystemConfig}
      onReloadSystemConfig={() => void loadSystemConfig(true)}
      activeBankAccounts={activeBankAccounts}
      onOpenBankAccounts={onNavigate ? () => onNavigate('bank-accounts') : undefined}
    />
  );
};
