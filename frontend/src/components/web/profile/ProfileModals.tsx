// src/components/web/profile/ProfileModals.tsx
import React from 'react';
import { X } from 'lucide-react';
import {
  BANK_ACCOUNT_ROLE_LABELS,
  type BankAccountRole,
} from '../../../utils/bankAccountRoles';
import type { BankAccountItem } from '../../../services/financeService';

export interface ProfileBankAccountForm {
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  currency: string;
  status: 'ACTIVE' | 'INACTIVE';
  role: BankAccountRole;
}

interface ProfileModalsProps {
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
  isSubmitting: boolean;

  showEditModal: boolean;
  onCloseEditModal: () => void;
  onUpdateCompany: () => void;

  showPasswordModal: boolean;
  onClosePasswordModal: () => void;
  currentPassword: string;
  setCurrentPassword: (v: string) => void;
  newPassword: string;
  setNewPassword: (v: string) => void;
  confirmPassword: string;
  setConfirmPassword: (v: string) => void;
  onChangePassword: () => void;

  showLicenseModal: boolean;
  onCloseLicenseModal: () => void;

  showLegalUploadModal: boolean;
  onCloseLegalUploadModal: () => void;
  legalDocName: string;
  setLegalDocName: (v: string) => void;
  legalDocFile: File | null;
  setLegalDocFile: (f: File | null) => void;
  isUploadingLegalDoc: boolean;
  onUploadLegalDoc: () => void;

  showBankModal: boolean;
  onCloseBankModal: () => void;
  editingBankAccount: BankAccountItem | null;
  bankForm: ProfileBankAccountForm;
  setBankForm: (next: ProfileBankAccountForm) => void;
  isSubmittingBank: boolean;
  onSaveBankAccount: () => void;
}

export const ProfileModals: React.FC<ProfileModalsProps> = ({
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
  isSubmitting,
  showEditModal,
  onCloseEditModal,
  onUpdateCompany,
  showPasswordModal,
  onClosePasswordModal,
  currentPassword,
  setCurrentPassword,
  newPassword,
  setNewPassword,
  confirmPassword,
  setConfirmPassword,
  onChangePassword,
  showLicenseModal,
  onCloseLicenseModal,
  showLegalUploadModal,
  onCloseLegalUploadModal,
  legalDocName,
  setLegalDocName,
  legalDocFile,
  setLegalDocFile,
  isUploadingLegalDoc,
  onUploadLegalDoc,
  showBankModal,
  onCloseBankModal,
  editingBankAccount,
  bankForm,
  setBankForm,
  isSubmittingBank,
  onSaveBankAccount,
}) => {
  return (
    <>
      {/* MODAL CHỈNH SỬA THÔNG TIN DOANH NGHIỆP */}
      {showEditModal && (
        <div className="profile-modal-overlay">
          <div className="profile-modal-dialog profile-modal-dialog--md">
            <div className="profile-modal-head">
              <div>
                <h3 className="profile-modal-title">Chỉnh sửa thông tin doanh nghiệp</h3>
                <p className="profile-modal-sub">Cập nhật thông tin hiển thị trên chứng từ và hóa đơn</p>
              </div>
              <button type="button" onClick={onCloseEditModal} className="profile-modal-close">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="profile-form-stack">
              <div>
                <label className="profile-form-label">Tên người đại diện</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="profile-form-input"
                />
              </div>
              <div>
                <label className="profile-form-label">Tên công ty</label>
                <input
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="profile-form-input"
                />
              </div>
              <div>
                <label className="profile-form-label">Mã số thuế</label>
                <input
                  type="text"
                  value={taxCode}
                  onChange={(e) => setTaxCode(e.target.value)}
                  className="profile-form-input profile-field-value--mono"
                />
              </div>
              <div className="profile-fields-2col">
                <div>
                  <label className="profile-form-label">Số điện thoại</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="profile-form-input"
                  />
                </div>
                <div>
                  <label className="profile-form-label">Email công tác</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="profile-form-input"
                  />
                </div>
              </div>
              <div>
                <label className="profile-form-label">Địa chỉ trụ sở</label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="profile-form-input"
                />
              </div>
            </div>
            <div className="profile-modal-footer">
              <button type="button" onClick={onCloseEditModal} className="profile-btn profile-btn--ghost">
                Hủy bỏ
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={onUpdateCompany}
                className="profile-btn profile-btn--primary"
              >
                {isSubmitting ? 'Đang lưu...' : 'Lưu thay đổi'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CHỈNH SỬA ĐĂNG NHẬP / ĐỔI MẬT KHẨU */}
      {showPasswordModal && (
        <div className="profile-modal-overlay">
          <div className="profile-modal-dialog profile-modal-dialog--sm">
            <div className="profile-modal-head">
              <div>
                <h3 className="profile-modal-title">Chỉnh sửa đăng nhập</h3>
                <p className="profile-modal-sub">Đổi mật khẩu tài khoản đăng nhập hệ thống</p>
              </div>
              <button type="button" onClick={onClosePasswordModal} className="profile-modal-close">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="profile-form-stack">
              <div>
                <label className="profile-form-label">Mật khẩu hiện tại</label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Nhập mật khẩu hiện tại"
                  className="profile-form-input"
                />
              </div>
              <div>
                <label className="profile-form-label">Mật khẩu mới</label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Tối thiểu 6 ký tự"
                  className="profile-form-input"
                />
              </div>
              <div>
                <label className="profile-form-label">Xác nhận mật khẩu mới</label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Nhập lại mật khẩu mới"
                  className="profile-form-input"
                />
              </div>
            </div>
            <div className="profile-modal-footer">
              <button type="button" onClick={onClosePasswordModal} className="profile-btn profile-btn--ghost">
                Hủy bỏ
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={onChangePassword}
                className="profile-btn profile-btn--primary"
              >
                {isSubmitting ? 'Đang xử lý...' : 'Cập nhật mật khẩu'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL GIẤY PHÉP ĐKKD ĐIỆN TỬ */}
      {showLicenseModal && (
        <div className="profile-modal-overlay">
          <div className="profile-modal-dialog profile-modal-dialog--lg">
            <div className="profile-license-head">
              <p className="profile-license-country">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</p>
              <p className="profile-modal-sub">Độc lập - Tự do - Hạnh phúc</p>
              <h3 className="profile-license-title">GIẤY CHỨNG NHẬN ĐĂNG KÝ DOANH NGHIỆP</h3>
              <p className="profile-modal-sub">CÔNG TY TRÁCH NHIỆM HỮU HẠN MỘT THÀNH VIÊN</p>
            </div>
            <div className="profile-license-body">
              <p><strong>Mã số doanh nghiệp:</strong> {taxCode || 'Đang cập nhật'} (Cơ quan ĐKKD cấp)</p>
              <p><strong>Tên công ty:</strong> {companyName}</p>
              <p><strong>Địa chỉ trụ sở:</strong> {address || 'Đang cập nhật'}</p>
              <p><strong>Người đại diện theo pháp luật:</strong> {fullName} (Giám đốc)</p>
              <p><strong>Tư cách pháp nhân:</strong> Doanh nghiệp một thành viên hoạt động hợp pháp tại Việt Nam</p>
            </div>
            <div className="profile-modal-footer profile-modal-footer--between">
              <span className="profile-valid-note">Bản sao điện tử hợp lệ từ Cổng Dịch vụ công Quốc gia</span>
              <button type="button" onClick={onCloseLicenseModal} className="profile-btn profile-btn--primary">
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL TẢI LÊN GIẤY TỜ PHÁP LÝ */}
      {showLegalUploadModal && (
        <div className="profile-modal-overlay">
          <div className="profile-modal-dialog profile-modal-dialog--sm">
            <div className="profile-modal-head">
              <div>
                <h3 className="profile-modal-title">Thêm giấy tờ pháp lý</h3>
                <p className="profile-modal-sub">Lưu trữ bản scan PDF/ảnh vào mục pháp lý của doanh nghiệp</p>
              </div>
              <button type="button" onClick={onCloseLegalUploadModal} className="profile-modal-close">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="profile-form-stack">
              <div>
                <label className="profile-form-label">Tên giấy tờ</label>
                <input
                  type="text"
                  value={legalDocName}
                  onChange={(e) => setLegalDocName(e.target.value)}
                  placeholder="VD: Giấy phép ĐKKD bản scan"
                  className="profile-form-input"
                />
              </div>
              <div>
                <label className="profile-form-label">Tệp đính kèm (PDF, PNG, JPG...)</label>
                <input
                  type="file"
                  accept=".pdf,image/*,.doc,.docx"
                  onChange={(e) => setLegalDocFile(e.target.files?.[0] ?? null)}
                  className="profile-form-input"
                />
                {legalDocFile && (
                  <p className="profile-modal-sub">{legalDocFile.name}</p>
                )}
              </div>
            </div>
            <div className="profile-modal-footer">
              <button
                type="button"
                onClick={onCloseLegalUploadModal}
                className="profile-btn profile-btn--ghost"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                disabled={isUploadingLegalDoc || !legalDocFile}
                onClick={onUploadLegalDoc}
                className="profile-btn profile-btn--primary"
              >
                {isUploadingLegalDoc ? 'Đang tải lên...' : 'Tải lên'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL THÊM / SỬA TÀI KHOẢN NGÂN HÀNG */}
      {showBankModal && (
        <div className="profile-modal-overlay">
          <div className="profile-modal-dialog profile-modal-dialog--md">
            <div className="profile-modal-head">
              <div>
                <h3 className="profile-modal-title">
                  {editingBankAccount ? 'Cập nhật tài khoản ngân hàng' : 'Thêm tài khoản ngân hàng'}
                </h3>
                <p className="profile-modal-sub">
                  Mỗi doanh nghiệp chỉ có 1 mặc định mua vào và 1 mặc định bán ra
                </p>
              </div>
              <button type="button" onClick={onCloseBankModal} className="profile-modal-close">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="profile-form-stack">
              <div>
                <label className="profile-form-label">Tên ngân hàng</label>
                <input
                  type="text"
                  value={bankForm.bankName}
                  onChange={(e) => setBankForm({ ...bankForm, bankName: e.target.value })}
                  placeholder="VD: Vietcombank"
                  className="profile-form-input"
                />
              </div>
              <div className="profile-fields-2col">
                <div>
                  <label className="profile-form-label">Số tài khoản</label>
                  <input
                    type="text"
                    value={bankForm.accountNumber}
                    onChange={(e) => setBankForm({ ...bankForm, accountNumber: e.target.value })}
                    placeholder="6–20 chữ số"
                    className="profile-form-input profile-field-value--mono"
                  />
                </div>
                <div>
                  <label className="profile-form-label">Tiền tệ</label>
                  <input
                    type="text"
                    value={bankForm.currency}
                    onChange={(e) => setBankForm({ ...bankForm, currency: e.target.value })}
                    className="profile-form-input"
                  />
                </div>
              </div>
              <div>
                <label className="profile-form-label">Tên chủ tài khoản</label>
                <input
                  type="text"
                  value={bankForm.accountHolder}
                  onChange={(e) => setBankForm({ ...bankForm, accountHolder: e.target.value })}
                  className="profile-form-input"
                />
              </div>
              <div className="profile-fields-2col">
                <div>
                  <label className="profile-form-label">Loại tài khoản</label>
                  <select
                    value={bankForm.role}
                    onChange={(e) =>
                      setBankForm({ ...bankForm, role: e.target.value as BankAccountRole })
                    }
                    className="profile-form-input"
                  >
                    {(Object.keys(BANK_ACCOUNT_ROLE_LABELS) as BankAccountRole[]).map((roleKey) => (
                      <option key={roleKey} value={roleKey}>
                        {BANK_ACCOUNT_ROLE_LABELS[roleKey]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="profile-form-label">Trạng thái</label>
                  <select
                    value={bankForm.status}
                    onChange={(e) =>
                      setBankForm({
                        ...bankForm,
                        status: e.target.value === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
                      })
                    }
                    className="profile-form-input"
                  >
                    <option value="ACTIVE">Đang hoạt động</option>
                    <option value="INACTIVE">Ngừng sử dụng</option>
                  </select>
                </div>
              </div>
            </div>
            <div className="profile-modal-footer">
              <button type="button" onClick={onCloseBankModal} className="profile-btn profile-btn--ghost">
                Hủy bỏ
              </button>
              <button
                type="button"
                disabled={isSubmittingBank}
                onClick={onSaveBankAccount}
                className="profile-btn profile-btn--primary"
              >
                {isSubmittingBank ? 'Đang lưu...' : 'Lưu tài khoản'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
