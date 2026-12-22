// src/utils/numberToVietnameseWords.ts

const VN_DIGITS = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
const VN_SCALES = ['', 'nghìn', 'triệu', 'tỷ', 'nghìn tỷ', 'triệu tỷ'];

const readThreeDigits = (num: number, showZeroHundred: boolean): string => {
  const hundred = Math.floor(num / 100);
  const ten = Math.floor((num % 100) / 10);
  const unit = num % 10;
  const parts: string[] = [];

  if (hundred > 0 || showZeroHundred) {
    parts.push(`${VN_DIGITS[hundred]} trăm`);
  }

  if (ten > 1) {
    parts.push(`${VN_DIGITS[ten]} mươi`);
    if (unit === 1) parts.push('mốt');
    else if (unit === 5) parts.push('lăm');
    else if (unit > 0) parts.push(VN_DIGITS[unit]);
  } else if (ten === 1) {
    parts.push('mười');
    if (unit === 5) parts.push('lăm');
    else if (unit > 0) parts.push(VN_DIGITS[unit]);
  } else if (ten === 0 && unit > 0) {
    if (hundred > 0 || showZeroHundred) parts.push('lẻ');
    parts.push(VN_DIGITS[unit]);
  }

  return parts.join(' ');
};

/**
 * Chuyển số tiền VNĐ sang chữ tiếng Việt (ví dụ: 55000000 -> "Năm mươi lăm triệu đồng").
 */
export const numberToVietnameseWords = (rawAmount: number): string => {
  const amount = Math.round(Math.abs(Number(rawAmount) || 0));
  if (amount === 0) return 'Không đồng';

  const groups: number[] = [];
  let remaining = amount;
  while (remaining > 0) {
    groups.push(remaining % 1000);
    remaining = Math.floor(remaining / 1000);
  }

  const parts: string[] = [];
  for (let i = groups.length - 1; i >= 0; i -= 1) {
    const g = groups[i];
    if (g === 0) continue;
    const showZeroHundred = i < groups.length - 1;
    const groupText = readThreeDigits(g, showZeroHundred);
    const scale = VN_SCALES[i] || '';
    parts.push(scale ? `${groupText} ${scale}` : groupText);
  }

  const sentence = parts.join(' ').trim();
  const capitalized = sentence.charAt(0).toUpperCase() + sentence.slice(1);
  return `${rawAmount < 0 ? 'Âm ' : ''}${capitalized} đồng`;
};

/**
 * Escape ký tự đặc biệt trước khi ghép chuỗi vào HTML để tránh XSS.
 */
export const escapeHtml = (value: unknown): string =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
