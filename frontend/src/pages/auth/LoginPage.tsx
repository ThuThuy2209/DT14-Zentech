// src/pages/auth/LoginPage.tsx
import React, { useState } from 'react';
import { login } from '../../services/authService';
import { LoginForm } from '../../components/web/auth/LoginForm';
import { notifyError, notifyInfo, notifySuccess } from '../../utils/notify';

interface LoginPageProps {
  onLoginSuccess?: () => void;
}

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

    const res = await login({ email, password, rememberMe });

    setIsLoading(false);

    if (res.success) {
      void notifySuccess('Đăng nhập thành công!');
      if (onLoginSuccess) onLoginSuccess();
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
