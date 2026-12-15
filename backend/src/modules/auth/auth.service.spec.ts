import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import bcrypt from 'bcrypt';
import { AuthService } from './auth.service.js';

describe('AuthService Security & Audit Trail (NFR-SEC-01..09 / TC-01..03)', () => {
  let service: AuthService;
  let prismaMock: any;
  let jwtServiceMock: any;

  beforeEach(() => {
    prismaMock = {
      user: {
        findFirst: vi.fn(),
        findUnique: vi.fn(),
        update: vi.fn(),
      },
      company: {
        findFirst: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      activityLog: {
        create: vi.fn().mockResolvedValue({ id: 1 }),
      },
    };
    jwtServiceMock = {
      signAsync: vi.fn().mockResolvedValue('signed-jwt-token'),
    };
    service = new AuthService(prismaMock, jwtServiceMock);
  });

  it('đăng nhập sai mật khẩu -> trả Unauthorized và ghi LOGIN_FAILED không chứa mật khẩu', async () => {
    const hash = await bcrypt.hash('CorrectPass123', 4);
    prismaMock.user.findFirst.mockResolvedValue({
      id: 1,
      username: 'minh',
      email: 'minh@minhsoftware.vn',
      passwordHash: hash,
      fullName: 'Anh Minh',
      status: 'ACTIVE',
    });

    await expect(
      service.login({ usernameOrEmail: 'minh', password: 'WrongPassword!99' }),
    ).rejects.toThrow(UnauthorizedException);

    expect(prismaMock.activityLog.create).toHaveBeenCalledOnce();
    const logData = prismaMock.activityLog.create.mock.calls[0][0].data;
    expect(logData.action).toBe('LOGIN_FAILED');
    expect(logData.description).not.toContain('WrongPassword!99');
  });

  it('đăng nhập thành công -> cấp JWT và ghi nhật ký LOGIN_SUCCESS', async () => {
    const hash = await bcrypt.hash('CorrectPass123', 4);
    prismaMock.user.findFirst.mockResolvedValue({
      id: 1,
      username: 'minh',
      email: 'minh@minhsoftware.vn',
      passwordHash: hash,
      fullName: 'Anh Minh',
      status: 'ACTIVE',
    });
    prismaMock.company.findFirst.mockResolvedValue({
      id: 1,
      companyName: 'Công ty TNHH MTV Minh Software',
      taxCode: '0319002001',
    });

    const result = await service.login({
      usernameOrEmail: 'minh',
      password: 'CorrectPass123',
    });

    expect(result.accessToken).toBe('signed-jwt-token');
    expect(prismaMock.activityLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: 1,
          action: 'LOGIN_SUCCESS',
          entityType: 'USER',
        }),
      }),
    );
  });

  it('đổi mật khẩu -> lưu mật khẩu dạng bcrypt hash và ghi CHANGE_PASSWORD không lộ mật khẩu', async () => {
    const oldHash = await bcrypt.hash('OldPass123', 4);
    prismaMock.user.findUnique.mockResolvedValue({
      id: 1,
      username: 'minh',
      passwordHash: oldHash,
    });
    prismaMock.user.update.mockResolvedValue({});

    await service.changePassword(1, {
      currentPassword: 'OldPass123',
      newPassword: 'NewStrongPassword!2026',
    });

    const updatedHash = prismaMock.user.update.mock.calls[0][0].data.passwordHash;
    expect(updatedHash).not.toBe('NewStrongPassword!2026');
    expect(await bcrypt.compare('NewStrongPassword!2026', updatedHash)).toBe(true);

    const logData = prismaMock.activityLog.create.mock.calls[0][0].data;
    expect(logData.action).toBe('CHANGE_PASSWORD');
    expect(logData.description).not.toContain('OldPass123');
    expect(logData.description).not.toContain('NewStrongPassword!2026');
  });

  it('đổi mật khẩu trùng mật khẩu cũ -> bị từ chối với BadRequestException', async () => {
    const oldHash = await bcrypt.hash('SamePass123', 4);
    prismaMock.user.findUnique.mockResolvedValue({
      id: 1,
      username: 'minh',
      passwordHash: oldHash,
    });

    await expect(
      service.changePassword(1, {
        currentPassword: 'SamePass123',
        newPassword: 'SamePass123',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('cập nhật thông tin công ty -> ghi nhật ký UPDATE_COMPANY kèm giá trị trước/sau (TC-03)', async () => {
    prismaMock.company.findFirst.mockResolvedValue({
      id: 1,
      companyName: 'Minh Software Cũ',
      taxCode: '0319002001',
    });
    prismaMock.company.update.mockResolvedValue({
      id: 1,
      companyName: 'Công ty TNHH MTV Minh Software',
      taxCode: '0319002001',
    });

    await service.updateCompany(
      { companyName: 'Công ty TNHH MTV Minh Software' },
      1,
    );

    const logData = prismaMock.activityLog.create.mock.calls[0][0].data;
    expect(logData.userId).toBe(1);
    expect(logData.action).toBe('UPDATE_COMPANY');
    expect(logData.entityType).toBe('COMPANY');
    expect(logData.description).toContain('Minh Software Cũ');
    expect(logData.description).toContain('Công ty TNHH MTV Minh Software');
  });
});
