import { Injectable, NotFoundException, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Prisma } from '../../generated/prisma/client.js';
import type { AppConfig } from '../../config/configuration.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import {
  BuyerTaxStatus,
  ExpenseStatus,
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
import { evaluateLegalPeriodStatus } from '../legals/utils/legal-period-status.util.js';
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
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly configService?: ConfigService<AppConfig>,
  ) {}

  /**
   * Gom ngữ cảnh số liệu thực tế từ sổ sách DB (công nợ quá hạn, tổng thu/chi, hóa đơn lỗi, lịch pháp lý)
   * để truyền sang `ai_service` theo đúng schema `business_context` (FR-103).
   */
  private async buildBusinessContext(): Promise<AiBusinessContext> {
    const [
      company,
      salesInvoices,
      validPurchaseAgg,
      needsReviewCount,
      expenseAgg,
      legalPeriods,
    ] = await Promise.all([
      getPrimaryCompanyInfo(this.prisma),
      this.prisma.salesInvoice.findMany({
        where: {
          invoiceStatus: {
            notIn: [SalesInvoiceStatus.DRAFT, SalesInvoiceStatus.CANCELLED],
          },
        },
        orderBy: [{ dueDate: 'asc' }, { id: 'desc' }],
        select: {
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
        },
      }),
      this.prisma.expense.aggregate({
        where: {
          status: { not: ExpenseStatus.CANCELLED },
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
    ]);

    const todayVn = getTodayVnDate();
    let totalRevenue = 0; // tổng doanh thu
    let totalCollected = 0; // tổng tiền đã thu được từ khách
    let totalOutstanding = 0; // Tổng công nợ còn phải thu (chưa thanh toán, gồm cả trong hạn & quá hạn)
    let totalOverdue = 0; // Tổng công nợ đã quá hạn thanh toán
    const overdueInvoices: AiBusinessContext['overdue_invoices'] = []; // Danh sách chi tiết các hóa đơn đang bị quá hạn

    // lặp qua từng hóa đơn bán ra
    for (const inv of salesInvoices) {
      const total = Number(inv.totalAmount); // tổng tiền thu đc
      const paid = Number(inv.paidAmount); // tiền khách đã trả
      const outstanding = Number(inv.outstandingAmount); // tiền khách nợ
      totalRevenue += total;
      totalCollected += paid;
      totalOutstanding += outstanding;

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
      company: {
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
    };
  }

  /**
   * Hỏi đáp trợ lý AI & tra cứu pháp lý, lưu vết vào bảng `ai_interactions`.
   */
  async chat(dto: ChatAssistantDto, userId?: number) {
    // Thu thập số liệu tổng hợp của doanh nghiệp từ DB (doanh thu, công nợ, nghĩa vụ thuế...)
    const businessContext = await this.buildBusinessContext();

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

    // lưu lịch sử chat
    const saved = await this.prisma.aiInteraction.create({
      data: {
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
      createdAt: saved.createdAt,
      ...(result.fallbackReason
        ? { fallbackReason: result.fallbackReason }
        : {}),
    };
  }

  /**
   * Lấy lịch sử tương tác AI của người dùng hiện tại (có phân trang & lọc)
   */
  async findAllInteractions(query: FilterAiInteractionDto, userId?: number) {
    const page = query.page && Number(query.page) > 0 ? Number(query.page) : 1;
    const limit =
      query.limit && Number(query.limit) > 0 ? Number(query.limit) : 20;
    const skip = (page - 1) * limit;

    const createdAtRange = getVnDayRange(query.fromDate, query.toDate);
    const where: Prisma.AiInteractionWhereInput = {
      ...(userId ? { userId } : {}),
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
  async removeInteraction(id: number, userId?: number) {
    const existing = await this.prisma.aiInteraction.findFirst({
      where: {
        id,
        ...(userId ? { userId } : {}),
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
  async clearChatHistory(userId?: number) {
    const result = await this.prisma.aiInteraction.deleteMany({
      where: {
        ...(userId ? { userId } : {}),
        OR: [
          { interactionType: null },
          { interactionType: { not: 'WEEKLY_SUMMARY' } },
        ],
      },
    });

    return { deletedCount: result.count };
  }
}
