// src/pages/profile/ProfilePage.tsx
import React, { useState, useEffect } from 'react';
import { logout, getCompany, updateCompany, changePassword, getProfile } from '../../services/authService';
import { ProfileContent } from '../../components/web/profile/ProfileContent';
import { confirmAction, notifyError, notifySuccess } from '../../utils/notify';

interface ProfilePageProps {
  onNavigate?: (tab: string) => void;
  onLogout?: () => void;
}

export const ProfilePage: React.FC<ProfilePageProps> = ({ onLogout }) => {
  const [showEditModal, setShowEditModal] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [showLicenseModal, setShowLicenseModal] = useState(false);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [fullName, setFullName] = useState('Nguyễn Văn Minh');
  const [companyName, setCompanyName] = useState('Công ty TNHH Một thành viên Minh Software');
  const [taxCode, setTaxCode] = useState('0319002001');
  const [phone, setPhone] = useState('028 3512 2001');
  const [email, setEmail] = useState('ketoan@minhsoftware.example');
  const [address, setAddress] = useState('Số 2 Võ Oanh, Phường Thạnh Mỹ Tây, Thành phố Hồ Chí Minh');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  useEffect(() => {
    async function loadData() {
      setIsInitialLoading(true);
      try {
        const [profileRes, compRes] = await Promise.all([getProfile(), getCompany()]);
        if (profileRes.success && profileRes.data) {
          const userFullName = profileRes.data.user?.fullName || profileRes.data.fullName;
          if (userFullName) setFullName(userFullName);
        }
        if (compRes.success && compRes.data) {
          const comp = compRes.data;
          if (comp.companyName) setCompanyName(comp.companyName);
          if (comp.taxCode) setTaxCode(comp.taxCode);
          if (comp.address) setAddress(comp.address);
          if (comp.email) setEmail(comp.email);
          if (comp.phone) setPhone(comp.phone);
          if (comp.representative) setFullName(comp.representative);
          localStorage.setItem('company', JSON.stringify(comp));
        }
      } catch (err) {
        console.error('Lỗi khi tải dữ liệu hồ sơ:', err);
      } finally {
        setIsInitialLoading(false);
      }
    }
    void loadData();
  }, []);

  const handleUpdateCompany = async () => {
    setIsSubmitting(true);
    try {
      const res = await updateCompany({ companyName, taxCode, address, email, phone, representative: fullName });
      if (res.success) {
        if (res.data) localStorage.setItem('company', JSON.stringify(res.data));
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
    />
  );
};
