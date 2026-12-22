// src/utils/format.ts

export const formatNumber = (value?: number | null): string => {
  return Math.round(value || 0).toLocaleString('vi-VN');
};

export const formatVND = (amount?: number | null): string => {
  return `${formatNumber(amount)} đ`;
};

export const formatCompactVND = (amount?: number | null): string => {
  const num = Number(amount) || 0;
  const sign = num < 0 ? '-' : '';
  const abs = Math.abs(num);
  if (abs >= 1_000_000_000) {
    const val = abs / 1_000_000_000;
    return `${sign}${val % 1 === 0 ? val.toFixed(0) : val.toFixed(1).replace('.', ',')} tỷ`;
  }
  if (abs >= 1_000_000) {
    const val = abs / 1_000_000;
    return `${sign}${val % 1 === 0 ? val.toFixed(0) : val.toFixed(1).replace('.', ',')} tr`;
  }
  if (abs >= 1_000) {
    return `${sign}${Math.round(abs / 1_000)}k`;
  }
  return `${sign}${Math.round(abs)}`;
};

export const formatFileSize = (bytes?: number | null): string => {
  if (bytes === null || bytes === undefined || Number.isNaN(bytes)) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

export const getNameInitials = (name?: string | null, fallback = 'DN'): string => {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[parts.length - 2][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return fallback;
};

export const getShortCompanyLabel = (
  companyName?: string | null,
  fallback = 'Doanh nghiệp OPC'
): string => {
  const raw = (companyName || '').trim();
  if (!raw) return fallback;
  const shortened = raw
    .replace(/^Công ty\s+TNHH\s+Một thành viên\s+/i, '')
    .replace(/^Công ty\s+TNHH\s+MTV\s+/i, '')
    .replace(/^Công ty\s+TNHH\s+/i, '')
    .replace(/^Công ty\s+Cổ phần\s+/i, '')
    .trim();
  return shortened || raw;
};
