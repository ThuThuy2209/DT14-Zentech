// src/hooks/useToast.ts
import { useCallback } from 'react';
import { notifyError, notifyInfo, notifySuccess } from '../utils/notify';

export type ToastType = 'success' | 'error' | 'info';

export interface ToastState {
  message: string;
  type: ToastType;
}

/**
 * Custom hook kích hoạt thông báo SweetAlert2 đồng bộ toàn hệ thống.
 */
export function useToast(_durationMs = 3500) {
  const showToast = useCallback((message: string, type: ToastType = 'success') => {
    if (type === 'error') {
      void notifyError(message);
    } else if (type === 'info') {
      void notifyInfo(message);
    } else {
      void notifySuccess(message);
    }
  }, []);

  const clearToast = useCallback(() => {
    // SweetAlert2 tự động đóng theo timer
  }, []);

  return {
    toast: null as ToastState | null,
    showToast,
    clearToast,
  };
}
