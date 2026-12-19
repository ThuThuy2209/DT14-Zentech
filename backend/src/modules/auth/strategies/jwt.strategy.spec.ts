import { UnauthorizedException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { JwtStrategy } from './jwt.strategy.js';
import { RecordStatus, UserRole } from '../../../common/constants/status.constant.js';

function createStrategy(userRecord: Record<string, unknown> | null) {
  const mockPrisma = {
    user: {
      findUnique: vi.fn().mockResolvedValue(userRecord),
    },
  };
  const mockConfig = {
    get: vi.fn().mockReturnValue('test-jwt-secret'),
  };
  return new JwtStrategy(mockPrisma as any, mockConfig as any);
}

const basePayload = {
  sub: 1,
  username: 'user',
  email: 'user@example.com',
  role: UserRole.COMPANY_ADMIN,
  companyId: 1,
};

describe('JwtStrategy.validate', () => {
  it('cho phép SUPER_ADMIN hoạt động với companyId = null', async () => {
    const strategy = createStrategy({
      id: 99,
      username: 'admin',
      email: 'admin@local',
      fullName: 'Super Admin',
      role: UserRole.SUPER_ADMIN,
      companyId: null,
      status: RecordStatus.ACTIVE,
      company: null,
    });

    const user = await strategy.validate({
      ...basePayload,
      sub: 99,
      role: UserRole.SUPER_ADMIN,
      companyId: null,
    });
    expect(user.role).toBe(UserRole.SUPER_ADMIN);
  });

  it('cho phép COMPANY_ADMIN hoạt động thuộc doanh nghiệp ACTIVE', async () => {
    const strategy = createStrategy({
      id: 1,
      username: 'minh.sw',
      email: 'minh@local',
      fullName: 'Minh',
      role: UserRole.COMPANY_ADMIN,
      companyId: 1,
      status: RecordStatus.ACTIVE,
      company: {
        id: 1,
        companyName: 'Minh Software',
        taxCode: '0319002001',
        status: RecordStatus.ACTIVE,
      },
    });

    const user = await strategy.validate(basePayload);
    expect(user.companyId).toBe(1);
  });

  it('chặn 401 khi user bị khóa hoặc không tồn tại', async () => {
    const strategy = createStrategy({
      id: 1,
      role: UserRole.COMPANY_ADMIN,
      companyId: 1,
      status: RecordStatus.INACTIVE,
      company: { id: 1, status: RecordStatus.ACTIVE },
    });
    await expect(strategy.validate(basePayload)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('chặn 401 khi COMPANY_ADMIN chưa gắn doanh nghiệp (company = null)', async () => {
    const strategy = createStrategy({
      id: 2,
      role: UserRole.COMPANY_ADMIN,
      companyId: null,
      status: RecordStatus.ACTIVE,
      company: null,
    });
    await expect(strategy.validate(basePayload)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('chặn 401 khi doanh nghiệp của COMPANY_ADMIN đang bị khóa', async () => {
    const strategy = createStrategy({
      id: 2,
      role: UserRole.COMPANY_ADMIN,
      companyId: 2,
      status: RecordStatus.ACTIVE,
      company: { id: 2, status: RecordStatus.INACTIVE },
    });
    await expect(strategy.validate(basePayload)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('chặn 401 khi role trong DB không hợp lệ', async () => {
    const strategy = createStrategy({
      id: 3,
      role: 'OTHER_ROLE',
      companyId: 1,
      status: RecordStatus.ACTIVE,
      company: { id: 1, status: RecordStatus.ACTIVE },
    });
    await expect(strategy.validate(basePayload)).rejects.toThrow(
      UnauthorizedException,
    );
  });
});
