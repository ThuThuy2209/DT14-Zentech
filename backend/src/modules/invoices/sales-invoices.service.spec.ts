import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { SalesInvoicesService } from './sales-invoices.service.js';

describe('SalesInvoicesService (BUG-06: Financial consistency validation)', () => {
  const createMockPrisma = () => ({
    customer: {
      findUnique: vi.fn().mockResolvedValue({
        id: 1,
        customerName: 'Công ty TNHH Thương mại Hoàng Gia',
      }),
    },
    contract: {
      findUnique: vi.fn().mockResolvedValue({
        id: 1,
        contractCode: 'HD-2026-001',
      }),
    },
    acceptanceRecord: {
      findUnique: vi.fn().mockResolvedValue({
        id: 1,
        acceptanceCode: 'NT-2026-001',
        result: 'PASSED',
      }),
    },
    salesInvoice: {
      findMany: vi.fn().mockResolvedValue([]),
      findFirst: vi.fn().mockResolvedValue(null),
      findUnique: vi.fn().mockImplementation(({ where }: any) => {
        if (where?.id === 1) {
          return Promise.resolve({
            id: 1,
            invoiceNumber: 'HD-202612-0001',
            invoiceStatus: 'DRAFT',
            subtotal: 10_000_000,
            taxAmount: 1_000_000,
            totalAmount: 11_000_000,
            paidAmount: 0,
            customer: { id: 1, customerName: 'Hoàng Gia' },
            contract: null,
            acceptanceRecord: null,
            document: null,
            payments: [],
          });
        }
        return Promise.resolve(null);
      }),
      create: vi.fn().mockImplementation(({ data }) =>
        Promise.resolve({
          id: 10,
          ...data,
        }),
      ),
      update: vi.fn().mockImplementation(({ data }) =>
        Promise.resolve({
          id: 1,
          invoiceNumber: 'HD-202612-0001',
          ...data,
        }),
      ),
    },
    activityLog: {
      create: vi.fn().mockResolvedValue({ id: 1 }),
    },
  });

  it('từ chối tạo hóa đơn (400 BadRequest) khi totalAmount không khớp subtotal + taxAmount (10tr + 1tr != 99tr)', async () => {
    const mockPrisma = createMockPrisma();
    const service = new SalesInvoicesService(mockPrisma as any);

    await expect(
      service.create(
        {
          customerId: 1,
          contractId: 1,
          acceptanceId: 1,
          invoiceNumber: 'TEST-BUG05-003',
          invoiceDate: '2026-12-11',
          dueDate: '2026-12-31',
          subtotal: 10_000_000,
          taxAmount: 1_000_000,
          totalAmount: 99_000_000,
          documentId: 1,
        },
        1,
      ),
    ).rejects.toThrow(BadRequestException);

    expect(mockPrisma.salesInvoice.create).not.toHaveBeenCalled();
  });

  it('từ chối tạo hóa đơn (400 BadRequest) khi không truyền taxAmount (mặc định 10%) nhưng totalAmount bị lệch', async () => {
    const mockPrisma = createMockPrisma();
    const service = new SalesInvoicesService(mockPrisma as any);

    await expect(
      service.create(
        {
          customerId: 1,
          subtotal: 10_000_000,
          totalAmount: 10_500_000,
        },
        1,
      ),
    ).rejects.toThrow(BadRequestException);

    expect(mockPrisma.salesInvoice.create).not.toHaveBeenCalled();
  });

  it('cho phép tạo hóa đơn khi totalAmount khớp chính xác subtotal + taxAmount', async () => {
    const mockPrisma = createMockPrisma();
    const service = new SalesInvoicesService(mockPrisma as any);

    const result = await service.create(
      {
        customerId: 1,
        contractId: 1,
        acceptanceId: 1,
        invoiceNumber: 'HD-VALID-001',
        subtotal: 10_000_000,
        taxAmount: 1_000_000,
        totalAmount: 11_000_000,
      },
      1,
    );

    expect(mockPrisma.salesInvoice.create).toHaveBeenCalledTimes(1);
    expect(result.subtotal).toBe(10_000_000);
    expect(result.taxAmount).toBe(1_000_000);
    expect(result.totalAmount).toBe(11_000_000);
    expect(result.outstandingAmount).toBe(11_000_000);
  });

  it('tự động tính đúng taxAmount (10%) và totalAmount khi client không truyền 2 trường này', async () => {
    const mockPrisma = createMockPrisma();
    const service = new SalesInvoicesService(mockPrisma as any);

    const result = await service.create(
      {
        customerId: 1,
        subtotal: 10_000_000,
      },
      1,
    );

    expect(mockPrisma.salesInvoice.create).toHaveBeenCalledTimes(1);
    expect(result.taxAmount).toBe(1_000_000);
    expect(result.totalAmount).toBe(11_000_000);
  });

  it('từ chối cập nhật hóa đơn DRAFT (400 BadRequest) khi totalAmount không khớp subtotal + taxAmount', async () => {
    const mockPrisma = createMockPrisma();
    const service = new SalesInvoicesService(mockPrisma as any);

    await expect(
      service.update(
        1,
        {
          subtotal: 10_000_000,
          taxAmount: 1_000_000,
          totalAmount: 99_000_000,
        },
        1,
      ),
    ).rejects.toThrow(BadRequestException);

    expect(mockPrisma.salesInvoice.update).not.toHaveBeenCalled();
  });

  it('tự tính lại totalAmount khi cập nhật subtotal mà không truyền totalAmount', async () => {
    const mockPrisma = createMockPrisma();
    const service = new SalesInvoicesService(mockPrisma as any);

    const result = await service.update(
      1,
      {
        subtotal: 20_000_000,
      },
      1,
    );

    expect(mockPrisma.salesInvoice.update).toHaveBeenCalledTimes(1);
    expect(result.subtotal).toBe(20_000_000);
    expect(result.taxAmount).toBe(2_000_000);
    expect(result.totalAmount).toBe(22_000_000);
  });

  it('từ chối tạo hóa đơn bán ra khi dueDate nằm trước invoiceDate', async () => {
    const mockPrisma = createMockPrisma();
    const service = new SalesInvoicesService(mockPrisma as any);

    await expect(
      service.create(
        {
          customerId: 1,
          invoiceDate: '2026-12-20',
          dueDate: '2026-12-01',
          subtotal: 5_000_000,
        },
        1,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('từ chối tạo hóa đơn bán ra khi khách hàng ở trạng thái INACTIVE hoặc contract không thuộc khách hàng', async () => {
    const mockPrisma = createMockPrisma();
    mockPrisma.customer.findUnique.mockResolvedValueOnce({
      id: 1,
      customerName: 'Công ty Ngưng Hoạt Động',
      status: 'INACTIVE',
    });
    const service = new SalesInvoicesService(mockPrisma as any);

    await expect(
      service.create({ customerId: 1, subtotal: 5_000_000 }, 1),
    ).rejects.toThrow(BadRequestException);

    mockPrisma.contract.findUnique.mockResolvedValueOnce({
      id: 99,
      customerId: 2,
      contractCode: 'HD-OTHER',
    });
    await expect(
      service.create({ customerId: 1, contractId: 99, subtotal: 5_000_000 }, 1),
    ).rejects.toThrow(BadRequestException);
  });

  it('createFromAcceptance tách ngược VAT từ contractValue (không cộng chồng VAT 2 lần)', async () => {
    const mockPrisma = createMockPrisma();
    mockPrisma.acceptanceRecord.findUnique.mockResolvedValueOnce({
      id: 1,
      acceptanceCode: 'NT-2026-001',
      contractId: 1,
      result: 'PASSED',
      contract: {
        id: 1,
        customerId: 1,
        contractCode: 'HD-2026-001',
        contractValue: 55_000_000,
        customer: { id: 1, customerName: 'Hoàng Gia' },
        quotation: null,
      },
    });
    const service = new SalesInvoicesService(mockPrisma as any);

    const result = await service.createFromAcceptance(1, { taxRate: 10 }, 1);

    expect(result.subtotal).toBe(50_000_000);
    expect(result.taxAmount).toBe(5_000_000);
    expect(result.totalAmount).toBe(55_000_000);
    expect(result.outstandingAmount).toBe(55_000_000);
  });

  it('createFromAcceptance ưu tiên subtotal & taxAmount gốc từ báo giá liên kết khi không truyền taxRate', async () => {
    const mockPrisma = createMockPrisma();
    mockPrisma.acceptanceRecord.findUnique.mockResolvedValueOnce({
      id: 2,
      acceptanceCode: 'NT-2026-002',
      contractId: 2,
      result: 'PASSED',
      contract: {
        id: 2,
        customerId: 1,
        contractCode: 'HD-2026-002',
        contractValue: 54_000_000,
        customer: { id: 1, customerName: 'Hoàng Gia' },
        quotation: {
          subtotal: 55_000_000,
          discountAmount: 5_000_000,
          taxAmount: 4_000_000,
          totalAmount: 54_000_000,
        },
      },
    });
    const service = new SalesInvoicesService(mockPrisma as any);

    const result = await service.createFromAcceptance(2, {}, 1);

    expect(result.subtotal).toBe(50_000_000);
    expect(result.taxAmount).toBe(4_000_000);
    expect(result.totalAmount).toBe(54_000_000);
  });
});
