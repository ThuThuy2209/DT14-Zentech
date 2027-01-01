import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateQuoteDto } from './dto/create-quote.dto.js';
import { UpdateQuoteDto } from './dto/update-quote.dto.js';
import { FilterQuoteDto } from './dto/filter-quote.dto.js';
import { UpdateQuoteStatusDto } from './dto/update-quote-status.dto.js';
import {
  buildNextMonthlyCode,
  diffVnDays,
  formatVnDate,
  getTodayVnDate,
  getVnYearMonth,
  toVnDate,
} from '../../common/utils/date-vn.util.js';
import {
  buildDefaultContractSigners,
  getPrimaryCompanyInfo,
} from '../../common/utils/company-info.util.js';
import { formatQuoteStatus } from '../../common/utils/activity-log-format.util.js';
import {
  fillContractPaymentTermDates,
  formatPaymentTermsSummary,
  normalizeAndValidatePaymentOptions,
  normalizeAndValidatePaymentTerms,
  resolveSelectedPaymentTermsFromQuote,
  type NormalizedPaymentOption,
  type NormalizedPaymentTerm,
} from '../../common/utils/payment-terms.util.js';
import type { ConvertQuoteToContractDto } from './dto/convert-quote-to-contract.dto.js';
import {
  ContractStatus,
  EmailSendStatus,
  QuoteStatus,
  RecordStatus,
} from '../../common/constants/status.constant.js';
import { SmtpMailerService } from '../mailer/smtp-mailer.service.js';
import {
  EmailAccountNotConnectedException,
  OutboundSmtpResolverService,
} from '../mailer/outbound-smtp.resolver.service.js';
import type { QuoteEmailInput } from './quote-email.util.js';
import {
  buildQuotePlainText,
  renderQuoteEmailHtml,
} from './quote-email.util.js';

@Injectable()
export class QuotesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly smtpMailerService: SmtpMailerService,
    private readonly outboundSmtpResolver: OutboundSmtpResolverService,
  ) {}

  /**
   * FR-29: LẤY DANH MỤC DỊCH VỤ MẪU ĐỂ CHỌN KHI LẬP BÁO GIÁ
   */
  async getServices(companyId?: number) {
    return this.prisma.service.findMany({
      where: {
        status: RecordStatus.ACTIVE,
        ...(companyId ? { companyId } : {}),
      },
      orderBy: { id: 'asc' },
    });
  }

  private async ensureServicesBelongToCompany(
    items: CreateQuoteDto['items'],
    companyId?: number,
  ) {
    if (!companyId) return;
    const serviceIds = [
      ...new Set(
        items.map((item) => item.serviceId).filter(Boolean) as number[],
      ),
    ];
    if (serviceIds.length === 0) return;

    const services = await this.prisma.service.findMany({
      where: {
        id: { in: serviceIds },
        companyId,
      },
      select: { id: true },
    });
    if (services.length !== serviceIds.length) {
      throw new NotFoundException(
        'Một hoặc nhiều dịch vụ không tồn tại hoặc không thuộc doanh nghiệp hiện tại!',
      );
    }
  }

  /**
   * FR-31 & BR-07: Kiểm tra hợp lệ và tính toán tài chính cho danh sách hạng mục báo giá
   */
  private calculateQuoteFinancials(items: CreateQuoteDto['items']) {
    let subtotal = 0;
    let totalDiscount = 0;
    let totalTax = 0;

    const itemsData = items.map((item, index) => {
      const quantity = Number(item.quantity);
      const unitPrice = Number(item.unitPrice);
      const discountAmount = Number(item.discountAmount ?? 0);
      const taxRate = Number(item.taxRate ?? 10);

      const lineSubtotal = quantity * unitPrice;

      if (discountAmount < 0) {
        throw new BadRequestException(
          `Chiết khấu của hạng mục #${index + 1} không được âm!`,
        );
      }

      if (discountAmount > lineSubtotal) {
        throw new BadRequestException(
          `Chiết khấu của hạng mục #${index + 1} (${discountAmount.toLocaleString('vi-VN')} đ) không được lớn hơn thành tiền (${lineSubtotal.toLocaleString('vi-VN')} đ)!`,
        );
      }

      const lineAfterDiscount = lineSubtotal - discountAmount;
      const lineTax = (lineAfterDiscount * taxRate) / 100;
      const lineTotal = lineAfterDiscount + lineTax;

      subtotal += lineSubtotal;
      totalDiscount += discountAmount;
      totalTax += lineTax;

      return {
        serviceId: item.serviceId || null,
        description: item.description.trim(),
        quantity,
        unitPrice,
        discountAmount,
        taxRate,
        lineTotal: Math.round(lineTotal * 100) / 100,
      };
    });

    if (totalDiscount > subtotal) {
      throw new BadRequestException(
        `Tổng chiết khấu (${totalDiscount.toLocaleString('vi-VN')} đ) không được lớn hơn tổng thành tiền (${subtotal.toLocaleString('vi-VN')} đ)!`,
      );
    }

    const totalAmount = subtotal - totalDiscount + totalTax;
    if (totalAmount < 0) {
      throw new BadRequestException(
        'Tổng giá trị báo giá sau chiết khấu không hợp lệ (không được âm)!',
      );
    }

    return {
      itemsData,
      subtotal: Math.round(subtotal * 100) / 100,
      totalDiscount: Math.round(totalDiscount * 100) / 100,
      totalTax: Math.round(totalTax * 100) / 100,
      totalAmount: Math.round(totalAmount * 100) / 100,
    };
  }

  /**
   * Kiểm tra ngày hết hạn báo giá phải bằng hoặc sau ngày tạo báo giá
   */
  private resolveAndValidateQuoteDates(
    createdDateInput?: Date | string,
    validUntilInput?: Date | string | null,
  ) {
    const createdDate = createdDateInput
      ? toVnDate(createdDateInput)
      : getTodayVnDate();
    const validUntil = validUntilInput ? toVnDate(validUntilInput) : null;

    if (validUntil && diffVnDays(createdDate, validUntil) < 0) {
      throw new BadRequestException(
        `Ngày hết hạn báo giá (${formatVnDate(validUntil, 'vn')}) phải bằng hoặc sau ngày tạo báo giá (${formatVnDate(createdDate, 'vn')})!`,
      );
    }

    return { createdDate, validUntil };
  }

  /**
   * FR-28, FR-30, FR-31 & BR-06, BR-07: TẠO MỚI BÁO GIÁ KÈM CHI TIẾT VÀ TÍNH TỔNG TIỀN
   */
  async create(
    createQuoteDto: CreateQuoteDto,
    userId?: number,
    companyId?: number,
  ) {
    // 0. Kiểm tra tính hợp lệ ngày tạo & ngày hết hạn, và chiết khấu
    const { createdDate, validUntil } = this.resolveAndValidateQuoteDates(
      createQuoteDto.createdDate,
      createQuoteDto.validUntil,
    );
    const { itemsData, subtotal, totalDiscount, totalTax, totalAmount } =
      this.calculateQuoteFinancials(createQuoteDto.items);
    const paymentTerms = normalizeAndValidatePaymentTerms(
      createQuoteDto.paymentTerms,
      totalAmount,
    );
    const paymentOptions = normalizeAndValidatePaymentOptions(
      createQuoteDto.paymentOptions,
      totalAmount,
    );

    // a. Kiểm tra khách hàng & dịch vụ thuộc đúng doanh nghiệp đang đăng nhập
    const customer = companyId
      ? await this.prisma.customer.findFirst({
          where: { id: createQuoteDto.customerId, companyId },
        })
      : await this.prisma.customer.findUnique({
          where: { id: createQuoteDto.customerId },
        });

    if (!customer) {
      throw new NotFoundException(
        `Không tìm thấy khách hàng với ID #${createQuoteDto.customerId}`,
      );
    }
    if (customer.status === RecordStatus.INACTIVE) {
      throw new BadRequestException(
        `Khách hàng "${customer.customerName}" đang ngưng hoạt động (INACTIVE), không thể lập báo giá mới!`,
      );
    }

    await this.ensureServicesBelongToCompany(createQuoteDto.items, companyId);

    // b. Tự động sinh mã báo giá nếu chưa nhập (dạng: BG-YYYYMM-XXXX) theo từng doanh nghiệp
    let quotationCode = createQuoteDto.quotationCode?.trim();
    if (!quotationCode) {
      const prefix = `BG-${getVnYearMonth()}-`;
      const existingCodes = await this.prisma.quotation.findMany({
        where: {
          quotationCode: { startsWith: prefix },
          ...(companyId ? { companyId } : {}),
        },
        select: { quotationCode: true },
      });
      quotationCode = buildNextMonthlyCode(
        'BG',
        existingCodes.map((q) => q.quotationCode),
      );
    } else {
      const existing = await this.prisma.quotation.findFirst({
        where: {
          quotationCode,
          ...(companyId ? { companyId } : {}),
        },
      });
      if (existing) {
        throw new ConflictException(
          `Mã báo giá "${quotationCode}" đã tồn tại trên hệ thống!`,
        );
      }
    }

    // c. Lưu Database trong Transaction và ghi FR-37: Lịch sử hoạt động
    return this.prisma.$transaction(async (tx) => {
      const quote = await tx.quotation.create({
        data: {
          companyId: companyId ?? null,
          quotationCode,
          customerId: createQuoteDto.customerId,
          createdDate,
          validUntil,
          subtotal,
          discountAmount: totalDiscount,
          taxAmount: totalTax,
          totalAmount,
          status: createQuoteDto.status ?? QuoteStatus.DRAFT,
          note: createQuoteDto.note?.trim() || null,
          ...(paymentTerms !== undefined
            ? { paymentTerms: paymentTerms as unknown as any }
            : {}),
          ...(paymentOptions !== undefined
            ? { paymentOptions: paymentOptions as unknown as any }
            : {}),
          items: {
            create: itemsData,
          },
        },
        include: {
          customer: {
            select: {
              id: true,
              customerName: true,
              taxCode: true,
              phone: true,
              email: true,
            },
          },
          items: {
            include: {
              service: true,
            },
          },
        },
      });

      // FR-37: Ghi nhật ký tạo báo giá
      await tx.activityLog.create({
        data: {
          companyId: companyId ?? null,
          userId: userId || null,
          action: 'CREATE_QUOTATION',
          entityType: 'QUOTATION',
          entityId: quote.id,
          description: `Tạo mới báo giá ${quote.quotationCode} cho khách hàng ${customer.customerName} với tổng tiền ${Number(quote.totalAmount).toLocaleString('vi-VN')} đ`,
        },
      });

      return quote;
    });
  }

  /**
   * LẤY DANH SÁCH BÁO GIÁ CÓ PHÂN TRANG & TÌM KIẾM
   */
  async findAll(query: FilterQuoteDto, companyId?: number) {
    const page = query.page && query.page > 0 ? Number(query.page) : 1;
    const limit = query.limit && query.limit > 0 ? Number(query.limit) : 10;
    const skip = (page - 1) * limit;

    const where: any = companyId ? { companyId } : {};

    if (query.customerId) {
      where.customerId = Number(query.customerId);
    }

    if (query.status) {
      where.status = query.status;
    }

    if (query.search && query.search.trim()) {
      const keyword = query.search.trim();
      where.OR = [
        { quotationCode: { contains: keyword, mode: 'insensitive' } },
        {
          customer: {
            customerName: { contains: keyword, mode: 'insensitive' },
          },
        },
        { note: { contains: keyword, mode: 'insensitive' } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.quotation.findMany({
        where,
        skip,
        take: limit,
        orderBy: { id: 'desc' },
        include: {
          customer: {
            select: {
              id: true,
              customerName: true,
              phone: true,
              email: true,
            },
          },
          contract: {
            select: {
              id: true,
              contractCode: true,
              status: true,
            },
          },
          _count: {
            select: { items: true },
          },
        },
      }),
      this.prisma.quotation.count({ where }),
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
   * FR-33: XEM CHI TIẾT 1 BÁO GIÁ KÈM TOÀN BỘ HẠNG MỤC
   */
  async findOne(id: number, companyId?: number) {
    const quote = companyId
      ? await this.prisma.quotation.findFirst({
          where: { id, companyId },
          include: {
            customer: true,
            items: {
              include: {
                service: true,
              },
              orderBy: { id: 'asc' },
            },
            contract: {
              select: {
                id: true,
                contractCode: true,
                contractName: true,
                status: true,
              },
            },
          },
        })
      : await this.prisma.quotation.findUnique({
          where: { id },
          include: {
            customer: true,
            items: {
              include: {
                service: true,
              },
              orderBy: { id: 'asc' },
            },
            contract: {
              select: {
                id: true,
                contractCode: true,
                contractName: true,
                status: true,
              },
            },
          },
        });

    if (!quote) {
      throw new NotFoundException(`Không tìm thấy báo giá với ID #${id}`);
    }

    return quote;
  }

  /**
   * FR-32: CẬP NHẬT THÔNG TIN BÁO GIÁ (KHI CHƯA Ở TRẠNG THÁI KHÓA)
   */
  async update(
    id: number,
    updateQuoteDto: UpdateQuoteDto,
    userId?: number,
    companyId?: number,
  ) {
    const quote = await this.findOne(id, companyId);
    const resolvedCompanyId = companyId ?? quote.companyId ?? undefined;

    // Không cho chỉnh sửa khi báo giá đã duyệt và đã tạo Hợp đồng
    if (quote.status === QuoteStatus.ACCEPTED && quote.contract) {
      throw new BadRequestException(
        `Báo giá đã được phê duyệt và tạo Hợp đồng (${quote.contract.contractCode}), không thể chỉnh sửa!`,
      );
    }

    if (
      updateQuoteDto.customerId &&
      updateQuoteDto.customerId !== quote.customerId
    ) {
      const customer = resolvedCompanyId
        ? await this.prisma.customer.findFirst({
            where: {
              id: updateQuoteDto.customerId,
              companyId: resolvedCompanyId,
            },
          })
        : await this.prisma.customer.findUnique({
            where: { id: updateQuoteDto.customerId },
          });
      if (!customer) {
        throw new NotFoundException(
          `Không tìm thấy khách hàng với ID #${updateQuoteDto.customerId}`,
        );
      }
      if (customer.status === RecordStatus.INACTIVE) {
        throw new BadRequestException(
          `Khách hàng "${customer.customerName}" đang ngưng hoạt động (INACTIVE), không thể chuyển báo giá cho khách hàng này!`,
        );
      }
    }

    if (updateQuoteDto.items && updateQuoteDto.items.length > 0) {
      await this.ensureServicesBelongToCompany(
        updateQuoteDto.items,
        resolvedCompanyId,
      );
    }

    // Kiểm tra ngày tạo & ngày hết hạn hợp lệ khi cập nhật
    const hasDateChange =
      updateQuoteDto.createdDate !== undefined ||
      updateQuoteDto.validUntil !== undefined;
    const validatedDates = hasDateChange
      ? this.resolveAndValidateQuoteDates(
          updateQuoteDto.createdDate ?? quote.createdDate,
          updateQuoteDto.validUntil !== undefined
            ? updateQuoteDto.validUntil || null
            : quote.validUntil,
        )
      : null;

    // Nếu cập nhật danh sách items thì kiểm tra chiết khấu và tính lại toàn bộ tài chính
    if (updateQuoteDto.items && updateQuoteDto.items.length > 0) {
      const { itemsData, subtotal, totalDiscount, totalTax, totalAmount } =
        this.calculateQuoteFinancials(updateQuoteDto.items);
      const nextPaymentTerms =
        updateQuoteDto.paymentTerms !== undefined
          ? normalizeAndValidatePaymentTerms(
              updateQuoteDto.paymentTerms,
              totalAmount,
            )
          : Array.isArray(quote.paymentTerms)
            ? normalizeAndValidatePaymentTerms(
                quote.paymentTerms as unknown as NormalizedPaymentTerm[],
                totalAmount,
              )
            : undefined;

      const nextPaymentOptions =
        updateQuoteDto.paymentOptions !== undefined
          ? normalizeAndValidatePaymentOptions(
              updateQuoteDto.paymentOptions,
              totalAmount,
            )
          : Array.isArray(quote.paymentOptions)
            ? normalizeAndValidatePaymentOptions(
                quote.paymentOptions as unknown as NormalizedPaymentOption[],
                totalAmount,
              )
            : undefined;

      return this.prisma.$transaction(async (tx) => {
        await tx.quotationItem.deleteMany({
          where: { quotationId: id },
        });

        const updated = await tx.quotation.update({
          where: { id },
          data: {
            ...(updateQuoteDto.customerId && {
              customerId: updateQuoteDto.customerId,
            }),
            ...(updateQuoteDto.createdDate && {
              createdDate: validatedDates?.createdDate,
            }),
            ...(updateQuoteDto.validUntil !== undefined && {
              validUntil: validatedDates?.validUntil ?? null,
            }),
            ...(updateQuoteDto.note !== undefined && {
              note: updateQuoteDto.note?.trim() || null,
            }),
            ...(nextPaymentTerms !== undefined && {
              paymentTerms: nextPaymentTerms as unknown as any,
            }),
            ...(nextPaymentOptions !== undefined && {
              paymentOptions: nextPaymentOptions as unknown as any,
            }),
            ...(updateQuoteDto.status && { status: updateQuoteDto.status }),
            subtotal,
            discountAmount: totalDiscount,
            taxAmount: totalTax,
            totalAmount,
            items: {
              create: itemsData,
            },
          },
          include: {
            customer: true,
            items: {
              include: { service: true },
            },
          },
        });

        // FR-37: Lưu nhật ký chỉnh sửa
        await tx.activityLog.create({
          data: {
            companyId: resolvedCompanyId ?? null,
            userId: userId || null,
            action: 'UPDATE_QUOTATION',
            entityType: 'QUOTATION',
            entityId: id,
            description: `Cập nhật nội dung & hạng mục báo giá ${updated.quotationCode}`,
          },
        });

        return updated;
      });
    }

    // Cập nhật thông tin chung nếu không đổi items
    const nextGeneralPaymentTerms =
      updateQuoteDto.paymentTerms !== undefined
        ? normalizeAndValidatePaymentTerms(
            updateQuoteDto.paymentTerms,
            Number(quote.totalAmount),
          )
        : undefined;

    const nextGeneralPaymentOptions =
      updateQuoteDto.paymentOptions !== undefined
        ? normalizeAndValidatePaymentOptions(
            updateQuoteDto.paymentOptions,
            Number(quote.totalAmount),
          )
        : undefined;

    const updated = await this.prisma.quotation.update({
      where: { id },
      data: {
        ...(updateQuoteDto.customerId && {
          customerId: updateQuoteDto.customerId,
        }),
        ...(updateQuoteDto.createdDate && {
          createdDate: validatedDates?.createdDate,
        }),
        ...(updateQuoteDto.validUntil !== undefined && {
          validUntil: validatedDates?.validUntil ?? null,
        }),
        ...(updateQuoteDto.note !== undefined && {
          note: updateQuoteDto.note?.trim() || null,
        }),
        ...(nextGeneralPaymentTerms !== undefined && {
          paymentTerms: nextGeneralPaymentTerms as unknown as any,
        }),
        ...(nextGeneralPaymentOptions !== undefined && {
          paymentOptions: nextGeneralPaymentOptions as unknown as any,
        }),
        ...(updateQuoteDto.status && { status: updateQuoteDto.status }),
      },
      include: {
        customer: true,
        items: true,
      },
    });

    // FR-37: Lưu nhật ký chỉnh sửa
    await this.prisma.activityLog.create({
      data: {
        companyId: resolvedCompanyId ?? null,
        userId: userId || null,
        action: 'UPDATE_QUOTATION',
        entityType: 'QUOTATION',
        entityId: id,
        description: `Cập nhật thông tin chung báo giá ${updated.quotationCode}`,
      },
    });

    return updated;
  }

  /**
   * FR-35: THEO DÕI & CẬP NHẬT TRẠNG THÁI BÁO GIÁ
   */
  async updateStatus(
    id: number,
    dto: UpdateQuoteStatusDto,
    userId?: number,
    companyId?: number,
  ) {
    const quote = await this.findOne(id, companyId);
    const resolvedCompanyId = companyId ?? quote.companyId ?? undefined;

    if (quote.status === QuoteStatus.ACCEPTED && quote.contract) {
      throw new BadRequestException(
        `Báo giá đã được phê duyệt và tạo Hợp đồng (${quote.contract.contractCode}), không thể thay đổi trạng thái!`,
      );
    }

    const updated = await this.prisma.quotation.update({
      where: { id },
      data: { status: dto.status },
      include: {
        customer: true,
        items: true,
      },
    });

    // FR-37: Lưu lịch sử thay đổi trạng thái
    await this.prisma.activityLog.create({
      data: {
        companyId: resolvedCompanyId ?? null,
        userId: userId || null,
        action: 'CHANGE_QUOTATION_STATUS',
        entityType: 'QUOTATION',
        entityId: id,
        description: `Chuyển trạng thái báo giá ${quote.quotationCode} từ ${formatQuoteStatus(quote.status)} sang ${formatQuoteStatus(dto.status)}`,
      },
    });

    return updated;
  }

  /**
   * FR-34: GỬI BÁO GIÁ CHO KHÁCH HÀNG QUA EMAIL (gửi thật qua SMTP, khớp mẫu QuoteDocumentPreview)
   */
  async sendQuote(id: number, userId?: number, companyId?: number) {
    const quote = await this.findOne(id, companyId);
    const resolvedCompanyId = companyId ?? quote.companyId ?? undefined;

    const recipient = quote.customer.email?.trim();
    if (!recipient) {
      throw new BadRequestException(
        `Khách hàng "${quote.customer.customerName}" chưa có địa chỉ email, vui lòng bổ sung email trước khi gửi!`,
      );
    }

    const company = await getPrimaryCompanyInfo(this.prisma, resolvedCompanyId);

    const subject = `[${company.companyName}] Báo giá dịch vụ ${quote.quotationCode}`;
    const text = buildQuotePlainText(
      quote as unknown as QuoteEmailInput,
      company,
    );
    const html = renderQuoteEmailHtml(
      quote as unknown as QuoteEmailInput,
      company,
    );
    const nextStatus =
      quote.status === QuoteStatus.DRAFT ? QuoteStatus.SENT : quote.status;

    try {
      // Phân giải cấu hình SMTP từ tài khoản email đã kết nối của doanh nghiệp
      const smtp =
        await this.outboundSmtpResolver.resolveOutboundSmtp(resolvedCompanyId);

      // Gửi email thực tế qua nodemailer
      const sendResult = await this.smtpMailerService.sendMail({
        to: recipient,
        subject,
        text,
        html,
        companyName: company.companyName,
        smtp,
      });

      const sentAt = new Date();

      await this.prisma.$transaction(async (tx) => {
        // Chuyển trạng thái sang SENT nếu đang là DRAFT
        if (quote.status === QuoteStatus.DRAFT) {
          await tx.quotation.update({
            where: { id },
            data: { status: QuoteStatus.SENT },
          });
        }

        // Ghi nhận vào email_logs
        await tx.emailLog.create({
          data: {
            companyId: resolvedCompanyId ?? null,
            recipient,
            subject,
            content: text,
            sentAt,
            sendStatus: EmailSendStatus.SENT,
          },
        });

        // FR-37: Lưu nhật ký gửi email
        await tx.activityLog.create({
          data: {
            companyId: resolvedCompanyId ?? null,
            userId: userId || null,
            action: 'SEND_QUOTATION_EMAIL',
            entityType: 'QUOTATION',
            entityId: id,
            description: `Đã gửi email báo giá ${quote.quotationCode} đến ${recipient}`,
          },
        });
      });

      return {
        quotationCode: quote.quotationCode,
        recipient,
        status: nextStatus,
        sentAt,
        messageId: sendResult.messageId,
      };
    } catch (error) {
      if (error instanceof EmailAccountNotConnectedException) {
        throw error;
      }

      // Ghi nhận trạng thái gửi thất bại để dễ theo dõi
      const errorMessage =
        error instanceof Error
          ? error.message
          : 'Lỗi không xác định khi gửi email qua SMTP';

      await this.prisma.$transaction(async (tx) => {
        await tx.emailLog.create({
          data: {
            companyId: resolvedCompanyId ?? null,
            recipient,
            subject,
            content: text,
            sentAt: new Date(),
            sendStatus: EmailSendStatus.FAILED,
            errorMessage,
          },
        });
      });

      throw new BadGatewayException(
        'Gửi email báo giá thất bại, vui lòng kiểm tra lại cấu hình email hoặc kết nối mạng!',
      );
    }
  }

  /**
   * FR-36 & BR-08, BR-09: CHUYỂN BÁO GIÁ THÀNH HỢP ĐỒNG
   */
  async convertToContract(
    id: number,
    userId?: number,
    companyId?: number,
    options?: ConvertQuoteToContractDto,
  ) {
    const quote = await this.findOne(id, companyId);
    const resolvedCompanyId = companyId ?? quote.companyId ?? undefined;

    // BR-08: Báo giá chỉ được chuyển thành hợp đồng khi có trạng thái ACCEPTED
    if (quote.status !== QuoteStatus.ACCEPTED) {
      throw new BadRequestException(
        `Theo quy tắc BR-08: Báo giá chỉ được chuyển thành hợp đồng khi ở trạng thái "ACCEPTED" (Khách hàng chấp nhận)! Trạng thái hiện tại: "${quote.status}".`,
      );
    }

    // BR-09: Mỗi báo giá chỉ được chuyển thành 1 hợp đồng
    if (quote.contract) {
      throw new ConflictException(
        `Theo quy tắc BR-09: Báo giá ${quote.quotationCode} đã được chuyển thành Hợp đồng "${quote.contract.contractCode}" trước đó!`,
      );
    }

    // Tự sinh mã hợp đồng chuẩn: HD-YYYYMM-XXXX theo từng doanh nghiệp
    const contractPrefix = `HD-${getVnYearMonth()}-`;
    const existingContracts = await this.prisma.contract.findMany({
      where: {
        contractCode: { startsWith: contractPrefix },
        ...(resolvedCompanyId ? { companyId: resolvedCompanyId } : {}),
      },
      select: { contractCode: true },
    });
    const contractCode = buildNextMonthlyCode(
      'HD',
      existingContracts.map((c) => c.contractCode),
    );

    const company = await getPrimaryCompanyInfo(this.prisma, resolvedCompanyId);

    const contractStartDate = options?.startDate
      ? toVnDate(options.startDate)
      : getTodayVnDate();
    const rawInheritedTerms =
      options?.paymentTerms !== undefined
        ? normalizeAndValidatePaymentTerms(
            options.paymentTerms,
            Number(quote.totalAmount),
          )
        : resolveSelectedPaymentTermsFromQuote(
            quote,
            Number(quote.totalAmount),
            options?.selectedPaymentOption,
          );
    const inheritedPaymentTerms = fillContractPaymentTermDates(
      rawInheritedTerms,
      contractStartDate,
      null,
    );
    const termsSummary = formatPaymentTermsSummary(inheritedPaymentTerms);

    return this.prisma.$transaction(async (tx) => {
      // Tạo bản ghi hợp đồng
      const contract = await tx.contract.create({
        data: {
          companyId: resolvedCompanyId ?? null,
          contractCode,
          quotationId: quote.id,
          customerId: quote.customerId,
          contractName: `Hợp đồng dịch vụ theo báo giá ${quote.quotationCode}`,
          contractValue: quote.totalAmount,
          startDate: contractStartDate,
          status: ContractStatus.DRAFT,
          ...(inheritedPaymentTerms !== undefined
            ? { paymentTerms: inheritedPaymentTerms as unknown as any }
            : {}),
          contractContent: `Hợp đồng cung cấp dịch vụ được xác lập dựa trên thỏa thuận Báo giá ${quote.quotationCode} ngày ${formatVnDate(quote.createdDate, 'vn')}. Tổng giá trị hợp đồng: ${Number(quote.totalAmount).toLocaleString('vi-VN')} VNĐ.${termsSummary ? `\n\nTiến độ thanh toán theo đợt:\n${termsSummary}` : ''}`,
        },
      });

      // Tự động thêm đủ 2 bên ký mặc định (Bên A doanh nghiệp đang đăng nhập & Bên B khách hàng)
      await tx.contractSigner.createMany({
        data: buildDefaultContractSigners(contract.id, company, quote.customer),
      });

      // FR-37: Lưu nhật ký chuyển đổi
      await tx.activityLog.create({
        data: {
          companyId: resolvedCompanyId ?? null,
          userId: userId || null,
          action: 'CONVERT_TO_CONTRACT',
          entityType: 'QUOTATION',
          entityId: id,
          description: `Chuyển đổi thành công báo giá ${quote.quotationCode} thành Hợp đồng ${contract.contractCode}`,
        },
      });

      return contract;
    });
  }

  /**
   * FR-37: XEM LỊCH SỬ CHỈNH SỬA & GỬI BÁO GIÁ
   */
  async getHistory(id: number, companyId?: number) {
    const quote = await this.findOne(id, companyId);
    const resolvedCompanyId = companyId ?? quote.companyId ?? undefined;

    return this.prisma.activityLog.findMany({
      where: {
        entityType: 'QUOTATION',
        entityId: id,
        ...(resolvedCompanyId ? { companyId: resolvedCompanyId } : {}),
      },
      orderBy: { createdAt: 'desc' },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            username: true,
          },
        },
      },
    });
  }

  /**
   * XÓA BÁO GIÁ
   */
  async remove(id: number, userId?: number, companyId?: number) {
    const quote = await this.findOne(id, companyId);
    const resolvedCompanyId = companyId ?? quote.companyId ?? undefined;

    if (quote.contract) {
      throw new BadRequestException(
        `Không thể xóa báo giá đã liên kết với Hợp đồng "${quote.contract.contractCode}"!`,
      );
    }

    await this.prisma.activityLog.create({
      data: {
        companyId: resolvedCompanyId ?? null,
        userId: userId || null,
        action: 'DELETE_QUOTATION',
        entityType: 'QUOTATION',
        entityId: id,
        description: `Xóa báo giá ${quote.quotationCode}`,
      },
    });

    await this.prisma.quotation.delete({
      where: { id },
    });

    return {
      message: `Đã xóa báo giá "${quote.quotationCode}" thành công!`,
    };
  }
}
