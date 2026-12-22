// src/components/web/auth/LoginForm.tsx
import React from 'react';
import {
  User,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
} from 'lucide-react';
import { BrandMark } from '../../common';
import './LoginForm.css';

export type LoginPortalMode = 'company' | 'admin';

interface LoginFormProps {
  portalMode: LoginPortalMode;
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
        </header>

        {/* Centered Formal Login Card */}
        <section
          className={`login-card ${isAdminPortal ? 'login-card--admin' : ''}`}
          aria-label="Biểu mẫu đăng nhập"
        >
          <div className="login-card-top">
            <h2 className="login-card-heading">
              {isAdminPortal ? 'Đăng nhập Quản trị viên' : 'Đăng nhập OPC SmartOffice'}
            </h2>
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
                {isAdminPortal ? 'TÊN ĐĂNG NHẬP ADMIN' : 'MST / TÊN ĐĂNG NHẬP'}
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
                {isLoading ? <span className="login-spinner" /> : 'Đăng nhập'}
              </button>
            </div>
          </form>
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
