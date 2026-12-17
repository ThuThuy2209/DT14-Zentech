import { useState } from 'react';
import { LoginPage } from './pages/auth/LoginPage';
import { AppLayout } from './layout/AppLayout/AppLayout';
import { AppRoutes } from './routes/AppRoutes';
import { clearAuthSession, getAccessToken } from './utils/authStorage';

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    return !!getAccessToken();
  });

  const handleLogout = () => {
    clearAuthSession();
    if (typeof window !== 'undefined') {
      window.history.replaceState({}, '', '/');
    }
    setIsAuthenticated(false);
  };

  if (!isAuthenticated) {
    return <LoginPage onLoginSuccess={() => setIsAuthenticated(true)} />;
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
