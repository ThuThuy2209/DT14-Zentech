import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, expect, it, vi } from 'vitest';
import { RolesGuard } from './roles.guard.js';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator.js';
import { ROLES_KEY } from '../decorators/roles.decorator.js';
import { UserRole } from '../constants/status.constant.js';

function createContext(user?: Record<string, unknown> | null) {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => ({ user }),
    }),
  } as any;
}

function createReflector(isPublic: boolean, roles?: string[]) {
  return {
    getAllAndOverride: vi.fn((key: string) => {
      if (key === IS_PUBLIC_KEY) return isPublic;
      if (key === ROLES_KEY) return roles;
      return undefined;
    }),
  } as unknown as Reflector;
}

describe('RolesGuard (default-deny RBAC)', () => {
  it('cho phép qua với route đánh dấu @Public()', () => {
    const guard = new RolesGuard(createReflector(true));
    expect(guard.canActivate(createContext(undefined))).toBe(true);
  });

  it('chặn khi chưa có request.user trên route không public', () => {
    const guard = new RolesGuard(createReflector(false));
    expect(() => guard.canActivate(createContext(undefined))).toThrow(
      ForbiddenException,
    );
  });

  it('cho phép SUPER_ADMIN truy cập route gắn @Roles(SUPER_ADMIN)', () => {
    const guard = new RolesGuard(createReflector(false, [UserRole.SUPER_ADMIN]));
    expect(
      guard.canActivate(
        createContext({ id: 1, role: UserRole.SUPER_ADMIN, companyId: null }),
      ),
    ).toBe(true);
  });

  it('chặn COMPANY_ADMIN truy cập route gắn @Roles(SUPER_ADMIN)', () => {
    const guard = new RolesGuard(createReflector(false, [UserRole.SUPER_ADMIN]));
    expect(() =>
      guard.canActivate(
        createContext({ id: 2, role: UserRole.COMPANY_ADMIN, companyId: 1 }),
      ),
    ).toThrow(ForbiddenException);
  });

  it('cho phép cả hai role trên route dùng chung gắn @Roles(SUPER_ADMIN, COMPANY_ADMIN)', () => {
    const guard = new RolesGuard(
      createReflector(false, [UserRole.SUPER_ADMIN, UserRole.COMPANY_ADMIN]),
    );
    expect(
      guard.canActivate(
        createContext({ id: 1, role: UserRole.SUPER_ADMIN, companyId: null }),
      ),
    ).toBe(true);
    expect(
      guard.canActivate(
        createContext({ id: 2, role: UserRole.COMPANY_ADMIN, companyId: 1 }),
      ),
    ).toBe(true);
  });

  it('default-deny: chặn SUPER_ADMIN gọi route nghiệp vụ không gắn @Roles()', () => {
    const guard = new RolesGuard(createReflector(false, undefined));
    expect(() =>
      guard.canActivate(
        createContext({ id: 1, role: UserRole.SUPER_ADMIN, companyId: null }),
      ),
    ).toThrow(ForbiddenException);
  });

  it('default-deny: chặn COMPANY_ADMIN thiếu companyId gọi route nghiệp vụ', () => {
    const guard = new RolesGuard(createReflector(false, undefined));
    expect(() =>
      guard.canActivate(
        createContext({ id: 2, role: UserRole.COMPANY_ADMIN, companyId: null }),
      ),
    ).toThrow(ForbiddenException);
  });

  it('default-deny: chặn role không hợp lệ dù có companyId', () => {
    const guard = new RolesGuard(createReflector(false, undefined));
    expect(() =>
      guard.canActivate(createContext({ id: 3, role: 'UNKNOWN', companyId: 1 })),
    ).toThrow(ForbiddenException);
  });

  it('default-deny: cho phép COMPANY_ADMIN có companyId hợp lệ gọi route nghiệp vụ', () => {
    const guard = new RolesGuard(createReflector(false, undefined));
    expect(
      guard.canActivate(
        createContext({ id: 2, role: UserRole.COMPANY_ADMIN, companyId: 1 }),
      ),
    ).toBe(true);
  });
});
