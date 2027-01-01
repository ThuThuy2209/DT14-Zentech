import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateAcceptanceDto } from './dto/create-acceptance.dto.js';
import { UpdateAcceptanceDto } from './dto/update-acceptance.dto.js';
import { FilterAcceptanceDto } from './dto/filter-acceptance.dto.js';
import { AttachEvidenceDto } from './dto/attach-evidence.dto.js';
import {
  buildNextMonthlyCode,
  getTodayVnDate,
  getVnYearMonth,
  toVnDate,
} from '../../common/utils/date-vn.util.js';
import { getDocRelPath } from '../documents/multer.config.js';
import { ContractStatus } from '../../common/constants/status.constant.js';
import { formatAcceptanceResult } from '../../common/utils/activity-log-format.util.js';

@Injectable()
export class AcceptanceService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * TẠO HỒ SƠ NGHIỆM THU
   */
  async create(dto: CreateAcceptanceDto, userId?: number, companyId?: number) {
    const contract = companyId
      ? await this.prisma.contract.findFirst({
          where: { id: dto.contractId, companyId },
        })
      : await this.prisma.contract.findUnique({
          where: { id: dto.contractId },
        });
    if (!contract) {
      throw new NotFoundException(
        `Không tìm thấy hợp đồng với ID #${dto.contractId}`,
      );
    }

    const resolvedCompanyId = companyId ?? contract.companyId ?? undefined;

    if (contract.status !== ContractStatus.SIGNED) {
      throw new BadRequestException(
        `Chỉ có thể lập hồ sơ nghiệm thu cho hợp đồng đã ký kết (SIGNED). Trạng thái hiện tại: "${contract.status}"`,
      );
    }

    if (dto.evidenceDocumentId) {
      const doc = resolvedCompanyId
        ? await this.prisma.document.findFirst({
            where: { id: dto.evidenceDocumentId, companyId: resolvedCompanyId },
          })
        : await this.prisma.document.findUnique({
            where: { id: dto.evidenceDocumentId },
          });
      if (!doc) {
        throw new NotFoundException(
          `Không tìm thấy tài liệu minh chứng với ID #${dto.evidenceDocumentId}`,
        );
      }
    }

    // Tự sinh mã nghiệm thu: NT-YYYYMM-XXXX theo từng doanh nghiệp
    let acceptanceCode = dto.acceptanceCode?.trim();
    if (!acceptanceCode) {
      const prefix = `NT-${getVnYearMonth()}-`;
      const existingCodes = await this.prisma.acceptanceRecord.findMany({
        where: {
          acceptanceCode: { startsWith: prefix },
          ...(resolvedCompanyId ? { companyId: resolvedCompanyId } : {}),
        },
        select: { acceptanceCode: true },
      });
      acceptanceCode = buildNextMonthlyCode(
        'NT',
        existingCodes.map((r) => r.acceptanceCode),
      );
    } else {
      const existingCode = await this.prisma.acceptanceRecord.findFirst({
        where: {
          acceptanceCode,
          ...(resolvedCompanyId ? { companyId: resolvedCompanyId } : {}),
        },
      });
      if (existingCode) {
        throw new ConflictException(
          `Mã nghiệm thu "${acceptanceCode}" đã tồn tại trên hệ thống!`,
        );
      }
    }

    const acceptance = await this.prisma.acceptanceRecord.create({
      data: {
        companyId: resolvedCompanyId ?? null,
        contractId: dto.contractId,
        acceptanceCode,
        acceptanceDate: dto.acceptanceDate
          ? toVnDate(dto.acceptanceDate)
          : getTodayVnDate(),
        content: dto.content.trim(),
        result: dto.result,
        issues: dto.issues?.trim() || null,
        evidenceDocumentId: dto.evidenceDocumentId || null,
      },
      include: {
        contract: {
          select: {
            id: true,
            contractCode: true,
            contractName: true,
            contractValue: true,
          },
        },
        evidenceDocument: true,
      },
    });

    await this.prisma.activityLog.create({
      data: {
        companyId: resolvedCompanyId ?? null,
        userId: userId || null,
        action: 'CREATE_ACCEPTANCE_RECORD',
        entityType: 'CONTRACT',
        entityId: dto.contractId,
        description: `Tạo hồ sơ nghiệm thu ${acceptance.acceptanceCode} cho hợp đồng ${contract.contractCode} (Kết quả: ${formatAcceptanceResult(acceptance.result)})`,
      },
    });

    return acceptance;
  }

  /**
   * LẤY DANH SÁCH TẤT CẢ HỒ SƠ NGHIỆM THU (Phân trang, tìm kiếm, lọc)
   */
  async findAll(query: FilterAcceptanceDto, companyId?: number) {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 10;
    const skip = (page - 1) * limit;

    const where: any = companyId ? { companyId } : {};
    if (query.contractId) {
      where.contractId = Number(query.contractId);
    }
    if (query.result) {
      where.result = query.result;
    }
    if (query.search) {
      const kw = query.search.trim();
      where.OR = [
        { acceptanceCode: { contains: kw, mode: 'insensitive' } },
        { content: { contains: kw, mode: 'insensitive' } },
        { issues: { contains: kw, mode: 'insensitive' } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.acceptanceRecord.findMany({
        where,
        skip,
        take: limit,
        orderBy: { id: 'desc' },
        include: {
          contract: {
            select: {
              id: true,
              contractCode: true,
              contractName: true,
              contractValue: true,
              status: true,
              customer: {
                select: {
                  id: true,
                  customerName: true,
                },
              },
            },
          },
          evidenceDocument: true,
          salesInvoices: {
            select: {
              id: true,
              invoiceNumber: true,
              totalAmount: true,
              invoiceStatus: true,
              paymentStatus: true,
            },
          },
        },
      }),
      this.prisma.acceptanceRecord.count({ where }),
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
   * XEM CHI TIẾT 1 HỒ SƠ NGHIỆM THU
   */
  async findOne(id: number, companyId?: number) {
    const includeRelations = {
      contract: {
        include: {
          customer: true,
        },
      },
      evidenceDocument: true,
      salesInvoices: {
        select: {
          id: true,
          invoiceNumber: true,
          totalAmount: true,
          invoiceStatus: true,
          paymentStatus: true,
          invoiceDate: true,
        },
      },
    };

    const acceptance = companyId
      ? await this.prisma.acceptanceRecord.findFirst({
          where: { id, companyId },
          include: includeRelations,
        })
      : await this.prisma.acceptanceRecord.findUnique({
          where: { id },
          include: includeRelations,
        });

    if (!acceptance) {
      throw new NotFoundException(
        `Không tìm thấy hồ sơ nghiệm thu với ID #${id}`,
      );
    }

    return acceptance;
  }

  /**
   * LẤY DANH SÁCH NGHIỆM THU THEO HỢP ĐỒNG
   */
  async findByContract(contractId: number, companyId?: number) {
    return this.prisma.acceptanceRecord.findMany({
      where: {
        contractId,
        ...(companyId ? { companyId } : {}),
      },
      orderBy: { id: 'desc' },
      include: {
        evidenceDocument: true,
        salesInvoices: {
          select: {
            id: true,
            invoiceNumber: true,
            totalAmount: true,
            invoiceStatus: true,
            paymentStatus: true,
          },
        },
      },
    });
  }

  /**
   * CẬP NHẬT HỒ SƠ NGHIỆM THU
   */
  async update(
    id: number,
    dto: UpdateAcceptanceDto,
    userId?: number,
    companyId?: number,
  ) {
    const existing = await this.findOne(id, companyId);
    const resolvedCompanyId = companyId ?? existing.companyId ?? undefined;

    if (dto.evidenceDocumentId) {
      const doc = resolvedCompanyId
        ? await this.prisma.document.findFirst({
            where: { id: dto.evidenceDocumentId, companyId: resolvedCompanyId },
          })
        : await this.prisma.document.findUnique({
            where: { id: dto.evidenceDocumentId },
          });
      if (!doc) {
        throw new NotFoundException(
          `Không tìm thấy tài liệu minh chứng với ID #${dto.evidenceDocumentId}`,
        );
      }
    }

    const updated = await this.prisma.acceptanceRecord.update({
      where: { id },
      data: {
        acceptanceDate: dto.acceptanceDate
          ? toVnDate(dto.acceptanceDate)
          : undefined,
        content: dto.content !== undefined ? dto.content.trim() : undefined,
        result: dto.result !== undefined ? dto.result : undefined,
        issues:
          dto.issues !== undefined
            ? dto.issues
              ? dto.issues.trim()
              : null
            : undefined,
        evidenceDocumentId:
          dto.evidenceDocumentId !== undefined
            ? dto.evidenceDocumentId
            : undefined,
      },
      include: {
        contract: {
          select: {
            contractCode: true,
            contractName: true,
          },
        },
        evidenceDocument: true,
      },
    });

    await this.prisma.activityLog.create({
      data: {
        companyId: resolvedCompanyId ?? null,
        userId: userId || null,
        action: 'UPDATE_ACCEPTANCE_RECORD',
        entityType: 'CONTRACT',
        entityId: existing.contractId,
        description: `Cập nhật hồ sơ nghiệm thu ${existing.acceptanceCode} (Kết quả: ${formatAcceptanceResult(updated.result)})`,
      },
    });

    return updated;
  }

  /**
   * ĐÍNH KÈM TÀI LIỆU MINH CHỨNG
   */
  async attachEvidence(
    id: number,
    dto: AttachEvidenceDto,
    userId?: number,
    file?: Express.Multer.File,
    companyId?: number,
  ) {
    const existing = await this.findOne(id, companyId);
    const resolvedCompanyId = companyId ?? existing.companyId ?? undefined;
    // Đã có sẵn dto.documentId → kiểm tra đúng doanh nghiệp rồi dùng luôn
    let docId = dto?.documentId;

    if (docId && resolvedCompanyId) {
      const existingDoc = await this.prisma.document.findFirst({
        where: { id: docId, companyId: resolvedCompanyId },
      });
      if (!existingDoc) {
        throw new NotFoundException(
          `Không tìm thấy tài liệu minh chứng với ID #${docId}`,
        );
      }
    }

    // Có upload file mới → tạo dòng mới trong bảng Document, lấy id.
    if (!docId && file) {
      const newDoc = await this.prisma.document.create({
        data: {
          companyId: resolvedCompanyId ?? null,
          documentName: dto?.documentName?.trim() || file.originalname,
          filePath: getDocRelPath(file.filename),
          fileType: file.mimetype || 'application/octet-stream',
          fileSize: BigInt(file.size),
          documentType: 'ACCEPTANCE_EVIDENCE',
          uploadedBy: userId || null,
        },
      });
      docId = newDoc.id;
    }
    // Có gửi link dto.filePath → cũng tạo dòng mới trong bảng Document, lấy id.
    else if (!docId && dto?.filePath) {
      const newDoc = await this.prisma.document.create({
        data: {
          companyId: resolvedCompanyId ?? null,
          documentName:
            dto.documentName ||
            `Minh chứng nghiệm thu - ${existing.acceptanceCode}`,
          filePath: dto.filePath,
          fileType: dto.fileType || 'PDF',
          documentType: 'ACCEPTANCE_EVIDENCE',
          uploadedBy: userId || null,
        },
      });
      docId = newDoc.id;
    }

    if (!docId) {
      throw new BadRequestException(
        'Vui lòng tải tệp minh chứng (file) hoặc cung cấp documentId / filePath',
      );
    }

    // gắn docId vào hồ sơ nghiệm thu
    const updated = await this.prisma.acceptanceRecord.update({
      where: { id },
      data: {
        evidenceDocumentId: docId,
      },
      include: {
        evidenceDocument: true,
      },
    });

    await this.prisma.activityLog.create({
      data: {
        companyId: resolvedCompanyId ?? null,
        userId: userId || null,
        action: 'ATTACH_ACCEPTANCE_EVIDENCE',
        entityType: 'CONTRACT',
        entityId: existing.contractId,
        description: updated.evidenceDocument?.documentName
          ? `Đính kèm tài liệu minh chứng "${updated.evidenceDocument.documentName}" vào hồ sơ nghiệm thu ${existing.acceptanceCode}`
          : `Đính kèm tài liệu minh chứng vào hồ sơ nghiệm thu ${existing.acceptanceCode}`,
      },
    });

    return updated;
  }
}
