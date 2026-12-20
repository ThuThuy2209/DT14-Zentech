// src/pages/quotes/QuotesServicesPage.tsx
import React, { useEffect, useState } from 'react';
import type { PageFilterOption } from '../../components/common';
import { QuotesPage } from './QuotesPage';
import { ServicesPage } from '../services/ServicesPage';

interface QuotesServicesPageProps {
  initialMode?: 'quotes' | 'services';
  onNavigate?: (tab: string) => void;
}

const BUSINESS_QUOTES_TABS: PageFilterOption[] = [
  { key: 'quotes', label: 'Báo giá' },
  { key: 'services', label: 'Dịch vụ & Đơn giá' },
];

/**
 * Trang gộp Báo giá & Danh mục Dịch vụ dưới phân hệ Kinh doanh.
 */
export const QuotesServicesPage: React.FC<QuotesServicesPageProps> = ({
  initialMode = 'quotes',
  onNavigate,
}) => {
  const [mode, setMode] = useState<'quotes' | 'services'>(initialMode);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  const handleTabChange = (nextKey: string) => {
    const nextMode = nextKey === 'services' ? 'services' : 'quotes';
    setMode(nextMode);
    onNavigate?.(nextMode);
  };

  if (mode === 'services') {
    return (
      <ServicesPage
        onNavigate={onNavigate}
        pageTitle="Báo giá & Dịch vụ"
        headerTabs={BUSINESS_QUOTES_TABS}
        activeHeaderTab={mode}
        onHeaderTabChange={handleTabChange}
      />
    );
  }

  return (
    <QuotesPage
      onNavigate={onNavigate}
      pageTitle="Báo giá & Dịch vụ"
      headerTabs={BUSINESS_QUOTES_TABS}
      activeHeaderTab={mode}
      onHeaderTabChange={handleTabChange}
    />
  );
};
