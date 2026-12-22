// src/pages/profile/ProfilePage.tsx
import React, { useState, useEffect, useCallback } from 'react';
import {
  logout,
  getCompany,
  updateCompany,
  changePassword,
  getProfile,
  getSystemConfig,
} from '../../services/authService';
import {
  BANK_ACCOUNTS_UPDATED_EVENT,
  createBankAccount,
  deleteBankAccount,
  getBankAccounts,
  updateBankAccount,
  updateBankAccountStatus,
  type BankAccountItem,
} from '../../services/financeService';
import {
  deleteDocument,
  downloadDocument,
  getDocuments,
  uploadDocument,
  type DocumentItem,
} from '../../services/documentService';
import {
  BANK_ACCOUNT_ROLE_LABELS,
  loadBankAccountRoles,
  removeBankAccountRole,
  setBankAccountRoleExclusive,
  type BankAccountRole,
} from '../../utils/bankAccountRoles';
import { ProfileContent } from '../../components/web/profile/ProfileContent';
import type { ProfileBankAccountForm } from '../../components/web/profile/ProfileModals';
import { confirmAction, notifyError, notifySuccess } from '../../utils/notify';
import { setStoredCompany } from '../../utils/authStorage';
import { notifyTenantUpdated } from '../../utils/tenantContext';

interface ProfilePageProps {
  onNavigate?: (tab: string) => void;
  onLogout?: () => void;
}

const createInitialBankForm = (accountHolder = ''): ProfileBankAccountForm => ({
  bankName: '',
  accountNumber: '',
  accountHolder,
  currency: 'VND',
  status: 'ACTIVE',
  role: 'NORMAL',
});

export const ProfilePage: React.FC<ProfilePageProps> = ({ onLogout }) => {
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
  const [appVersion, setAppVersion] = useState('1.0.0');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Giấy tờ pháp lý (LEGAL_EVIDENCE)
  const [legalDocuments, setLegalDocuments] = useState<DocumentItem[]>([]);
  const [showLegalUploadModal, setShowLegalUploadModal] = useState(false);
  const [legalDocName, setLegalDocName] = useState('');
  const [legalDocFile, setLegalDocFile] = useState<File | null>(null);
  const [isUploadingLegalDoc, setIsUploadingLegalDoc] = useState(false);

  // Tài khoản ngân hàng + vai trò mặc định mua/bán duy nhất
  const [bankAccounts, setBankAccounts] = useState<BankAccountItem[]>([]);
  const [bankRoleMap, setBankRoleMap] = useState<Record<string, BankAccountRole>>(() =>
    loadBankAccountRoles()
  );
  const [showBankModal, setShowBankModal] = useState(false);
  const [editingBankAccount, setEditingBankAccount] = useState<BankAccountItem | null>(null);
  const [bankForm, setBankForm] = useState<ProfileBankAccountForm>(() =>
    createInitialBankForm('')
  );
  const [isSubmittingBank, setIsSubmittingBank] = useState(false);

  const loadBankAccounts = useCallback(async () => {
    try {
      const res = await getBankAccounts();
      if (res.success && res.data?.items) {
        setBankAccounts(res.data.items);
        setBankRoleMap(loadBankAccountRoles());
      }
    } catch {
      // Giữ danh sách hiện tại nếu tạm lỗi kết nối
    }
  }, []);

  const loadLegalDocuments = useCallback(async () => {
    try {
      const res = await getDocuments({ documentType: 'LEGAL_EVIDENCE', limit: 50 });
      if (res.success && res.data?.items) {
        setLegalDocuments(res.data.items);
      }
    } catch {
      // Giữ danh sách hiện tại nếu tạm lỗi kết nối
    }
  }, []);

  useEffect(() => {
    async function loadData() {
      setIsInitialLoading(true);
      try {
        const [profileRes, compRes, sysRes, bankRes, docRes] = await Promise.allSettled([
          getProfile(),
          getCompany(),
          getSystemConfig(),
          getBankAccounts(),
          getDocuments({ documentType: 'LEGAL_EVIDENCE', limit: 50 }),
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
        if (sysRes.status === 'fulfilled' && sysRes.value.success && sysRes.value.data?.version) {
          setAppVersion(sysRes.value.data.version);
        }
        if (
          bankRes.status === 'fulfilled' &&
          bankRes.value.success &&
          bankRes.value.data?.items
        ) {
          setBankAccounts(bankRes.value.data.items);
          setBankRoleMap(loadBankAccountRoles());
        }
        if (docRes.status === 'fulfilled' && docRes.value.success && docRes.value.data?.items) {
          setLegalDocuments(docRes.value.data.items);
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
      const res = await updateCompany({
        companyName,
        taxCode,
        address,
        email,
        phone,
        representative: fullName,
      });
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

  const handleUploadLegalDoc = async () => {
    if (!legalDocFile) {
      void notifyError('Vui lòng chọn tệp giấy tờ pháp lý.');
      return;
    }
    setIsUploadingLegalDoc(true);
    try {
      const res = await uploadDocument({
        file: legalDocFile,
        documentName: legalDocName.trim() || legalDocFile.name,
        documentType: 'LEGAL_EVIDENCE',
      });
      if (res.success) {
        setShowLegalUploadModal(false);
        setLegalDocName('');
        setLegalDocFile(null);
        await loadLegalDocuments();
        void notifySuccess('Đã tải lên giấy tờ pháp lý!');
      } else {
        void notifyError(res.message || 'Không thể tải lên giấy tờ pháp lý.');
      }
    } finally {
      setIsUploadingLegalDoc(false);
    }
  };

  const handleDownloadLegalDoc = async (doc: DocumentItem) => {
    const res = await downloadDocument(doc.id, doc.documentName || 'giay-to-phap-ly');
    if (!res.success) {
      void notifyError(res.message || 'Không thể tải xuống giấy tờ.');
    }
  };

  const handleDeleteLegalDoc = async (doc: DocumentItem) => {
    const ok = await confirmAction({
      title: 'Xóa giấy tờ pháp lý?',
      text: `Bạn có chắc muốn xóa "${doc.documentName}"?`,
      confirmText: 'Xóa',
      isDanger: true,
    });
    if (!ok) return;
    const res = await deleteDocument(doc.id);
    if (res.success) {
      setLegalDocuments((prev) => prev.filter((item) => item.id !== doc.id));
      void notifySuccess('Đã xóa giấy tờ pháp lý.');
    } else {
      void notifyError(res.message || 'Không thể xóa giấy tờ này.');
    }
  };

  const handleOpenCreateBankModal = () => {
    setEditingBankAccount(null);
    setBankForm(createInitialBankForm(companyName || fullName));
    setShowBankModal(true);
  };

  const handleOpenEditBankModal = (account: BankAccountItem) => {
    setEditingBankAccount(account);
    setBankForm({
      bankName: account.bankName,
      accountNumber: account.accountNumber,
      accountHolder: account.accountHolder,
      currency: account.currency || 'VND',
      status: account.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
      role: (bankRoleMap[String(account.id)] as BankAccountRole) || 'NORMAL',
    });
    setShowBankModal(true);
  };

  const handleChangeBankRole = (account: BankAccountItem, nextRole: BankAccountRole) => {
    const { nextMap, replacedAccountId } = setBankAccountRoleExclusive(account.id, nextRole);
    setBankRoleMap(nextMap);
    if (replacedAccountId !== null) {
      const oldAcc = bankAccounts.find((a) => a.id === replacedAccountId);
      void notifySuccess(
        `Đã đặt ${account.bankName} làm "${BANK_ACCOUNT_ROLE_LABELS[nextRole]}"${
          oldAcc ? ` (${oldAcc.bankName} chuyển về Bình thường)` : ''
        }.`
      );
    } else {
      void notifySuccess(
        `Đã cập nhật ${account.bankName} thành "${BANK_ACCOUNT_ROLE_LABELS[nextRole]}".`
      );
    }
  };

  const handleSaveBankAccount = async () => {
    const bankName = bankForm.bankName.trim();
    const accountNumber = bankForm.accountNumber.trim();
    const accountHolder = bankForm.accountHolder.trim();
    const currency = bankForm.currency.trim() || 'VND';

    if (bankName.length < 3) {
      void notifyError('Tên ngân hàng phải có ít nhất 3 ký tự.');
      return;
    }
    if (!/^\d{6,20}$/.test(accountNumber)) {
      void notifyError('Số tài khoản chỉ được gồm từ 6 đến 20 chữ số.');
      return;
    }
    if (accountHolder.length < 2) {
      void notifyError('Tên chủ tài khoản phải có ít nhất 2 ký tự.');
      return;
    }

    setIsSubmittingBank(true);
    try {
      const payload = {
        bankName,
        accountNumber,
        accountHolder,
        currency,
        status: bankForm.status,
      };
      const res = editingBankAccount
        ? await updateBankAccount(editingBankAccount.id, payload)
        : await createBankAccount(payload);

      if (res.success && res.data) {
        const { nextMap, replacedAccountId } = setBankAccountRoleExclusive(
          res.data.id,
          bankForm.role
        );
        setBankRoleMap(nextMap);
        setShowBankModal(false);
        setEditingBankAccount(null);
        await loadBankAccounts();

        const extra =
          replacedAccountId !== null
            ? ' Tài khoản giữ vai trò mặc định trước đó đã chuyển về Bình thường.'
            : '';
        void notifySuccess(
          `${editingBankAccount ? 'Cập nhật' : 'Thêm'} tài khoản ngân hàng thành công!${extra}`
        );
      } else {
        void notifyError(res.message || 'Không thể lưu tài khoản ngân hàng.');
      }
    } finally {
      setIsSubmittingBank(false);
    }
  };

  const handleToggleBankStatus = async (account: BankAccountItem) => {
    const nextStatus = account.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    const ok = await confirmAction({
      title: nextStatus === 'INACTIVE' ? 'Ngừng sử dụng tài khoản?' : 'Kích hoạt lại tài khoản?',
      text: `Tài khoản ${account.bankName} (${account.accountNumber}) sẽ chuyển sang ${
        nextStatus === 'ACTIVE' ? 'Đang dùng' : 'Ngừng sử dụng'
      }.`,
      confirmText: 'Xác nhận',
      isDanger: nextStatus === 'INACTIVE',
    });
    if (!ok) return;
    const res = await updateBankAccountStatus(account.id, nextStatus);
    if (res.success) {
      await loadBankAccounts();
      void notifySuccess('Đã cập nhật trạng thái tài khoản ngân hàng.');
    } else {
      void notifyError(res.message || 'Cập nhật trạng thái thất bại.');
    }
  };

  const handleDeleteBankAccount = async (account: BankAccountItem) => {
    const ok = await confirmAction({
      title: 'Xóa tài khoản ngân hàng?',
      text: `Bạn có chắc muốn xóa tài khoản ${account.bankName} (${account.accountNumber})?`,
      confirmText: 'Xóa',
      isDanger: true,
    });
    if (!ok) return;
    const res = await deleteBankAccount(account.id);
    if (res.success) {
      setBankRoleMap(removeBankAccountRole(account.id));
      await loadBankAccounts();
      void notifySuccess('Đã xóa tài khoản ngân hàng.');
    } else {
      void notifyError(res.message || 'Không thể xóa tài khoản đã có sao kê.');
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
      appVersion={appVersion}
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
      onUpdateCompany={() => void handleUpdateCompany()}
      onChangePassword={() => void handleChangePassword()}
      onLogout={() => void handleLogout()}
      legalDocuments={legalDocuments}
      showLegalUploadModal={showLegalUploadModal}
      setShowLegalUploadModal={setShowLegalUploadModal}
      legalDocName={legalDocName}
      setLegalDocName={setLegalDocName}
      legalDocFile={legalDocFile}
      setLegalDocFile={setLegalDocFile}
      isUploadingLegalDoc={isUploadingLegalDoc}
      onUploadLegalDoc={() => void handleUploadLegalDoc()}
      onDownloadLegalDoc={(doc) => void handleDownloadLegalDoc(doc)}
      onDeleteLegalDoc={(doc) => void handleDeleteLegalDoc(doc)}
      bankAccounts={bankAccounts}
      bankRoleMap={bankRoleMap}
      onChangeBankRole={handleChangeBankRole}
      onOpenCreateBankModal={handleOpenCreateBankModal}
      onOpenEditBankModal={handleOpenEditBankModal}
      onToggleBankStatus={(acc) => void handleToggleBankStatus(acc)}
      onDeleteBankAccount={(acc) => void handleDeleteBankAccount(acc)}
      showBankModal={showBankModal}
      setShowBankModal={setShowBankModal}
      editingBankAccount={editingBankAccount}
      bankForm={bankForm}
      setBankForm={setBankForm}
      isSubmittingBank={isSubmittingBank}
      onSaveBankAccount={() => void handleSaveBankAccount()}
    />
  );
};
