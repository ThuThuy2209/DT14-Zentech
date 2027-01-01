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
  getTodayVnDate,
  getVnYear,
  toVnDate,
} from '../../common/utils/date-vn.util.js';
import {
  ApprovalStatus,
  ApprovalType,
  LegalApplicability,
  LegalPeriodStatus,
  RecordStatus,
} from '../../common/constants/status.constant.js';
import {
  buildActiveObligationWhere,
  evaluateLegalPeriodStatus,
} from './utils/legal-period-status.util.js';

const EVIDENCE_DOCUMENT_SELECT = {
  id: true,
  documentName: true,
  filePath: true,
} as const;

const PERIOD_DETAIL_INCLUDE = {
  obligation: {
    include: {
      obligationType: true,
    },
  },
  evidenceDocument: {
    select: EVIDENCE_DOCUMENT_SELECT,
  },
} as const;

const OBLIGATION_DETAIL_INCLUDE = {
  obligationType: true,
  periods: {
    orderBy: { dueDate: 'asc' as const },
    include: {
      evidenceDocument: {
        select: EVIDENCE_DOCUMENT_SELECT,
      },
    },
  },
} as const;

type DbClient = Prisma.TransactionClient | PrismaService;

export type LegalObligationPeriodItem = Prisma.LegalObligationPeriodGetPayload<{
  include: typeof PERIOD_DETAIL_INCLUDE;
}>;

export type EnrichedLegalObligationPeriod = LegalObligationPeriodItem & {
  daysRemaining: number;
  computedStatus: string;
};

@Injectable()
export class LegalsService {
  constructor(private readonly prisma: PrismaService) {}

  private enrichPeriod<T extends { dueDate: Date | string; status: string }>(
    period: T,
    applicability?: string | null,
  ): T & { daysRemaining: number; computedStatus: string } {
    const { daysRemaining, computedStatus } = evaluateLegalPeriodStatus(
      period,
      applicability,
    );
    return {
      ...period,
      daysRemaining,
      computedStatus,
    };
  }

  private requireNonEmptyTrimmed(value: string, label: string): string {
    const trimmed = value.trim();
    if (!trimmed) {
      throw new BadRequestException(`${label} không được để trống`);
    }
    return trimmed;
  }

  private assertSafeSourceUrl(sourceUrl?: string | null): string | undefined {
    if (sourceUrl === undefined) return undefined;
    if (sourceUrl === null) return '';
    const trimmed = sourceUrl.trim();
    if (!trimmed) return '';
    if (!/^https?:\/\//i.test(trimmed)) {
      throw new BadRequestException(
        'Đường dẫn văn bản nguồn phải bắt đầu bằng http:// hoặc https://',
      );
    }
    return trimmed;
  }

  private async assertObligationTypeExists(typeId: number) {
    const type = await this.prisma.legalObligationType.findUnique({
      where: { id: BigInt(typeId) },
    });
    if (!type || !type.isActive) {
      throw new NotFoundException(
        `Không tìm thấy loại nghĩa vụ đang hoạt động ID #${typeId}`,
      );
    }
  }

  private async assertDocumentExists(documentId: number, companyId?: number) {
    const doc = await this.prisma.document.findFirst({
      where: { id: documentId, ...(companyId ? { companyId } : {}) },
      select: { id: true },
    });
    if (!doc) {
      throw new NotFoundException(
        `Không tìm thấy tài liệu bằng chứng ID #${documentId}`,
      );
    }
  }

  private async findObligationOrThrow(
    client: DbClient,
    id: number,
    companyId?: number,
  ) {
    const existing = await client.legalObligation.findFirst({
      where: { id, ...(companyId ? { companyId } : {}) },
    });
    if (!existing) {
      throw new NotFoundException(`Không tìm thấy nghĩa vụ pháp lý ID #${id}`);
    }
    return existing;
  }

  private async findPeriodOrThrow(
    client: DbClient,
    periodId: number,
    companyId?: number,
  ) {
    const existing = await client.legalObligationPeriod.findFirst({
      where: {
        id: periodId,
        ...(companyId ? { obligation: { companyId } } : {}),
      },
      include: { obligation: true },
    });
    if (!existing) {
      throw new NotFoundException(
        `Không tìm thấy kỳ nghĩa vụ pháp lý ID #${periodId}`,
      );
    }
    return existing;
  }

  private async assertNoApprovedTaxDeclaration(
    client: DbClient,
    periodIds: number[],
    companyId: number | undefined,
    errorPrefix: string,
  ) {
    if (periodIds.length === 0) return;
    const approvedTaxRef = await client.approvalRequest.findFirst({
      where: {
        approvalType: ApprovalType.TAX_DECLARATION,
        status: ApprovalStatus.APPROVED,
        referenceId: { in: periodIds },
        ...(companyId ? { companyId } : {}),
      },
      select: { id: true, title: true },
    });
    if (approvedTaxRef) {
      throw new BadRequestException(`${errorPrefix} ("${approvedTaxRef.title}").`);
    }
  }

  private async detachTaxDeclarationRefs(
    tx: Prisma.TransactionClient,
    periodIds: number[],
    companyId?: number,
  ) {
    if (periodIds.length === 0) return;
    await tx.approvalRequest.updateMany({
      where: {
        approvalType: ApprovalType.TAX_DECLARATION,
        referenceId: { in: periodIds },
        ...(companyId ? { companyId } : {}),
      },
      data: { referenceId: null },
    });
  }

  private async recordActivity(
    tx: Prisma.TransactionClient,
    companyId: number | undefined,
    userId: number | undefined,
    action: string,
    entityType: 'LEGAL_OBLIGATION' | 'LEGAL_OBLIGATION_PERIOD',
    entityId: number,
    description: string,
  ) {
    await tx.activityLog.create({
      data: {
        companyId: companyId ?? null,
        userId: userId || null,
        action,
        entityType,
        entityId,
        description,
      },
    });
  }

  /**
   * Lấy danh mục loại nghĩa vụ pháp lý dùng chung đang kích hoạt
   */
  async getTypes() {
    return this.prisma.legalObligationType.findMany({
      where: { isActive: true },
      orderBy: { id: 'asc' },
    });
  }

  /**
   * Lấy danh sách nghĩa vụ pháp lý (cả đang theo dõi và ngừng theo dõi) kèm các kỳ thực hiện
   */
  async findAll(query: FilterLegalObligationDto, companyId?: number) {
    const where: Prisma.LegalObligationWhereInput = {};
    if (companyId) {
      where.companyId = companyId;
    }
    if (query.obligationTypeId) {
      where.obligationTypeId = BigInt(query.obligationTypeId);
    }
    if (query.applicability) {
      where.applicability = query.applicability.trim().toUpperCase();
    }
    if (query.frequencyType) {
      where.frequencyType = query.frequencyType.trim().toUpperCase();
    }
    if (query.status) {
      where.status = query.status.trim().toUpperCase();
    }

    const obligations = await this.prisma.legalObligation.findMany({
      where,
      include: OBLIGATION_DETAIL_INCLUDE,
      orderBy: { id: 'desc' },
    });

    return obligations.map((ob) => ({
      ...ob,
      periods: ob.periods.map((p) => this.enrichPeriod(p, ob.applicability)),
    }));
  }

  /**
   * Lấy lịch các kỳ thực hiện của những nghĩa vụ đang theo dõi (ACTIVE)
   */
  async getPeriods(
    query: FilterLegalObligationDto,
    companyId?: number,
  ): Promise<EnrichedLegalObligationPeriod[]> {
    const obligationWhere: Prisma.LegalObligationWhereInput = {
      ...buildActiveObligationWhere(companyId),
    };
    if (query.obligationTypeId) {
      obligationWhere.obligationTypeId = BigInt(query.obligationTypeId);
    }
    if (query.applicability) {
      obligationWhere.applicability = query.applicability.trim().toUpperCase();
    }
    if (query.frequencyType) {
      obligationWhere.frequencyType = query.frequencyType.trim().toUpperCase();
    }

    const where: Prisma.LegalObligationPeriodWhereInput = {
      obligation: obligationWhere,
    };

    if (query.year || query.month) {
      const targetYear = query.year || getVnYear();
      const startMonth = query.month ? query.month - 1 : 0;
      const endMonth = query.month ? query.month : 12;

      where.dueDate = {
        gte: new Date(Date.UTC(targetYear, startMonth, 1)),
        lte: new Date(Date.UTC(targetYear, endMonth, 0)),
      };
    }

    const periods = await this.prisma.legalObligationPeriod.findMany({
      where,
      include: PERIOD_DETAIL_INCLUDE,
      orderBy: { dueDate: 'asc' },
    });

    const enriched = periods.map((p) =>
      this.enrichPeriod(p, p.obligation?.applicability),
    );

    if (query.status) {
      const targetStatus = query.status.trim().toUpperCase();
      return enriched.filter((p) => p.computedStatus === targetStatus);
    }

    return enriched;
  }

  /**
   * Tạo nghĩa vụ pháp lý mới (tùy chọn tạo luôn kỳ hạn đầu tiên)
   */
  async create(
    dto: CreateLegalObligationDto,
    userId?: number,
    companyId?: number,
  ) {
    const obligationName = this.requireNonEmptyTrimmed(
      dto.obligationName,
      'Tên nghĩa vụ pháp lý',
    );
    const sourceUrl = this.assertSafeSourceUrl(dto.sourceUrl);
    const periodName = dto.periodName?.trim() || undefined;

    if (dto.obligationTypeId) {
      await this.assertObligationTypeExists(dto.obligationTypeId);
    }

    if (periodName && !dto.dueDate) {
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
          companyId: companyId ?? null,
          obligationName,
          obligationTypeId: dto.obligationTypeId
            ? BigInt(dto.obligationTypeId)
            : null,
          frequencyType: dto.frequencyType?.trim().toUpperCase() || 'QUARTERLY',
          description: dto.description?.trim(),
          legalBasis: dto.legalBasis?.trim(),
          sourceUrl: sourceUrl || undefined,
          applicability: dto.applicability || LegalApplicability.APPLICABLE,
          status: RecordStatus.ACTIVE,
          ...(periodName && dto.dueDate
            ? {
                periods: {
                  create: {
                    periodName,
                    startDate: dto.startDate ? toVnDate(dto.startDate) : null,
                    dueDate: toVnDate(dto.dueDate),
                    status: LegalPeriodStatus.PENDING,
                    note: dto.note?.trim(),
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

      await this.recordActivity(
        tx,
        companyId,
        userId,
        'CREATE_LEGAL_OBLIGATION',
        'LEGAL_OBLIGATION',
        obligation.id,
        `Đã thêm nghĩa vụ pháp lý: ${obligation.obligationName}`,
      );

      return {
        ...obligation,
        periods: obligation.periods.map((p) =>
          this.enrichPeriod(p, obligation.applicability),
        ),
      };
    });
  }

  /**
   * Cập nhật thông tin nghĩa vụ pháp lý và trạng thái xác minh/áp dụng/theo dõi
   */
  async update(
    id: number,
    dto: UpdateLegalObligationDto,
    userId?: number,
    companyId?: number,
  ) {
    await this.findObligationOrThrow(this.prisma, id, companyId);

    const obligationName =
      dto.obligationName !== undefined
        ? this.requireNonEmptyTrimmed(
            dto.obligationName,
            'Tên nghĩa vụ pháp lý',
          )
        : undefined;
    const sourceUrl = this.assertSafeSourceUrl(dto.sourceUrl);

    if (dto.obligationTypeId) {
      await this.assertObligationTypeExists(dto.obligationTypeId);
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.legalObligation.update({
        where: { id },
        data: {
          ...(obligationName !== undefined && { obligationName }),
          ...(dto.obligationTypeId !== undefined && {
            obligationTypeId: dto.obligationTypeId
              ? BigInt(dto.obligationTypeId)
              : null,
          }),
          ...(dto.frequencyType !== undefined && {
            frequencyType: dto.frequencyType.trim().toUpperCase(),
          }),
          ...(dto.description !== undefined && {
            description: dto.description.trim(),
          }),
          ...(dto.legalBasis !== undefined && {
            legalBasis: dto.legalBasis.trim(),
          }),
          ...(sourceUrl !== undefined && { sourceUrl }),
          ...(dto.applicability !== undefined && {
            applicability: dto.applicability,
          }),
          ...(dto.status !== undefined && { status: dto.status }),
        },
        include: OBLIGATION_DETAIL_INCLUDE,
      });

      await this.recordActivity(
        tx,
        companyId,
        userId,
        'UPDATE_LEGAL_OBLIGATION',
        'LEGAL_OBLIGATION',
        id,
        `Cập nhật nghĩa vụ pháp lý "${updated.obligationName}"`,
      );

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
    companyId?: number,
  ) {
    const obligation = await this.findObligationOrThrow(
      this.prisma,
      obligationId,
      companyId,
    );
    const periodName = this.requireNonEmptyTrimmed(
      dto.periodName,
      'Tên kỳ thực hiện',
    );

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
          periodName,
          startDate: dto.startDate ? toVnDate(dto.startDate) : null,
          dueDate: toVnDate(dto.dueDate),
          status: LegalPeriodStatus.PENDING,
          note: dto.note?.trim(),
        },
      });

      await this.recordActivity(
        tx,
        companyId,
        userId,
        'CREATE_LEGAL_OBLIGATION_PERIOD',
        'LEGAL_OBLIGATION_PERIOD',
        period.id,
        `Đã thêm kỳ "${period.periodName}" cho nghĩa vụ "${obligation.obligationName}"`,
      );

      return this.enrichPeriod(period, obligation.applicability);
    });
  }

  /**
   * Cập nhật kỳ thực hiện (thay đổi hạn, trạng thái đang thực hiện/không áp dụng...)
   */
  async updatePeriod(
    periodId: number,
    dto: UpdateObligationPeriodDto,
    userId?: number,
    companyId?: number,
  ) {
    const existing = await this.findPeriodOrThrow(
      this.prisma,
      periodId,
      companyId,
    );
    const periodName =
      dto.periodName !== undefined
        ? this.requireNonEmptyTrimmed(dto.periodName, 'Tên kỳ thực hiện')
        : undefined;

    if (dto.evidenceDocumentId) {
      await this.assertDocumentExists(dto.evidenceDocumentId, companyId);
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
          ...(periodName !== undefined && { periodName }),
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
          ...(dto.note !== undefined && { note: dto.note.trim() }),
        },
        include: PERIOD_DETAIL_INCLUDE,
      });

      await this.recordActivity(
        tx,
        companyId,
        userId,
        'UPDATE_LEGAL_OBLIGATION_PERIOD',
        'LEGAL_OBLIGATION_PERIOD',
        periodId,
        `Cập nhật kỳ "${updated.periodName}" của nghĩa vụ "${existing.obligation.obligationName}"`,
      );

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
    companyId?: number,
  ) {
    const existing = await this.findPeriodOrThrow(
      this.prisma,
      periodId,
      companyId,
    );

    if (dto.evidenceDocumentId) {
      await this.assertDocumentExists(dto.evidenceDocumentId, companyId);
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
          note: dto.note !== undefined ? dto.note.trim() : existing.note,
        },
        include: PERIOD_DETAIL_INCLUDE,
      });

      await this.recordActivity(
        tx,
        companyId,
        userId,
        'COMPLETE_LEGAL_OBLIGATION_PERIOD',
        'LEGAL_OBLIGATION_PERIOD',
        periodId,
        `Đã hoàn thành nghĩa vụ "${existing.obligation.obligationName}" (${existing.periodName})`,
      );

      return this.enrichPeriod(updated, updated.obligation?.applicability);
    });
  }

  /**
   * Xóa nghĩa vụ pháp lý (tự động xóa các kỳ con; kiểm tra trong transaction để tránh race condition)
   */
  async remove(id: number, userId?: number, companyId?: number) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.legalObligation.findFirst({
        where: { id, ...(companyId ? { companyId } : {}) },
        include: { periods: { select: { id: true } } },
      });
      if (!existing) {
        throw new NotFoundException(`Không tìm thấy nghĩa vụ pháp lý ID #${id}`);
      }

      const periodIds = existing.periods.map((p) => p.id);
      await this.assertNoApprovedTaxDeclaration(
        tx,
        periodIds,
        companyId,
        'Không thể xóa nghĩa vụ đang gắn với tờ khai thuế đã phê duyệt. Vui lòng chuyển sang Ngừng theo dõi',
      );
      await this.detachTaxDeclarationRefs(tx, periodIds, companyId);

      await tx.legalObligation.delete({ where: { id } });

      await this.recordActivity(
        tx,
        companyId,
        userId,
        'DELETE_LEGAL_OBLIGATION',
        'LEGAL_OBLIGATION',
        id,
        `Đã xóa nghĩa vụ pháp lý "${existing.obligationName}" (${periodIds.length} kỳ con)`,
      );

      return { id };
    });
  }

  /**
   * Xóa một kỳ thực hiện nghĩa vụ pháp lý (kiểm tra trong transaction để tránh race condition)
   */
  async removePeriod(periodId: number, userId?: number, companyId?: number) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await this.findPeriodOrThrow(tx, periodId, companyId);

      await this.assertNoApprovedTaxDeclaration(
        tx,
        [periodId],
        companyId,
        'Không thể xóa kỳ nghĩa vụ đang gắn với tờ khai thuế đã phê duyệt',
      );
      await this.detachTaxDeclarationRefs(tx, [periodId], companyId);

      await tx.legalObligationPeriod.delete({ where: { id: periodId } });

      await this.recordActivity(
        tx,
        companyId,
        userId,
        'DELETE_LEGAL_OBLIGATION_PERIOD',
        'LEGAL_OBLIGATION_PERIOD',
        periodId,
        `Đã xóa kỳ "${existing.periodName}" của nghĩa vụ "${existing.obligation.obligationName}"`,
      );

      return { id: periodId };
    });
  }
}
