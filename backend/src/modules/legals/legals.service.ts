import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import {
  CreateLegalObligationDto,
  CreateObligationPeriodDto,
} from './dto/create-legal-obligation.dto.js';
import { FilterLegalObligationDto } from './dto/filter-legal-obligation.dto.js';
import { CompleteObligationPeriodDto } from './dto/complete-obligation-period.dto.js';
import { UpdateLegalObligationDto } from './dto/update-legal-obligation.dto.js';
import { UpdateObligationPeriodDto } from './dto/update-obligation-period.dto.js';
import { Prisma } from '../../generated/prisma/client.js';
import {
  assertValidDateRange,
  diffVnDaysFromToday,
  getTodayVnDate,
  getVnYear,
  toVnDate,
} from '../../common/utils/date-vn.util.js';
import {
  LegalApplicability,
  LegalPeriodStatus,
  RecordStatus,
} from '../../common/constants/status.constant.js';

// 1. Định nghĩa kiểu dữ liệu trả về của một kỳ kèm các quan hệ (để dễ đọc & tái sử dụng)
export type LegalObligationPeriodItem = Prisma.LegalObligationPeriodGetPayload<{
  include: {
    obligation: {
      include: {
        obligationType: true;
      };
    };
    evidenceDocument: {
      select: {
        id: true;
        documentName: true;
        filePath: true;
      };
    };
  };
}>;

// Kiểu dữ liệu sau khi đã tính toán thêm daysRemaining và computedStatus
export type EnrichedLegalObligationPeriod = LegalObligationPeriodItem & {
  daysRemaining: number;
  computedStatus: string;
};

@Injectable()
export class LegalsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Tính số ngày còn lại đến hạn và trạng thái thực tế của kỳ nghĩa vụ
   */
  private enrichPeriod<T extends { dueDate: Date | string; status: string }>(
    period: T,
    applicability?: string | null,
  ): T & { daysRemaining: number; computedStatus: string } {
    // So sánh ngày dueDate với ngày hiện tại theo múi giờ Việt Nam (GMT+7)
    const daysRemaining = diffVnDaysFromToday(period.dueDate);

    if (
      period.status === LegalPeriodStatus.COMPLETED ||
      period.status === LegalPeriodStatus.NOT_APPLICABLE
    ) {
      return { ...period, daysRemaining, computedStatus: period.status };
    }

    let computedStatus: string;
    if (applicability === LegalApplicability.NOT_APPLICABLE) {
      computedStatus = LegalPeriodStatus.NOT_APPLICABLE;
    } else if (applicability === LegalApplicability.NEEDS_VERIFICATION) {
      // Nghĩa vụ chưa xác minh: không coi hạn là hạn chính thức để tránh báo quá hạn/sắp hạn sai
      computedStatus = LegalApplicability.NEEDS_VERIFICATION;
    } else if (daysRemaining < 0) {
      computedStatus = 'OVERDUE';
    } else if (daysRemaining <= 7) {
      computedStatus = 'UPCOMING';
    } else if (period.status === LegalPeriodStatus.IN_PROGRESS) {
      computedStatus = LegalPeriodStatus.IN_PROGRESS;
    } else {
      computedStatus = LegalPeriodStatus.PENDING;
    }

    return {
      ...period,
      daysRemaining,
      computedStatus,
    };
  }

  private async assertObligationTypeExists(typeId: number) {
    const type = await this.prisma.legalObligationType.findUnique({
      where: { id: BigInt(typeId) },
    });
    if (!type) {
      throw new NotFoundException(`Không tìm thấy loại nghĩa vụ ID #${typeId}`);
    }
  }

  // tìm kiếm minh chứng trong tài liệu
  private async assertDocumentExists(documentId: number) {
    const doc = await this.prisma.document.findUnique({
      where: { id: documentId },
    });
    if (!doc) {
      throw new NotFoundException(
        `Không tìm thấy tài liệu bằng chứng ID #${documentId}`,
      );
    }
  }

  /**
   * Lấy danh mục loại nghĩa vụ pháp lý (Thuế, BHXH, Báo cáo tài chính...)
   */
  async getTypes() {
    return this.prisma.legalObligationType.findMany({
      where: { isActive: true }, // chỉ lấy loại nghĩa vụ đang kích hoạt
      orderBy: { id: 'asc' },
    });
  }

  /**
   * Lấy danh sách nghĩa vụ pháp lý kèm các kỳ thực hiện
   */
  async findAll(query: FilterLegalObligationDto) {
    const where: Prisma.LegalObligationWhereInput = {};
    if (query.obligationTypeId) {
      where.obligationTypeId = BigInt(query.obligationTypeId);
    }
    if (query.applicability) {
      where.applicability = query.applicability.toUpperCase();
    }
    if (query.frequencyType) {
      where.frequencyType = query.frequencyType.toUpperCase();
    }
    if (query.status) {
      where.status = query.status.toUpperCase();
    }

    const obligations = await this.prisma.legalObligation.findMany({
      where,
      include: {
        obligationType: true, // lấy thông tin loại nghĩa vụ
        periods: {
          // lấy các kỳ thực hiện kèm chứng từ bằng chứng
          orderBy: { dueDate: 'asc' },
          include: {
            evidenceDocument: {
              select: {
                id: true,
                documentName: true,
                filePath: true,
              },
            },
          },
        },
      },
      orderBy: { id: 'desc' },
    });

    return obligations.map((ob) => ({
      ...ob,
      periods: ob.periods.map((p) => this.enrichPeriod(p, ob.applicability)),
    }));
  }

  /**
   * Lấy danh sách các kỳ thực hiện nghĩa vụ (phục vụ Lịch nghĩa vụ & nhắc hạn)
   */

  async getPeriods(
    query: FilterLegalObligationDto,
  ): Promise<EnrichedLegalObligationPeriod[]> {
    // const where: any = {};
    const where: Prisma.LegalObligationPeriodWhereInput = {};

    // Lọc theo thông tin nghĩa vụ cha (loại nghĩa vụ, tính áp dụng, tần suất)
    const obligationWhere: Prisma.LegalObligationWhereInput = {};
    if (query.obligationTypeId) {
      obligationWhere.obligationTypeId = BigInt(query.obligationTypeId);
    }
    if (query.applicability) {
      obligationWhere.applicability = query.applicability.toUpperCase();
    }
    if (query.frequencyType) {
      obligationWhere.frequencyType = query.frequencyType.toUpperCase();
    }
    if (Object.keys(obligationWhere).length > 0) {
      where.obligation = obligationWhere;
    }

    // lọc theo năm/tháng (dựa vào hạn hoàn thành)
    if (query.year || query.month) {
      const targetYear = query.year || getVnYear();
      const startMonth = query.month ? query.month - 1 : 0;
      const endMonth = query.month ? query.month : 12;

      // lọc các kỳ (@db.Date) có hạn hoàn thành trong khoảng từ đầu tháng đến cuối tháng
      where.dueDate = {
        gte: new Date(Date.UTC(targetYear, startMonth, 1)),
        lte: new Date(Date.UTC(targetYear, endMonth, 0)),
      };
    }

    const periods = await this.prisma.legalObligationPeriod.findMany({
      where,
      include: {
        obligation: {
          include: {
            obligationType: true,
          },
        },
        evidenceDocument: {
          select: {
            id: true,
            documentName: true,
            filePath: true,
          },
        },
      },
      orderBy: { dueDate: 'asc' },
    });

    // tính số ngày còn lại và trạng thái thực tế của từng kỳ
    const enriched = periods.map((p) =>
      this.enrichPeriod(p, p.obligation?.applicability),
    );

    // lọc theo trạng thái nếu có
    if (query.status) {
      const targetStatus = query.status.toUpperCase();
      return enriched.filter(
        (p) => p.status === targetStatus || p.computedStatus === targetStatus,
      );
    }

    return enriched;
  }

  /**
   * Tạo nghĩa vụ pháp lý mới (tùy chọn tạo luôn kỳ hạn đầu tiên)
   */
  async create(dto: CreateLegalObligationDto, userId?: number) {
    if (dto.obligationTypeId) {
      await this.assertObligationTypeExists(dto.obligationTypeId);
    }

    if (dto.periodName && !dto.dueDate) {
      throw new BadRequestException(
        'Vui lòng nhập hạn hoàn thành (dueDate) khi tạo kèm kỳ thực hiện!',
      );
    }

    assertValidDateRange(
      dto.startDate,
      dto.dueDate,
      'Ngày bắt đầu kỳ',
      'Hạn hoàn thành',
    );

    return this.prisma.$transaction(async (tx) => {
      const obligation = await tx.legalObligation.create({
        data: {
          obligationName: dto.obligationName.trim(),
          obligationTypeId: dto.obligationTypeId
            ? BigInt(dto.obligationTypeId)
            : null,
          frequencyType: dto.frequencyType || 'QUARTERLY',
          description: dto.description,
          legalBasis: dto.legalBasis,
          sourceUrl: dto.sourceUrl,
          applicability: dto.applicability || LegalApplicability.APPLICABLE,
          status: RecordStatus.ACTIVE,
          ...(dto.periodName && dto.dueDate
            ? {
                periods: {
                  create: {
                    periodName: dto.periodName.trim(),
                    startDate: dto.startDate ? toVnDate(dto.startDate) : null,
                    dueDate: toVnDate(dto.dueDate),
                    status: LegalPeriodStatus.PENDING,
                    note: dto.note,
                  },
                },
              }
            : {}),
        },
        include: {
          obligationType: true,
          periods: true,
        },
      });

      await tx.activityLog.create({
        data: {
          userId: userId || null,
          action: 'CREATE_LEGAL_OBLIGATION',
          entityType: 'LEGAL_OBLIGATION',
          entityId: obligation.id,
          description: `Đã thêm nghĩa vụ pháp lý: ${obligation.obligationName}`,
        },
      });

      return {
        ...obligation,
        periods: obligation.periods.map((p) =>
          this.enrichPeriod(p, obligation.applicability),
        ),
      };
    });
  }

  /**
   * Cập nhật thông tin nghĩa vụ pháp lý và trạng thái xác minh/áp dụng
   */
  async update(id: number, dto: UpdateLegalObligationDto, userId?: number) {
    const existing = await this.prisma.legalObligation.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException(`Không tìm thấy nghĩa vụ pháp lý ID #${id}`);
    }

    if (dto.obligationTypeId) {
      await this.assertObligationTypeExists(dto.obligationTypeId);
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.legalObligation.update({
        where: { id },
        data: {
          ...(dto.obligationName !== undefined && {
            obligationName: dto.obligationName.trim(),
          }),
          ...(dto.obligationTypeId !== undefined && {
            obligationTypeId: dto.obligationTypeId
              ? BigInt(dto.obligationTypeId)
              : null,
          }),
          ...(dto.frequencyType !== undefined && {
            frequencyType: dto.frequencyType,
          }),
          ...(dto.description !== undefined && {
            description: dto.description,
          }),
          ...(dto.legalBasis !== undefined && { legalBasis: dto.legalBasis }),
          ...(dto.sourceUrl !== undefined && { sourceUrl: dto.sourceUrl }),
          ...(dto.applicability !== undefined && {
            applicability: dto.applicability,
          }),
          ...(dto.status !== undefined && { status: dto.status }),
        },
        include: {
          obligationType: true,
          periods: {
            orderBy: { dueDate: 'asc' },
            include: {
              evidenceDocument: {
                select: { id: true, documentName: true, filePath: true },
              },
            },
          },
        },
      });

      await tx.activityLog.create({
        data: {
          userId: userId || null,
          action: 'UPDATE_LEGAL_OBLIGATION',
          entityType: 'LEGAL_OBLIGATION',
          entityId: id,
          description: `Cập nhật nghĩa vụ pháp lý "${updated.obligationName}" (Áp dụng: ${updated.applicability})`,
        },
      });

      return {
        ...updated,
        periods: updated.periods.map((p) =>
          this.enrichPeriod(p, updated.applicability),
        ),
      };
    });
  }

  /**
   * Thêm kỳ thực hiện mới cho một nghĩa vụ pháp lý sẵn có
   */
  async addPeriod(
    obligationId: number,
    dto: CreateObligationPeriodDto,
    userId?: number,
  ) {
    const obligation = await this.prisma.legalObligation.findUnique({
      where: { id: obligationId },
    });
    if (!obligation) {
      throw new NotFoundException(
        `Không tìm thấy nghĩa vụ pháp lý ID #${obligationId}`,
      );
    }

    assertValidDateRange(
      dto.startDate,
      dto.dueDate,
      'Ngày bắt đầu kỳ',
      'Hạn hoàn thành',
    );

    return this.prisma.$transaction(async (tx) => {
      const period = await tx.legalObligationPeriod.create({
        data: {
          obligationId,
          periodName: dto.periodName.trim(),
          startDate: dto.startDate ? toVnDate(dto.startDate) : null,
          dueDate: toVnDate(dto.dueDate),
          status: LegalPeriodStatus.PENDING,
          note: dto.note,
        },
      });

      await tx.activityLog.create({
        data: {
          userId: userId || null,
          action: 'CREATE_LEGAL_OBLIGATION_PERIOD',
          entityType: 'LEGAL_OBLIGATION_PERIOD',
          entityId: period.id,
          description: `Đã thêm kỳ "${period.periodName}" cho nghĩa vụ "${obligation.obligationName}"`,
        },
      });

      return this.enrichPeriod(period, obligation.applicability);
    });
  }

  /**
   * Cập nhật kỳ thực hiện (thay đổi hạn, lưu trạng thái đang thực hiện/không áp dụng...)
   */
  async updatePeriod(
    periodId: number,
    dto: UpdateObligationPeriodDto,
    userId?: number,
  ) {
    const existing = await this.prisma.legalObligationPeriod.findUnique({
      where: { id: periodId },
      include: { obligation: true },
    });
    if (!existing) {
      throw new NotFoundException(
        `Không tìm thấy kỳ nghĩa vụ pháp lý ID #${periodId}`,
      );
    }

    if (dto.evidenceDocumentId) {
      await this.assertDocumentExists(dto.evidenceDocumentId);
    }

    const nextStartDate =
      dto.startDate !== undefined
        ? toVnDate(dto.startDate)
        : existing.startDate;
    const nextDueDate =
      dto.dueDate !== undefined ? toVnDate(dto.dueDate) : existing.dueDate;
    assertValidDateRange(
      nextStartDate,
      nextDueDate,
      'Ngày bắt đầu kỳ',
      'Hạn hoàn thành',
    );

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.legalObligationPeriod.update({
        where: { id: periodId },
        data: {
          ...(dto.periodName !== undefined && {
            periodName: dto.periodName.trim(),
          }),
          ...(dto.startDate !== undefined && {
            startDate: toVnDate(dto.startDate),
          }),
          ...(dto.dueDate !== undefined && {
            dueDate: toVnDate(dto.dueDate),
          }),
          ...(dto.status !== undefined && { status: dto.status }),
          ...(dto.status === LegalPeriodStatus.COMPLETED &&
            !existing.completedDate && { completedDate: getTodayVnDate() }),
          ...(dto.status !== undefined &&
            dto.status !== LegalPeriodStatus.COMPLETED && {
              completedDate: null,
            }),
          ...(dto.evidenceDocumentId !== undefined && {
            evidenceDocumentId: dto.evidenceDocumentId,
          }),
          ...(dto.note !== undefined && { note: dto.note }),
        },
        include: {
          obligation: {
            include: { obligationType: true },
          },
          evidenceDocument: {
            select: { id: true, documentName: true, filePath: true },
          },
        },
      });

      await tx.activityLog.create({
        data: {
          userId: userId || null,
          action: 'UPDATE_LEGAL_OBLIGATION_PERIOD',
          entityType: 'LEGAL_OBLIGATION_PERIOD',
          entityId: periodId,
          description: `Cập nhật kỳ "${updated.periodName}" của nghĩa vụ "${existing.obligation.obligationName}" (Trạng thái: ${updated.status})`,
        },
      });

      return this.enrichPeriod(updated, updated.obligation?.applicability);
    });
  }

  /**
   * Đánh dấu hoàn thành kỳ nghĩa vụ và đính kèm chứng từ bằng chứng
   */
  async completePeriod(
    periodId: number,
    dto: CompleteObligationPeriodDto,
    userId?: number,
  ) {
    const existing = await this.prisma.legalObligationPeriod.findUnique({
      where: { id: periodId },
      include: { obligation: true },
    });
    if (!existing) {
      throw new NotFoundException(
        `Không tìm thấy kỳ nghĩa vụ pháp lý ID #${periodId}`,
      );
    }

    if (dto.evidenceDocumentId) {
      await this.assertDocumentExists(dto.evidenceDocumentId);
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.legalObligationPeriod.update({
        where: { id: periodId },
        data: {
          status: LegalPeriodStatus.COMPLETED,
          completedDate: dto.completedDate
            ? toVnDate(dto.completedDate)
            : getTodayVnDate(),
          evidenceDocumentId:
            dto.evidenceDocumentId ?? existing.evidenceDocumentId,
          note: dto.note ?? existing.note,
        },
        include: {
          obligation: {
            include: { obligationType: true },
          },
          evidenceDocument: {
            select: {
              id: true,
              documentName: true,
              filePath: true,
            },
          },
        },
      });

      await tx.activityLog.create({
        data: {
          userId: userId || null,
          action: 'COMPLETE_LEGAL_OBLIGATION_PERIOD',
          entityType: 'LEGAL_OBLIGATION_PERIOD',
          entityId: periodId,
          description: `Đã hoàn thành nghĩa vụ "${existing.obligation.obligationName}" (${existing.periodName})`,
        },
      });

      return this.enrichPeriod(updated, updated.obligation?.applicability);
    });
  }
}
