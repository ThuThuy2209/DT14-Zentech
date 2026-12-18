import { ForbiddenException } from '@nestjs/common';

export interface AuthenticatedTenantUser {
  id: number;
  role?: string;
  companyId?: number | null;
}

/**
 * Lấy companyId của tài khoản doanh nghiệp đang đăng nhập.
 * Chặn các tài khoản không gắn doanh nghiệp (ví dụ Super Admin) gọi nhầm API nghiệp vụ.
 */
export function requireCompanyId(user?: AuthenticatedTenantUser | null): number {
  if (!user?.companyId) {
    throw new ForbiddenException(
      'Tài khoản hiện tại chưa gắn với doanh nghiệp nào để thực hiện nghiệp vụ này!',
    );
  }
  return user.companyId;
}
