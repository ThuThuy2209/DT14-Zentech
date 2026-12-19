// src/pages/auth/LoginPage.tsx
import React, { useState } from 'react';
import { adminLogin, login } from '../../services/authService';
import { LoginForm } from '../../components/web/auth/LoginForm';
import { notifyError, notifyInfo, notifySuccess } from '../../utils/notify';

interface LoginPageProps {
  onLoginSuccess?: (isAdmin: boolean) => void;
}

// Tài khoản Super Admin hệ thống (đăng nhập bằng username này sẽ vào cổng /admin)
const SUPER_ADMIN_USERNAME = 'admin';

export const LoginPage: React.FC<LoginPageProps> = ({ onLoginSuccess }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMessage(null);

    // Nhập `admin` -> đăng nhập cổng Super Admin, ngược lại là cổng Doanh nghiệp
    const isAdmin = email.trim().toLowerCase() === SUPER_ADMIN_USERNAME;

    const res = isAdmin
      ? await adminLogin({ usernameOrEmail: email, password, rememberMe })
      : await login({ usernameOrEmail: email, password, rememberMe });

    setIsLoading(false);

    if (res.success) {
      void notifySuccess(
        isAdmin ? 'Đăng nhập Quản trị thành công!' : 'Đăng nhập thành công!'
      );
      if (onLoginSuccess) onLoginSuccess(isAdmin);
    } else {
      const msg = res.message || 'Đăng nhập không thành công';
      setErrorMessage(msg);
      void notifyError(msg);
    }
  };

  const handleForgotPassword = () => {
    void notifyInfo('Vui lòng liên hệ quản trị viên nội bộ để cấp lại mật khẩu.');
  };

  return (
    <LoginForm
      email={email}
      onChangeEmail={setEmail}
      password={password}
      onChangePassword={setPassword}
      showPassword={showPassword}
      onToggleShowPassword={() => setShowPassword((prev) => !prev)}
      rememberMe={rememberMe}
      onChangeRememberMe={setRememberMe}
      isLoading={isLoading}
      errorMessage={errorMessage}
      onSubmit={handleSubmit}
      onForgotPassword={handleForgotPassword}
    />
  );
};
