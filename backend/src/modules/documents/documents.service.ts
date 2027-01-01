import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { PrismaService } from '../../prisma/prisma.service.js';
import { Prisma } from '../../generated/prisma/client.js';
import { UploadDocumentDto } from './dto/upload-document.dto.js';
import { FilterDocumentDto } from './dto/filter-document.dto.js';
import {
  DOC_UPLOAD_DIR,
  getDocRelPath,
  normalizeFilename,
  resolveUploadPath,
} from './multer.config.js';
import { formatDocumentType } from '../../common/utils/activity-log-format.util.js';

const DOCUMENT_TYPE_GROUPS: Record<string, string[]> = {
  CONTRACT: ['CONTRACT'],
  INVOICE: ['INVOICE', 'PURCHASE_INVOICE'],
  ACCEPTANCE: ['ACCEPTANCE', 'ACCEPTANCE_EVIDENCE'],
  TAX: ['TAX', 'LEGAL_EVIDENCE', 'LEGAL'],
  OTHER: ['OTHER', 'EMAIL_ATTACHMENT'],
};

function buildDocumentSummaryCounts(
  groups: Array<{ documentType: string | null; _count: { _all: number } }>,
) {
  const summary = {
    totalAll: 0,
    contractCount: 0,
    invoiceCount: 0,
    acceptanceCount: 0,
    taxLegalCount: 0,
    otherCount: 0,
  };

  for (const group of groups) {
    const count = group._count._all;
    const type = (group.documentType || 'OTHER').trim().toUpperCase();
    summary.totalAll += count;

    if (DOCUMENT_TYPE_GROUPS.CONTRACT.includes(type)) summary.contractCount += count;
    else if (DOCUMENT_TYPE_GROUPS.INVOICE.includes(type)) summary.invoiceCount += count;
    else if (DOCUMENT_TYPE_GROUPS.ACCEPTANCE.includes(type)) summary.acceptanceCount += count;
    else if (DOCUMENT_TYPE_GROUPS.TAX.includes(type)) summary.taxLegalCount += count;
    else summary.otherCount += count;
  }

  return summary;
}

@Injectable()
export class DocumentsService {
  constructor(private readonly prisma: PrismaService) {}

  // ghi đè trường fileSize kiểu bigint sang number 
  private serializeDocument<T extends { fileSize: bigint | null }>(doc: T) {
    return {
      ...doc,
      fileSize: doc.fileSize !== null ? Number(doc.fileSize) : null,
    };
  }

  /**
   * Tải lên tài liệu/chứng từ mới và lưu vào bảng documents
   */
  async upload(
    file: Express.Multer.File,
    dto: UploadDocumentDto,
    userId?: number,
    companyId?: number,
  ) {
    if (!file) {
      throw new BadRequestException('Vui lòng chọn tệp tài liệu để tải lên');
    }

    const cleanupUploadedFile = () => {
      if (file.path && fs.existsSync(file.path)) {
        try {
          // xóa tệp tạm thời nếu có lỗi xảy ra trong quá trình lưu vào DB
          fs.unlinkSync(file.path);
        } catch {
          // Bỏ qua nếu không thể xóa tệp tạm
        }
      }
    };

    try {
      if (dto.emailMessageId) {
        const emailMsg = await this.prisma.emailMessage.findFirst({
          where: {
            id: dto.emailMessageId,
            ...(companyId ? { emailAccount: { companyId } } : {}),
          },
        });
        if (!emailMsg) {
          throw new NotFoundException(
            `Không tìm thấy email đính kèm ID #${dto.emailMessageId}`,
          );
        }
      }

      const relFilePath = getDocRelPath(file.filename);
      const safeOriginalName = normalizeFilename(file.originalname);
      const documentName = dto.documentName?.trim() || safeOriginalName;
      const documentType = (dto.documentType?.trim() || 'OTHER').toUpperCase();

      return await this.prisma.$transaction(async (tx) => {
        const created = await tx.document.create({
          data: {
            companyId: companyId ?? null,
            documentName,
            filePath: relFilePath,
            fileType: file.mimetype || null,
            fileSize: BigInt(file.size),
            documentType,
            uploadedBy: userId ?? null,
            emailMessageId: dto.emailMessageId ?? null,
          },
          include: {
            uploader: {
              select: { id: true, username: true, fullName: true },
            },
          },
        });

        await tx.activityLog.create({
          data: {
            companyId: companyId ?? null,
            userId: userId ?? null,
            action: 'UPLOAD_DOCUMENT',
            entityType: 'DOCUMENT',
            entityId: created.id,
            description: `Tải lên tài liệu "${created.documentName}" (Loại: ${formatDocumentType(documentType)})`,
          },
        });

        return this.serializeDocument(created);
      });
    } catch (error) {
      cleanupUploadedFile();
      throw error;
    }
  }

  /**
   * Lấy danh sách tài liệu có phân trang và lọc theo loại/từ khóa
   */
  async findAll(query: FilterDocumentDto, companyId?: number) {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const tenantScope: Prisma.DocumentWhereInput = {};
    if (companyId) {
      tenantScope.companyId = companyId;
    }

    const where: Prisma.DocumentWhereInput = {};
    if (companyId) {
      where.companyId = companyId;
    }

    const type = query.documentType?.trim().toUpperCase();
    if (type) {
      where.documentType = DOCUMENT_TYPE_GROUPS[type]
        ? { in: DOCUMENT_TYPE_GROUPS[type] }
        : { equals: type, mode: 'insensitive' };
    }
    if (query.search?.trim()) {
      where.documentName = {
        contains: query.search.trim(),
        mode: 'insensitive',
      };
    }

    const [items, total, groupedCounts] = await Promise.all([
      this.prisma.document.findMany({
        where,
        include: {
          uploader: {
            select: { id: true, username: true, fullName: true },
          },
        },
        orderBy: [{ uploadedAt: 'desc' }, { id: 'desc' }],
        skip,
        take: limit,
      }),
      this.prisma.document.count({ where }),
      this.prisma.document.groupBy({
        by: ['documentType'],
        where: tenantScope,
        _count: { _all: true },
      }),
    ]);

    return {
      items: items.map((doc) => this.serializeDocument(doc)),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      summary: buildDocumentSummaryCounts(groupedCounts),
    };
  }

  /**
   * Xem thông tin chi tiết một tài liệu
   */
  async findOne(id: number, companyId?: number) {
    const includeRelations = {
      uploader: {
        select: { id: true, username: true, fullName: true },
      },
    };

    const doc = companyId
      ? await this.prisma.document.findFirst({
          where: { id, companyId },
          include: includeRelations,
        })
      : await this.prisma.document.findUnique({
          where: { id },
          include: includeRelations,
        });

    if (!doc) {
      throw new NotFoundException(`Không tìm thấy tài liệu ID #${id}`);
    }

    return this.serializeDocument(doc);
  }

  /**
   * Lấy đường dẫn tệp hợp lệ trên đĩa để tải về hoặc xem trực tiếp
   */
  async getFileForDownload(id: number, companyId?: number) {
    const doc = companyId
      ? await this.prisma.document.findFirst({
          where: { id, companyId },
        })
      : await this.prisma.document.findUnique({
          where: { id },
        });
    if (!doc) {
      throw new NotFoundException(`Không tìm thấy tài liệu ID #${id}`);
    }

    const absPath = resolveUploadPath(doc.filePath);
    if (!fs.existsSync(absPath)) {
      throw new NotFoundException(
        `Tệp vật lý của tài liệu "${doc.documentName}" không tồn tại trên hệ thống`,
      );
    }

    return {
      absPath,
      documentName: doc.documentName,
    };
  }

  /**
   * Xóa tài liệu nếu chưa bị gắn vào chứng từ hoặc kỳ nghĩa vụ nào
   */
  async remove(id: number, userId?: number, companyId?: number) {
    const includeRelations = {
      _count: {
        select: {
          purchaseInvoices: true,
          contracts: true,
          signedContractRequests: true,
          acceptanceRecords: true,
          salesInvoices: true,
          expenses: true,
          legalObligationPeriods: true,
        },
      },
    };

    const existing = companyId
      ? await this.prisma.document.findFirst({
          where: { id, companyId },
          include: includeRelations,
        })
      : await this.prisma.document.findUnique({
          where: { id },
          include: includeRelations,
        });

    if (!existing) {
      throw new NotFoundException(`Không tìm thấy tài liệu ID #${id}`);
    }

    const refTotal = Object.values(existing._count).reduce(
      (sum, count) => sum + count,
      0,
    );
    if (refTotal > 0) {
      throw new BadRequestException(
        'Tài liệu đang được liên kết với chứng từ hoặc kỳ nghĩa vụ pháp lý, không thể xóa',
      );
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.document.delete({ where: { id } });
      await tx.activityLog.create({
        data: {
          companyId: companyId ?? null,
          userId: userId ?? null,
          action: 'DELETE_DOCUMENT',
          entityType: 'DOCUMENT',
          entityId: id,
          description: `Xóa tài liệu "${existing.documentName}"`,
        },
      });
    });

    // Chỉ xóa file vật lý trong uploads/documents để tránh đụng tới bộ mock_invoices
    const managedUploadRoot = path.resolve(process.cwd(), DOC_UPLOAD_DIR);
    try {
      const absPath = resolveUploadPath(existing.filePath, DOC_UPLOAD_DIR);
      if (
        absPath.startsWith(managedUploadRoot + path.sep) &&
        fs.existsSync(absPath)
      ) {
        fs.unlinkSync(absPath);
      }
    } catch {
      // Bỏ qua nếu tệp nằm ngoài thư mục uploads/documents (VD: uploads/mock_invoices)
    }

    return { deletedId: id };
  }
}
