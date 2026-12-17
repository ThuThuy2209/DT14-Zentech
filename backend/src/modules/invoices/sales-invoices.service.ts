import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateSalesInvoiceDto } from './dto/create-sales-invoice.dto.js';
import { UpdateSalesInvoiceDto } from './dto/update-sales-invoice.dto.js';
import { FilterSalesInvoiceDto } from './dto/filter-sales-invoice.dto.js';
import { CreateFromAcceptanceDto } from './dto/create-from-acceptance.dto.js';
import {
  addDaysToVnDate,
  buildNextMonthlyCode,
  getTodayVnDate,
  getVnYearMonth,
  toVnDate,
} from '../../common/utils/date-vn.util.js';
import {
  AcceptanceResult,
  SalesInvoiceStatus,
  SalesPaymentStatus,
} from '../../common/constants/status.constant.js';

@Injectable()
export class SalesInvoicesService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * TỰ SINH SỐ HÓA ĐƠN BÁN RA: HD-YYYYMM-XXXX
   */
  private async generateInvoiceNumber(): Promise<string> {
    const prefix = `HD-${getVnYearMonth()}-`;
    const existingCodes = await this.prisma.salesInvoice.findMany({
      where: { invoiceNumber: { startsWith: prefix } },
      select: { invoiceNumber: true },
    });
    return buildNextMonthlyCode(
      'HD',
      existingCodes.map((inv) => inv.invoiceNumber),
    );
  }

  /**
   * Kiểm tra tính nhất quán tài chính (subtotal + taxAmount === totalAmount)
   */
  private resolveAndValidateAmounts(
    rawSubtotal: number,
    rawTaxAmount?: number,
    rawTotalAmount?: number,
  ) {
    const subtotal = Math.round(Number(rawSubtotal) * 100) / 100;
    const taxAmount =
      rawTaxAmount !== undefined
        ? Math.round(Number(rawTaxAmount) * 100) / 100
        : Math.round(subtotal * 0.1 * 100) / 100;

    if (!Number.isFinite(subtotal) || subtotal < 0) {
      throw new BadRequestException(
        'Tiền trước thuế (subtotal) không hợp lệ (không được âm)',
      );
    }
    if (!Number.isFinite(taxAmount) || taxAmount < 0) {
      throw new BadRequestException(
        'Tiền thuế GTGT (taxAmount) không hợp lệ (không được âm)',
      );
    }

    const expectedTotal = Math.round((subtotal + taxAmount) * 100) / 100;

    if (rawTotalAmount !== undefined) {
      const providedTotal = Math.round(Number(rawTotalAmount) * 100) / 100;
      if (!Number.isFinite(providedTotal) || providedTotal < 0) {
        throw new BadRequestException(
          'Tổng tiền thanh toán (totalAmount) không hợp lệ (không được âm)',
        );
      }
      if (Math.abs(providedTotal - expectedTotal) > 0.01) {
        throw new BadRequestException(
          `Tổng tiền thanh toán (${providedTotal.toLocaleString('vi-VN')} VNĐ) không khớp với tổng tiền trước thuế và thuế GTGT (${subtotal.toLocaleString('vi-VN')} + ${taxAmount.toLocaleString('vi-VN')} = ${expectedTotal.toLocaleString('vi-VN')} VNĐ)!`,
        );
      }
    }

    return {
      subtotal,
      taxAmount,
      totalAmount: expectedTotal,
    };
  }

  /**
   * LẬP HÓA ĐƠN BÁN RA MỚI (FR-65)
   */
  async create(dto: CreateSalesInvoiceDto, userId?: number) {
    // 0. Kiểm tra tính nhất quán tài chính (FR-68) trước khi xử lý tiếp
    const { subtotal, taxAmount, totalAmount } =
      this.resolveAndValidateAmounts(
        dto.subtotal,
        dto.taxAmount,
        dto.totalAmount,
      );
    const outstandingAmount = totalAmount;

    // 1. Kiểm tra khách hàng
    const customer = await this.prisma.customer.findUnique({
      where: { id: dto.customerId },
    });
    if (!customer) {
      throw new NotFoundException(`Không tìm thấy khách hàng với ID #${dto.customerId}`);
    }

    // 2. Kiểm tra hợp đồng nếu có
    if (dto.contractId) {
      const contract = await this.prisma.contract.findUnique({
        where: { id: dto.contractId },
      });
      if (!contract) {
        throw new NotFoundException(`Không tìm thấy hợp đồng với ID #${dto.contractId}`);
      }
    }

    // 3. Kiểm tra nghiệm thu nếu có
    if (dto.acceptanceId) {
      const acceptance = await this.prisma.acceptanceRecord.findUnique({
        where: { id: dto.acceptanceId },
      });
      if (!acceptance) {
        throw new NotFoundException(`Không tìm thấy hồ sơ nghiệm thu với ID #${dto.acceptanceId}`);
      }
      if (acceptance.result !== AcceptanceResult.PASSED) {
        throw new BadRequestException('Chỉ hồ sơ nghiệm thu đạt (PASSED) mới có thể xuất hóa đơn bán ra');
      }
    }

    // 4. Sinh số hóa đơn
    const invoiceNumber = dto.invoiceNumber?.trim() || (await this.generateInvoiceNumber());

    const existingNumber = await this.prisma.salesInvoice.findUnique({
      where: { invoiceNumber },
    });
    if (existingNumber) {
      throw new ConflictException(`Số hóa đơn ${invoiceNumber} đã tồn tại trong hệ thống`);
    }

    // 5. Chuẩn bị ngày lập & hạn thanh toán
    const invoiceDate = dto.invoiceDate
      ? toVnDate(dto.invoiceDate)
      : getTodayVnDate();
    const dueDate = dto.dueDate
      ? toVnDate(dto.dueDate)
      : addDaysToVnDate(invoiceDate, 30); // mặc định 30 ngày

    // 6. Lưu vào DB
    const invoice = await this.prisma.salesInvoice.create({
      data: {
        invoiceNumber,
        customerId: dto.customerId,
        contractId: dto.contractId || null,
        acceptanceId: dto.acceptanceId || null,
        invoiceDate,
        dueDate,
        subtotal,
        taxAmount,
        totalAmount,
        outstandingAmount,
        paidAmount: 0,
        invoiceStatus: SalesInvoiceStatus.DRAFT,
        paymentStatus: SalesPaymentStatus.UNPAID,
        documentId: dto.documentId || null,
      },
      include: {
        customer: true,
        contract: {
          select: {
            id: true,
            contractCode: true,
            contractName: true,
          },
        },
        acceptanceRecord: {
          select: {
            id: true,
            acceptanceCode: true,
            result: true,
          },
        },
      },
    });

    // 7. Ghi nhật ký
    await this.prisma.activityLog.create({
      data: {
        userId: userId || null,
        action: 'CREATE_SALES_INVOICE',
        entityType: 'SALES_INVOICE',
        entityId: invoice.id,
        description: `Lập hóa đơn bán ra ${invoice.invoiceNumber} cho khách hàng ${customer.customerName} - Giá trị: ${Number(invoice.totalAmount).toLocaleString('vi-VN')} VND`,
      },
    });

    return invoice;
  }

  /**
   * XUẤT HÓA ĐƠN TỰ ĐỘNG TỪ BIÊN BẢN NGHIỆM THU ĐẠT (FR-66, FR-67)
   */
  async createFromAcceptance(
    acceptanceId: number,
    dto: CreateFromAcceptanceDto,
    userId?: number,
  ) {
    const acceptance = await this.prisma.acceptanceRecord.findUnique({
      where: { id: acceptanceId },
      include: {
        contract: {
          include: {
            customer: true,
          },
        },
      },
    });

    if (!acceptance) {
      throw new NotFoundException(`Không tìm thấy hồ sơ nghiệm thu với ID #${acceptanceId}`);
    }

    if (acceptance.result !== AcceptanceResult.PASSED) {
      throw new BadRequestException(
        `Hồ sơ nghiệm thu ${acceptance.acceptanceCode} có kết quả là ${acceptance.result}. Chỉ hồ sơ ĐẠT (PASSED) mới được xuất hóa đơn.`,
      );
    }

    // Giá trị hợp đồng làm tiền trước thuế
    const subtotal = Number(acceptance.contract.contractValue || 0);
    const taxRate = dto.taxRate ?? 10;
    const taxAmount = Math.round(subtotal * (taxRate / 100));
    const totalAmount = subtotal + taxAmount;
    const outstandingAmount = totalAmount;

    const invoiceNumber = await this.generateInvoiceNumber();
    const invoiceDate = getTodayVnDate();
    const dueDate = dto.dueDate
      ? toVnDate(dto.dueDate)
      : addDaysToVnDate(invoiceDate, 30);

    const invoice = await this.prisma.salesInvoice.create({
      data: {
        invoiceNumber,
        customerId: acceptance.contract.customerId,
        contractId: acceptance.contractId,
        acceptanceId,
        invoiceDate,
        dueDate,
        subtotal,
        taxAmount,
        totalAmount,
        outstandingAmount,
        paidAmount: 0,
        invoiceStatus: SalesInvoiceStatus.DRAFT,
        paymentStatus: SalesPaymentStatus.UNPAID,
      },
      include: {
        customer: true,
        contract: {
          select: {
            id: true,
            contractCode: true,
            contractName: true,
          },
        },
        acceptanceRecord: {
          select: {
            id: true,
            acceptanceCode: true,
            result: true,
          },
        },
      },
    });

    await this.prisma.activityLog.create({
      data: {
        userId: userId || null,
        action: 'CREATE_SALES_INVOICE_FROM_ACCEPTANCE',
        entityType: 'SALES_INVOICE',
        entityId: invoice.id,
        description: `Xuất hóa đơn ${invoice.invoiceNumber} từ hồ sơ nghiệm thu ${acceptance.acceptanceCode} - Tổng tiền: ${Number(invoice.totalAmount).toLocaleString('vi-VN')} VND`,
      },
    });

    return invoice;
  }

  /**
   * TRA CỨU & DANH SÁCH HÓA ĐƠN BÁN RA (FR-70)
   */
  async findAll(query: FilterSalesInvoiceDto) {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 10;
    const skip = (page - 1) * limit;

    const where: any = {};

    if (query.customerId) {
      where.customerId = Number(query.customerId);
    }
    if (query.contractId) {
      where.contractId = Number(query.contractId);
    }
    if (query.acceptanceId) {
      where.acceptanceId = Number(query.acceptanceId);
    }
    if (query.invoiceStatus) {
      where.invoiceStatus = query.invoiceStatus;
    }
    if (query.paymentStatus) {
      where.paymentStatus = query.paymentStatus;
    }

    if (query.search) {
      const kw = query.search.trim();
      where.OR = [
        { invoiceNumber: { contains: kw, mode: 'insensitive' } },
        { customer: { customerName: { contains: kw, mode: 'insensitive' } } },
        { customer: { contactPerson: { contains: kw, mode: 'insensitive' } } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.salesInvoice.findMany({
        where,
        skip,
        take: limit,
        orderBy: { id: 'desc' },
        include: {
          customer: {
            select: {
              id: true,
              customerName: true,
              contactPerson: true,
              taxCode: true,
              email: true,
              phone: true,
            },
          },
          contract: {
            select: {
              id: true,
              contractCode: true,
              contractName: true,
            },
          },
          acceptanceRecord: {
            select: {
              id: true,
              acceptanceCode: true,
              result: true,
            },
          },
          payments: {
            select: {
              id: true,
              amount: true,
              paymentDate: true,
              paymentMethod: true,
              paymentStatus: true,
            },
          },
        },
      }),
      this.prisma.salesInvoice.count({ where }),
    ]);

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * XEM CHI TIẾT 1 HÓA ĐƠN BÁN RA (FR-70, FR-71)
   */
  async findOne(id: number) {
    const invoice = await this.prisma.salesInvoice.findUnique({
      where: { id },
      include: {
        customer: true,
        contract: true,
        acceptanceRecord: true,
        document: true,
        payments: {
          orderBy: { paymentDate: 'desc' },
        },
      },
    });

    if (!invoice) {
      throw new NotFoundException(`Không tìm thấy hóa đơn bán ra với ID #${id}`);
    }

    return invoice;
  }

  /**
   * CẬP NHẬT THÔNG TIN HÓA ĐƠN BÁN RA (KHI CÒN LÀ DRAFT)
   */
  async update(id: number, dto: UpdateSalesInvoiceDto, userId?: number) {
    const invoice = await this.findOne(id);

    if (invoice.invoiceStatus !== SalesInvoiceStatus.DRAFT) {
      throw new BadRequestException('Chỉ có thể chỉnh sửa hóa đơn khi còn ở trạng thái Nháp (DRAFT)');
    }

    const baseSubtotal =
      dto.subtotal !== undefined
        ? Number(dto.subtotal)
        : Number(invoice.subtotal);
    const baseTaxAmount =
      dto.taxAmount !== undefined
        ? Number(dto.taxAmount)
        : dto.subtotal !== undefined
          ? Math.round(baseSubtotal * 0.1)
          : Number(invoice.taxAmount);

    const {
      subtotal: numSubtotal,
      taxAmount: numTaxAmount,
      totalAmount: numTotal,
    } = this.resolveAndValidateAmounts(
      baseSubtotal,
      baseTaxAmount,
      dto.totalAmount,
    );

    const paidAmount = Number(invoice.paidAmount);
    if (numTotal < paidAmount) {
      throw new BadRequestException(
        'Tổng tiền hóa đơn không được nhỏ hơn số tiền đã thanh toán',
      );
    }

    const updated = await this.prisma.salesInvoice.update({
      where: { id },
      data: {
        invoiceDate: dto.invoiceDate ? toVnDate(dto.invoiceDate) : undefined,
        dueDate: dto.dueDate ? toVnDate(dto.dueDate) : undefined,
        subtotal: numSubtotal,
        taxAmount: numTaxAmount,
        totalAmount: numTotal,
        outstandingAmount: numTotal - paidAmount,
        documentId: dto.documentId !== undefined ? dto.documentId : undefined,
      },
      include: {
        customer: true,
      },
    });

    await this.prisma.activityLog.create({
      data: {
        userId: userId || null,
        action: 'UPDATE_SALES_INVOICE',
        entityType: 'SALES_INVOICE',
        entityId: id,
        description: `Cập nhật hóa đơn bán ra ${invoice.invoiceNumber}`,
      },
    });

    return updated;
  }

  /**
   * PHÁT HÀNH HÓA ĐƠN (DRAFT -> ISSUED) (FR-69)
   */
  async issue(id: number, userId?: number) {
    const invoice = await this.findOne(id);

    if (invoice.invoiceStatus === SalesInvoiceStatus.ISSUED) {
      throw new BadRequestException('Hóa đơn này đã được phát hành trước đó');
    }
    if (invoice.invoiceStatus === SalesInvoiceStatus.CANCELLED) {
      throw new BadRequestException('Không thể phát hành hóa đơn đã bị hủy');
    }
    if (invoice.invoiceStatus !== SalesInvoiceStatus.DRAFT) {
      throw new BadRequestException(
        `Hóa đơn đang ở trạng thái ${invoice.invoiceStatus}, không thể phát hành lại`,
      );
    }

    const updated = await this.prisma.salesInvoice.update({
      where: { id },
      data: {
        invoiceStatus: SalesInvoiceStatus.ISSUED,
        issueDate: getTodayVnDate(),
      },
      include: {
        customer: true,
      },
    });

    await this.prisma.activityLog.create({
      data: {
        userId: userId || null,
        action: 'ISSUE_SALES_INVOICE',
        entityType: 'SALES_INVOICE',
        entityId: id,
        description: `Phát hành chính thức hóa đơn bán ra ${invoice.invoiceNumber}`,
      },
    });

    return updated;
  }

  /**
   * HỦY HÓA ĐƠN BÁN RA (FR-69)
   */
  async cancel(id: number, reason?: string, userId?: number) {
    const invoice = await this.findOne(id);

    if (Number(invoice.paidAmount) > 0) {
      throw new BadRequestException('Không thể hủy hóa đơn đã có khoản thanh toán');
    }
    if (invoice.invoiceStatus === SalesInvoiceStatus.CANCELLED) {
      throw new BadRequestException('Hóa đơn này đã bị hủy trước đó');
    }

    const updated = await this.prisma.salesInvoice.update({
      where: { id },
      data: {
        invoiceStatus: SalesInvoiceStatus.CANCELLED,
      },
      include: {
        customer: true,
      },
    });

    await this.prisma.activityLog.create({
      data: {
        userId: userId || null,
        action: 'CANCEL_SALES_INVOICE',
        entityType: 'SALES_INVOICE',
        entityId: id,
        description: `Hủy hóa đơn bán ra ${invoice.invoiceNumber}${reason ? ` (Lý do: ${reason})` : ''}`,
      },
    });

    return updated;
  }
}
