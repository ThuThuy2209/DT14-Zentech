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
import { Prisma } from '../../generated/prisma/client.js';
import {
  diffDaysFromTodayVn,
  getTodayVnDateUtc,
} from '../../common/utils/date-vn.util.js';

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
  // private enrichPeriod(period: any) {
  private enrichPeriod<T extends { dueDate: Date | string; status: string }>(
    period: T,
  ): T & { daysRemaining: number; computedStatus: string } {
    // So sánh ngày dueDate với ngày hiện tại theo múi giờ Việt Nam (GMT+7)
    const daysRemaining = diffDaysFromTodayVn(period.dueDate);

    let computedStatus = period.status;
    if (period.status !== 'COMPLETED' && period.status !== 'NOT_APPLICABLE') {
      if (daysRemaining < 0) {
        computedStatus = 'OVERDUE';
      } else if (daysRemaining <= 7) {
        computedStatus = 'UPCOMING';
      } else {
        computedStatus = 'PENDING';
      }
    }

    return {
      ...period,
      daysRemaining,
      computedStatus,
    };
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
    const where: any = {};
    if (query.obligationTypeId) {
      where.obligationTypeId = BigInt(query.obligationTypeId);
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
      periods: ob.periods.map((p) => this.enrichPeriod(p)),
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

    // lọc theo mã kỳ nghĩa vụ
    if (query.obligationTypeId) {
      where.obligation = {
        obligationTypeId: BigInt(query.obligationTypeId),
      };
    }

    // lọc theo năm/tháng (dựa vào hạn hoàn thành)
    if (query.year || query.month) {
      const targetYear = query.year || getTodayVnDateUtc().getUTCFullYear();
      const startMonth = query.month ? query.month - 1 : 0;
      const endMonth = query.month ? query.month : 12;

      // lọc các kỳ có hạn hoàn thành trong khoảng từ đầu tháng đến cuối tháng
      where.dueDate = {
        gte: new Date(Date.UTC(targetYear, startMonth, 1)), // ngày 1 của tháng (UTC)
        lte: new Date(Date.UTC(targetYear, endMonth, 0, 23, 59, 59, 999)), // ngày cuối cùng của tháng (UTC)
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
    const enriched = periods.map((p) => this.enrichPeriod(p));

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
      const type = await this.prisma.legalObligationType.findUnique({
        where: { id: BigInt(dto.obligationTypeId) },
      });
      if (!type) {
        throw new NotFoundException(
          `Không tìm thấy loại nghĩa vụ ID #${dto.obligationTypeId}`,
        );
      }
    }

    if (dto.periodName && !dto.dueDate) {
      throw new BadRequestException(
        'Vui lòng nhập hạn hoàn thành (dueDate) khi tạo kèm kỳ thực hiện!',
      );
    }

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
          applicability: dto.applicability || 'APPLICABLE',
          status: 'ACTIVE',
          ...(dto.periodName && dto.dueDate
            ? {
                periods: {
                  create: {
                    periodName: dto.periodName.trim(),
                    startDate: dto.startDate ? new Date(dto.startDate) : null,
                    dueDate: new Date(dto.dueDate),
                    status: 'PENDING',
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
        periods: obligation.periods.map((p) => this.enrichPeriod(p)),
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

    return this.prisma.$transaction(async (tx) => {
      const period = await tx.legalObligationPeriod.create({
        data: {
          obligationId,
          periodName: dto.periodName.trim(),
          startDate: dto.startDate ? new Date(dto.startDate) : null,
          dueDate: new Date(dto.dueDate),
          status: 'PENDING',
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

      return this.enrichPeriod(period);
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
      const doc = await this.prisma.document.findUnique({
        where: { id: dto.evidenceDocumentId },
      });
      if (!doc) {
        throw new NotFoundException(
          `Không tìm thấy tài liệu bằng chứng ID #${dto.evidenceDocumentId}`,
        );
      }
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.legalObligationPeriod.update({
        where: { id: periodId },
        data: {
          status: 'COMPLETED',
          completedDate: dto.completedDate
            ? new Date(dto.completedDate)
            : getTodayVnDateUtc(),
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

      return this.enrichPeriod(updated);
    });
  }
}
