// src/components/common/LoadingState/LoadingState.tsx
import React from 'react';
import { Loader2 } from 'lucide-react';
import './LoadingState.css';

interface LoadingStateProps {
  message?: string;
  variant?: 'default' | 'inline' | 'card';
  className?: string;
}

/**
 * Trạng thái đang tải dùng chung cho toàn bộ các module.
 */
export const LoadingState: React.FC<LoadingStateProps> = ({
  message = 'Đang tải dữ liệu...',
  variant = 'default',
  className = '',
}) => {
  const variantClass = variant === 'default' ? '' : `opc-loading--${variant}`;

  return (
    <div className={`opc-loading ${variantClass} ${className}`.trim()} role="status" aria-live="polite">
      <Loader2 className="opc-loading-spinner" />
      <span>{message}</span>
    </div>
  );
};
