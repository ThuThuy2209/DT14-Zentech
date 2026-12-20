// src/pages/auth/LoginPage.tsx
import React, { useEffect, useState } from 'react';
import { adminLogin, login } from '../../services/authService';
import { LoginForm, type LoginPortalMode } from '../../components/web/auth/LoginForm';
import { notifyError, notifyInfo, notifySuccess } from '../../utils/notify';

interface LoginPageProps {
  onLoginSuccess?: (isAdmin: boolean) => void;
}

function getInitialPortalMode(): LoginPortalMode {
  if (typeof window === 'undefined') return 'company';
  return window.location.pathname.startsWith('/admin') ? 'admin' : 'company';
}

export const LoginPage: React.FC<LoginPageProps> = ({ onLoginSuccess }) => {
  const [portalMode, setPortalMode] = useState<LoginPortalMode>(getInitialPortalMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const syncPortalFromPath = () => {
      setPortalMode(getInitialPortalMode());
      setErrorMessage(null);
    };
    window.addEventListener('popstate', syncPortalFromPath);
    return () => window.removeEventListener('popstate', syncPortalFromPath);
  }, []);

  const handleSwitchPortal = (nextMode: LoginPortalMode) => {
    setPortalMode(nextMode);
    setEmail('');
    setPassword('');
    setShowPassword(false);
    setErrorMessage(null);
    if (typeof window !== 'undefined') {
      const targetPath = nextMode === 'admin' ? '/admin/login' : '/login';
      if (window.location.pathname !== targetPath) {
        window.history.pushState({ portalMode: nextMode }, '', targetPath);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMessage(null);

    const isAdmin = portalMode === 'admin';
    const res = isAdmin
      ? await adminLogin({ usernameOrEmail: email, password, rememberMe })
      : await login({ usernameOrEmail: email, password, rememberMe });

    setIsLoading(false);

    if (res.success) {
      void notifySuccess(
        isAdmin ? 'Đăng nhập Cổng Quản trị thành công!' : 'Đăng nhập doanh nghiệp thành công!'
      );
      if (onLoginSuccess) onLoginSuccess(isAdmin);
    } else {
      const msg = res.message || 'Đăng nhập không thành công';
      setErrorMessage(msg);
      void notifyError(msg);
    }
  };

  const handleForgotPassword = () => {
    void notifyInfo(
      portalMode === 'admin'
        ? 'Tài khoản Quản trị hệ thống được cấp trực tiếp bởi bộ phận vận hành kỹ thuật.'
        : 'Vui lòng liên hệ Quản trị viên hệ thống tại /admin/login để đặt lại mật khẩu doanh nghiệp.'
    );
  };

  return (
    <LoginForm
      portalMode={portalMode}
      onSwitchPortal={handleSwitchPortal}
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
