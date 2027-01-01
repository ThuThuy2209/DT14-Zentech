import 'reflect-metadata';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ServicesService } from './services.service.js';
import { CreateServiceDto } from './dto/create-service.dto.js';
import { UpdateServicePriceDto } from './dto/update-service-price.dto.js';

describe('ServicesService & DTO Validation (UC 9.3 / FR-10..11 / TC-05 / Multi-Tenant)', () => {
  let service: ServicesService;
  let prismaMock: any;

  beforeEach(() => {
    prismaMock = {
      service: {
        findFirst: vi.fn(),
        findUnique: vi.fn(),
        findMany: vi.fn(),
        count: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
    };
    service = new ServicesService(prismaMock);
  });

  it('TC-SVC-01: tạo dịch vụ mới hợp lệ theo companyId -> mặc định unit=Gói, status=ACTIVE', async () => {
    prismaMock.service.findFirst.mockResolvedValue(null);
    prismaMock.service.create.mockResolvedValue({
      id: 5,
      companyId: 1,
      serviceName: 'Tư vấn chuyển đổi số',
      description: 'Tư vấn quy trình vận hành cho SME',
      unit: 'Gói',
      unitPrice: 15000000,
      status: 'ACTIVE',
    });

    const created = await service.create(
      {
        serviceName: '  Tư vấn chuyển đổi số  ',
        description: '  Tư vấn quy trình vận hành cho SME ',
        unitPrice: 15000000,
      },
      1,
    );

    expect(created.id).toBe(5);
    expect(prismaMock.service.findFirst).toHaveBeenCalledWith({
      where: {
        serviceName: { equals: 'Tư vấn chuyển đổi số', mode: 'insensitive' },
        companyId: 1,
      },
    });
    expect(prismaMock.service.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        companyId: 1,
        serviceName: 'Tư vấn chuyển đổi số',
        description: 'Tư vấn quy trình vận hành cho SME',
        unit: 'Gói',
        unitPrice: 15000000,
        status: 'ACTIVE',
      }),
    });
  });

  it('TC-SVC-02: tạo dịch vụ trùng tên trong cùng công ty (không phân biệt hoa thường) -> ném ConflictException (409)', async () => {
    prismaMock.service.findFirst.mockResolvedValue({
      id: 1,
      companyId: 1,
      serviceName: 'Thiết kế website doanh nghiệp',
    });

    await expect(
      service.create(
        {
          serviceName: 'thiết kế website doanh nghiệp',
          unitPrice: 20000000,
        },
        1,
      ),
    ).rejects.toThrow(ConflictException);
    expect(prismaMock.service.create).not.toHaveBeenCalled();
  });

  it('TC-SVC-03: tìm kiếm và phân trang danh mục dịch vụ theo companyId, trạng thái & từ khóa', async () => {
    prismaMock.service.findMany.mockResolvedValue([
      {
        id: 1,
        companyId: 1,
        serviceName: 'Phát triển Web',
        unitPrice: 30000000,
        status: 'ACTIVE',
      },
    ]);
    prismaMock.service.count.mockResolvedValue(25);

    const res = await service.findAll(
      {
        page: 2,
        limit: 10,
        status: 'ACTIVE',
        search: ' Web ',
      },
      1,
    );

    expect(res.page).toBe(2);
    expect(res.limit).toBe(10);
    expect(res.totalPages).toBe(3);
    expect(prismaMock.service.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 10,
        take: 10,
        where: expect.objectContaining({
          companyId: 1,
          status: 'ACTIVE',
          OR: expect.arrayContaining([
            { serviceName: { contains: 'Web', mode: 'insensitive' } },
          ]),
        }),
      }),
    );
  });

  it('TC-SVC-04: xem chi tiết dịch vụ không tồn tại -> ném NotFoundException (404)', async () => {
    prismaMock.service.findUnique.mockResolvedValue(null);
    await expect(service.findOne(999)).rejects.toThrow(NotFoundException);

    prismaMock.service.findFirst.mockResolvedValue(null);
    await expect(service.findOne(999, 1)).rejects.toThrow(NotFoundException);
  });

  it('TC-SVC-05: cập nhật thông tin dịch vụ trùng tên dịch vụ khác cùng công ty -> ném ConflictException (409)', async () => {
    prismaMock.service.findFirst
      .mockResolvedValueOnce({
        id: 5,
        companyId: 1,
        serviceName: 'Dịch vụ A',
        _count: { quotationItems: 0 },
      })
      .mockResolvedValueOnce({
        id: 6,
        companyId: 1,
        serviceName: 'Dịch vụ B',
      });

    await expect(
      service.update(5, { serviceName: 'Dịch vụ B' }, 1),
    ).rejects.toThrow(ConflictException);
    expect(prismaMock.service.update).not.toHaveBeenCalled();
  });

  it('TC-SVC-06: cập nhật đơn giá dịch vụ theo companyId -> lưu đúng giá mới', async () => {
    prismaMock.service.findFirst.mockResolvedValue({
      id: 5,
      companyId: 1,
      serviceName: 'Bảo trì hệ thống tháng',
      unitPrice: 5000000,
      _count: { quotationItems: 1 },
    });
    prismaMock.service.update.mockResolvedValue({
      id: 5,
      companyId: 1,
      serviceName: 'Bảo trì hệ thống tháng',
      unitPrice: 6500000,
    });

    const updated = await service.updatePrice(5, { unitPrice: 6500000 }, 1);

    expect(updated.unitPrice).toBe(6500000);
    expect(prismaMock.service.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 5, companyId: 1 },
      }),
    );
    expect(prismaMock.service.update).toHaveBeenCalledWith({
      where: { id: 5 },
      data: { unitPrice: 6500000 },
    });
  });

  it('TC-SVC-07: chuyển trạng thái ngừng kinh doanh (ACTIVE -> INACTIVE) trong phạm vi công ty', async () => {
    prismaMock.service.findFirst.mockResolvedValue({
      id: 5,
      companyId: 1,
      serviceName: 'Gói SEO cơ bản',
      status: 'ACTIVE',
      _count: { quotationItems: 0 },
    });
    prismaMock.service.update.mockResolvedValue({
      id: 5,
      companyId: 1,
      serviceName: 'Gói SEO cơ bản',
      status: 'INACTIVE',
    });

    const updated = await service.toggleStatus(5, undefined, 1);

    expect(updated.status).toBe('INACTIVE');
    expect(prismaMock.service.update).toHaveBeenCalledWith({
      where: { id: 5 },
      data: { status: 'INACTIVE' },
    });
  });

  it('TC-SVC-08: xóa dịch vụ ĐÃ dùng trong báo giá -> tự động xóa mềm INACTIVE', async () => {
    prismaMock.service.findFirst.mockResolvedValue({
      id: 5,
      companyId: 1,
      serviceName: 'Phát triển Mobile App',
      status: 'ACTIVE',
      _count: { quotationItems: 3 },
    });
    prismaMock.service.update.mockResolvedValue({ id: 5, status: 'INACTIVE' });

    const res = await service.remove(5, 1);

    expect(res.isSoftDeleted).toBe(true);
    expect(prismaMock.service.update).toHaveBeenCalledWith({
      where: { id: 5 },
      data: { status: 'INACTIVE' },
    });
    expect(prismaMock.service.delete).not.toHaveBeenCalled();
  });

  it('TC-SVC-09: xóa dịch vụ CHƯA dùng trong báo giá -> xóa cứng', async () => {
    prismaMock.service.findFirst.mockResolvedValue({
      id: 9,
      companyId: 1,
      serviceName: 'Dịch vụ nháp',
      status: 'ACTIVE',
      _count: { quotationItems: 0 },
    });
    prismaMock.service.delete.mockResolvedValue({ id: 9 });

    const res = await service.remove(9, 1);

    expect(res.isSoftDeleted).toBe(false);
    expect(prismaMock.service.delete).toHaveBeenCalledWith({ where: { id: 9 } });
  });

  it('TC-SVC-10 (DTO Validation): chặn đơn giá âm, tên dịch vụ rỗng/ký tự lạ và trạng thái ngoài danh mục', async () => {
    const createDto = plainToInstance(CreateServiceDto, {
      serviceName: '@@',
      unit: 'Gói$$',
      unitPrice: -100000,
      status: 'DELETED',
    });
    const createErrors = await validate(createDto);
    expect(createErrors.map((e) => e.property)).toEqual(
      expect.arrayContaining(['serviceName', 'unit', 'unitPrice', 'status']),
    );

    const priceDto = plainToInstance(UpdateServicePriceDto, {
      unitPrice: -1,
    });
    const priceErrors = await validate(priceDto);
    expect(priceErrors.map((e) => e.property)).toContain('unitPrice');

    const validDto = plainToInstance(CreateServiceDto, {
      serviceName: 'Dịch vụ kế toán trọn gói (Q1/2026)',
      unit: 'Tháng',
      unitPrice: 0,
      status: 'ACTIVE',
    });
    expect(await validate(validDto)).toHaveLength(0);
  });

  it('TC-SVC-11 (Multi-tenant IDOR): Tenant A (companyId=1) không thể xem, sửa, đổi giá, đổi trạng thái hoặc xóa dịch vụ thuộc Tenant B (companyId=2)', async () => {
    const tenantBService = {
      id: 303,
      companyId: 2,
      serviceName: 'Thiết kế nhận diện thương hiệu',
      unitPrice: 25000000,
      status: 'ACTIVE',
      _count: { quotationItems: 0 },
    };

    prismaMock.service.findFirst.mockImplementation(
      ({ where }: { where: { id?: number; companyId?: number } }) => {
        if (where.id === 303 && where.companyId === 2) {
          return Promise.resolve(tenantBService);
        }
        return Promise.resolve(null);
      },
    );

    await expect(service.findOne(303, 1)).rejects.toThrow(NotFoundException);
    await expect(
      service.update(303, { serviceName: 'Tên bị sửa chéo' }, 1),
    ).rejects.toThrow(NotFoundException);
    await expect(
      service.updatePrice(303, { unitPrice: 1000 }, 1),
    ).rejects.toThrow(NotFoundException);
    await expect(service.toggleStatus(303, 'INACTIVE', 1)).rejects.toThrow(
      NotFoundException,
    );
    await expect(service.remove(303, 1)).rejects.toThrow(NotFoundException);

    expect(prismaMock.service.update).not.toHaveBeenCalled();
    expect(prismaMock.service.delete).not.toHaveBeenCalled();

    const owned = await service.findOne(303, 2);
    expect(owned.id).toBe(303);
    expect(owned.companyId).toBe(2);
  });

  it('TC-SVC-12 (Multi-tenant Name Scope): trùng tên dịch vụ cùng công ty báo 409, nhưng khác công ty vẫn tạo thành công', async () => {
    prismaMock.service.findFirst.mockImplementation(
      ({ where }: { where: { serviceName?: { equals?: string }; companyId?: number } }) => {
        if (
          where.serviceName?.equals?.toLowerCase() === 'thiết kế website' &&
          where.companyId === 1
        ) {
          return Promise.resolve({
            id: 1,
            companyId: 1,
            serviceName: 'Thiết kế website',
          });
        }
        return Promise.resolve(null);
      },
    );
    prismaMock.service.create.mockImplementation(({ data }: { data: any }) =>
      Promise.resolve({ id: 77, ...data }),
    );

    // Cùng Tenant 1 -> ConflictException (409)
    await expect(
      service.create({ serviceName: 'Thiết kế website', unitPrice: 12000000 }, 1),
    ).rejects.toThrow(ConflictException);

    // Tenant 2 tạo dịch vụ trùng tên với Tenant 1 -> được phép
    const createdForTenant2 = await service.create(
      { serviceName: 'Thiết kế website', unitPrice: 18000000 },
      2,
    );

    expect(createdForTenant2.companyId).toBe(2);
    expect(createdForTenant2.serviceName).toBe('Thiết kế website');
    expect(prismaMock.service.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        companyId: 2,
        serviceName: 'Thiết kế website',
        unitPrice: 18000000,
      }),
    });
  });
});
