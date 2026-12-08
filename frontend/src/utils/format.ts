// src/utils/format.ts
export const formatVND = (amount?: number | null): string => {
  return `${Math.round(amount || 0).toLocaleString('vi-VN')} đ`;
};
