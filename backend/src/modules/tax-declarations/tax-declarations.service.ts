import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { ApprovalsService } from '../approvals/approvals.service.js';
import {
  GenerateTaxDeclarationDto,
  TaxPeriodType,
} from './dto/generate-tax-declaration.dto.js';
import { FilterTaxDeclarationDto } from './dto/filter-tax-declaration.dto.js';
import { ApproveTaxDeclarationDto } from './dto/approve-tax-declaration.dto.js';
import {
  TaxCalculatorUtil,
  TaxDeclarationCalculationResult,
} from './utils/tax-calculator.util.js';
import { TaxExcelUtil } from './utils/tax-excel.util.js';
import { getPrimaryCompanyInfo } from '../../common/utils/company-info.util.js';
import {
  ApprovalStatus,
  ApprovalType,
  SalesInvoiceStatus,
} from '../../common/constants/status.constant.js';

@Injectable()
export class TaxDeclarationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly approvalsService: ApprovalsService,
  ) {}

  /**
   * Tính toán tổng hợp số liệu Tờ khai thuế Mẫu 01/GTGT từ CSDL
   */
  async calculate(
    dto: GenerateTaxDeclarationDto,
    companyId?: number,
  ): Promise<TaxDeclarationCalculationResult> {
    const periodType = dto.periodType || TaxPeriodType.QUARTER;

    // Xác định khung thời gian cần tính thuế
    const { startDate, endDate, periodName } = TaxCalculatorUtil.getPeriodDates(
      periodType,
      dto.periodValue,
      dto.year,
    );

    // 1. Lấy thông tin doanh nghiệp
    const company = await getPrimaryCompanyInfo(this.prisma, companyId);
    const companyInfo = {
      name: company.companyName,
      taxCode: company.taxCode,
      address: company.address,
      representative: company.representative,
    };

    // 2. Lấy danh sách Hóa đơn bán ra (Đầu ra)
    const salesInvoices = await this.prisma.salesInvoice.findMany({
      where: {
        invoiceDate: {
          gte: startDate,
          lte: endDate,
        }, // loại bỏ hóa đơn nháp hoặc hủy
        invoiceStatus: {
          notIn: [SalesInvoiceStatus.DRAFT, SalesInvoiceStatus.CANCELLED],
        },
        ...(companyId ? { companyId } : {}),
      },
      include: {
        customer: true,
      },
      orderBy: { invoiceDate: 'asc' },
    });

    // 3. Lấy danh sách Hóa đơn mua vào (Đầu vào)
    const purchaseInvoices = await this.prisma.purchaseInvoice.findMany({
      where: {
        invoiceDate: {
          gte: startDate,
          lte: endDate,
        },
        ...(companyId ? { companyId } : {}),
      },
      orderBy: { invoiceDate: 'asc' },
    });

    // 4. Xác định chỉ tiêu [22] (Thuế kỳ trước chuyển sang):
    // Ưu tiên số người dùng nhập,
    // nếu bỏ trống mới tự động tra cứu kỳ trước đã APPROVED
    const hasManualItem22 =
      dto.item22PreviousDeduction !== undefined &&
      dto.item22PreviousDeduction !== null;
    // thuế chưa khấu trừ hết trước đó
    let previousDeduction = hasManualItem22
      ? Number(dto.item22PreviousDeduction)
      : 0;

    // nếu k nhập tay
    if (!hasManualItem22) {
      // tên khai thuế kì trước
      const prevPeriodName = this.getPreviousPeriodName(
        periodType,
        dto.periodValue,
        dto.year,
      );
      // nếu có tên thì tìm theo tên
      if (prevPeriodName) {
        const prevApprovedDraft = await this.prisma.approvalRequest.findFirst({
          where: {
            approvalType: ApprovalType.TAX_DECLARATION,
            title: this.buildDraftTitle(prevPeriodName),
            status: ApprovalStatus.APPROVED,
            ...(companyId ? { companyId } : {}),
          },
        });
        // nếu có nội dung khai thuế
        if (prevApprovedDraft?.content) {
          try {
            // parse -> object javascript
            const parsed = JSON.parse(prevApprovedDraft.content);
            // thuế chưa khấu trừ hết trước đó
            previousDeduction = Number(
              parsed?.indicators?.item43_taxCarriedForward || 0,
            );
          } catch {
            // Bỏ qua nếu lỗi định dạng JSON
          }
        }
      }
    }

    /*
     * lọc hóa đơn mua vào
     * cộng sổ, phân loại thuế
     * Chốt sổ cuối kỳ
     */
    return TaxCalculatorUtil.computeDeclaration(
      periodName,
      startDate,
      endDate,
      companyInfo,
      salesInvoices,
      purchaseInvoices,
      previousDeduction, // thuế chưa khấu trừ hết trước đó
    );
  }

  /**
   * Chuẩn hóa tiêu đề bản nháp theo tên kỳ để khớp chính xác bản ghi trong ApprovalRequest
   */
  private buildDraftTitle(periodName: string): string {
    return `Bản nháp Tờ khai thuế GTGT ${periodName} (Mẫu 01/GTGT)`;
  }

  /**
   * Xác định tên kỳ tính thuế liền trước để tự động tra cứu chỉ tiêu [22]
   */
  private getPreviousPeriodName(
    periodType: TaxPeriodType,
    periodValue: number,
    year: number,
  ): string | null {
    if (periodType === TaxPeriodType.QUARTER) {
      if (periodValue === 1) {
        return `Quý 4/${year - 1}`;
      }
      return `Quý ${periodValue - 1}/${year}`;
    } else if (periodType === TaxPeriodType.MONTH) {
      if (periodValue === 1) {
        return `Tháng 12/${year - 1}`;
      }
      return `Tháng ${periodValue - 1}/${year}`;
    }
    return `Năm ${year - 1}`;
  }

  /**
   * Xem trước số liệu tính toán tờ khai (Preview)
   */
  async preview(dto: GenerateTaxDeclarationDto, companyId?: number) {
    return this.calculate(dto, companyId);
  }

  /**
   * Tạo và lưu Bản nháp Tờ khai thuế GTGT vào hệ thống phê duyệt (ApprovalRequest)
   */
  async generate(
    dto: GenerateTaxDeclarationDto,
    userId?: number,
    companyId?: number,
  ) {
    // Tính toán số liệu tờ khai
    const calculation = await this.calculate(dto, companyId);
    // tiêu đề bản nháp theo tên kỳ
    const title = this.buildDraftTitle(calculation.periodName);

    // Kiểm tra chính xác theo tiêu đề xem đã có bản nháp PENDING hoặc APPROVED cho kỳ này chưa
    const existingDraft = await this.prisma.approvalRequest.findFirst({
      where: {
        approvalType: ApprovalType.TAX_DECLARATION,
        title,
        status: { in: [ApprovalStatus.PENDING, ApprovalStatus.APPROVED] },
        ...(companyId ? { companyId } : {}),
      },
    });

    if (existingDraft?.status === ApprovalStatus.APPROVED) {
      throw new BadRequestException(
        `Bản nháp tờ khai cho ${calculation.periodName} đã được phê duyệt chính thức trước đó (ID #${existingDraft.id})!`,
      );
    }

    // Tìm nghĩa vụ pháp lý thuế GTGT tương ứng trong CSDL (nếu có để gắn referenceId)
    const matchingPeriod = await this.prisma.legalObligationPeriod.findFirst({
      where: {
        periodName: { contains: calculation.periodName, mode: 'insensitive' },
        obligation: {
          obligationName: { contains: 'GTGT', mode: 'insensitive' },
          ...(companyId ? { companyId } : {}),
        },
      },
    });

    // Nếu có nghĩa vụ pháp lý GTGT tương ứng thì gắn referenceId để liên kết, không thì để null
    const referenceId = matchingPeriod?.id ?? null;

    // chuyển object javascript -> JSON để lưu vào CSDL
    const content = JSON.stringify(calculation);
    const activityLog = {
      action: existingDraft
        ? 'UPDATE_TAX_DECLARATION_DRAFT'
        : 'CREATE_TAX_DECLARATION_DRAFT',
      description: `Đã ${existingDraft ? 'cập nhật' : 'lập'} bản nháp Tờ khai thuế GTGT ${calculation.periodName}. Thuế phải nộp: ${calculation.indicators.item40_taxPayable.toLocaleString('vi-VN')} đ, Thuế khấu trừ chuyển kỳ sau: ${calculation.indicators.item43_taxCarriedForward.toLocaleString('vi-VN')} đ.`,
    };

    // Nếu đã có bản nháp PENDING cho kỳ này -> cập nhật đè thay vì tạo trùng nhiều bản PENDING
    const approval = existingDraft
      ? await this.approvalsService.updatePendingDraft(
          existingDraft.id,
          { referenceId, content },
          { companyId, userId, activityLog },
        )
      : await this.approvalsService.createDraft({
          companyId,
          userId,
          approvalType: ApprovalType.TAX_DECLARATION,
          referenceId,
          title,
          content,
          activityLog,
        });

    return {
      id: approval.id,
      title: approval.title,
      status: approval.status,
      calculation,
    };
  }

  /**
   * Lấy danh sách các bản nháp tờ khai thuế
   */
  async findAll(query: FilterTaxDeclarationDto, companyId?: number) {
    const where: any = {
      approvalType: ApprovalType.TAX_DECLARATION,
    };

    if (companyId) {
      where.companyId = companyId;
    }

    if (query.status) {
      where.status = query.status;
    }

    if (query.year) {
      where.title = { contains: `${query.year}` };
    }

    const drafts = await this.prisma.approvalRequest.findMany({
      where,
      orderBy: { id: 'desc' },
      include: {
        reviewer: {
          select: {
            id: true,
            fullName: true,
            username: true,
          },
        },
      },
    });

    return drafts.map((d) => {
      let parsedCalculation: any = null;
      if (d.content) {
        try {
          // chuyển đổi JSON -> object javascript
          parsedCalculation = JSON.parse(d.content);
        } catch {
          parsedCalculation = null;
        }
      }

      return {
        id: d.id,
        title: d.title,
        status: d.status,
        periodName: parsedCalculation?.periodName,
        item40_taxPayable:
          parsedCalculation?.indicators?.item40_taxPayable || 0,
        item43_taxCarriedForward:
          parsedCalculation?.indicators?.item43_taxCarriedForward || 0,
        validInvoicesCount:
          parsedCalculation?.inputInvoicesSummary?.validInvoicesCount || 0,
        invalidInvoicesCount:
          parsedCalculation?.inputInvoicesSummary?.invalidInvoicesCount || 0,
        salesInvoicesCount:
          parsedCalculation?.outputInvoicesSummary?.totalInvoicesCount || 0,
        reviewedBy: d.reviewer?.fullName || null,
        reviewedAt: d.reviewedAt,
        rejectionReason: d.rejectionReason,
      };
    });
  }

  /**
   * Xem chi tiết một bản nháp tờ khai kèm số liệu chỉ tiêu & bảng kê đối chiếu
   */
  async findOne(id: number, companyId?: number) {
    const draft = await this.prisma.approvalRequest.findFirst({
      where: { id, ...(companyId ? { companyId } : {}) },
      include: {
        reviewer: {
          select: { id: true, fullName: true, username: true },
        },
      },
    });

    if (!draft || draft.approvalType !== ApprovalType.TAX_DECLARATION) {
      throw new NotFoundException(
        `Không tìm thấy bản nháp tờ khai thuế ID #${id}`,
      );
    }

    if (!draft.content) {
      throw new BadRequestException(
        'Bản nháp tờ khai không có dữ liệu nội dung',
      );
    }

    let calculation: TaxDeclarationCalculationResult;
    try {
      // chuyển đổi JSON -> object javascript
      calculation = JSON.parse(draft.content);
    } catch {
      throw new BadRequestException('Dữ liệu bản nháp bị lỗi định dạng JSON');
    }

    return {
      id: draft.id,
      title: draft.title,
      status: draft.status,
      reviewedBy: draft.reviewer?.fullName || null,
      reviewedAt: draft.reviewedAt,
      rejectionReason: draft.rejectionReason,
      calculation,
    };
  }

  /**
   * Phê duyệt hoặc Từ chối bản nháp tờ khai qua ApprovalsService (Đáp ứng RULE10, RULE15 & AC03)
   */
  async approve(
    id: number,
    dto: ApproveTaxDeclarationDto,
    userId?: number,
    companyId?: number,
  ) {
    const commonMessages = {
      expectedType: ApprovalType.TAX_DECLARATION,
      notFoundMessage: `Không tìm thấy bản nháp tờ khai thuế ID #${id}`,
      alreadyApprovedMessage:
        'Bản nháp tờ khai này đã được phê duyệt trước đó, không thể chỉnh sửa!',
      alreadyRejectedMessage:
        'Bản nháp tờ khai này đã bị từ chối trước đó, vui lòng lập bản nháp mới!',
    };

    if (dto.status === ApprovalStatus.REJECTED) {
      const reason = (dto.rejectionReason || '').trim();
      if (!reason) {
        throw new BadRequestException(
          'Vui lòng nhập lý do từ chối khi không duyệt bản nháp tờ khai!',
        );
      }

      const updated = await this.approvalsService.reject(
        id,
        { rejectionReason: reason },
        userId,
        companyId,
        {
          ...commonMessages,
          emptyReasonMessage:
            'Vui lòng nhập lý do từ chối khi không duyệt bản nháp tờ khai!',
          action: 'REJECT_TAX_DECLARATION',
          description: `Đã từ chối bản nháp: ${dto.rejectionReason || dto.notes}.`,
        },
      );

      return {
        message: 'Đã từ chối bản nháp tờ khai thuế',
        approval: updated,
      };
    }

    const updated = await this.approvalsService.approve(id, userId, companyId, {
      ...commonMessages,
      action: 'APPROVE_TAX_DECLARATION',
    });

    return {
      message: 'Phê duyệt bản nháp tờ khai thuế thành công',
      approval: updated,
    };
  }

  /**
   * Xuất tờ khai Mẫu 01/GTGT ra buffer file Excel (.xlsx) gồm 3 sheet
   */
  async exportExcel(id: number, companyId?: number): Promise<Buffer> {
    const draft = await this.findOne(id, companyId);
    return TaxExcelUtil.exportToBuffer(draft.calculation);
  }
}
