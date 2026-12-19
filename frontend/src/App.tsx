import { useState } from 'react';
import { LoginPage } from './pages/auth/LoginPage';
import { AdminPage } from './pages/admin/AdminPage';
import { AppLayout } from './layout/AppLayout/AppLayout';
import { AppRoutes } from './routes/AppRoutes';
import type { UserRole } from './services/authService';
import {
  clearAuthSession,
  getAccessToken,
  getStoredUser,
} from './utils/authStorage';

function readStoredRole(): UserRole {
  const user = getStoredUser<{ role?: UserRole }>();
  return user.role === 'SUPER_ADMIN' ? 'SUPER_ADMIN' : 'COMPANY_ADMIN';
}

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    return !!getAccessToken();
  });

  const handleLoginSuccess = (isAdmin: boolean) => {
    if (typeof window !== 'undefined') {
      window.history.replaceState({}, '', isAdmin ? '/admin' : '/');
    }
    setIsAuthenticated(true);
  };

  const handleLogout = () => {
    clearAuthSession();
    if (typeof window !== 'undefined') {
      window.history.replaceState({}, '', '/');
    }
    setIsAuthenticated(false);
  };

  if (!isAuthenticated) {
    return <LoginPage onLoginSuccess={handleLoginSuccess} />;
  }

  if (readStoredRole() === 'SUPER_ADMIN') {
    return <AdminPage onLogout={handleLogout} />;
  }

  return (
    <AppLayout onLogout={handleLogout}>
      {({ activeTab, setActiveTab }) => (
        <AppRoutes
          activeTab={activeTab}
          onNavigate={setActiveTab}
          onLogout={handleLogout}
        />
      )}
    </AppLayout>
  );
}
