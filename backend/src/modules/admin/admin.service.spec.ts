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

  it('setCompanyLockStatus khóa và mở khóa cả company lẫn user của doanh nghiệp', async () => {
    const companyUpdate = vi.fn().mockResolvedValue({ id: 2, status: 'INACTIVE' });
    const userUpdateMany = vi.fn().mockResolvedValue({ count: 1 });
    const mockPrisma = {
      company: {
        findUnique: vi.fn().mockResolvedValue({ id: 2, status: 'ACTIVE' }),
      },
      $transaction: vi.fn(async (cb: any) =>
        cb({
          company: { update: companyUpdate },
          user: { updateMany: userUpdateMany },
        }),
      ),
    };
    const service = new AdminService(mockPrisma as any);

    const locked = await service.setCompanyLockStatus(2, true);
    expect(locked.status).toBe('INACTIVE');
    expect(companyUpdate).toHaveBeenCalledWith({
      where: { id: 2 },
      data: { status: 'INACTIVE' },
    });
    expect(userUpdateMany).toHaveBeenCalledWith({
      where: { companyId: 2, role: { not: 'SUPER_ADMIN' } },
      data: { status: 'INACTIVE' },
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

  it('deleteCompany thực hiện xóa mềm (chuyển INACTIVE) cho doanh nghiệp khác', async () => {
    const companyUpdate = vi.fn().mockResolvedValue({ id: 2, status: 'INACTIVE' });
    const userUpdateMany = vi.fn().mockResolvedValue({ count: 1 });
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
        }),
      ),
    };
    const service = new AdminService(mockPrisma as any);

    const result = await service.deleteCompany(2);
    expect(result.isSoftDeleted).toBe(true);
    expect(result.company.status).toBe('INACTIVE');
  });
});
