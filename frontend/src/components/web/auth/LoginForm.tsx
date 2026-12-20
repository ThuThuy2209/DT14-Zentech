// src/components/web/auth/LoginForm.tsx
import React from 'react';
import {
  User,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  ShieldCheck,
  Building2,
  ArrowRight,
  ArrowLeft,
} from 'lucide-react';
import { BrandMark } from '../../common';
import './LoginForm.css';

export type LoginPortalMode = 'company' | 'admin';

interface LoginFormProps {
  portalMode: LoginPortalMode;
  onSwitchPortal: (mode: LoginPortalMode) => void;
  email: string;
  onChangeEmail: (value: string) => void;
  password: string;
  onChangePassword: (value: string) => void;
  showPassword: boolean;
  onToggleShowPassword: () => void;
  rememberMe: boolean;
  onChangeRememberMe: (value: boolean) => void;
  isLoading: boolean;
  errorMessage: string | null;
  onSubmit: (e: React.FormEvent) => void;
  onForgotPassword?: () => void;
}

export const LoginForm: React.FC<LoginFormProps> = ({
  portalMode,
  onSwitchPortal,
  email,
  onChangeEmail,
  password,
  onChangePassword,
  showPassword,
  onToggleShowPassword,
  rememberMe,
  onChangeRememberMe,
  isLoading,
  errorMessage,
  onSubmit,
  onForgotPassword,
}) => {
  const isAdminPortal = portalMode === 'admin';

  return (
    <div className="login-portal">
      <main className="login-portal-main">
        {/* Centered Portal Masthead */}
        <header className="login-masthead">
          <div className="login-masthead-emblem">
            <BrandMark variant="light" />
          </div>
          <h1 className="login-masthead-title">OPC SMARTOFFICE</h1>
          <p className="login-masthead-subtitle">
            Nền tảng quản trị doanh nghiệp một người (OPC)
          </p>
        </header>

        {/* Centered Formal Login Card */}
        <section
          className={`login-card ${isAdminPortal ? 'login-card--admin' : ''}`}
          aria-label="Biểu mẫu đăng nhập"
        >
          <div className="login-card-top">
            <span
              className={`login-portal-eyebrow ${
                isAdminPortal ? 'login-portal-eyebrow--admin' : ''
              }`}
            >
              {isAdminPortal ? (
                <>
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>CỔNG QUẢN TRỊ HỆ THỐNG (SUPER ADMIN)</span>
                </>
              ) : (
                <>
                  <Building2 className="w-3.5 h-3.5" />
                  <span>CỔNG DOANH NGHIỆP MỘT THÀNH VIÊN</span>
                </>
              )}
            </span>

            <h2 className="login-card-heading">
              {isAdminPortal ? 'Đăng nhập Quản trị viên' : 'Đăng nhập OPC SmartOffice'}
            </h2>

            <p className="login-card-desc">
              {isAdminPortal
                ? 'Chỉ dành cho tài khoản quản trị hệ thống (SUPER_ADMIN) quản lý doanh nghiệp'
                : 'Nhập Mã số thuế doanh nghiệp (MST) hoặc tên đăng nhập để truy cập sổ sách riêng'}
            </p>
          </div>

          {errorMessage && (
            <div className="login-error-banner" role="alert">
              <AlertCircle className="login-error-icon" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={onSubmit} autoComplete="off" className="login-form">
            <div className="login-field">
              <label htmlFor="login-username" className="login-label">
                {isAdminPortal
                  ? 'TÊN ĐĂNG NHẬP ADMIN'
                  : 'MÃ SỐ THUẾ DOANH NGHIỆP (MST) / TÊN ĐĂNG NHẬP'}
              </label>
              <div className="login-input-wrap">
                <User className="login-input-icon" />
                <input
                  id="login-username"
                  type="text"
                  required
                  autoComplete="off"
                  value={email}
                  onChange={(e) => onChangeEmail(e.target.value)}
                  placeholder={
                    isAdminPortal
                      ? 'Nhập tên đăng nhập admin'
                      : 'Nhập MST (VD: 0319002001) hoặc tên đăng nhập'
                  }
                  className="login-input"
                />
              </div>
            </div>

            <div className="login-field">
              <label htmlFor="login-password" className="login-label">
                MẬT KHẨU
              </label>
              <div className="login-input-wrap">
                <Lock className="login-input-icon" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => onChangePassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="login-input login-input--password"
                />
                <button
                  type="button"
                  onClick={onToggleShowPassword}
                  className="login-password-toggle"
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="login-options-row">
              <label className="login-remember-label">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => onChangeRememberMe(e.target.checked)}
                  className="login-checkbox"
                />
                <span>Ghi nhớ đăng nhập trên thiết bị này</span>
              </label>

              <button
                type="button"
                onClick={onForgotPassword}
                className="login-inline-link"
              >
                Quên mật khẩu?
              </button>
            </div>

            <div className="login-action-row">
              <button
                type="submit"
                disabled={isLoading}
                className={`login-submit-btn ${isAdminPortal ? 'login-submit-btn--admin' : ''}`}
              >
                {isLoading ? (
                  <span className="login-spinner" />
                ) : isAdminPortal ? (
                  'Vào Trang Quản trị Công ty'
                ) : (
                  'Đăng nhập vào doanh nghiệp'
                )}
              </button>
            </div>
          </form>

          <div className="login-portal-switch">
            {isAdminPortal ? (
              <button
                type="button"
                onClick={() => onSwitchPortal('company')}
                className="login-switch-link"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Quay lại Đăng nhập Doanh nghiệp (/login)</span>
              </button>
            ) : (
              <div className="login-switch-row">
                <span className="login-switch-hint">Bạn là Quản trị hệ thống (OPC Admin)?</span>
                <button
                  type="button"
                  onClick={() => onSwitchPortal('admin')}
                  className="login-switch-link"
                >
                  <span>Đi tới Cổng Quản trị (/admin/login)</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Full-Width Solid Forest Green Footer Bar */}
      <footer className="login-portal-footer">
        <div className="login-portal-footer-inner">
          <span className="login-footer-item">
            Nền tảng quản trị doanh nghiệp một người (OPC SmartOffice)
          </span>
          <span className="login-footer-item">Hỗ trợ đa doanh nghiệp độc lập</span>
          <span className="login-footer-item">Chuẩn Thông tư 133 &amp; Nghị định 123/2020/NĐ-CP</span>
        </div>
      </footer>
    </div>
  );
};
