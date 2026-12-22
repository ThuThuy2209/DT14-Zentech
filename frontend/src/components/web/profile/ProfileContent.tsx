// src/components/web/profile/ProfileContent.tsx
import React from 'react';
import {
  BadgeCheck,
  Check,
  FileText,
  KeyRound,
  Monitor,
  Pencil,
  Plug,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { SkeletonCardList, SkeletonProfile, UserAvatar } from '../../common';
import type { SystemConfigData } from '../../../services/authService';
import type { BankAccountItem } from '../../../services/financeService';
import { getNameInitials } from '../../../utils/format';
import './ProfileContent.css';

const MODULE_LABELS: Record<string, string> = {
  customers: 'Khách hàng',
  quotes: 'Báo giá',
  contracts: 'Hợp đồng',
  salesInvoices: 'Hóa đơn bán ra',
  receivables: 'Công nợ phải thu',
  digitalSigningSandbox: 'Ký số Sandbox',
};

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
  systemConfig: SystemConfigData | null;
  isLoadingSystemConfig: boolean;
  onReloadSystemConfig: () => void;
  activeBankAccounts: BankAccountItem[];
  onOpenBankAccounts?: () => void;
}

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
  systemConfig,
  isLoadingSystemConfig,
  onReloadSystemConfig,
  activeBankAccounts,
  onOpenBankAccounts,
}) => {
  const systemModules = systemConfig?.modules ? Object.entries(systemConfig.modules) : [];

  if (isInitialLoading) {
    return (
      <div className="profile-page">
        <SkeletonProfile />
      </div>
    );
  }

  return (
    <div className="profile-page">
      {/* 1. Header Banner Thông Tin Cá Nhân */}
      <div className="profile-card profile-banner">
        <div className="profile-identity">
          <UserAvatar
            size="lg"
            showVerifiedBadge
            initials={getNameInitials(fullName, 'DN')}
            title={fullName}
          />

          <div>
            <div className="profile-name-row">
              <h1 className="profile-name">{fullName}</h1>
            </div>
            <p className="profile-role-text">Chủ sở hữu &amp; Giám đốc tại {companyName}</p>

            <div className="profile-tags">
              <span className="profile-tag profile-tag--blue">Chủ doanh nghiệp một thành viên (OPC)</span>
              <span className="profile-tag profile-tag--violet">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Hệ thống OPC SmartOffice đang hoạt động</span>
              </span>
            </div>
          </div>
        </div>

        <div className="profile-banner-actions">
          <button type="button" onClick={() => setShowEditModal(true)} className="profile-btn profile-btn--secondary">
            <Pencil className="w-3.5 h-3.5" />
            <span>Chỉnh sửa thông tin</span>
          </button>

          <button type="button" onClick={() => setShowLicenseModal(true)} className="profile-btn profile-btn--primary">
            <FileText className="w-3.5 h-3.5" />
            <span>Xem giấy phép ĐKKD điện tử</span>
          </button>
        </div>
      </div>

      {/* 2. Grid Nội Dung Chính */}
      <div className="profile-grid">
        <div className="profile-col">
          {/* Khối 1: Thông tin cá nhân */}
          <div className="profile-card profile-card--stack">
            <div className="profile-section-head">
              <div className="profile-section-title-group">
                <BadgeCheck className="w-4 h-4 text-[#197a42]" />
                <h2 className="profile-section-title">Thông tin cá nhân &amp; Người đại diện pháp luật</h2>
              </div>
              <span className="profile-badge-emerald">Đã xác thực thông tin</span>
            </div>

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

            <div className="profile-field-box">
              <div className="profile-field-head-row">
                <label className="profile-field-label">TÀI KHOẢN NGÂN HÀNG ĐANG SỬ DỤNG</label>
                {onOpenBankAccounts && (
                  <button
                    type="button"
                    onClick={onOpenBankAccounts}
                    className="profile-inline-link"
                  >
                    Quản lý tài khoản
                  </button>
                )}
              </div>
              {activeBankAccounts.length > 0 ? (
                <div className="profile-bank-list">
                  {activeBankAccounts.map((acc) => (
                    <div key={acc.id} className="profile-company-row">
                      <span className="profile-field-value">{acc.bankName}</span>
                      <span className="profile-mst-pill">{acc.accountNumber}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="profile-field-value--body profile-empty-text">
                  Chưa có tài khoản ngân hàng đang hoạt động
                </div>
              )}
            </div>
          </div>

          {/* Khối 2: Bảo mật */}
          <div className="profile-card profile-card--stack">
            <div className="profile-section-head">
              <div className="profile-section-title-group">
                <ShieldCheck className="w-4 h-4 text-[#197a42]" />
                <h2 className="profile-section-title">Bảo mật &amp; Phê duyệt tài chính</h2>
              </div>
            </div>

            <div className="profile-security-item">
              <div className="profile-security-left">
                <span className="profile-security-icon profile-security-icon--slate">
                  <KeyRound className="w-4 h-4" />
                </span>
                <div>
                  <h4 className="profile-security-title">Mật khẩu tài khoản quản trị</h4>
                  <p className="profile-security-sub">Đổi mật khẩu định kỳ để bảo vệ tài khoản</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPasswordModal(true)}
                className="profile-btn profile-btn--secondary"
              >
                Đổi mật khẩu
              </button>
            </div>

            <div className="profile-security-item">
              <div className="profile-security-left">
                <span className="profile-security-icon profile-security-icon--blue">
                  <Monitor className="w-4 h-4" />
                </span>
                <div>
                  <div className="profile-company-row">
                    <h4 className="profile-security-title">Phiên làm việc hiện tại</h4>
                    <span className="profile-badge-emerald">Đang hoạt động</span>
                  </div>
                  <p className="profile-security-sub">Phiên đăng nhập bảo mật • OPC SmartOffice</p>
                </div>
              </div>
              <button type="button" onClick={onLogout} className="profile-btn profile-btn--danger">
                Đăng xuất
              </button>
            </div>
          </div>
        </div>

        {/* CỘT PHẢI */}
        <div className="profile-col">
          <div className="profile-card profile-card--stack">
            <div className="profile-kpi-head">
              <span className="profile-kpi-label">CHỈ SỐ NĂNG SUẤT OPC</span>
              <span className="profile-kpi-tag">Hiệu quả vận hành</span>
            </div>
            <div>
              <p className="profile-role-text">Thời gian tiết kiệm nhờ tự động hóa</p>
              <div className="profile-kpi-number-row">
                <span className="profile-kpi-big">2.8</span>
                <span className="profile-kpi-unit">Ngày</span>
                <span className="profile-role-text">tiết kiệm / tháng</span>
              </div>
            </div>
            <div>
              <div className="profile-progress-row">
                <span>Làm thủ tục hành chính</span>
                <span className="text-[#197a42]">Giảm 88%</span>
              </div>
              <div className="profile-progress-track">
                <div className="profile-progress-fill" />
              </div>
              <div className="profile-progress-meta">
                <span>Trước đây: 3.5 ngày</span>
                <span>Hiện tại: 4.5 giờ / tháng</span>
              </div>
            </div>
            <div className="pt-3 border-t border-slate-100 text-xs">
              <div className="flex items-center space-x-1.5 text-emerald-700 font-bold text-[11px]">
                <Check className="w-3.5 h-3.5" />
                <span>Đạt chuẩn quy trình vận hành OPC SmartOffice</span>
              </div>
            </div>
          </div>

          <div className="profile-card profile-card--stack">
            <div className="profile-section-head">
              <div className="profile-section-title-group">
                <Plug className="w-4 h-4 text-[#197a42]" />
                <h2 className="profile-section-title">Cấu hình hệ thống</h2>
              </div>
              <button
                type="button"
                disabled={isLoadingSystemConfig}
                onClick={onReloadSystemConfig}
                className="profile-btn profile-btn--secondary profile-btn--xs"
              >
                <RefreshCw className={`w-3 h-3 ${isLoadingSystemConfig ? 'animate-spin' : ''}`} />
                <span>{isLoadingSystemConfig ? 'Đang kiểm tra...' : 'Làm mới'}</span>
              </button>
            </div>

            {isLoadingSystemConfig && !systemConfig ? (
              <SkeletonCardList count={2} cols={1} />
            ) : systemConfig ? (
              <>
                <div className="profile-sys-meta">
                  <div className="profile-sys-meta-row">
                    <span>Hệ thống</span>
                    <strong>{systemConfig.systemName}</strong>
                  </div>
                  <div className="profile-sys-meta-row">
                    <span>Phiên bản</span>
                    <strong className="profile-field-value--mono">v{systemConfig.version}</strong>
                  </div>
                  <div className="profile-sys-meta-row">
                    <span>Năm tài chính / Tiền tệ</span>
                    <strong>
                      {systemConfig.fiscalYear} • {systemConfig.currency}
                    </strong>
                  </div>
                </div>

                {systemModules.length > 0 && (
                  <div className="profile-sys-modules">
                    {systemModules.map(([key, status]) => (
                      <div key={key} className="profile-sys-module-item">
                        <span>{MODULE_LABELS[key] || key}</span>
                        <span className="profile-badge-emerald">
                          {status === 'ENABLED' ? 'Đang bật' : 'Hoạt động'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <p className="profile-security-sub">
                Chưa lấy được thông tin cấu hình từ máy chủ. Bấm &quot;Làm mới&quot; để thử lại.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* MODAL CHỈNH SỬA THÔNG TIN DOANH NGHIỆP */}
      {showEditModal && (
        <div className="profile-modal-overlay">
          <div className="profile-modal-dialog profile-modal-dialog--md">
            <div className="profile-modal-head">
              <div>
                <h3 className="profile-modal-title">Chỉnh sửa thông tin doanh nghiệp</h3>
                <p className="profile-modal-sub">Cập nhật thông tin hiển thị trên chứng từ và hóa đơn</p>
              </div>
              <button type="button" onClick={() => setShowEditModal(false)} className="profile-modal-close">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="profile-form-stack">
              <div>
                <label className="profile-form-label">Tên người đại diện</label>
                <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} className="profile-form-input" />
              </div>
              <div>
                <label className="profile-form-label">Tên công ty</label>
                <input type="text" value={companyName} onChange={(e) => setCompanyName(e.target.value)} className="profile-form-input" />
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
                  <input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} className="profile-form-input" />
                </div>
                <div>
                  <label className="profile-form-label">Email công tác</label>
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="profile-form-input" />
                </div>
              </div>
              <div>
                <label className="profile-form-label">Địa chỉ trụ sở</label>
                <input type="text" value={address} onChange={(e) => setAddress(e.target.value)} className="profile-form-input" />
              </div>
            </div>
            <div className="profile-modal-footer">
              <button type="button" onClick={() => setShowEditModal(false)} className="profile-btn profile-btn--ghost">
                Hủy bỏ
              </button>
              <button type="button" disabled={isSubmitting} onClick={onUpdateCompany} className="profile-btn profile-btn--primary">
                {isSubmitting ? 'Đang lưu...' : 'Lưu thay đổi'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL ĐỔI MẬT KHẨU */}
      {showPasswordModal && (
        <div className="profile-modal-overlay">
          <div className="profile-modal-dialog profile-modal-dialog--sm">
            <div className="profile-modal-head">
              <h3 className="profile-modal-title">Đổi mật khẩu tài khoản quản trị</h3>
              <button type="button" onClick={() => setShowPasswordModal(false)} className="profile-modal-close">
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
              <button type="button" onClick={() => setShowPasswordModal(false)} className="profile-btn profile-btn--ghost">
                Hủy bỏ
              </button>
              <button type="button" disabled={isSubmitting} onClick={onChangePassword} className="profile-btn profile-btn--primary">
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
              <p className="profile-kpi-label">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</p>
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
              <button type="button" onClick={() => setShowLicenseModal(false)} className="profile-btn profile-btn--primary">
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
