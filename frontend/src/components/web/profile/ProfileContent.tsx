// src/components/web/profile/ProfileContent.tsx
import React, { useState } from 'react';
import {
  BadgeCheck,
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  FileText,
  KeyRound,
  Landmark,
  LogOut,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { SkeletonProfile, UserAvatar } from '../../common';
import type { BankAccountItem } from '../../../services/financeService';
import type { DocumentItem } from '../../../services/documentService';
import {
  BANK_ACCOUNT_ROLE_LABELS,
  getBankAccountRole,
  type BankAccountRole,
} from '../../../utils/bankAccountRoles';
import { getNameInitials } from '../../../utils/format';
import { ProfileModals, type ProfileBankAccountForm } from './ProfileModals';
import './ProfileContent.css';

interface ProfileContentProps {
  fullName: string;
  setFullName: (v: string) => void;
  companyName: string;
  setCompanyName: (v: string) => void;
  taxCode: string;
  setTaxCode: (v: string) => void;
  phone: string;
  setPhone: (v: string) => void;
  email: string;
  setEmail: (v: string) => void;
  address: string;
  setAddress: (v: string) => void;
  isInitialLoading: boolean;
  isSubmitting: boolean;
  appVersion: string;

  showEditModal: boolean;
  setShowEditModal: (v: boolean) => void;
  showPasswordModal: boolean;
  setShowPasswordModal: (v: boolean) => void;
  showLicenseModal: boolean;
  setShowLicenseModal: (v: boolean) => void;

  currentPassword: string;
  setCurrentPassword: (v: string) => void;
  newPassword: string;
  setNewPassword: (v: string) => void;
  confirmPassword: string;
  setConfirmPassword: (v: string) => void;
  onUpdateCompany: () => void;
  onChangePassword: () => void;
  onLogout: () => void;

  legalDocuments: DocumentItem[];
  showLegalUploadModal: boolean;
  setShowLegalUploadModal: (v: boolean) => void;
  legalDocName: string;
  setLegalDocName: (v: string) => void;
  legalDocFile: File | null;
  setLegalDocFile: (f: File | null) => void;
  isUploadingLegalDoc: boolean;
  onUploadLegalDoc: () => void;
  onDownloadLegalDoc: (doc: DocumentItem) => void;
  onDeleteLegalDoc: (doc: DocumentItem) => void;

  bankAccounts: BankAccountItem[];
  bankRoleMap: Record<string, BankAccountRole>;
  onChangeBankRole: (account: BankAccountItem, nextRole: BankAccountRole) => void;
  onOpenCreateBankModal: () => void;
  onOpenEditBankModal: (account: BankAccountItem) => void;
  onToggleBankStatus: (account: BankAccountItem) => void;
  onDeleteBankAccount: (account: BankAccountItem) => void;
  showBankModal: boolean;
  setShowBankModal: (v: boolean) => void;
  editingBankAccount: BankAccountItem | null;
  bankForm: ProfileBankAccountForm;
  setBankForm: (next: ProfileBankAccountForm) => void;
  isSubmittingBank: boolean;
  onSaveBankAccount: () => void;
}

const ROLE_BADGE_CLASS: Record<BankAccountRole, string> = {
  NORMAL: 'profile-role-badge profile-role-badge--normal',
  DEFAULT_PURCHASE: 'profile-role-badge profile-role-badge--purchase',
  DEFAULT_SALES: 'profile-role-badge profile-role-badge--sales',
};

export const ProfileContent: React.FC<ProfileContentProps> = ({
  fullName,
  setFullName,
  companyName,
  setCompanyName,
  taxCode,
  setTaxCode,
  phone,
  setPhone,
  email,
  setEmail,
  address,
  setAddress,
  isInitialLoading,
  isSubmitting,
  appVersion,
  showEditModal,
  setShowEditModal,
  showPasswordModal,
  setShowPasswordModal,
  showLicenseModal,
  setShowLicenseModal,
  currentPassword,
  setCurrentPassword,
  newPassword,
  setNewPassword,
  confirmPassword,
  setConfirmPassword,
  onUpdateCompany,
  onChangePassword,
  onLogout,
  legalDocuments,
  showLegalUploadModal,
  setShowLegalUploadModal,
  legalDocName,
  setLegalDocName,
  legalDocFile,
  setLegalDocFile,
  isUploadingLegalDoc,
  onUploadLegalDoc,
  onDownloadLegalDoc,
  onDeleteLegalDoc,
  bankAccounts,
  bankRoleMap,
  onChangeBankRole,
  onOpenCreateBankModal,
  onOpenEditBankModal,
  onToggleBankStatus,
  onDeleteBankAccount,
  showBankModal,
  setShowBankModal,
  editingBankAccount,
  bankForm,
  setBankForm,
  isSubmittingBank,
  onSaveBankAccount,
}) => {
  const [isInfoOpen, setIsInfoOpen] = useState(true);
  const [isLegalOpen, setIsLegalOpen] = useState(true);
  const [isBankOpen, setIsBankOpen] = useState(true);

  if (isInitialLoading) {
    return (
      <div className="profile-page">
        <SkeletonProfile />
      </div>
    );
  }

  return (
    <div className="profile-page">
      {/* 1. Banner Thông Tin Chính */}
      <div className="profile-card profile-banner">
        <div className="profile-identity">
          <UserAvatar
            size="lg"
            showVerifiedBadge
            initials={getNameInitials(fullName, 'DN')}
            title={fullName}
          />
          <div className="min-w-0 flex-1">
            <h1 className="profile-name">{fullName}</h1>
            <div className="profile-tags">
              <span className="profile-tag profile-tag--blue">
                Chủ doanh nghiệp một thành viên (OPC)
              </span>
            </div>
          </div>
        </div>

        <div className="profile-banner-actions">
          <button
            type="button"
            onClick={() => setShowPasswordModal(true)}
            className="profile-btn profile-btn--primary"
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>Chỉnh sửa đăng nhập</span>
          </button>
        </div>
      </div>

      {/* 2. Bố cục 2 cột: Trái (Thông tin cá nhân & giấy tờ pháp lý) | Phải (Tài khoản ngân hàng) */}
      <div className="profile-grid">
        {/* CỘT TRÁI */}
        <div className="profile-col">
          {/* Khung 1: Thông tin cá nhân */}
          <div className="profile-card profile-card--stack">
            <div className="profile-section-head">
              <button
                type="button"
                onClick={() => setIsInfoOpen((prev) => !prev)}
                className="profile-collapse-trigger"
              >
                {isInfoOpen ? (
                  <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                ) : (
                  <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
                )}
                <BadgeCheck className="w-4 h-4 text-[#197a42] shrink-0" />
                <h2 className="profile-section-title">Thông tin cá nhân</h2>
              </button>

              {isInfoOpen && (
                <button
                  type="button"
                  onClick={() => setShowEditModal(true)}
                  className="profile-btn profile-btn--secondary profile-btn--xs"
                >
                  <Pencil className="w-3 h-3" />
                  <span>Chỉnh sửa</span>
                </button>
              )}
            </div>

            {isInfoOpen && (
              <>
                <div className="profile-fields-2col">
                  <div className="profile-field-box">
                    <label className="profile-field-label">HỌ VÀ TÊN ĐẦY ĐỦ</label>
                    <div className="profile-field-value">{fullName}</div>
                  </div>
                  <div className="profile-field-box">
                    <label className="profile-field-label">CHỨC DANH PHÁP NHÂN</label>
                    <div className="profile-field-value">Người đại diện theo pháp luật kiêm Giám đốc</div>
                  </div>
                </div>

                <div className="profile-field-box profile-field-box--row">
                  <div>
                    <label className="profile-field-label">ĐỊNH DANH PHÁP LÝ &amp; XÁC THỰC</label>
                    <div className="profile-field-value profile-field-value--mono">
                      {taxCode ? `MST-${taxCode}` : 'Đã xác thực định danh'}
                    </div>
                  </div>
                  <span className="profile-badge-emerald">Đã xác thực điện tử</span>
                </div>

                <div className="profile-fields-2col">
                  <div className="profile-field-box">
                    <label className="profile-field-label">SỐ ĐIỆN THOẠI LIÊN LẠC</label>
                    <div className="profile-field-value">{phone}</div>
                  </div>
                  <div className="profile-field-box">
                    <label className="profile-field-label">THƯ ĐIỆN TỬ CÔNG TÁC</label>
                    <div className="profile-field-value">{email}</div>
                  </div>
                </div>

                <div className="profile-field-box">
                  <label className="profile-field-label">PHÁP NHÂN TRỰC THUỘC</label>
                  <div className="profile-company-row">
                    <span className="profile-field-value">{companyName}</span>
                    <span className="profile-mst-pill">Mã số thuế: {taxCode}</span>
                  </div>
                </div>

                <div className="profile-field-box">
                  <label className="profile-field-label">ĐỊA CHỈ TRỤ SỞ CÔNG TÁC CHÍNH</label>
                  <div className="profile-field-value--body">{address}</div>
                </div>
              </>
            )}
          </div>

          {/* Khung 2: Giấy tờ pháp lý (tách riêng) */}
          <div className="profile-card profile-card--stack">
            <div className="profile-section-head">
              <button
                type="button"
                onClick={() => setIsLegalOpen((prev) => !prev)}
                className="profile-collapse-trigger"
              >
                {isLegalOpen ? (
                  <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                ) : (
                  <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
                )}
                <FileText className="w-4 h-4 text-[#197a42] shrink-0" />
                <h2 className="profile-section-title">Giấy tờ pháp lý</h2>
              </button>

              <button
                type="button"
                onClick={() => setShowLegalUploadModal(true)}
                className="profile-btn profile-btn--primary profile-btn--xs"
              >
                <Plus className="w-3 h-3" />
                <span>Thêm</span>
              </button>
            </div>

            {isLegalOpen && (
              <div className="profile-doc-list">
                <div className="profile-doc-item">
                  <div className="profile-doc-left">
                    <FileText className="w-4 h-4 text-[#197a42] shrink-0" />
                    <div className="min-w-0">
                      <p className="profile-doc-name">Giấy chứng nhận đăng ký doanh nghiệp (ĐKKD)</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowLicenseModal(true)}
                    className="profile-btn profile-btn--secondary profile-btn--xs"
                  >
                    <Eye className="w-3 h-3" />
                    <span>Xem</span>
                  </button>
                </div>

                {legalDocuments.map((doc) => (
                  <div key={doc.id} className="profile-doc-item">
                    <div className="profile-doc-left">
                      <FileText className="w-4 h-4 text-slate-500 shrink-0" />
                      <div className="min-w-0">
                        <p className="profile-doc-name">{doc.documentName}</p>
                        <p className="profile-doc-meta">Tài liệu pháp lý đã tải lên</p>
                      </div>
                    </div>
                    <div className="profile-doc-actions">
                      <button
                        type="button"
                        onClick={() => onDownloadLegalDoc(doc)}
                        className="profile-icon-btn"
                        title="Tải xuống"
                        aria-label="Tải xuống"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteLegalDoc(doc)}
                        className="profile-icon-btn profile-icon-btn--danger"
                        title="Xóa giấy tờ"
                        aria-label="Xóa giấy tờ"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* CỘT PHẢI: Tài khoản ngân hàng */}
        <div className="profile-col">
          <div className="profile-card profile-card--stack">
            <div className="profile-section-head">
              <button
                type="button"
                onClick={() => setIsBankOpen((prev) => !prev)}
                className="profile-collapse-trigger"
              >
                {isBankOpen ? (
                  <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                ) : (
                  <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
                )}
                <Landmark className="w-4 h-4 text-[#197a42] shrink-0" />
                <h2 className="profile-section-title">Tài khoản ngân hàng</h2>
              </button>

              <button
                type="button"
                onClick={onOpenCreateBankModal}
                className="profile-btn profile-btn--primary profile-btn--xs"
              >
                <Plus className="w-3 h-3" />
                <span>Thêm</span>
              </button>
            </div>

            {isBankOpen && (
              <>
                {bankAccounts.length === 0 ? (
                  <div className="profile-bank-empty">
                    <p>Chưa có tài khoản ngân hàng nào.</p>
                    <button
                      type="button"
                      onClick={onOpenCreateBankModal}
                      className="profile-btn profile-btn--secondary profile-btn--xs"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Thêm tài khoản đầu tiên</span>
                    </button>
                  </div>
                ) : (
                  <div className="profile-bank-list">
                    {bankAccounts.map((acc) => {
                      const role = getBankAccountRole(acc.id, bankRoleMap);
                      const isActive = acc.status === 'ACTIVE';
                      return (
                        <div key={acc.id} className="profile-bank-item">
                          <div className="profile-bank-item-top">
                            <div className="min-w-0">
                              <div className="profile-company-row">
                                <span className="profile-field-value">{acc.bankName}</span>
                                <span className="profile-mst-pill">{acc.accountNumber}</span>
                              </div>
                              <p className="profile-doc-meta">{acc.accountHolder}</p>
                            </div>
                            <span
                              className={
                                isActive ? 'profile-badge-emerald' : 'profile-badge-muted'
                              }
                            >
                              {isActive ? 'Đang dùng' : 'Ngừng'}
                            </span>
                          </div>

                          <div className="profile-bank-item-controls">
                            <span className={ROLE_BADGE_CLASS[role]}>
                              {BANK_ACCOUNT_ROLE_LABELS[role]}
                            </span>

                            <select
                              value={role}
                              onChange={(e) =>
                                onChangeBankRole(acc, e.target.value as BankAccountRole)
                              }
                              className="profile-bank-role-select"
                              aria-label={`Chọn loại tài khoản cho ${acc.bankName}`}
                            >
                              {(Object.keys(BANK_ACCOUNT_ROLE_LABELS) as BankAccountRole[]).map(
                                (roleKey) => (
                                  <option key={roleKey} value={roleKey}>
                                    {BANK_ACCOUNT_ROLE_LABELS[roleKey]}
                                  </option>
                                )
                              )}
                            </select>
                          </div>

                          <div className="profile-bank-item-actions">
                            <button
                              type="button"
                              onClick={() => onToggleBankStatus(acc)}
                              className="profile-inline-link"
                            >
                              {isActive ? 'Ngừng sử dụng' : 'Kích hoạt'}
                            </button>
                            <div className="profile-doc-actions">
                              <button
                                type="button"
                                onClick={() => onOpenEditBankModal(acc)}
                                className="profile-icon-btn"
                                title="Sửa tài khoản"
                                aria-label="Sửa tài khoản"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteBankAccount(acc)}
                                className="profile-icon-btn profile-icon-btn--danger"
                                title="Xóa tài khoản"
                                aria-label="Xóa tài khoản"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* 3. Cuối trang giữa: Đăng xuất + Phiên bản */}
      <footer className="profile-bottom-footer">
        <button type="button" onClick={onLogout} className="profile-btn profile-btn--danger profile-logout-btn">
          <LogOut className="w-4 h-4" />
          <span>Đăng xuất</span>
        </button>
        <p className="profile-version-text">Phiên bản v{appVersion}</p>
      </footer>

      <ProfileModals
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
        isSubmitting={isSubmitting}
        showEditModal={showEditModal}
        onCloseEditModal={() => setShowEditModal(false)}
        onUpdateCompany={onUpdateCompany}
        showPasswordModal={showPasswordModal}
        onClosePasswordModal={() => setShowPasswordModal(false)}
        currentPassword={currentPassword}
        setCurrentPassword={setCurrentPassword}
        newPassword={newPassword}
        setNewPassword={setNewPassword}
        confirmPassword={confirmPassword}
        setConfirmPassword={setConfirmPassword}
        onChangePassword={onChangePassword}
        showLicenseModal={showLicenseModal}
        onCloseLicenseModal={() => setShowLicenseModal(false)}
        showLegalUploadModal={showLegalUploadModal}
        onCloseLegalUploadModal={() => setShowLegalUploadModal(false)}
        legalDocName={legalDocName}
        setLegalDocName={setLegalDocName}
        legalDocFile={legalDocFile}
        setLegalDocFile={setLegalDocFile}
        isUploadingLegalDoc={isUploadingLegalDoc}
        onUploadLegalDoc={onUploadLegalDoc}
        showBankModal={showBankModal}
        onCloseBankModal={() => setShowBankModal(false)}
        editingBankAccount={editingBankAccount}
        bankForm={bankForm}
        setBankForm={setBankForm}
        isSubmittingBank={isSubmittingBank}
        onSaveBankAccount={onSaveBankAccount}
      />
    </div>
  );
};
