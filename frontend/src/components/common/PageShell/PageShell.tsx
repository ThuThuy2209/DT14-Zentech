// src/components/common/PageShell/PageShell.tsx
import React from 'react';
import { ArrowLeft, Search } from 'lucide-react';
import { Button } from '../Button/Button';
import { Skeleton } from '../Skeleton/Skeleton';
import './PageShell.css';

export interface PageKpiItem {
  label: string;
  value: string | number;
  accent?: 'blue' | 'green' | 'amber' | 'red';
}

export interface PageFilterOption {
  key: string;
  label: string;
}

interface PageShellProps {
  groupLabel: string;
  title: string;
  subtitle?: string;
  headerTabs?: PageFilterOption[];
  activeHeaderTab?: string;
  onHeaderTabChange?: (key: string) => void;
  onBackToDashboard?: () => void;
  primaryAction?: React.ReactNode;
  kpis?: PageKpiItem[];
  isLoadingKpis?: boolean;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  filters?: PageFilterOption[];
  activeFilter?: string;
  onFilterChange?: (key: string) => void;
  children: React.ReactNode;
}

export const PageShell: React.FC<PageShellProps> = ({
  groupLabel,
  title,
  subtitle,
  headerTabs = [],
  activeHeaderTab,
  onHeaderTabChange,
  onBackToDashboard,
  primaryAction,
  kpis = [],
  isLoadingKpis = false,
  searchValue = '',
  onSearchChange,
  searchPlaceholder = 'Tìm kiếm...',
  filters = [],
  activeFilter,
  onFilterChange,
  children,
}) => {
  return (
    <div className="page-shell">
      {/* Header trang */}
      <div className="page-shell-header">
        <div>
          <div className="page-shell-breadcrumb">
            {groupLabel} / <span className="text-slate-800">{title}</span>
          </div>
          <h1 className="page-shell-title">{title}</h1>
          {subtitle && <p className="page-shell-subtitle">{subtitle}</p>}
        </div>

        <div className="page-shell-actions">
          {headerTabs.length > 0 && onHeaderTabChange && (
            <div className="page-shell-mode-tabs">
              {headerTabs.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => onHeaderTabChange(tab.key)}
                  className={`page-shell-mode-tab ${
                    activeHeaderTab === tab.key ? 'page-shell-mode-tab--active' : ''
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}
          {onBackToDashboard && (
            <Button variant="secondary" onClick={onBackToDashboard}>
              <ArrowLeft className="w-4 h-4 mr-1.5" />
              Về Tổng quan
            </Button>
          )}
          {primaryAction}
        </div>
      </div>

      {/* Hàng 3 KPI Cards */}
      {kpis.length > 0 && (
        <div className="page-shell-kpi-grid">
          {kpis.map((kpi) => (
            <div
              key={kpi.label}
              className={`page-shell-kpi-card page-shell-kpi-card--${kpi.accent || 'blue'}`}
            >
              <div className="page-shell-kpi-label">{kpi.label}</div>
              <div className="page-shell-kpi-value">
                {isLoadingKpis ? <Skeleton width="62%" height={24} /> : kpi.value}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Khối nội dung chính + Toolbar Search/Filter */}
      <div className="page-shell-panel">
        {(onSearchChange || filters.length > 0) && (
          <div className="page-shell-toolbar">
            {onSearchChange ? (
              <div className="page-shell-search">
                <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchValue}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="page-shell-search-input"
                />
              </div>
            ) : (
              <div />
            )}

            {filters.length > 0 && onFilterChange && (
              <div className="page-shell-filters">
                {filters.map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => onFilterChange(f.key)}
                    className={`page-shell-filter-btn ${
                      activeFilter === f.key ? 'page-shell-filter-btn--active' : ''
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <div>{children}</div>
      </div>
    </div>
  );
};