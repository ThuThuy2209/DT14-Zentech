// src/utils/format.ts

export const formatNumber = (value?: number | null): string => {
  return Math.round(value || 0).toLocaleString('vi-VN');
};

export const formatVND = (amount?: number | null): string => {
  return `${formatNumber(amount)} đ`;
};

export const formatFileSize = (bytes?: number | null): string => {
  if (bytes === null || bytes === undefined || Number.isNaN(bytes)) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};
