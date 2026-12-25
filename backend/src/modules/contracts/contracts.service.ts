import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateContractDto } from './dto/create-contract.dto.js';
import { UpdateContractDto } from './dto/update-contract.dto.js';
import { FilterContractDto } from './dto/filter-contract.dto.js';
import { CreateTemplateDto } from './dto/create-template.dto.js';
import { AddSignerDto } from './dto/add-signer.dto.js';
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
import {
  fillContractPaymentTermDates,
  formatPaymentTermsSummary,
  normalizeAndValidatePaymentTerms,
  resolveSelectedPaymentTermsFromQuote,
  type NormalizedPaymentTerm,
} from '../../common/utils/payment-terms.util.js';
import {
  ContractStatus,
  RecordStatus,
  SigningStatus,
} from '../../common/constants/status.constant.js';

@Injectable()
export class ContractsService {
  constructor(private readonly prisma: PrismaService) {}

  // PHẦN 1: MẪU HỢP ĐỒNG (TEMPLATES)

  /**
   * Lấy danh sách mẫu hợp đồng và các phiên bản
   */
  async getTemplates(companyId?: number) {
    await this.seedDefaultTemplateIfEmpty(companyId);
    return this.prisma.contractTemplate.findMany({
      where: {
        status: RecordStatus.ACTIVE,
        ...(companyId ? { OR: [{ companyId }, { companyId: null }] } : {}),
      },
      include: {
        versions: {
          orderBy: { versionNumber: 'desc' },
        },
      },
      orderBy: { id: 'asc' },
    });
  }

  /**
   * Tạo mẫu hợp đồng mới
   */
  async createTemplate(dto: CreateTemplateDto, companyId?: number) {
    return this.prisma.contractTemplate.create({
      data: {
        companyId: companyId ?? null,
        templateName: dto.templateName.trim(),
        description: dto.description?.trim() || null,
        status: RecordStatus.ACTIVE,
        versions: {
          create: {
            versionNumber: 1,
            content: dto.content,
            placeholderConfig: dto.placeholderConfig || {
              placeholders: [
                '{{customer_name}}',
                '{{tax_code}}',
                '{{customer_address}}',
                '{{representative}}',
                '{{contract_value}}',
                '{{contract_code}}',
                '{{date}}',
              ],
            },
          },
        },
      },
      include: {
        versions: true,
      },
    });
  }

  /**
   * Khởi tạo mẫu Hợp đồng mặc định nếu DB chưa có
   */
  private async seedDefaultTemplateIfEmpty(companyId?: number) {
    try {
      const count = await this.prisma.contractTemplate.count();
      if (count === 0) {
        const company = await getPrimaryCompanyInfo(this.prisma, companyId);
        await this.prisma.contractTemplate.create({
          data: {
            companyId: null,
            templateName: 'Hợp đồng Dịch vụ Phát triển Phần mềm & Vận hành',
            description: 'Mẫu hợp đồng kinh tế chuẩn dành cho dịch vụ CNTT và bảo trì hệ thống',
            status: RecordStatus.ACTIVE,
            versions: {
              create: {
                versionNumber: 1,
                content: `CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM\nĐộc lập - Tự do - Hạnh phúc\n-----------------------------\n\nHỢP ĐỒNG DỊCH VỤ PHẦN MỀM\nSố: {{contract_code}}\n\nHôm nay, ngày {{date}}, tại TP. Hồ Chí Minh, chúng tôi gồm có:\n\nBÊN A (BÊN CUNG CẤP DỊCH VỤ):\n- Tên công ty: ${company.companyName}\n- Mã số thuế: ${company.taxCode}\n- Đại diện: Ông/Bà ${company.representative} - Chức vụ: Giám đốc\n\nBÊN B (BÊN SỬ DỤNG DỊCH VỤ):\n- Tên khách hàng: {{customer_name}}\n- Mã số thuế: {{tax_code}}\n- Địa chỉ: {{customer_address}}\n- Đại diện: {{representative}}\n\nHai bên cùng thống nhất ký kết hợp đồng dịch vụ với tổng giá trị: {{contract_value}} VNĐ.\nThời hạn và tiến độ thanh toán theo các mốc nghiệm thu thỏa thuận.`,
                placeholderConfig: {
                  placeholders: [
                    '{{customer_name}}',
                    '{{tax_code}}',
                    '{{customer_address}}',
                    '{{representative}}',
                    '{{contract_value}}',
                    '{{contract_code}}',
                    '{{date}}',
                  ],
                },
              },
            },
          },
        });
      }
    } catch {
      // bỏ qua nếu lỗi seed
    }
  }
  // PHẦN 2: HỢP ĐỒNG (CONTRACTS)

  private resolveAndValidateContractDates(
    startDateInput?: Date | string,
    endDateInput?: Date | string | null,
  ) {
    const startDate = startDateInput
      ? toVnDate(startDateInput)
      : getTodayVnDate();
    const endDate = endDateInput ? toVnDate(endDateInput) : null;

    if (endDate && diffVnDays(startDate, endDate) < 0) {
      throw new BadRequestException(
        'Ngày kết thúc hợp đồng không được nhỏ hơn ngày bắt đầu!',
      );
    }

    return { startDate, endDate };
  }

  /**
   *  TẠO HỢP ĐỒNG (TỰ SINH MÃ HOẶC TỪ BÁO GIÁ / MẪU)
   */
  async create(
    createContractDto: CreateContractDto,
    userId?: number,
    companyId?: number,
  ) {
    // 1. Kiểm tra khách hàng thuộc đúng doanh nghiệp
    const customer = companyId
      ? await this.prisma.customer.findFirst({
          where: { id: createContractDto.customerId, companyId },
        })
      : await this.prisma.customer.findUnique({
          where: { id: createContractDto.customerId },
        });
    if (!customer) {
      throw new NotFoundException(
        `Không tìm thấy khách hàng với ID #${createContractDto.customerId}`,
      );
    }
    if (customer.status === RecordStatus.INACTIVE) {
      throw new BadRequestException(
        `Khách hàng "${customer.customerName}" đang ngưng hoạt động (INACTIVE), không thể tạo hợp đồng mới!`,
      );
    }

    let inheritedPaymentTerms: NormalizedPaymentTerm[] | null | undefined;
    if (createContractDto.quotationId) {
      const quotation = companyId
        ? await this.prisma.quotation.findFirst({
            where: { id: createContractDto.quotationId, companyId },
          })
        : await this.prisma.quotation.findUnique({
            where: { id: createContractDto.quotationId },
          });
      if (!quotation) {
        throw new NotFoundException(
          `Không tìm thấy báo giá với ID #${createContractDto.quotationId}`,
        );
      }
      inheritedPaymentTerms = resolveSelectedPaymentTermsFromQuote(
        quotation,
        createContractDto.contractValue,
        createContractDto.selectedPaymentOption,
      );
    }

    const paymentTerms =
      createContractDto.paymentTerms !== undefined
        ? normalizeAndValidatePaymentTerms(
            createContractDto.paymentTerms,
            createContractDto.contractValue,
          )
        : inheritedPaymentTerms;
    const termsSummary = formatPaymentTermsSummary(paymentTerms);

    // 2. Tự sinh mã hợp đồng chuẩn: HD-YYYYMM-XXXX theo từng doanh nghiệp
    let contractCode = createContractDto.contractCode?.trim();
    if (!contractCode) {
      const prefix = `HD-${getVnYearMonth()}-`;
      const existingCodes = await this.prisma.contract.findMany({
        where: {
          contractCode: { startsWith: prefix },
          ...(companyId ? { companyId } : {}),
        },
        select: { contractCode: true },
      });
      contractCode = buildNextMonthlyCode(
        'HD',
        existingCodes.map((c) => c.contractCode),
      );
    } else {
      const existing = await this.prisma.contract.findFirst({
        where: {
          contractCode,
          ...(companyId ? { companyId } : {}),
        },
      });
      if (existing) {
        throw new ConflictException(
          `Mã hợp đồng "${contractCode}" đã tồn tại trên hệ thống!`,
        );
      }
    }

    // 3. Nếu có templateVersionId: Tự động điền trường thay thế (FR-41, FR-42)
    let contractContent = createContractDto.contractContent;
    if (createContractDto.templateVersionId) {
      const templateVersion = companyId
        ? await this.prisma.contractTemplateVersion.findFirst({
            where: {
              id: createContractDto.templateVersionId,
              template: { OR: [{ companyId }, { companyId: null }] },
            },
          })
        : await this.prisma.contractTemplateVersion.findUnique({
            where: { id: createContractDto.templateVersionId },
          });
      if (!templateVersion && companyId) {
        throw new NotFoundException(
          `Không tìm thấy mẫu hợp đồng với phiên bản #${createContractDto.templateVersionId}`,
        );
      }
      if (templateVersion) {
        contractContent = templateVersion.content
          .replace(/{{contract_code}}/g, contractCode)
          .replace(/{{customer_name}}/g, customer.customerName)
          .replace(/{{tax_code}}/g, customer.taxCode || 'Chưa cung cấp')
          .replace(/{{customer_address}}/g, customer.address || 'Chưa cung cấp')
          .replace(/{{representative}}/g, customer.contactPerson || customer.customerName)
          .replace(
            /{{contract_value}}/g,
            Number(createContractDto.contractValue).toLocaleString('vi-VN'),
          )
          .replace(/{{date}}/g, formatVnDate(new Date(), 'vn'));
      }
    }

    const company = await getPrimaryCompanyInfo(this.prisma, companyId);

    const { startDate, endDate } = this.resolveAndValidateContractDates(
      createContractDto.startDate,
      createContractDto.endDate,
    );
    const resolvedPaymentTerms = fillContractPaymentTermDates(
      paymentTerms,
      startDate,
      endDate,
    );
    const resolvedTermsSummary = formatPaymentTermsSummary(resolvedPaymentTerms);

    if (!contractContent) {
      contractContent = `Hợp đồng dịch vụ kinh tế số ${contractCode} giữa ${company.companyName} và khách hàng ${customer.customerName}. Tổng giá trị hợp đồng: ${Number(createContractDto.contractValue).toLocaleString('vi-VN')} VNĐ.${resolvedTermsSummary ? `\n\nTiến độ thanh toán theo đợt:\n${resolvedTermsSummary}` : ''}`;
    }

    // 4. Lưu hợp đồng trong Transaction & tự động tạo người ký mặc định
    return this.prisma.$transaction(async (tx) => {
      const contract = await tx.contract.create({
        data: {
          companyId: companyId ?? null,
          contractCode,
          contractName: createContractDto.contractName.trim(),
          customerId: createContractDto.customerId,
          quotationId: createContractDto.quotationId || null,
          templateVersionId: createContractDto.templateVersionId || null,
          contractValue: createContractDto.contractValue,
          startDate,
          endDate,
          contractContent,
          ...(resolvedPaymentTerms !== undefined
            ? { paymentTerms: resolvedPaymentTerms as unknown as any }
            : {}),
          status: createContractDto.status ?? ContractStatus.DRAFT,
        },
        include: {
          customer: true,
          templateVersion: {
            include: { template: true },
          },
        },
      });

      // Tự động thêm 2 bên ký mặc định (đại diện doanh nghiệp từ DB và đại diện khách hàng)
      await tx.contractSigner.createMany({
        data: buildDefaultContractSigners(contract.id, company, customer),
      });

      // Ghi nhật ký hoạt động
      await tx.activityLog.create({
        data: {
          companyId: companyId ?? null,
          userId: userId || null,
          action: 'CREATE_CONTRACT',
          entityType: 'CONTRACT',
          entityId: contract.id,
          description: `Tạo mới Hợp đồng ${contract.contractCode} - "${contract.contractName}" với giá trị ${Number(contract.contractValue).toLocaleString('vi-VN')} đ`,
        },
      });

      return contract;
    });
  }

  /**
   * FR-43: LẤY DANH SÁCH HỢP ĐỒNG CÓ PHÂN TRANG & TÌM KIẾM
   */
  async findAll(query: FilterContractDto, companyId?: number) {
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
        { contractCode: { contains: keyword, mode: 'insensitive' } },
        { contractName: { contains: keyword, mode: 'insensitive' } },
        { customer: { customerName: { contains: keyword, mode: 'insensitive' } } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.contract.findMany({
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
          _count: {
            select: {
              signers: true,
              signatureRequests: true,
              acceptanceRecords: true,
              salesInvoices: true,
            },
          },
        },
      }),
      this.prisma.contract.count({ where }),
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
   * XEM CHI TIẾT 1 HỢP ĐỒNG ĐẦY ĐỦ CÁC QUAN HỆ
   */
  async findOne(id: number, companyId?: number) {
    const includeRelations = {
      customer: true,
      quotation: true,
      templateVersion: {
        include: { template: true },
      },
      signers: {
        orderBy: { signingOrder: 'asc' as const },
      },
      signatureRequests: {
        orderBy: { id: 'desc' as const },
        include: {
          events: {
            orderBy: { eventTime: 'asc' as const },
          },
        },
      },
      acceptanceRecords: {
        orderBy: { id: 'desc' as const },
      },
      salesInvoices: true,
    };

    const contract = companyId
      ? await this.prisma.contract.findFirst({
          where: { id, companyId },
          include: includeRelations,
        })
      : await this.prisma.contract.findUnique({
          where: { id },
          include: includeRelations,
        });

    if (!contract) {
      throw new NotFoundException(`Không tìm thấy hợp đồng với ID #${id}`);
    }

    return contract;
  }

  /**
   * CẬP NHẬT THÔNG TIN HỢP ĐỒNG
   */
  async update(
    id: number,
    updateContractDto: UpdateContractDto,
    userId?: number,
    companyId?: number,
  ) {
    const contract = await this.findOne(id, companyId);
    const resolvedCompanyId = companyId ?? contract.companyId ?? undefined;

    // Hợp đồng đã gửi ký hoặc đã ký không được sửa nội dung trực tiếp
    if (
      contract.status === ContractStatus.SIGNED ||
      contract.status === ContractStatus.SIGNING
    ) {
      throw new BadRequestException(
        `Theo quy tắc BR-11: Hợp đồng đang ở trạng thái "${contract.status}", không thể chỉnh sửa trực tiếp nội dung!`,
      );
    }

    const hasDateChange =
      updateContractDto.startDate !== undefined ||
      updateContractDto.endDate !== undefined;
    const validatedDates = hasDateChange
      ? this.resolveAndValidateContractDates(
          updateContractDto.startDate ?? contract.startDate ?? undefined,
          updateContractDto.endDate !== undefined
            ? updateContractDto.endDate || null
            : contract.endDate,
        )
      : null;

    const nextContractValue =
      updateContractDto.contractValue ?? Number(contract.contractValue);
    const nextPaymentTerms =
      updateContractDto.paymentTerms !== undefined
        ? normalizeAndValidatePaymentTerms(
            updateContractDto.paymentTerms,
            nextContractValue,
          )
        : updateContractDto.contractValue !== undefined &&
            Array.isArray(contract.paymentTerms)
          ? normalizeAndValidatePaymentTerms(
              contract.paymentTerms as unknown as NormalizedPaymentTerm[],
              nextContractValue,
            )
          : undefined;

    const updated = await this.prisma.contract.update({
      where: { id },
      data: {
        ...(updateContractDto.contractName && {
          contractName: updateContractDto.contractName.trim(),
        }),
        ...(updateContractDto.contractValue && {
          contractValue: updateContractDto.contractValue,
        }),
        ...(updateContractDto.startDate !== undefined && {
          startDate: validatedDates?.startDate,
        }),
        ...(updateContractDto.endDate !== undefined && {
          endDate: validatedDates?.endDate ?? null,
        }),
        ...(updateContractDto.contractContent && {
          contractContent: updateContractDto.contractContent,
        }),
        ...(nextPaymentTerms !== undefined && {
          paymentTerms: nextPaymentTerms as unknown as any,
        }),
        ...(updateContractDto.status && { status: updateContractDto.status }),
      },
      include: {
        customer: true,
        signers: true,
      },
    });

    await this.prisma.activityLog.create({
      data: {
        companyId: resolvedCompanyId ?? null,
        userId: userId || null,
        action: 'UPDATE_CONTRACT',
        entityType: 'CONTRACT',
        entityId: id,
        description: `Cập nhật thông tin hợp đồng ${contract.contractCode}`,
      },
    });

    return updated;
  }

  /**
   * XÓA HỢP ĐỒNG
   */
  async remove(id: number, userId?: number, companyId?: number) {
    const contract = await this.findOne(id, companyId);
    const resolvedCompanyId = companyId ?? contract.companyId ?? undefined;

    if (
      contract.acceptanceRecords.length > 0 ||
      contract.salesInvoices.length > 0
    ) {
      throw new BadRequestException(
        `Hợp đồng "${contract.contractCode}" đã có biên bản nghiệm thu hoặc hóa đơn phát sinh, không thể xóa để bảo toàn dữ liệu kế toán!`,
      );
    }

    await this.prisma.activityLog.create({
      data: {
        companyId: resolvedCompanyId ?? null,
        userId: userId || null,
        action: 'DELETE_CONTRACT',
        entityType: 'CONTRACT',
        entityId: id,
        description: `Xóa hợp đồng ${contract.contractCode}`,
      },
    });

    await this.prisma.contract.delete({ where: { id } });

    return {
      message: `Đã xóa hợp đồng "${contract.contractCode}" thành công!`,
    };
  }

  // PHẦN 3: QUẢN LÝ NGƯỜI KÝ (SIGNERS)

  /**
   *Thêm người ký vào hợp đồng
   */
  async addSigner(contractId: number, dto: AddSignerDto, companyId?: number) {
    const contract = await this.findOne(contractId, companyId);

    if (contract.status === ContractStatus.SIGNED) {
      throw new BadRequestException(
        'Hợp đồng đã hoàn tất ký kết, không thể thêm người ký mới!',
      );
    }

    return this.prisma.contractSigner.create({
      data: {
        contractId,
        signerName: dto.signerName.trim(),
        signerEmail: dto.signerEmail.trim(),
        signerRole: dto.signerRole || 'Đại diện Khách hàng',
        signingOrder: dto.signingOrder || 1,
        signingStatus: SigningStatus.PENDING,
      },
    });
  }

  /**
   * Lấy danh sách người ký của hợp đồng
   */
  async getSigners(contractId: number, companyId?: number) {
    await this.findOne(contractId, companyId);
    return this.prisma.contractSigner.findMany({
      where: { contractId },
      orderBy: { signingOrder: 'asc' },
    });
  }

  // PHẦN 4: KÝ SỐ SANDBOX (SANDBOX SIGNING)

  /**
   * GỬI HỢP ĐỒNG ĐẾN CỔNG KÝ SỐ SANDBOX
   */
  async sendToSandboxSign(
    contractId: number,
    userId?: number,
    companyId?: number,
  ) {
    const contract = await this.findOne(contractId, companyId);
    const resolvedCompanyId = companyId ?? contract.companyId ?? undefined;

    //Kiểm tra điều kiện ký
    if (contract.status === ContractStatus.SIGNED) {
      throw new BadRequestException('Hợp đồng này đã được ký số thành công trước đó!');
    }

    if (!contract.signers || contract.signers.length === 0) {
      throw new BadRequestException(
        'Hợp đồng chưa có danh sách Người ký! Vui lòng thêm người ký trước khi gửi ký số.',
      );
    }

    // Sinh mã giao dịch Sandbox ngẫu nhiên chuẩn: SBX-TXN-YYYYMMDD-XXXXXX
    const now = new Date();
    const dateStr = formatVnDate(now, 'compact');
    const randStr = Math.random().toString(36).substring(2, 8).toUpperCase();
    const transactionId = `SBX-TXN-${dateStr}-${randStr}`;

    return this.prisma.$transaction(async (tx) => {
      // 1. Tạo yêu cầu ký số Sandbox
      const sigRequest = await tx.contractSignatureRequest.create({
        data: {
          contractId,
          transactionId,
          requestStatus: 'SUCCESS', // Trong môi trường Sandbox giả lập ký số hoàn tất
          sentAt: now,
          completedAt: new Date(now.getTime() + 1000),
        },
      });

      // 2. Ghi nhận chuỗi sự kiện ký số Sandbox (FR-56)
      await tx.contractSignEvent.createMany({
        data: [
          {
            signatureRequestId: sigRequest.id,
            eventType: 'REQUEST_INITIATED',
            eventStatus: 'SUCCESS',
            eventMessage: 'Yêu cầu ký số hợp đồng đã gửi tới cổng ký số thử nghiệm Sandbox.',
            eventTime: now,
          },
          {
            signatureRequestId: sigRequest.id,
            eventType: 'CERTIFICATE_VERIFIED',
            eventStatus: 'SUCCESS',
            eventMessage: 'Chứng thư số thử nghiệm của các bên ký đã được cổng Sandbox xác thực hợp lệ.',
            eventTime: new Date(now.getTime() + 500),
          },
          {
            signatureRequestId: sigRequest.id,
            eventType: 'SIGNATURE_COMPLETED',
            eventStatus: 'SUCCESS',
            eventMessage: 'Toàn bộ các bên đã hoàn tất ký số điện tử trên môi trường Sandbox.',
            eventTime: new Date(now.getTime() + 1000),
          },
        ],
      });

      // 3. Cập nhật trạng thái tất cả người ký sang SIGNED
      await tx.contractSigner.updateMany({
        where: { contractId },
        data: { signingStatus: SigningStatus.SIGNED },
      });

      // 4. Cập nhật trạng thái hợp đồng sang SIGNED
      const updatedContract = await tx.contract.update({
        where: { id: contractId },
        data: { status: ContractStatus.SIGNED },
        include: {
          signers: true,
          signatureRequests: {
            include: { events: true },
          },
        },
      });

      // Ghi nhật ký
      await tx.activityLog.create({
        data: {
          companyId: resolvedCompanyId ?? null,
          userId: userId || null,
          action: 'SIGN_CONTRACT_SANDBOX',
          entityType: 'CONTRACT',
          entityId: contractId,
          description: `Ký số thành công hợp đồng ${contract.contractCode} qua cổng Sandbox (Mã giao dịch: ${transactionId})`,
        },
      });

      return {
        message: 'Ký số hợp đồng qua cổng Sandbox thành công!',
        transactionId,
        contractStatus: updatedContract.status,
        signedAt: sigRequest.completedAt ?? now,
        contract: updatedContract,
      };
    });
  }

  /**
   *Xem trạng thái và lịch sử sự kiện ký số Sandbox
   */
  async getSigningStatus(contractId: number, companyId?: number) {
    await this.findOne(contractId, companyId);

    return this.prisma.contractSignatureRequest.findMany({
      where: { contractId },
      orderBy: { id: 'desc' },
      include: {
        events: {
          orderBy: { eventTime: 'asc' },
        },
      },
    });
  }
}
