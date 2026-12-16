// src/utils/format.ts

/** Định dạng tiền tệ VNĐ đầy đủ, ví dụ: 24.450.000 đ */
export const formatVND = (amount?: number | string | null): string => {
  const num = Number(amount);
  if (!Number.isFinite(num)) return '0 đ';
  return `${Math.round(num).toLocaleString('vi-VN')} đ`;
};

/** Định dạng rút gọn tiền tệ cho thẻ KPI mobile, ví dụ: 24,5 tr đ */
export const formatCompactVND = (amount?: number | string | null): string => {
  const num = Number(amount);
  if (!Number.isFinite(num)) return '0 đ';
  const abs = Math.abs(num);
  const sign = num < 0 ? '-' : '';
  if (abs >= 1_000_000_000) {
    return `${sign}${(abs / 1_000_000_000).toFixed(2).replace('.', ',')} tỷ`;
  }
  if (abs >= 1_000_000) {
    return `${sign}${(abs / 1_000_000).toFixed(1).replace('.', ',')} tr`;
  }
  return `${Math.round(num).toLocaleString('vi-VN')} đ`;
};
