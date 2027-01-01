import { BadRequestException, ConflictException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { AdminService } from './admin.service.js';

describe('AdminService (Super Admin)', () => {
  it('createCompany báo ConflictException nếu trùng Mã số thuế', async () => {
    const mockPrisma = {
      company: { findUnique: vi.fn().mockResolvedValue({ id: 1 }) },
      user: { findUnique: vi.fn().mockResolvedValue(null) },
    };
    const service = new AdminService(mockPrisma as any);

    await expect(
      service.createCompany({
        companyName: 'Test Co',
        taxCode: '0319002001',
        password: 'Password@1',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('createCompany tạo doanh nghiệp, tài khoản và ghi ActivityLog', async () => {
    const companyCreate = vi.fn().mockResolvedValue({
      id: 10,
      companyName: 'Test Co',
      taxCode: '0319002010',
      status: 'ACTIVE',
    });
    const userCreate = vi.fn().mockResolvedValue({
      id: 20,
      username: 'dn_0319002010',
      email: '0319002010@opc-company.local',
      fullName: 'Test Co',
      role: 'COMPANY_ADMIN',
      status: 'ACTIVE',
      companyId: 10,
    });
    const activityLogCreate = vi.fn().mockResolvedValue({ id: 1 });
    const mockPrisma = {
      company: { findUnique: vi.fn().mockResolvedValue(null) },
      user: { findUnique: vi.fn().mockResolvedValue(null) },
      $transaction: vi.fn(async (cb: any) =>
        cb({
          company: { create: companyCreate },
          user: { create: userCreate },
          activityLog: { create: activityLogCreate },
        }),
      ),
    };
    const service = new AdminService(mockPrisma as any);

    await service.createCompany(
      {
        companyName: 'Test Co',
        taxCode: '0319002010',
        password: 'Password@1',
      },
      99,
    );

    expect(activityLogCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        companyId: null,
        userId: 99,
        action: 'ADMIN_CREATE_COMPANY',
        entityType: 'COMPANY',
        entityId: 10,
      }),
    });
  });

  it('updateCompany ghi ActivityLog và không lưu mật khẩu vào description', async () => {
    const companyUpdate = vi.fn().mockResolvedValue({
      id: 2,
      companyName: 'Lan Studio Updated',
      taxCode: '0319002002',
      status: 'ACTIVE',
    });
    const userUpdateMany = vi.fn().mockResolvedValue({ count: 1 });
    const activityLogCreate = vi.fn().mockResolvedValue({ id: 2 });
    const mockPrisma = {
      company: {
        findUnique: vi.fn().mockResolvedValue({
          id: 2,
          companyName: 'Lan Studio',
          taxCode: '0319002002',
          status: 'ACTIVE',
        }),
      },
      $transaction: vi.fn(async (cb: any) =>
        cb({
          company: { update: companyUpdate },
          user: { updateMany: userUpdateMany },
          activityLog: { create: activityLogCreate },
        }),
      ),
    };
    const service = new AdminService(mockPrisma as any);

    await service.updateCompany(
      2,
      { companyName: 'Lan Studio Updated', password: 'SuperSecretPassword!99' },
      99,
    );

    expect(activityLogCreate).toHaveBeenCalledTimes(1);
    const logArg = activityLogCreate.mock.calls[0][0].data;
    expect(logArg.action).toBe('ADMIN_UPDATE_COMPANY');
    expect(logArg.companyId).toBeNull();
    expect(logArg.userId).toBe(99);
    expect(logArg.description).toContain('đặt lại mật khẩu');
    expect(logArg.description).not.toContain('SuperSecretPassword!99');
  });

  it('setCompanyLockStatus khóa và mở khóa cả company lẫn user và ghi ActivityLog', async () => {
    const companyUpdate = vi.fn().mockResolvedValue({ id: 2, status: 'INACTIVE' });
    const userUpdateMany = vi.fn().mockResolvedValue({ count: 1 });
    const activityLogCreate = vi.fn().mockResolvedValue({ id: 3 });
    const mockPrisma = {
      company: {
        findUnique: vi.fn().mockResolvedValue({
          id: 2,
          companyName: 'Lan Creative Studio',
          taxCode: '0319002002',
          status: 'ACTIVE',
        }),
      },
      $transaction: vi.fn(async (cb: any) =>
        cb({
          company: { update: companyUpdate },
          user: { updateMany: userUpdateMany },
          activityLog: { create: activityLogCreate },
        }),
      ),
    };
    const service = new AdminService(mockPrisma as any);

    const locked = await service.setCompanyLockStatus(2, true, 99);
    expect(locked.status).toBe('INACTIVE');
    expect(companyUpdate).toHaveBeenCalledWith({
      where: { id: 2 },
      data: { status: 'INACTIVE' },
    });
    expect(userUpdateMany).toHaveBeenCalledWith({
      where: { companyId: 2, role: { not: 'SUPER_ADMIN' } },
      data: { status: 'INACTIVE' },
    });
    expect(activityLogCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        companyId: null,
        userId: 99,
        action: 'ADMIN_LOCK_COMPANY',
        entityType: 'COMPANY',
        entityId: 2,
      }),
    });
  });

  it('deleteCompany không cho phép xóa Minh Software mặc định (0319002001)', async () => {
    const mockPrisma = {
      company: {
        findUnique: vi.fn().mockResolvedValue({
          id: 1,
          companyName: 'Minh Software',
          taxCode: '0319002001',
        }),
      },
    };
    const service = new AdminService(mockPrisma as any);

    await expect(service.deleteCompany(1)).rejects.toThrow(BadRequestException);
  });

  it('deleteCompany thực hiện xóa mềm (chuyển INACTIVE) và ghi đúng 1 log ADMIN_DELETE_COMPANY', async () => {
    const companyUpdate = vi.fn().mockResolvedValue({ id: 2, status: 'INACTIVE' });
    const userUpdateMany = vi.fn().mockResolvedValue({ count: 1 });
    const activityLogCreate = vi.fn().mockResolvedValue({ id: 4 });
    const mockPrisma = {
      company: {
        findUnique: vi.fn().mockResolvedValue({
          id: 2,
          companyName: 'Lan Creative Studio',
          taxCode: '0319002002',
          status: 'ACTIVE',
        }),
      },
      $transaction: vi.fn(async (cb: any) =>
        cb({
          company: { update: companyUpdate },
          user: { updateMany: userUpdateMany },
          activityLog: { create: activityLogCreate },
        }),
      ),
    };
    const service = new AdminService(mockPrisma as any);

    const result = await service.deleteCompany(2, 99);
    expect(result.isSoftDeleted).toBe(true);
    expect(result.company.status).toBe('INACTIVE');
    expect(activityLogCreate).toHaveBeenCalledTimes(1);
    expect(activityLogCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        companyId: null,
        userId: 99,
        action: 'ADMIN_DELETE_COMPANY',
        entityType: 'COMPANY',
        entityId: 2,
      }),
    });
  });
});
