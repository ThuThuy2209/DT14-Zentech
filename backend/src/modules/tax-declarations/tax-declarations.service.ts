import {
  BadRequestException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AppConfig } from '../../config/configuration.js';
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
import {
  requestTaxDeclarationDraftFromAi,
  type TaxAiDraftRequestPayload,
} from './utils/tax-ai-client.util.js';
import {
  extractPeriodNameFromContent,
  findMatchingVatObligationPeriodId,
  matchesTaxPeriodName,
} from './utils/tax-period-match.util.js';
import { getPrimaryCompanyInfo } from '../../common/utils/company-info.util.js';
import { formatVnDate } from '../../common/utils/date-vn.util.js';
import {
  ApprovalStatus,
  ApprovalType,
  PurchaseOcrStatus,
  PurchasePaymentStatus,
  SalesInvoiceStatus,
} from '../../common/constants/status.constant.js';

@Injectable()
export class TaxDeclarationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly approvalsService: ApprovalsService,
    @Optional() private readonly configService?: ConfigService<AppConfig>,
  ) {}

  /**
   * Đọc toàn bộ dữ liệu hóa đơn & chỉ tiêu [22] của kỳ tính thuế từ CSDL
   * (dùng chung cho preview cục bộ và payload gửi sang AI Agent khi lập bản nháp)
   */
  private async loadTaxPeriodInputs(
    dto: GenerateTaxDeclarationDto,
    companyId?: number,
  ) {
    // kỳ kê khai thuế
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

    // 3. Lấy danh sách Hóa đơn mua vào (Đầu vào) — kèm HĐ lỗi OCR thiếu ngày để đưa vào cảnh báo
    const purchaseInvoices = await this.prisma.purchaseInvoice.findMany({
      where: {
        OR: [
          {
            invoiceDate: {
              gte: startDate,
              lte: endDate,
            },
          },
          {
            invoiceDate: null,
            ocrStatus: PurchaseOcrStatus.FAILED,
            paymentStatus: { not: PurchasePaymentStatus.REJECTED },
          },
        ],
        ...(companyId ? { companyId } : {}),
      },
      orderBy: { invoiceDate: 'asc' },
    });

    // 4. Xác định chỉ tiêu [22] (Thuế kỳ trước chuyển sang):
    // Ưu tiên số người dùng nhập,
    // nếu bỏ trống mới tự động tra cứu kỳ trước đã APPROVED (không có thì 0)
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
      // nếu có tên thì tìm theo tên (ưu tiên title chuẩn, fallback dò theo content.periodName nếu từng đổi tiêu đề)
      if (prevPeriodName) {
        let prevApprovedDraft = await this.prisma.approvalRequest.findFirst({
          where: {
            approvalType: ApprovalType.TAX_DECLARATION,
            title: this.buildDraftTitle(prevPeriodName),
            status: ApprovalStatus.APPROVED,
            ...(companyId ? { companyId } : {}),
          },
        });
        if (!prevApprovedDraft && this.prisma.approvalRequest.findMany) {
          const approvedList = await this.prisma.approvalRequest.findMany({
            where: {
              approvalType: ApprovalType.TAX_DECLARATION,
              status: ApprovalStatus.APPROVED,
              ...(companyId ? { companyId } : {}),
            },
            orderBy: { id: 'desc' },
          });
          prevApprovedDraft =
            approvedList.find((item) =>
              matchesTaxPeriodName(
                extractPeriodNameFromContent(item.content),
                prevPeriodName,
              ),
            ) ?? null;
        }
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

    return {
      periodName,
      startDate,
      endDate,
      companyInfo,
      salesInvoices,
      purchaseInvoices,
      previousDeduction,
    };
  }

  // mục đích hàm này làm gọn thông tin thôi
  private buildAiDraftPayload(
    inputs: Awaited<ReturnType<TaxDeclarationsService['loadTaxPeriodInputs']>>,
  ): TaxAiDraftRequestPayload {
    return {
      company: {
        name: inputs.companyInfo.name,
        tax_code: inputs.companyInfo.taxCode,
        address: inputs.companyInfo.address,
        representative: inputs.companyInfo.representative,
      },
      period_name: inputs.periodName,
      start_date: formatVnDate(inputs.startDate, 'iso'),
      end_date: formatVnDate(inputs.endDate, 'iso'),
      item22_previous_deduction: inputs.previousDeduction,
      sales_invoices: inputs.salesInvoices.map((inv) => ({
        id: inv.id,
        invoice_number: inv.invoiceNumber,
        customer_name: inv.customer?.customerName || '',
        invoice_date: formatVnDate(inv.invoiceDate, 'iso'),
        invoice_status: inv.invoiceStatus,
        subtotal: Number(inv.subtotal || 0),
        tax_amount: Number(inv.taxAmount || 0),
        total_amount: Number(inv.totalAmount || 0),
      })),
      purchase_invoices: inputs.purchaseInvoices.map((inv) => ({
        id: inv.id,
        invoice_number: inv.invoiceNumber || '',
        supplier_name: inv.supplierName || '',
        seller_tax_code: inv.sellerTaxCode || '',
        buyer_tax_code: inv.buyerTaxCode || '',
        invoice_date: inv.invoiceDate
          ? formatVnDate(inv.invoiceDate, 'iso')
          : '',
        subtotal: inv.subtotal != null ? Number(inv.subtotal) : null,
        tax_amount: inv.taxAmount != null ? Number(inv.taxAmount) : null,
        total_amount: Number(inv.totalAmount || 0),
        duplicate_status: inv.duplicateStatus ?? null,
        buyer_tax_status: inv.buyerTaxStatus ?? null,
        payment_status: inv.paymentStatus ?? null,
        ocr_status: inv.ocrStatus ?? null,
      })),
    };
  }

  /**
   * Tính toán tổng hợp số liệu Tờ khai thuế Mẫu 01/GTGT từ CSDL (dùng cho preview nhanh)
   */
  async calculate(
    dto: GenerateTaxDeclarationDto,
    companyId?: number,
  ): Promise<TaxDeclarationCalculationResult> {
    const inputs = await this.loadTaxPeriodInputs(dto, companyId);
    return TaxCalculatorUtil.computeDeclaration(
      inputs.periodName,
      inputs.startDate,
      inputs.endDate,
      inputs.companyInfo,
      inputs.salesInvoices,
      inputs.purchaseInvoices,
      inputs.previousDeduction,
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
    // chuẩn bị tham số -> ai -> tạo bản nháp
    const inputs = await this.loadTaxPeriodInputs(dto, companyId);

    // tiêu đề bản nháp theo tên kỳ
    const title = this.buildDraftTitle(inputs.periodName);

    // Kiểm tra chính xác theo tiêu đề (fallback dò theo content.periodName nếu người dùng từng sửa title)
    let existingDraft = await this.prisma.approvalRequest.findFirst({
      where: {
        approvalType: ApprovalType.TAX_DECLARATION,
        title,
        status: { in: [ApprovalStatus.PENDING, ApprovalStatus.APPROVED] },
        ...(companyId ? { companyId } : {}),
      },
    });
    if (!existingDraft && this.prisma.approvalRequest.findMany) {
      const periodCandidates = await this.prisma.approvalRequest.findMany({
        where: {
          approvalType: ApprovalType.TAX_DECLARATION,
          status: { in: [ApprovalStatus.PENDING, ApprovalStatus.APPROVED] },
          ...(companyId ? { companyId } : {}),
        },
        orderBy: { id: 'desc' },
      });
      const matched = periodCandidates.filter((item) =>
        matchesTaxPeriodName(
          extractPeriodNameFromContent(item.content),
          inputs.periodName,
        ),
      );
      existingDraft =
        matched.find((item) => item.status === ApprovalStatus.APPROVED) ??
        matched[0] ??
        null;
    }

    // kt bản nháp này phải chưa phê duyệt
    if (existingDraft?.status === ApprovalStatus.APPROVED) {
      throw new BadRequestException(
        `Bản nháp tờ khai cho ${inputs.periodName} đã được phê duyệt chính thức trước đó (ID #${existingDraft.id})!`,
      );
    }

    // làm gọn thông tin
    const aiPayload = this.buildAiDraftPayload(inputs);
    const aiServiceUrl = this.configService?.get('ai.aiServiceUrl', {
      infer: true,
    });
    // truyền tham số -> ai tạo tờ khai thuế
    const aiCalculation = await requestTaxDeclarationDraftFromAi(
      aiPayload,
      aiServiceUrl,
    );

    const calculation =
      aiCalculation ??
      TaxCalculatorUtil.computeDeclaration(
        inputs.periodName,
        inputs.startDate,
        inputs.endDate,
        inputs.companyInfo,
        inputs.salesInvoices,
        inputs.purchaseInvoices,
        inputs.previousDeduction,
      );
    const usedAi = Boolean(aiCalculation);

    // Tìm nghĩa vụ pháp lý thuế GTGT tương ứng trong CSDL (hỗ trợ cả "Quý 4/2026", "Q4/2026", "Tháng 04/2026"...)
    // mục đích là để khi từ bản nháp phê duyệt -> bên Lịch(kỳ nghĩa vụ pháp lý) đồng bộ trạng thái
    const referenceId = await findMatchingVatObligationPeriodId(
      this.prisma,
      calculation.periodName,
      companyId,
    );

    // chuyển object javascript -> JSON để lưu vào CSDL
    const buildContentWithInteraction = (aiInteractionId?: number): string => {
      const payload: TaxDeclarationCalculationResult = aiInteractionId
        ? {
            ...calculation,
            aiInteractionId,
            ...(calculation.aiSummary
              ? { aiSummary: { ...calculation.aiSummary, aiInteractionId } }
              : {}),
          }
        : calculation;
      return JSON.stringify(payload);
    };
    const content = buildContentWithInteraction();

    // Có AI chạy → ghi thêm  - AI Agent đã kiểm tra đủ ....
    // Không có AI (dùng dự phòng BE) → thành '' (tránh bị dính chữ  - undefined).
    const auditNote = calculation.aiSummary?.auditExplanation
      ? ` - ${calculation.aiSummary.auditExplanation}`
      : '';

    const sourceInvoiceIds = [
      ...inputs.salesInvoices.map((i) => `S#${i.id}`),
      ...inputs.purchaseInvoices.map((i) => `P#${i.id}`),
    ];
    const aiInteractionLog = {
      interactionType: 'TAX_DECLARATION_DRAFT',
      inputContent: `Lập bản nháp Tờ khai thuế GTGT ${calculation.periodName} ([22]=${inputs.previousDeduction.toLocaleString('vi-VN')} đ)`,
      outputContent:
        calculation.aiSummary?.executiveExplanation ||
        `[25]=${calculation.indicators.item25_deductibleInputTax.toLocaleString('vi-VN')} đ, [35]=${calculation.indicators.item35_totalOutputTax.toLocaleString('vi-VN')} đ, [40]=${calculation.indicators.item40_taxPayable.toLocaleString('vi-VN')} đ, [43]=${calculation.indicators.item43_taxCarriedForward.toLocaleString('vi-VN')} đ.${auditNote}`,
      sourceReference: `Kỳ ${calculation.periodName} (${calculation.startDate}..${calculation.endDate}) | Hóa đơn: ${sourceInvoiceIds.join(', ') || 'không có'}`,
      status: usedAi ? 'SUCCESS' : 'FALLBACK',
    };

    // nhật ký hoạt động
    const activityLog = {
      action: existingDraft
        ? 'UPDATE_TAX_DECLARATION_DRAFT'
        : 'CREATE_TAX_DECLARATION_DRAFT',
      description: `Đã ${existingDraft ? 'cập nhật' : 'lập'} bản nháp Tờ khai thuế GTGT ${calculation.periodName} (${usedAi ? 'AI Agent' : 'dự phòng BE'}). Thuế phải nộp: ${calculation.indicators.item40_taxPayable.toLocaleString('vi-VN')} đ, Thuế khấu trừ chuyển kỳ sau: ${calculation.indicators.item43_taxCarriedForward.toLocaleString('vi-VN')} đ.${auditNote}`,
    };

    // Nếu đã có bản nháp PENDING cho kỳ này -> cập nhật đè thay vì tạo trùng nhiều bản PENDING
    const approval = existingDraft
      ? await this.approvalsService.updatePendingDraft(
          existingDraft.id,
          { referenceId, content, buildContent: buildContentWithInteraction },
          { companyId, userId, activityLog, aiInteractionLog },
        )
      : await this.approvalsService.createDraft({
          companyId,
          userId,
          approvalType: ApprovalType.TAX_DECLARATION,
          referenceId,
          title,
          content,
          buildContent: buildContentWithInteraction,
          activityLog,
          aiInteractionLog,
        });

    let savedCalculation: TaxDeclarationCalculationResult = calculation;
    if (typeof approval.content === 'string') {
      try {
        savedCalculation = JSON.parse(
          approval.content,
        ) as TaxDeclarationCalculationResult;
      } catch {
        savedCalculation = calculation;
      }
    }

    return {
      id: approval.id,
      title: approval.title,
      status: approval.status,
      ...(savedCalculation.aiInteractionId !== undefined
        ? { aiInteractionId: savedCalculation.aiInteractionId }
        : {}),
      calculation: savedCalculation,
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
