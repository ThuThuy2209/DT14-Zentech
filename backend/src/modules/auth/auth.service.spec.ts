import {
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import bcrypt from 'bcrypt';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from './auth.service.js';

describe('AuthService (MST Login & Super Admin)', () => {
  it('đăng nhập doanh nghiệp bằng Mã số thuế (0319002001) + Mật khẩu trả về đúng Minh Software', async () => {
    const passwordHash = await bcrypt.hash('Minh@2026', 10);
    const mockPrisma = {
      company: {
        findUnique: vi.fn().mockResolvedValue({
          id: 1,
          companyName: 'Công ty TNHH Một thành viên Minh Software',
          taxCode: '0319002001',
          status: 'ACTIVE',
        }),
      },
      user: {
        findFirst: vi.fn().mockResolvedValue({
          id: 1,
          companyId: 1,
          username: 'minh.sw',
          email: 'ketoan@minhsoftware.example',
          fullName: 'Nguyễn Văn Minh',
          role: 'COMPANY_ADMIN',
          status: 'ACTIVE',
          passwordHash,
        }),
      },
    };
    const mockJwt = {
      signAsync: vi.fn().mockResolvedValue('mock-jwt-token'),
    };

    const service = new AuthService(mockPrisma as any, mockJwt as any);
    const result = await service.login({
      taxCode: '0319002001',
      password: 'Minh@2026',
    });

    expect(result.accessToken).toBe('mock-jwt-token');
    expect(result.user.username).toBe('minh.sw');
    expect(result.user.companyId).toBe(1);
    expect(result.company?.taxCode).toBe('0319002001');
  });

  it('từ chối đăng nhập khi doanh nghiệp bị khóa (INACTIVE)', async () => {
    const mockPrisma = {
      company: {
        findUnique: vi.fn().mockResolvedValue({
          id: 2,
          companyName: 'Công ty Bị Khóa',
          taxCode: '0319002002',
          status: 'INACTIVE',
        }),
      },
      user: { findFirst: vi.fn() },
    };
    const mockJwt = { signAsync: vi.fn() };
    const service = new AuthService(mockPrisma as any, mockJwt as any);

    await expect(
      service.login({ taxCode: '0319002002', password: 'Lan@2026' }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('đăng nhập Super Admin bằng admin / Admin@123 thành công', async () => {
    const passwordHash = await bcrypt.hash('Admin@123', 10);
    const mockPrisma = {
      user: {
        findFirst: vi.fn().mockResolvedValue({
          id: 99,
          companyId: null,
          username: 'admin',
          email: 'superadmin@opc-smartoffice.local',
          fullName: 'Quản trị viên Hệ thống',
          role: 'SUPER_ADMIN',
          status: 'ACTIVE',
          passwordHash,
        }),
      },
    };
    const mockJwt = {
      signAsync: vi.fn().mockResolvedValue('super-admin-token'),
    };

    const service = new AuthService(mockPrisma as any, mockJwt as any);
    const result = await service.loginSuperAdmin('admin', 'Admin@123');

    expect(result.accessToken).toBe('super-admin-token');
    expect(result.user.role).toBe('SUPER_ADMIN');
    expect(result.user.companyId).toBeNull();
  });

  it('chặn Super Admin đăng nhập nhầm tại cổng doanh nghiệp (/auth/login)', async () => {
    const passwordHash = await bcrypt.hash('Admin@123', 10);
    const mockPrisma = {
      company: { findUnique: vi.fn().mockResolvedValue(null) },
      user: {
        findFirst: vi.fn().mockResolvedValue({
          id: 99,
          companyId: null,
          username: 'admin',
          email: 'superadmin@opc-smartoffice.local',
          role: 'SUPER_ADMIN',
          status: 'ACTIVE',
          passwordHash,
        }),
      },
    };
    const mockJwt = { signAsync: vi.fn() };
    const service = new AuthService(mockPrisma as any, mockJwt as any);

    await expect(
      service.login({ usernameOrEmail: 'admin', password: 'Admin@123' }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('updateCompany từ chối nếu sửa Mã số thuế trùng với doanh nghiệp khác', async () => {
    const mockPrisma = {
      company: {
        findUnique: vi
          .fn()
          .mockResolvedValueOnce({
            id: 2,
            companyName: 'Lan Creative Studio',
            taxCode: '0319002002',
          })
          .mockResolvedValueOnce({
            id: 3,
            companyName: 'Hùng Digital Marketing',
            taxCode: '0319002003',
          }),
      },
    };
    const service = new AuthService(mockPrisma as any, {} as any);

    await expect(
      service.updateCompany(2, { taxCode: '0319002003' }),
    ).rejects.toThrow(ConflictException);
  });

  it('ghi nhận LOGIN_FAILED kèm companyId khi sai mật khẩu và tuyệt đối không lưu mật khẩu vào log', async () => {
    const passwordHash = await bcrypt.hash('Minh@2026', 10);
    const activityCreate = vi.fn().mockResolvedValue({ id: 1 });
    const mockPrisma = {
      company: {
        findUnique: vi.fn().mockResolvedValue({
          id: 1,
          companyName: 'Công ty TNHH Một thành viên Minh Software',
          taxCode: '0319002001',
          status: 'ACTIVE',
        }),
      },
      user: {
        findFirst: vi.fn().mockResolvedValue({
          id: 1,
          companyId: 1,
          username: 'minh.sw',
          email: 'ketoan@minhsoftware.example',
          fullName: 'Nguyễn Văn Minh',
          role: 'COMPANY_ADMIN',
          status: 'ACTIVE',
          passwordHash,
        }),
      },
      activityLog: { create: activityCreate },
    };
    const service = new AuthService(mockPrisma as any, { signAsync: vi.fn() } as any);

    await expect(
      service.login({ taxCode: '0319002001', password: 'WrongSecretPassword!99' }),
    ).rejects.toThrow(UnauthorizedException);

    expect(activityCreate).toHaveBeenCalledTimes(1);
    const logData = activityCreate.mock.calls[0][0].data;
    expect(logData.action).toBe('LOGIN_FAILED');
    expect(logData.companyId).toBe(1);
    expect(logData.description).not.toContain('WrongSecretPassword!99');
  });

  it('ghi nhận CHANGE_PASSWORD, LOGOUT và UPDATE_COMPANY vào activity_logs không lộ mật khẩu', async () => {
    const oldHash = await bcrypt.hash('OldPass@123', 10);
    const activityCreate = vi.fn().mockResolvedValue({ id: 1 });
    const userUpdate = vi.fn().mockResolvedValue({ id: 1 });
    const companyUpdate = vi.fn().mockResolvedValue({
      id: 1,
      companyName: 'Minh Software Pro',
      taxCode: '0319002001',
    });

    const mockPrisma = {
      user: {
        findUnique: vi.fn().mockResolvedValue({
          id: 1,
          companyId: 1,
          username: 'minh.sw',
          passwordHash: oldHash,
        }),
        update: userUpdate,
      },
      company: {
        findUnique: vi.fn().mockResolvedValue({
          id: 1,
          companyName: 'Minh Software',
          taxCode: '0319002001',
        }),
        update: companyUpdate,
      },
      activityLog: { create: activityCreate },
    };

    const service = new AuthService(mockPrisma as any, { signAsync: vi.fn() } as any);

    await service.changePassword(1, {
      currentPassword: 'OldPass@123',
      newPassword: 'NewSuperPassword@456',
    });
    await service.logout(1, 1);
    await service.updateCompany(1, { companyName: 'Minh Software Pro' }, 1);

    const actions = activityCreate.mock.calls.map((c) => c[0].data.action);
    expect(actions).toEqual(['CHANGE_PASSWORD', 'LOGOUT', 'UPDATE_COMPANY']);

    const allDescriptions = activityCreate.mock.calls
      .map((c) => c[0].data.description)
      .join(' ');
    expect(allDescriptions).not.toContain('OldPass@123');
    expect(allDescriptions).not.toContain('NewSuperPassword@456');
  });
});
