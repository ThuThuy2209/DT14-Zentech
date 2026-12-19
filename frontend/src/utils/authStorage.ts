// src/utils/authStorage.ts
const ACCESS_TOKEN_KEY = 'accessToken';
const USER_KEY = 'user';
const COMPANY_KEY = 'company';

export interface AuthSessionData {
  accessToken?: string;
  user?: unknown;
  company?: unknown;
}

/**
 * Lấy token xác thực hiện tại từ localStorage (ghi nhớ) hoặc sessionStorage (phiên hiện tại).
 */
export function getAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(ACCESS_TOKEN_KEY) || sessionStorage.getItem(ACCESS_TOKEN_KEY);
}

/**
 * Lưu phiên đăng nhập: chỉ ghi vào localStorage khi người dùng chọn "Ghi nhớ đăng nhập",
 * ngược lại chỉ lưu tạm trong sessionStorage cho tab/phiên hiện tại.
 */
export function saveAuthSession(data: AuthSessionData, rememberMe: boolean): void {
  if (typeof window === 'undefined') return;
  clearAuthSession();

  const storage = rememberMe ? localStorage : sessionStorage;
  if (data.accessToken) storage.setItem(ACCESS_TOKEN_KEY, data.accessToken);
  if (data.user) storage.setItem(USER_KEY, JSON.stringify(data.user));
  if (data.company) storage.setItem(COMPANY_KEY, JSON.stringify(data.company));
}

/**
 * Xóa toàn bộ thông tin phiên đăng nhập khỏi cả localStorage và sessionStorage.
 */
export function clearAuthSession(): void {
  if (typeof window === 'undefined') return;
  for (const storage of [localStorage, sessionStorage]) {
    storage.removeItem(ACCESS_TOKEN_KEY);
    storage.removeItem(USER_KEY);
    storage.removeItem(COMPANY_KEY);
  }
}

/**
 * Đọc an toàn thông tin doanh nghiệp đã lưu cục bộ.
 */
export function getStoredCompany<T = Record<string, unknown>>(): Partial<T> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(COMPANY_KEY) || sessionStorage.getItem(COMPANY_KEY);
    return raw ? (JSON.parse(raw) as Partial<T>) : {};
  } catch {
    return {};
  }
}

/**
 * Đọc an toàn thông tin người dùng đã lưu cục bộ.
 */
export function getStoredUser<T = Record<string, unknown>>(): Partial<T> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(USER_KEY) || sessionStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as Partial<T>) : {};
  } catch {
    return {};
  }
}

/**
 * Cập nhật cache thông tin doanh nghiệp đúng vùng lưu trữ tương ứng với phiên hiện tại.
 */
export function setStoredCompany(company: unknown): void {
  if (typeof window === 'undefined' || !company) return;
  const target = localStorage.getItem(ACCESS_TOKEN_KEY) ? localStorage : sessionStorage;
  target.setItem(COMPANY_KEY, JSON.stringify(company));
}
