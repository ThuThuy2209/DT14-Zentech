import 'reflect-metadata';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CustomersService } from './customers.service.js';
import { CreateCustomerDto } from './dto/create-customer.dto.js';

describe('CustomersService & DTO Validation (UC 9.3 / FR-06..09 / AC-SAL-01 / Multi-Tenant)', () => {
  let service: CustomersService;
  let prismaMock: any;

  beforeEach(() => {
    prismaMock = {
      customer: {
        findFirst: vi.fn(),
        findUnique: vi.fn(),
        findMany: vi.fn(),
        count: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
    };
    service = new CustomersService(prismaMock);
  });

  it('TC-CUS-01: tạo khách hàng mới hợp lệ theo companyId -> chuẩn hóa trim và mặc định ACTIVE', async () => {
    prismaMock.customer.findFirst.mockResolvedValue(null);
    prismaMock.customer.create.mockResolvedValue({
      id: 10,
      companyId: 1,
      customerName: 'Công ty TNHH ABC',
      taxCode: '0319002099',
      address: '123 Nguyễn Huệ, Quận 1, TP.HCM',
      email: 'billing@abc.vn',
      phone: '0909123456',
      contactPerson: 'Nguyễn Văn An',
      status: 'ACTIVE',
    });

    const result = await service.create(
      {
        customerName: '  Công ty TNHH ABC  ',
        taxCode: ' 0319002099 ',
        address: ' 123 Nguyễn Huệ, Quận 1, TP.HCM ',
        email: ' billing@abc.vn ',
        phone: ' 0909123456 ',
        contactPerson: ' Nguyễn Văn An ',
      },
      1,
    );

    expect(result.id).toBe(10);
    expect(prismaMock.customer.findFirst).toHaveBeenCalledWith({
      where: {
        taxCode: '0319002099',
        companyId: 1,
      },
    });
    expect(prismaMock.customer.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        companyId: 1,
        customerName: 'Công ty TNHH ABC',
        taxCode: '0319002099',
        address: '123 Nguyễn Huệ, Quận 1, TP.HCM',
        email: 'billing@abc.vn',
        phone: '0909123456',
        contactPerson: 'Nguyễn Văn An',
        status: 'ACTIVE',
      }),
    });
  });

  it('TC-CUS-02: tạo khách hàng trùng mã số thuế trong cùng công ty -> ném ConflictException (409)', async () => {
    prismaMock.customer.findFirst.mockResolvedValue({
      id: 2,
      companyId: 1,
      customerName: 'Công ty Đã Tồn Tại',
      taxCode: '0319002099',
    });

    await expect(
      service.create(
        {
          customerName: 'Công ty Mới',
          taxCode: '0319002099',
        },
        1,
      ),
    ).rejects.toThrow(ConflictException);

    expect(prismaMock.customer.findFirst).toHaveBeenCalledWith({
      where: {
        taxCode: '0319002099',
        companyId: 1,
      },
    });
    expect(prismaMock.customer.create).not.toHaveBeenCalled();
  });

  it('TC-CUS-03: tìm kiếm và phân trang khách hàng theo companyId, từ khóa & trạng thái', async () => {
    prismaMock.customer.findMany.mockResolvedValue([
      { id: 1, companyId: 1, customerName: 'Công ty ABC', status: 'ACTIVE' },
    ]);
    prismaMock.customer.count.mockResolvedValue(15);

    const res = await service.findAll(
      {
        page: 2,
        limit: 5,
        status: 'ACTIVE',
        search: '  ABC  ',
      },
      1,
    );

    expect(res.page).toBe(2);
    expect(res.limit).toBe(5);
    expect(res.total).toBe(15);
    expect(res.totalPages).toBe(3);
    expect(prismaMock.customer.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 5,
        take: 5,
        where: expect.objectContaining({
          companyId: 1,
          status: 'ACTIVE',
          OR: expect.arrayContaining([
            { customerName: { contains: 'ABC', mode: 'insensitive' } },
            { taxCode: { contains: 'ABC', mode: 'insensitive' } },
          ]),
        }),
      }),
    );
  });

  it('TC-CUS-04: xem chi tiết khách hàng không tồn tại -> ném NotFoundException (404)', async () => {
    prismaMock.customer.findUnique.mockResolvedValue(null);
    await expect(service.findOne(999)).rejects.toThrow(NotFoundException);

    prismaMock.customer.findFirst.mockResolvedValue(null);
    await expect(service.findOne(999, 1)).rejects.toThrow(NotFoundException);
    expect(prismaMock.customer.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 999, companyId: 1 },
      }),
    );
  });

  it('TC-CUS-05: cập nhật khách hàng hợp lệ trong phạm vi công ty -> lưu dữ liệu đã chuẩn hóa', async () => {
    prismaMock.customer.findFirst
      .mockResolvedValueOnce({
        id: 10,
        companyId: 1,
        customerName: 'Công ty ABC',
        taxCode: '0319002099',
        _count: { quotations: 0, contracts: 0, salesInvoices: 0 },
      })
      .mockResolvedValueOnce(null);
    prismaMock.customer.update.mockResolvedValue({
      id: 10,
      companyId: 1,
      customerName: 'Công ty Cổ phần ABC',
      taxCode: '0319002088',
    });

    const updated = await service.update(
      10,
      { customerName: '  Công ty Cổ phần ABC ', taxCode: ' 0319002088 ' },
      1,
    );

    expect(updated.customerName).toBe('Công ty Cổ phần ABC');
    expect(prismaMock.customer.findFirst).toHaveBeenNthCalledWith(2, {
      where: {
        taxCode: '0319002088',
        companyId: 1,
        NOT: { id: 10 },
      },
    });
    expect(prismaMock.customer.update).toHaveBeenCalledWith({
      where: { id: 10 },
      data: expect.objectContaining({
        customerName: 'Công ty Cổ phần ABC',
        taxCode: '0319002088',
      }),
    });
  });

  it('TC-CUS-06: cập nhật MST trùng với khách hàng khác cùng công ty -> ném ConflictException (409)', async () => {
    prismaMock.customer.findFirst
      .mockResolvedValueOnce({
        id: 10,
        companyId: 1,
        customerName: 'Công ty ABC',
        _count: { quotations: 0, contracts: 0, salesInvoices: 0 },
      })
      .mockResolvedValueOnce({
        id: 20,
        companyId: 1,
        customerName: 'Công ty XYZ',
        taxCode: '0319002088',
      });

    await expect(
      service.update(10, { taxCode: '0319002088' }, 1),
    ).rejects.toThrow(ConflictException);
    expect(prismaMock.customer.update).not.toHaveBeenCalled();
  });

  it('TC-CUS-07: xóa khách hàng ĐÃ phát sinh giao dịch -> tự động xóa mềm INACTIVE', async () => {
    prismaMock.customer.findFirst.mockResolvedValue({
      id: 10,
      companyId: 1,
      customerName: 'Công ty ABC',
      _count: { quotations: 1, contracts: 0, salesInvoices: 2 },
    });
    prismaMock.customer.update.mockResolvedValue({ id: 10, status: 'INACTIVE' });

    const result = await service.remove(10, 1);

    expect(result.isSoftDeleted).toBe(true);
    expect(prismaMock.customer.update).toHaveBeenCalledWith({
      where: { id: 10 },
      data: { status: 'INACTIVE' },
    });
    expect(prismaMock.customer.delete).not.toHaveBeenCalled();
  });

  it('TC-CUS-08: xóa khách hàng CHƯA có giao dịch -> xóa cứng khỏi hệ thống', async () => {
    prismaMock.customer.findFirst.mockResolvedValue({
      id: 11,
      companyId: 1,
      customerName: 'Khách hàng thử nghiệm',
      _count: { quotations: 0, contracts: 0, salesInvoices: 0 },
    });
    prismaMock.customer.delete.mockResolvedValue({ id: 11 });

    const result = await service.remove(11, 1);

    expect(result.isSoftDeleted).toBe(false);
    expect(prismaMock.customer.delete).toHaveBeenCalledWith({ where: { id: 11 } });
  });

  it('TC-CUS-09 (DTO Negative #46, #47): chặn tên chứa ký tự đặc biệt, MST sai, SĐT chứa chữ, email sai, người liên hệ có số', async () => {
    const dto = plainToInstance(CreateCustomerDto, {
      customerName: 'Công ty @#$%, lỗi',
      taxCode: '12345',
      address: '123',
      email: 'khong-phai-email',
      phone: '090abc1234',
      contactPerson: 'Nguyen Van 123',
      status: 'UNKNOWN',
    });

    const errors = await validate(dto);
    const failedFields = errors.map((e) => e.property);

    expect(failedFields).toEqual(
      expect.arrayContaining([
        'customerName',
        'taxCode',
        'address',
        'email',
        'phone',
        'contactPerson',
        'status',
      ]),
    );
  });

  it('TC-CUS-10 (DTO Positive): chấp nhận khách hàng tiếng Việt hợp lệ với MST 13 số và SĐT +84', async () => {
    const dto = plainToInstance(CreateCustomerDto, {
      customerName: 'Công ty TNHH Giải pháp Phần mềm Minh (HCM)',
      taxCode: '0319002001-001',
      address: 'Số 10, Đường Võ Văn Tần, Quận 3, TP.HCM',
      email: 'contact@minhsoftware.vn',
      phone: '+84901234567',
      contactPerson: 'Trần Minh Quân',
      status: 'ACTIVE',
    });

    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('TC-CUS-11 (Multi-tenant IDOR): Tenant A (companyId=1) không thể xem, sửa hoặc xóa khách hàng thuộc Tenant B (companyId=2)', async () => {
    const tenantBCustomer = {
      id: 202,
      companyId: 2,
      customerName: 'Khách hàng nội bộ Tenant B',
      _count: { quotations: 0, contracts: 0, salesInvoices: 0 },
    };

    prismaMock.customer.findFirst.mockImplementation(
      ({ where }: { where: { id?: number; companyId?: number } }) => {
        if (where.id === 202 && where.companyId === 2) {
          return Promise.resolve(tenantBCustomer);
        }
        return Promise.resolve(null);
      },
    );

    // Tenant A bị chặn 404 trên cả 3 thao tác findOne / update / remove
    await expect(service.findOne(202, 1)).rejects.toThrow(NotFoundException);
    await expect(
      service.update(202, { customerName: 'Bị sửa chéo tenant' }, 1),
    ).rejects.toThrow(NotFoundException);
    await expect(service.remove(202, 1)).rejects.toThrow(NotFoundException);

    expect(prismaMock.customer.update).not.toHaveBeenCalled();
    expect(prismaMock.customer.delete).not.toHaveBeenCalled();

    // Tenant B truy cập đúng dữ liệu của chính mình -> thành công
    const owned = await service.findOne(202, 2);
    expect(owned.id).toBe(202);
    expect(owned.companyId).toBe(2);
  });

  it('TC-CUS-12 (Multi-tenant Tax Code Scope): trùng MST trong cùng công ty báo 409, nhưng công ty khác vẫn được phép tạo cùng MST', async () => {
    prismaMock.customer.findFirst.mockImplementation(
      ({ where }: { where: { taxCode?: string; companyId?: number } }) => {
        if (where.taxCode === '0319002099' && where.companyId === 1) {
          return Promise.resolve({
            id: 1,
            companyId: 1,
            customerName: 'Công ty ABC (Tenant 1)',
            taxCode: '0319002099',
          });
        }
        return Promise.resolve(null);
      },
    );
    prismaMock.customer.create.mockImplementation(({ data }: { data: any }) =>
      Promise.resolve({ id: 50, ...data }),
    );

    // Cùng Tenant 1 -> ConflictException (409)
    await expect(
      service.create({ customerName: 'Công ty ABC Trùng', taxCode: '0319002099' }, 1),
    ).rejects.toThrow(ConflictException);

    // Khác Tenant (Tenant 2) -> tạo thành công với companyId = 2
    const createdForTenant2 = await service.create(
      { customerName: 'Công ty ABC (Tenant 2)', taxCode: '0319002099' },
      2,
    );

    expect(createdForTenant2.companyId).toBe(2);
    expect(createdForTenant2.taxCode).toBe('0319002099');
    expect(prismaMock.customer.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        companyId: 2,
        taxCode: '0319002099',
      }),
    });
  });
});
