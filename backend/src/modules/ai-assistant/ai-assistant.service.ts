import {
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Prisma } from '../../generated/prisma/client.js';
import type { AppConfig } from '../../config/configuration.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import {
  ApprovalStatus,
  ApprovalType,
  BuyerTaxStatus,
  ExpenseStatus,
  LegalApplicability,
  LegalPeriodStatus,
  PurchaseDuplicateStatus,
  PurchasePaymentStatus,
  SalesInvoiceStatus,
} from '../../common/constants/status.constant.js';
import { getPrimaryCompanyInfo } from '../../common/utils/company-info.util.js';
import {
  diffVnDays,
  formatVnDate,
  getTodayVnDate,
  getVnDayRange,
  toVnDate,
} from '../../common/utils/date-vn.util.js';
import {
  buildActiveObligationWhere,
  evaluateLegalPeriodStatus,
} from '../legals/utils/legal-period-status.util.js';
import { ReceivablesService } from '../receivables/receivables.service.js';
import {
  AiChatContextType,
  ChatAssistantDto,
} from './dto/chat-assistant.dto.js';
import { FilterAiInteractionDto } from './dto/filter-ai-interaction.dto.js';
import {
  type AiBusinessContext,
  fetchAiAssistantChat,
} from './utils/ai-chat-client.util.js';

@Injectable()
export class AiAssistantService {
  private readonly logger = new Logger(AiAssistantService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly configService?: ConfigService<AppConfig>,
    @Optional() private readonly receivablesService?: ReceivablesService,
  ) {}

  /**
   * Gom ngữ cảnh số liệu thực tế từ sổ sách DB (công nợ quá hạn, tổng thu/chi, hóa đơn lỗi, lịch pháp lý)
   * để truyền sang `ai_service` theo đúng schema `business_context` (FR-103).
   */
  private async buildBusinessContext(companyId?: number): Promise<{
    businessContext: AiBusinessContext;
    invoiceByNormalizedNo: Map<
      string,
      { id: number; invoiceNumber: string; outstanding: number }
    >;
    pendingDebtInvoiceIds: Set<number>;
  }> {
    const [
      company,
      salesInvoices,
      validPurchaseAgg,
      needsReviewCount,
      expenseAgg,
      legalPeriods,
      debtReminderApprovalsRaw,
    ] = await Promise.all([
      getPrimaryCompanyInfo(this.prisma, companyId),
      this.prisma.salesInvoice.findMany({
        where: {
          invoiceStatus: {
            notIn: [SalesInvoiceStatus.DRAFT, SalesInvoiceStatus.CANCELLED],
          },
          ...(companyId ? { companyId } : {}),
        },
        orderBy: [{ dueDate: 'asc' }, { id: 'desc' }],
        select: {
          id: true,
          invoiceNumber: true,
          invoiceDate: true,
          dueDate: true,
          totalAmount: true,
          paidAmount: true,
          outstandingAmount: true,
          customer: {
            select: { customerName: true },
          },
        },
      }),
      this.prisma.purchaseInvoice.aggregate({
        where: {
          duplicateStatus: PurchaseDuplicateStatus.VALID,
          buyerTaxStatus: BuyerTaxStatus.MATCHED,
          paymentStatus: { not: PurchasePaymentStatus.REJECTED },
          ...(companyId ? { companyId } : {}),
        },
        _sum: { totalAmount: true },
      }),
      this.prisma.purchaseInvoice.count({
        where: {
          OR: [
            { duplicateStatus: PurchaseDuplicateStatus.DUPLICATE },
            { buyerTaxStatus: BuyerTaxStatus.MISMATCHED },
          ],
          paymentStatus: { not: PurchasePaymentStatus.REJECTED },
          ...(companyId ? { companyId } : {}),
        },
      }),
      this.prisma.expense.aggregate({
        where: {
          status: { not: ExpenseStatus.CANCELLED },
          ...(companyId ? { companyId } : {}),
        },
        _sum: { amount: true },
      }),
      this.prisma.legalObligationPeriod.findMany({
        where: {
          status: {
            notIn: [
              LegalPeriodStatus.COMPLETED,
              LegalPeriodStatus.NOT_APPLICABLE,
            ],
          },
          obligation: {
            ...buildActiveObligationWhere(companyId),
            applicability: { not: LegalApplicability.NOT_APPLICABLE },
          },
        },
        orderBy: [{ dueDate: 'asc' }, { id: 'desc' }],
        take: 20,
        select: {
          periodName: true,
          dueDate: true,
          status: true,
          obligation: {
            select: {
              obligationName: true,
              applicability: true,
              legalBasis: true,
            },
          },
        },
      }),
      this.prisma.approvalRequest?.findMany
        ? this.prisma.approvalRequest.findMany({
            where: {
              approvalType: ApprovalType.DEBT_REMINDER,
              ...(companyId ? { companyId } : {}),
            },
            orderBy: { id: 'desc' },
            select: {
              referenceId: true,
              status: true,
            },
          })
        : Promise.resolve([]),
    ]);

    const todayVn = getTodayVnDate();
    let totalRevenue = 0; // tổng doanh thu
    let totalCollected = 0; // tổng tiền đã thu được từ khách
    let totalOutstanding = 0; // Tổng công nợ còn phải thu (chưa thanh toán, gồm cả trong hạn & quá hạn)
    let totalOverdue = 0; // Tổng công nợ đã quá hạn thanh toán
    const overdueInvoices: AiBusinessContext['overdue_invoices'] = []; // Danh sách chi tiết các hóa đơn đang bị quá hạn

    const invoiceIdToNo = new Map<number, string>();
    const invoiceByNormalizedNo = new Map<
      string,
      { id: number; invoiceNumber: string; outstanding: number }
    >();

    // lặp qua từng hóa đơn bán ra
    for (const inv of salesInvoices) {
      const total = Number(inv.totalAmount); // tổng tiền thu đc
      const paid = Number(inv.paidAmount); // tiền khách đã trả
      const outstanding = Number(inv.outstandingAmount); // tiền khách nợ
      totalRevenue += total;
      totalCollected += paid;
      totalOutstanding += outstanding;

      if (inv.id != null) {
        invoiceIdToNo.set(inv.id, inv.invoiceNumber);
        invoiceByNormalizedNo.set(inv.invoiceNumber.trim().toUpperCase(), {
          id: inv.id,
          invoiceNumber: inv.invoiceNumber,
          outstanding,
        });
      }

      // nếu khách còn nợ
      if (outstanding > 0) {
        // xđ ngày hạn thanh toán thực tế
        const effectiveDue = toVnDate(inv.dueDate ?? inv.invoiceDate);
        // ngày quá hạn
        const overdueDays = diffVnDays(effectiveDue, todayVn);
        // nếu quá hạn, cộng tổng tiền ngày quá hạn và thêm hóa đơn đó vào ds hóa đơn quá hạn
        if (overdueDays > 0) {
          totalOverdue += outstanding;
          overdueInvoices.push({
            customer_name: inv.customer.customerName,
            invoice_no: inv.invoiceNumber,
            amount: outstanding,
            overdue_days: overdueDays,
            due_date: inv.dueDate ? formatVnDate(inv.dueDate, 'iso') : null,
          });
        }
      }
    }

    // sắp xếp giảm dần
    overdueInvoices.sort((a, b) => b.overdue_days - a.overdue_days);

    const pendingDebtInvoiceIds = new Set<number>();
    const debtReminderApprovals: AiBusinessContext['debt_reminder_approvals'] =
      [];
    for (const approval of debtReminderApprovalsRaw) {
      if (approval.referenceId == null) continue;
      if (approval.status === ApprovalStatus.PENDING) {
        pendingDebtInvoiceIds.add(approval.referenceId);
      }
      const invoiceNo = invoiceIdToNo.get(approval.referenceId);
      if (invoiceNo) {
        debtReminderApprovals.push({
          invoice_no: invoiceNo,
          status: approval.status,
        });
      }
    }

    // lấy ra tối đa 10 nghĩa vụ pháp lý/thuế đang bị quá hạn hoặc sắp đến hạn nộp
    const upcomingObligations = legalPeriods
      .map((period) => {
        const { daysRemaining, computedStatus } = evaluateLegalPeriodStatus(
          period,
          period.obligation.applicability,
        );
        return {
          title: period.obligation.obligationName,
          period_name: period.periodName,
          due_date: formatVnDate(period.dueDate, 'iso'),
          computed_status: computedStatus,
          days_remaining: daysRemaining,
          legal_basis: period.obligation.legalBasis ?? null,
        };
      })
      .filter(
        (item) =>
          item.computed_status === 'OVERDUE' ||
          item.computed_status === 'UPCOMING',
      )
      .slice(0, 10);

    // trả thông tin cho ai phân tích
    return {
      businessContext: {
        company: {
          company_id: company.id != null ? String(company.id) : undefined,
          company_tax_id: company.taxCode,
          company_name: company.companyName,
          tax_code: company.taxCode,
          representative: company.representative,
        },
        financial_summary: {
          total_revenue: totalRevenue,
          total_collected: totalCollected,
          total_purchase_cost: Number(validPurchaseAgg._sum.totalAmount ?? 0),
          total_operating_expense: Number(expenseAgg._sum.amount ?? 0),
          total_outstanding_receivables: totalOutstanding,
          total_overdue_receivables: totalOverdue,
          overdue_invoices_count: overdueInvoices.length,
          needs_review_purchase_invoices_count: needsReviewCount,
        },
        overdue_invoices: overdueInvoices.slice(0, 10),
        upcoming_obligations: upcomingObligations,
        debt_reminder_approvals: debtReminderApprovals,
      },
      invoiceByNormalizedNo,
      pendingDebtInvoiceIds,
    };
  }

  /**
   * Tự động tạo bản nháp email nhắc nợ nếu AI đề xuất `CREATE_DEBT_REMINDER_DRAFT` và hóa đơn chưa có bản nháp PENDING.
   */
  private async handleSuggestedDebtReminder(
    targetInvoiceNo: string | null | undefined,
    invoiceByNormalizedNo: Map<
      string,
      { id: number; invoiceNumber: string; outstanding: number }
    >,
    pendingDebtInvoiceIds: Set<number>,
    userId?: number,
    companyId?: number,
  ): Promise<number | null> {
    if (!targetInvoiceNo || !this.receivablesService) return null;

    const normalized = targetInvoiceNo.trim().replace(/^#/, '').toUpperCase();
    const matched = invoiceByNormalizedNo.get(normalized);
    if (!matched || matched.outstanding <= 0) {
      return null;
    }

    if (pendingDebtInvoiceIds.has(matched.id)) {
      return null;
    }

    try {
      const approval = await this.receivablesService.createReminderDraft(
        matched.id,
        { salesInvoiceId: matched.id },
        userId,
        companyId,
      );
      return approval?.id ?? null;
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      this.logger.warn(
        `Không thể tự động tạo bản nháp nhắc nợ cho hóa đơn ${matched.invoiceNumber}: ${msg}`,
      );
      return null;
    }
  }

  /**
   * Hỏi đáp trợ lý AI & tra cứu pháp lý, lưu vết vào bảng `ai_interactions`.
   */
  async chat(dto: ChatAssistantDto, userId?: number, companyId?: number) {
    // Thu thập số liệu tổng hợp của doanh nghiệp từ DB (doanh thu, công nợ, nghĩa vụ thuế...)
    const { businessContext, invoiceByNormalizedNo, pendingDebtInvoiceIds } =
      await this.buildBusinessContext(companyId);

    // lấy link url ai
    const aiServiceUrl = this.configService?.get('ai.aiServiceUrl', {
      infer: true,
    });

    // truyền câu hỏi, thông tin tài chính chung kèm api của ai vào
    //  nhận kết quả trả về của ai
    const result = await fetchAiAssistantChat(
      {
        message: dto.message,
        history: (dto.history ?? []).map((item) => ({
          role: item.role,
          content: item.content,
        })),
        context_type: dto.contextType ?? AiChatContextType.GENERAL,
        business_context: businessContext,
      },
      aiServiceUrl,
    );

    let createdDraftApprovalId: number | null = null;
    if (result.suggestedAction === 'CREATE_DEBT_REMINDER_DRAFT') {
      createdDraftApprovalId = await this.handleSuggestedDebtReminder(
        result.targetInvoiceNo,
        invoiceByNormalizedNo,
        pendingDebtInvoiceIds,
        userId,
        companyId,
      );
    }

    // lưu lịch sử chat
    const saved = await this.prisma.aiInteraction.create({
      data: {
        companyId: companyId ?? null,
        userId: userId ?? null,
        interactionType: result.interactionType,
        inputContent: dto.message,
        outputContent: result.reply,
        sourceReference: result.sourceReference || null,
        status: result.source === 'AI_SERVICE' ? 'SUCCESS' : 'FALLBACK',
      },
    });

    // trả lại phản hồi cho FE
    return {
      interactionId: saved.id,
      source: result.source,
      reply: result.reply,
      sourceReference: result.sourceReference,
      disclaimer: result.disclaimer,
      interactionType: result.interactionType,
      suggestedAction: result.suggestedAction ?? null,
      targetInvoiceNo: result.targetInvoiceNo ?? null,
      ...(createdDraftApprovalId !== null ? { createdDraftApprovalId } : {}),
      createdAt: saved.createdAt,
      ...(result.fallbackReason
        ? { fallbackReason: result.fallbackReason }
        : {}),
    };
  }

  /**
   * Lấy lịch sử tương tác AI của người dùng hiện tại (có phân trang & lọc)
   */
  async findAllInteractions(
    query: FilterAiInteractionDto,
    userId?: number,
    companyId?: number,
  ) {
    const page = query.page && Number(query.page) > 0 ? Number(query.page) : 1;
    const limit =
      query.limit && Number(query.limit) > 0 ? Number(query.limit) : 20;
    const skip = (page - 1) * limit;

    const createdAtRange = getVnDayRange(query.fromDate, query.toDate);
    const where: Prisma.AiInteractionWhereInput = {
      ...(userId ? { userId } : {}),
      ...(companyId ? { companyId } : {}),
      ...(query.interactionType
        ? { interactionType: query.interactionType.toUpperCase() }
        : {}),
      ...(createdAtRange ? { createdAt: createdAtRange } : {}),
    };

    // lấy được lịch sử chat và tổng câu hỏi
    const [items, total] = await Promise.all([
      this.prisma.aiInteraction.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.aiInteraction.count({ where }),
    ]);

    // trả lại phản hồi
    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * Xóa một bản ghi lịch sử tương tác AI theo ID
   */
  async removeInteraction(id: number, userId?: number, companyId?: number) {
    const existing = await this.prisma.aiInteraction.findFirst({
      where: {
        id,
        ...(userId ? { userId } : {}),
        ...(companyId ? { companyId } : {}),
      },
    });

    if (!existing) {
      throw new NotFoundException(`Không tìm thấy lịch sử tương tác AI #${id}`);
    }

    await this.prisma.aiInteraction.delete({ where: { id } });
    return { deletedId: id };
  }

  /**
   * Dọn lịch sử hội thoại chat của người dùng (giữ lại các bản ghi báo cáo tuần `WEEKLY_SUMMARY`)
   */
  async clearChatHistory(userId?: number, companyId?: number) {
    const result = await this.prisma.aiInteraction.deleteMany({
      where: {
        ...(userId ? { userId } : {}),
        ...(companyId ? { companyId } : {}),
        OR: [
          { interactionType: null },
          { interactionType: { not: 'WEEKLY_SUMMARY' } },
        ],
      },
    });

    return { deletedCount: result.count };
  }
}
