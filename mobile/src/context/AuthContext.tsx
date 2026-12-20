// src/context/AuthContext.tsx
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  getCompany,
  getProfile,
  login as loginApi,
  logout as logoutApi,
  type AuthUser,
  type CompanyData,
  type LoginPayload,
} from '../services/authService';
import { setUnauthorizedListener } from '../utils/request';
import {
  clearAuthStorage,
  getAccessToken,
  getStoredCompany,
  getStoredUser,
  setStoredCompany,
  setStoredUser,
} from '../utils/storage';

interface AuthContextValue {
  user: AuthUser | null;
  company: CompanyData | null;
  isBootstrapping: boolean;
  isAuthenticated: boolean;
  signIn: (payload: LoginPayload) => Promise<{ success: boolean; message?: string }>;
  signOut: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [company, setCompany] = useState<CompanyData | null>(null);
  const [isBootstrapping, setIsBootstrapping] = useState<boolean>(true);

  const syncProfileAndCompany = useCallback(async () => {
    const [profileRes, companyRes] = await Promise.all([getProfile(), getCompany()]);

    if (profileRes.success && profileRes.data?.user) {
      setUser(profileRes.data.user);
      await setStoredUser(profileRes.data.user);
    }

    if (companyRes.success && companyRes.data) {
      setCompany(companyRes.data);
      await setStoredCompany(companyRes.data);
    } else if (profileRes.success && profileRes.data?.company) {
      setCompany(profileRes.data.company);
      await setStoredCompany(profileRes.data.company);
    }
  }, []);

  useEffect(() => {
    setUnauthorizedListener(() => {
      void clearAuthStorage();
      setUser(null);
      setCompany(null);
    });
    return () => setUnauthorizedListener(null);
  }, []);

  useEffect(() => {
    const bootstrap = async () => {
      try {
        const token = await getAccessToken();
        if (!token) return;

        const [cachedUser, cachedCompany] = await Promise.all([
          getStoredUser<AuthUser>(),
          getStoredCompany<CompanyData>(),
        ]);
        if (cachedUser) {
          if (cachedUser.role === 'SUPER_ADMIN') {
            await clearAuthStorage();
            setUser(null);
            setCompany(null);
            return;
          }
          setUser(cachedUser);
        }
        if (cachedCompany) setCompany(cachedCompany);

        await syncProfileAndCompany();
      } catch {
        // Giữ trải nghiệm mượt nếu máy chủ tạm thời chưa sẵn sàng
      } finally {
        setIsBootstrapping(false);
      }
    };

    void bootstrap();
  }, [syncProfileAndCompany]);

  const signIn = useCallback(
    async (payload: LoginPayload): Promise<{ success: boolean; message?: string }> => {
      const res = await loginApi(payload);
      if (res.success && res.data?.user) {
        if (res.data.user.role === 'SUPER_ADMIN') {
          await clearAuthStorage();
          setUser(null);
          setCompany(null);
          return {
            success: false,
            message:
              'Tài khoản Quản trị hệ thống (SUPER_ADMIN) chỉ đăng nhập tại cổng /admin trên Web. Vui lòng sử dụng tài khoản doanh nghiệp trên Mobile.',
          };
        }
        setUser(res.data.user);
        if (res.data.company) {
          setCompany(res.data.company);
        } else {
          const companyRes = await getCompany();
          if (companyRes.success && companyRes.data) {
            setCompany(companyRes.data);
            await setStoredCompany(companyRes.data);
          }
        }
        return { success: true };
      }
      return {
        success: false,
        message: res.message || 'Tên đăng nhập hoặc mật khẩu không chính xác.',
      };
    },
    []
  );

  const signOut = useCallback(async () => {
    await logoutApi();
    setUser(null);
    setCompany(null);
  }, []);

  const refreshSession = useCallback(async () => {
    await syncProfileAndCompany();
  }, [syncProfileAndCompany]);

  return (
    <AuthContext.Provider
      value={{
        user,
        company,
        isBootstrapping,
        isAuthenticated: Boolean(user),
        signIn,
        signOut,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
};
