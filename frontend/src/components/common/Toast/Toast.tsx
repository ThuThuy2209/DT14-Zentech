// src/components/common/Toast/Toast.tsx
import React from 'react';
import './Toast.css';

interface ToastProps {
  message: string | null;
  type?: 'success' | 'error' | 'info';
}

/**
 * Shared floating toast notification used across web and mobile views.
 */
export const Toast: React.FC<ToastProps> = ({ message, type = 'success' }) => {
  if (!message) return null;

  const colorClass =
    type === 'error'
      ? 'bg-rose-600 text-white'
      : type === 'info'
        ? 'bg-[#197a42] text-white'
        : 'bg-emerald-600 text-white';

  const icon = type === 'error' ? '✕' : type === 'info' ? 'ℹ' : '✔';

  return (
    <div
      className={`fixed top-20 right-8 z-50 ${colorClass} px-4 py-2.5 rounded-md shadow-xl flex items-center space-x-2 text-sm font-semibold animate-fade-in`}
    >
      <span>{icon}</span>
      <span>{message}</span>
    </div>
  );
};
