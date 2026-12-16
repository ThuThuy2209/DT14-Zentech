import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { QuotesService } from './quotes.service.js';

describe('QuotesService (BUG-05 & BUG-07: Discount & Date validation)', () => {
  const createMockPrisma = () => {
    const tx = {
      quotation: {
        create: vi.fn().mockImplementation(({ data }) =>
          Promise.resolve({
            id: 10,
            ...data,
          }),
        ),
        update: vi.fn().mockImplementation(({ data }) =>
          Promise.resolve({
            id: 10,
            quotationCode: 'BG-202612-0001',
            ...data,
          }),
        ),
      },
      quotationItem: {
        deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      activityLog: {
        create: vi.fn().mockResolvedValue({ id: 1 }),
      },
    };

    return {
      customer: {
        findUnique: vi.fn().mockResolvedValue({
          id: 1,
          customerName: 'Công ty TNHH Thương mại Hoàng Gia',
        }),
      },
      quotation: {
        findMany: vi.fn().mockResolvedValue([]),
        findUnique: vi.fn().mockResolvedValue({
          id: 10,
          quotationCode: 'BG-202612-0001',
          customerId: 1,
          createdDate: new Date('2026-12-11T00:00:00.000Z'),
          validUntil: new Date('2026-12-31T00:00:00.000Z'),
          status: 'DRAFT',
          contract: null,
          customer: { id: 1, customerName: 'Hoàng Gia' },
          items: [],
        }),
        update: vi.fn().mockImplementation(({ data }) =>
          Promise.resolve({
            id: 10,
            quotationCode: 'BG-202612-0001',
            ...data,
          }),
        ),
      },
      activityLog: {
        create: vi.fn().mockResolvedValue({ id: 1 }),
      },
      $transaction: vi.fn().mockImplementation((cb: any) => cb(tx)),
      __tx: tx,
    };
  };

  it('từ chối tạo báo giá (400 BadRequest) khi chiết khấu lớn hơn thành tiền (Subtotal = 1.000.000, Discount = 5.000.000)', async () => {
    const mockPrisma = createMockPrisma();
    const service = new QuotesService(mockPrisma as any);

    await expect(
      service.create(
        {
          customerId: 1,
          items: [
            {
              description: 'Gói tư vấn phần mềm',
              quantity: 1,
              unitPrice: 1_000_000,
              discountAmount: 5_000_000,
              taxRate: 10,
            },
          ],
        },
        1,
      ),
    ).rejects.toThrow(BadRequestException);

    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
  });

  it('từ chối cập nhật báo giá (400 BadRequest) khi chiết khấu hạng mục lớn hơn thành tiền', async () => {
    const mockPrisma = createMockPrisma();
    const service = new QuotesService(mockPrisma as any);

    await expect(
      service.update(
        10,
        {
          items: [
            {
              description: 'Thiết kế hệ thống',
              quantity: 2,
              unitPrice: 500_000,
              discountAmount: 1_500_000,
              taxRate: 10,
            },
          ],
        },
        1,
      ),
    ).rejects.toThrow(BadRequestException);

    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
  });

  it('cho phép tạo báo giá khi chiết khấu nhỏ hơn hoặc bằng thành tiền và tính đúng tổng tiền', async () => {
    const mockPrisma = createMockPrisma();
    const service = new QuotesService(mockPrisma as any);

    const result = await service.create(
      {
        customerId: 1,
        items: [
          {
            description: 'Dịch vụ bảo trì',
            quantity: 2,
            unitPrice: 1_000_000,
            discountAmount: 500_000,
            taxRate: 10,
          },
        ],
      },
      1,
    );

    expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
    expect(result.subtotal).toBe(2_000_000);
    expect(result.discountAmount).toBe(500_000);
    expect(result.taxAmount).toBe(150_000);
    expect(result.totalAmount).toBe(1_650_000);
  });

  it('cho phép tạo báo giá khi chiết khấu bằng đúng thành tiền (totalAmount = 0)', async () => {
    const mockPrisma = createMockPrisma();
    const service = new QuotesService(mockPrisma as any);

    const result = await service.create(
      {
        customerId: 1,
        items: [
          {
            description: 'Gói ưu đãi miễn phí 100%',
            quantity: 1,
            unitPrice: 1_000_000,
            discountAmount: 1_000_000,
            taxRate: 10,
          },
        ],
      },
      1,
    );

    expect(result.subtotal).toBe(1_000_000);
    expect(result.discountAmount).toBe(1_000_000);
    expect(result.taxAmount).toBe(0);
    expect(result.totalAmount).toBe(0);
  });

  it('từ chối tạo báo giá (400 BadRequest) khi validUntil trước createdDate (2025-01-01 < 2026-12-11)', async () => {
    const mockPrisma = createMockPrisma();
    const service = new QuotesService(mockPrisma as any);

    await expect(
      service.create(
        {
          customerId: 1,
          quotationCode: 'TEST-BUG04-001',
          createdDate: '2026-12-11',
          validUntil: '2025-01-01',
          status: 'DRAFT',
          items: [
            {
              description: 'Dịch vụ tư vấn',
              quantity: 1,
              unitPrice: 1_000_000,
              taxRate: 10,
            },
          ],
        },
        1,
      ),
    ).rejects.toThrow(BadRequestException);

    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
  });

  it('cho phép tạo báo giá khi validUntil bằng đúng createdDate', async () => {
    const mockPrisma = createMockPrisma();
    const service = new QuotesService(mockPrisma as any);

    const result = await service.create(
      {
        customerId: 1,
        createdDate: '2026-12-11',
        validUntil: '2026-12-11',
        items: [
          {
            description: 'Dịch vụ tư vấn nhanh',
            quantity: 1,
            unitPrice: 1_000_000,
            taxRate: 10,
          },
        ],
      },
      1,
    );

    expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
    expect(result.createdDate).toEqual(new Date('2026-12-11T00:00:00.000Z'));
    expect(result.validUntil).toEqual(new Date('2026-12-11T00:00:00.000Z'));
  });

  it('từ chối cập nhật báo giá (400 BadRequest) khi sửa validUntil trước createdDate hiện có', async () => {
    const mockPrisma = createMockPrisma();
    const service = new QuotesService(mockPrisma as any);

    await expect(
      service.update(
        10,
        {
          validUntil: '2026-12-01',
        },
        1,
      ),
    ).rejects.toThrow(BadRequestException);

    expect(mockPrisma.quotation.update).not.toHaveBeenCalled();
  });

  it('từ chối cập nhật báo giá (400 BadRequest) khi dời createdDate ra sau validUntil hiện có', async () => {
    const mockPrisma = createMockPrisma();
    const service = new QuotesService(mockPrisma as any);

    await expect(
      service.update(
        10,
        {
          createdDate: '2027-01-15',
        },
        1,
      ),
    ).rejects.toThrow(BadRequestException);

    expect(mockPrisma.quotation.update).not.toHaveBeenCalled();
  });

  it('từ chối tạo báo giá cho khách hàng INACTIVE và chặn đổi trạng thái báo giá đã có hợp đồng', async () => {
    const mockPrisma = createMockPrisma();
    mockPrisma.customer.findUnique.mockResolvedValueOnce({
      id: 1,
      customerName: 'Cty Ngưng',
      status: 'INACTIVE',
    });
    const service = new QuotesService(mockPrisma as any);

    await expect(
      service.create(
        {
          customerId: 1,
          items: [{ description: 'Dịch vụ test', quantity: 1, unitPrice: 1_000_000 }],
        },
        1,
      ),
    ).rejects.toThrow(BadRequestException);

    mockPrisma.quotation.findUnique.mockResolvedValueOnce({
      id: 10,
      quotationCode: 'BG-202612-0001',
      status: 'ACCEPTED',
      contract: { id: 1, contractCode: 'HD-202612-0001' },
      customer: { id: 1 },
      items: [],
    });

    await expect(
      service.updateStatus(10, { status: 'REJECTED' }, 1),
    ).rejects.toThrow(BadRequestException);
  });
});
