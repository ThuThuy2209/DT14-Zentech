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
  diffVnDays,
  formatVnDate,
  getTodayVnDate,
  getVnYearMonth,
  toVnDate,
} from '../../common/utils/date-vn.util.js';
import {
  AcceptanceResult,
  RecordStatus,
  SalesInvoiceStatus,
  SalesPaymentStatus,
} from '../../common/constants/status.constant.js';

@Injectable()
export class SalesInvoicesService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * TỰ SINH SỐ HÓA ĐƠN BÁN RA: HD-YYYYMM-XXXX
   */
  private async generateInvoiceNumber(companyId?: number): Promise<string> {
    const prefix = `HD-${getVnYearMonth()}-`;
    const existingCodes = await this.prisma.salesInvoice.findMany({
      where: {
        invoiceNumber: { startsWith: prefix },
        ...(companyId ? { companyId } : {}),
      },
      select: { invoiceNumber: true },
    });
    return buildNextMonthlyCode(
      'HD',
      existingCodes.map((inv) => inv.invoiceNumber),
    );
  }

  private resolveAndValidateInvoiceDates(
    invoiceDateInput?: Date | string,
    dueDateInput?: Date | string,
  ) {
    const invoiceDate = invoiceDateInput
      ? toVnDate(invoiceDateInput)
      : getTodayVnDate();
    const dueDate = dueDateInput
      ? toVnDate(dueDateInput)
      : addDaysToVnDate(invoiceDate, 30);

    if (diffVnDays(invoiceDate, dueDate) < 0) {
      throw new BadRequestException(
        `Hạn thanh toán (${formatVnDate(dueDate, 'vn')}) phải bằng hoặc sau ngày lập hóa đơn (${formatVnDate(invoiceDate, 'vn')})!`,
      );
    }

    return { invoiceDate, dueDate };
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
  async create(
    dto: CreateSalesInvoiceDto,
    userId?: number,
    companyId?: number,
  ) {
    // 0. Kiểm tra tính nhất quán tài chính (FR-68) trước khi xử lý tiếp
    const { subtotal, taxAmount, totalAmount } =
      this.resolveAndValidateAmounts(
        dto.subtotal,
        dto.taxAmount,
        dto.totalAmount,
      );
    const outstandingAmount = totalAmount;

    // 1. Kiểm tra khách hàng thuộc đúng doanh nghiệp
    const customer = companyId
      ? await this.prisma.customer.findFirst({
          where: { id: dto.customerId, companyId },
        })
      : await this.prisma.customer.findUnique({
          where: { id: dto.customerId },
        });
    if (!customer) {
      throw new NotFoundException(`Không tìm thấy khách hàng với ID #${dto.customerId}`);
    }
    if (customer.status === RecordStatus.INACTIVE) {
      throw new BadRequestException(
        `Khách hàng "${customer.customerName}" đang ngưng hoạt động (INACTIVE), không thể lập hóa đơn mới!`,
      );
    }

    // 2. Kiểm tra hợp đồng nếu có
    if (dto.contractId) {
      const contract = companyId
        ? await this.prisma.contract.findFirst({
            where: { id: dto.contractId, companyId },
          })
        : await this.prisma.contract.findUnique({
            where: { id: dto.contractId },
          });
      if (!contract) {
        throw new NotFoundException(`Không tìm thấy hợp đồng với ID #${dto.contractId}`);
      }
      if (contract.customerId !== undefined && contract.customerId !== dto.customerId) {
        throw new BadRequestException(
          `Hợp đồng #${dto.contractId} không thuộc về khách hàng #${dto.customerId}!`,
        );
      }
    }

    // 3. Kiểm tra nghiệm thu nếu có
    if (dto.acceptanceId) {
      const acceptance = (await (companyId
        ? this.prisma.acceptanceRecord.findFirst({
            where: { id: dto.acceptanceId, companyId },
            include: {
              contract: {
                select: { customerId: true },
              },
            },
          })
        : this.prisma.acceptanceRecord.findUnique({
            where: { id: dto.acceptanceId },
            include: {
              contract: {
                select: { customerId: true },
              },
            },
          }))) as {
        id: number;
        result: string;
        contractId?: number;
        contract?: { customerId?: number } | null;
      } | null;
      if (!acceptance) {
        throw new NotFoundException(`Không tìm thấy hồ sơ nghiệm thu với ID #${dto.acceptanceId}`);
      }
      if (acceptance.result !== AcceptanceResult.PASSED) {
        throw new BadRequestException('Chỉ hồ sơ nghiệm thu đạt (PASSED) mới có thể xuất hóa đơn bán ra');
      }
      if (
        dto.contractId &&
        acceptance.contractId !== undefined &&
        acceptance.contractId !== dto.contractId
      ) {
        throw new BadRequestException(
          `Hồ sơ nghiệm thu #${dto.acceptanceId} không thuộc về hợp đồng #${dto.contractId}!`,
        );
      }
      if (
        acceptance.contract?.customerId !== undefined &&
        acceptance.contract.customerId !== dto.customerId
      ) {
        throw new BadRequestException(
          `Hồ sơ nghiệm thu #${dto.acceptanceId} không thuộc về khách hàng #${dto.customerId}!`,
        );
      }
    }

    if (dto.documentId && companyId) {
      const doc = await this.prisma.document.findFirst({
        where: { id: dto.documentId, companyId },
      });
      if (!doc) {
        throw new NotFoundException(
          `Không tìm thấy tài liệu đính kèm với ID #${dto.documentId}`,
        );
      }
    }

    // 4. Sinh số hóa đơn theo từng doanh nghiệp
    const invoiceNumber =
      dto.invoiceNumber?.trim() || (await this.generateInvoiceNumber(companyId));

    const existingNumber = await this.prisma.salesInvoice.findFirst({
      where: {
        invoiceNumber,
        ...(companyId ? { companyId } : {}),
      },
    });
    if (existingNumber) {
      throw new ConflictException(`Số hóa đơn ${invoiceNumber} đã tồn tại trong hệ thống`);
    }

    // 5. Chuẩn bị & kiểm tra ngày lập + hạn thanh toán
    const { invoiceDate, dueDate } = this.resolveAndValidateInvoiceDates(
      dto.invoiceDate,
      dto.dueDate,
    );

    // 6. Lưu vào DB
    const invoice = await this.prisma.salesInvoice.create({
      data: {
        companyId: companyId ?? null,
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
        companyId: companyId ?? null,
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
    companyId?: number,
  ) {
    const acceptance = companyId
      ? await this.prisma.acceptanceRecord.findFirst({
          where: { id: acceptanceId, companyId },
          include: {
            contract: {
              include: {
                customer: true,
                quotation: true,
              },
            },
          },
        })
      : await this.prisma.acceptanceRecord.findUnique({
          where: { id: acceptanceId },
          include: {
            contract: {
              include: {
                customer: true,
                quotation: true,
              },
            },
          },
        });

    if (!acceptance) {
      throw new NotFoundException(`Không tìm thấy hồ sơ nghiệm thu với ID #${acceptanceId}`);
    }

    const resolvedCompanyId = companyId ?? acceptance.companyId ?? undefined;

    if (acceptance.result !== AcceptanceResult.PASSED) {
      throw new BadRequestException(
        `Hồ sơ nghiệm thu ${acceptance.acceptanceCode} có kết quả là ${acceptance.result}. Chỉ hồ sơ ĐẠT (PASSED) mới được xuất hóa đơn.`,
      );
    }

    // Giá trị hợp đồng (contractValue) là tổng giá trị trọn gói ĐÃ bao gồm VAT
    // -> tách ngược subtotal & taxAmount (ưu tiên số gốc từ báo giá liên kết khi không truyền taxRate)
    const contractTotal =
      Math.round(Number(acceptance.contract.contractValue || 0) * 100) / 100;
    const linkedQuote = acceptance.contract.quotation;
    const matchesLinkedQuote =
      linkedQuote &&
      Math.abs(Number(linkedQuote.totalAmount || 0) - contractTotal) < 1;

    let subtotal: number;
    let taxAmount: number;
    let totalAmount = contractTotal;

    if (dto.taxRate === undefined && matchesLinkedQuote && linkedQuote) {
      subtotal =
        Math.round(
          (Number(linkedQuote.subtotal || 0) -
            Number(linkedQuote.discountAmount || 0)) *
            100,
        ) / 100;
      taxAmount = Math.round(Number(linkedQuote.taxAmount || 0) * 100) / 100;
      totalAmount = Math.round((subtotal + taxAmount) * 100) / 100;
    } else {
      const taxRate = dto.taxRate ?? 10;
      subtotal = Math.round((contractTotal / (1 + taxRate / 100)) * 100) / 100;
      taxAmount = Math.round((contractTotal - subtotal) * 100) / 100;
    }
    const outstandingAmount = totalAmount;

    const invoiceNumber = await this.generateInvoiceNumber(resolvedCompanyId);
    const { invoiceDate, dueDate } = this.resolveAndValidateInvoiceDates(
      getTodayVnDate(),
      dto.dueDate,
    );

    const invoice = await this.prisma.salesInvoice.create({
      data: {
        companyId: resolvedCompanyId ?? null,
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
        companyId: resolvedCompanyId ?? null,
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
  async findAll(query: FilterSalesInvoiceDto, companyId?: number) {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 10;
    const skip = (page - 1) * limit;

    const where: any = companyId ? { companyId } : {};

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
  async findOne(id: number, companyId?: number) {
    const includeRelations = {
      customer: true,
      contract: true,
      acceptanceRecord: true,
      document: true,
      payments: {
        orderBy: { paymentDate: 'desc' as const },
      },
    };

    const invoice = companyId
      ? await this.prisma.salesInvoice.findFirst({
          where: { id, companyId },
          include: includeRelations,
        })
      : await this.prisma.salesInvoice.findUnique({
          where: { id },
          include: includeRelations,
        });

    if (!invoice) {
      throw new NotFoundException(`Không tìm thấy hóa đơn bán ra với ID #${id}`);
    }

    return invoice;
  }

  /**
   * CẬP NHẬT THÔNG TIN HÓA ĐƠN BÁN RA (KHI CÒN LÀ DRAFT)
   */
  async update(
    id: number,
    dto: UpdateSalesInvoiceDto,
    userId?: number,
    companyId?: number,
  ) {
    const invoice = await this.findOne(id, companyId);
    const resolvedCompanyId = companyId ?? invoice.companyId ?? undefined;

    if (dto.documentId && resolvedCompanyId) {
      const doc = await this.prisma.document.findFirst({
        where: { id: dto.documentId, companyId: resolvedCompanyId },
      });
      if (!doc) {
        throw new NotFoundException(
          `Không tìm thấy tài liệu đính kèm với ID #${dto.documentId}`,
        );
      }
    }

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

    const hasDateChange =
      dto.invoiceDate !== undefined || dto.dueDate !== undefined;
    const resolvedDates = hasDateChange
      ? this.resolveAndValidateInvoiceDates(
          dto.invoiceDate ?? invoice.invoiceDate ?? getTodayVnDate(),
          dto.dueDate ?? invoice.dueDate ?? undefined,
        )
      : null;

    const updated = await this.prisma.salesInvoice.update({
      where: { id },
      data: {
        invoiceDate: dto.invoiceDate ? resolvedDates?.invoiceDate : undefined,
        dueDate: dto.dueDate ? resolvedDates?.dueDate : undefined,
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
        companyId: resolvedCompanyId ?? null,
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
  async issue(id: number, userId?: number, companyId?: number) {
    const invoice = await this.findOne(id, companyId);
    const resolvedCompanyId = companyId ?? invoice.companyId ?? undefined;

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
        companyId: resolvedCompanyId ?? null,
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
  async cancel(id: number, reason?: string, userId?: number, companyId?: number) {
    const invoice = await this.findOne(id, companyId);
    const resolvedCompanyId = companyId ?? invoice.companyId ?? undefined;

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
        companyId: resolvedCompanyId ?? null,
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
