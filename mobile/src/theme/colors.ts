// src/theme/colors.ts
// Bảng màu thương hiệu OPC SmartOffice (đồng bộ 1-1 với Web Frontend)

export const COLORS = {
  // Primary Forest Green
  primary: '#145A32',
  primaryHover: '#0E4325',
  primaryAccent: '#197A42',
  primaryLight: '#229954',
  primarySoft: '#E8F5EE',
  primaryBorder: '#BCE3CC',

  // Neutral Surfaces & Text
  background: '#F7F9F8',
  surface: '#FFFFFF',
  surfaceMuted: '#F1F5F9',
  border: '#E2E8F0',
  borderStrong: '#CBD5E1',
  textPrimary: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#64748B',
  textInverse: '#FFFFFF',

  // Semantic Status
  success: '#15803D',
  successBg: '#ECFDF5',
  successBorder: '#A7F3D0',
  warning: '#B45309',
  warningBg: '#FFFBEB',
  warningBorder: '#FDE68A',
  danger: '#BE123C',
  dangerBg: '#FFF1F2',
  dangerBorder: '#FECDD3',
  info: '#1D4ED8',
  infoBg: '#EFF6FF',
  infoBorder: '#BFDBFE',

  // Skeleton Shimmer
  skeletonBase: '#E9F0EC',
  skeletonHighlight: '#DCE7E1',
} as const;
