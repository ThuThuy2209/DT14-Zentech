// src/components/web/auth/LoginForm.tsx
import React from 'react';
import { User, Lock, Eye, EyeOff, AlertCircle } from 'lucide-react';
import { BrandMark } from '../../common';
import './LoginForm.css';

interface LoginFormProps {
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
            Văn phòng số thông minh cho doanh nghiệp một người — Công ty TNHH MTV Minh Software
          </p>
        </header>

        {/* Centered Formal Login Card */}
        <section className="login-card" aria-label="Biểu mẫu đăng nhập">
          <h2 className="login-card-heading">Đăng nhập</h2>

          {errorMessage && (
            <div className="login-error-banner" role="alert">
              <AlertCircle className="login-error-icon" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={onSubmit} autoComplete="off" className="login-form">
            <div className="login-field">
              <label htmlFor="login-username" className="login-label">
                TÊN ĐĂNG NHẬP HOẶC EMAIL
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
                  placeholder="Nhập tên đăng nhập hoặc email"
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
                  autoComplete="off"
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
              <button type="submit" disabled={isLoading} className="login-submit-btn">
                {isLoading ? <span className="login-spinner" /> : 'Tiếp tục'}
              </button>
            </div>
          </form>

          {/* System Notice Box */}
          <div className="login-system-notice">
            <p className="login-system-notice-title">THÔNG BÁO TỪ HỆ THỐNG:</p>
            <p className="login-system-notice-text">
              Khi đăng nhập, toàn bộ dữ liệu hóa đơn, hợp đồng, công nợ và tờ khai thuế của Công ty
              TNHH Một thành viên Minh Software được bảo mật và đồng bộ tự động theo Nghị định
              123/2020/NĐ-CP &amp; Thông tư 133/2016/TT-BTC.
            </p>
          </div>
        </section>
      </main>

      {/* Full-Width Solid Forest Green Footer Bar */}
      <footer className="login-portal-footer">
        <div className="login-portal-footer-inner">
          <span className="login-footer-item">
            Đơn vị vận hành: Công ty TNHH MTV Minh Software
          </span>
          <span className="login-footer-item">opc.minhsoftware.vn</span>
          <span className="login-footer-item">Tổng đài hỗ trợ: 028 3512 2001</span>
          <span className="login-footer-item">Email: ketoan@minhsoftware.example</span>
        </div>
      </footer>
    </div>
  );
};
