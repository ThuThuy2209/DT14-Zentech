import { BadRequestException, Injectable, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import {
  ApprovalStatus,
  BuyerTaxStatus,
  ContractStatus,
  ExpenseStatus,
  LegalApplicability,
  LegalPeriodStatus,
  PaymentRecordStatus,
  PurchaseDuplicateStatus,
  PurchaseOcrStatus,
  PurchasePaymentStatus,
  SalesInvoiceStatus,
} from '../../common/constants/status.constant.js';
import {
  addDaysToVnDate,
  assertValidDateRange,
  diffVnDays,
  formatVnDate,
  getTodayVnDate,
  getVnDateOnlyRange,
  getVnDayRange,
  toVnDate,
} from '../../common/utils/date-vn.util.js';
import { getPrimaryCompanyInfo } from '../../common/utils/company-info.util.js';
import { formatReportType } from '../../common/utils/activity-log-format.util.js';
import {
  computeReceivableAging as computeReceivableAgingUtil,
  type ReceivableAgingInvoiceInput,
} from '../receivables/receivable-aging.js';
import {
  buildActiveObligationWhere,
  evaluateLegalPeriodStatus,
  LEGAL_REPORT_STATUSES,
} from '../legals/utils/legal-period-status.util.js';
import {
  FilterReportDto,
  InvoiceReportScope,
} from './dto/filter-report.dto.js';
import { ExportReportDto, ExportReportType } from './dto/export-report.dto.js';
import { WeeklySummaryDto } from './dto/weekly-summary.dto.js';
import {
  fetchWeeklyAiSummary,
  type WeeklySummaryRequestPayload,
} from './utils/weekly-ai-summary.util.js';
import {
  buildWorkbookBuffer,
  type ReportSheetInput,
} from './utils/excel-workbook.util.js';
import {
  buildExpensesSheet,
  buildOverviewSheet,
} from './utils/overview-excel.util.js';
import {
  buildPurchaseInvoicesSheet,
  buildSalesInvoicesSheet,
} from './utils/invoices-excel.util.js';
import { buildReceivablesSheet } from './utils/receivables-excel.util.js';
import { buildContractsSheet } from './utils/contracts-excel.util.js';
import { buildLegalObligationsSheet } from './utils/legal-obligations-excel.util.js';

const RECEIVABLE_AGING_STATUSES = [
  'OVERDUE',
  'DUE_SOON',
  'NOT_DUE',
  'PAID',
] as const;

/**
 * Hóa đơn mua vào được tính vào chi phí khi không bị từ chối, không trùng lặp,
 * khớp MST người mua và đã hoàn tất OCR (hoặc không có cờ OCR chưa hoàn tất).
 */
function isValidPurchaseInvoice(inv: {
  duplicateStatus: string | null;
  buyerTaxStatus: string | null;
  ocrStatus?: string | null;
  paymentStatus: string | null;
}): boolean {
  const isOcrReady =
    inv.ocrStatus == null || inv.ocrStatus === PurchaseOcrStatus.COMPLETED;
  return (
    inv.paymentStatus !== PurchasePaymentStatus.REJECTED &&
    inv.duplicateStatus === PurchaseDuplicateStatus.VALID &&
    inv.buyerTaxStatus === BuyerTaxStatus.MATCHED &&
    isOcrReady
  );
}

/**
 * Khi lọc theo khoảng ngày, vẫn kèm hóa đơn mua vào lỗi OCR thiếu invoiceDate
 * để báo cáo phản ánh đủ chứng từ bất thường (không cộng vào chi phí hợp lệ).
 */
function buildPurchaseDateWhere(dateRange?: {
  gte?: Date;
  lte?: Date;
}): Prisma.PurchaseInvoiceWhereInput {
  if (!dateRange) return {};
  return {
    OR: [
      { invoiceDate: dateRange },
      {
        invoiceDate: null,
        ocrStatus: PurchaseOcrStatus.FAILED,
        paymentStatus: { not: PurchasePaymentStatus.REJECTED },
      },
    ],
  };
}

@Injectable()
export class DashboardReportsService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly configService?: ConfigService,
  ) {}

  // chuyển giờ dạng utc theo mốc giờ vn cho cột @db.Date
  private buildDateOnlyRange(
    fromDate?: string,
    toDate?: string,
  ): { gte?: Date; lte?: Date } | undefined {
    return getVnDateOnlyRange(fromDate, toDate);
  }

  // tính toán kỳ báo cáo đang xem theo giờ vn
  private buildPeriodLabel(fromDate?: string, toDate?: string): string {
    if (fromDate && toDate) {
      return `${formatVnDate(fromDate, 'vn')} - ${formatVnDate(toDate, 'vn')}`;
    }
    if (fromDate) {
      return `Từ ${formatVnDate(fromDate, 'vn')}`;
    }
    if (toDate) {
      return `Đến ${formatVnDate(toDate, 'vn')}`;
    }
    return 'Toàn thời gian';
  }

  // nhận hóa đơn bán ra -> tính toán khoản phải thu (ưu tiên hạn sớm nhất của đợt chưa thu đủ)
  private computeReceivableAging(
    invoice: ReceivableAgingInvoiceInput,
    todayVn = getTodayVnDate(),
  ) {
    return computeReceivableAgingUtil(invoice, todayVn);
  }

  // nhận kì nghĩa vụ pháp lý -> tính trạng thái pháp lý (dùng chung với LegalsService)
  private computeLegalPeriodStatus(period: {
    dueDate: Date;
    status: string;
    obligation?: { applicability: string | null } | null;
  }) {
    return evaluateLegalPeriodStatus(period, period.obligation?.applicability);
  }

  /**
   * Dashboard tổng quan các chỉ số quan trọng của doanh nghiệp
   */
  async getOverview(
    query: FilterReportDto,
    userId?: number,
    companyId?: number,
  ) {
    const dateRange = this.buildDateOnlyRange(query.fromDate, query.toDate); // mốc vn dạng giờ utc
    const timestampRange = getVnDayRange(query.fromDate, query.toDate); // mốc vn dạng giờ vn
    const todayVn = getTodayVnDate();

    const [
      salesInvoices,
      purchaseInvoices,
      expenses,
      contracts,
      legalPeriods,
      pendingApprovals,
      unreadNotifications,
    ] = await Promise.all([
      this.prisma.salesInvoice.findMany({
        where: {
          invoiceStatus: {
            notIn: [SalesInvoiceStatus.DRAFT, SalesInvoiceStatus.CANCELLED],
          },
          ...(dateRange ? { invoiceDate: dateRange } : {}),
          ...(companyId ? { companyId } : {}),
        },
        select: {
          id: true,
          invoiceDate: true,
          dueDate: true,
          totalAmount: true,
          paidAmount: true,
          outstandingAmount: true,
          contract: {
            select: {
              contractValue: true,
              paymentTerms: true,
            },
          },
          payments: {
            where: { paymentStatus: PaymentRecordStatus.CONFIRMED },
            select: {
              amount: true,
              note: true,
            },
          },
        },
      }),
      this.prisma.purchaseInvoice.findMany({
        where: {
          ...buildPurchaseDateWhere(dateRange),
          ...(companyId ? { companyId } : {}),
        },
        select: {
          id: true,
          totalAmount: true,
          duplicateStatus: true,
          buyerTaxStatus: true,
          ocrStatus: true,
          paymentStatus: true,
        },
      }),
      this.prisma.expense.findMany({
        where: {
          status: { not: ExpenseStatus.CANCELLED },
          ...(dateRange ? { expenseDate: dateRange } : {}),
          ...(companyId ? { companyId } : {}),
        },
        select: {
          id: true,
          amount: true,
          status: true,
        },
      }),
      this.prisma.contract.findMany({
        where: {
          ...(timestampRange ? { createdAt: timestampRange } : {}),
          ...(companyId ? { companyId } : {}),
        },
        select: {
          id: true,
          contractValue: true,
          status: true,
        },
      }),
      this.prisma.legalObligationPeriod.findMany({
        where: {
          ...(dateRange ? { dueDate: dateRange } : {}),
          obligation: buildActiveObligationWhere(companyId),
        },
        select: {
          id: true,
          dueDate: true,
          status: true,
          obligation: {
            select: { applicability: true },
          },
        },
      }),
      this.prisma.approvalRequest.count({
        where: {
          status: ApprovalStatus.PENDING,
          ...(companyId ? { companyId } : {}),
        },
      }),
      this.prisma.notification.count({
        where: {
          isRead: false,
          ...(userId ? { userId } : {}),
          ...(companyId ? { companyId } : {}),
        },
      }),
    ]);

    // 1. Doanh thu & Công nợ phải thu
    let totalRevenue = 0; // tổng doanh thu
    let totalCollected = 0; // tổng đã thu (khách trả)
    let totalOutstanding = 0; // tổng khách nợ
    let totalOverdue = 0; // tổng quá hạn
    let overdueReceivableCount = 0; // khoản phải thu quá hạn
    let dueSoonReceivableCount = 0; // khoản phải thu sắp đến hạn
    let notDueReceivableCount = 0; //chưa đến hạn
    let paidReceivableCount = 0; // khoản thu đã trả

    for (const inv of salesInvoices) {
      const total = Number(inv.totalAmount);
      const paid = Number(inv.paidAmount);
      const { outstanding, agingStatus } = this.computeReceivableAging(
        inv,
        todayVn,
      );

      totalRevenue += total;
      totalCollected += paid;
      totalOutstanding += outstanding;

      if (agingStatus === 'PAID') {
        paidReceivableCount++;
      } else if (agingStatus === 'OVERDUE') {
        totalOverdue += outstanding;
        overdueReceivableCount++;
      } else if (agingStatus === 'DUE_SOON') {
        dueSoonReceivableCount++;
      } else {
        notDueReceivableCount++;
      }
    }

    // 2. Hóa đơn mua vào & Chi phí vận hành
    let totalPurchaseCost = 0;
    let duplicatePurchaseCount = 0;
    let mismatchedBuyerTaxCount = 0;
    let ocrFailedPurchaseCount = 0;

    for (const inv of purchaseInvoices) {
      if (isValidPurchaseInvoice(inv)) {
        totalPurchaseCost += Number(inv.totalAmount);
      }
      if (inv.duplicateStatus === PurchaseDuplicateStatus.DUPLICATE) {
        duplicatePurchaseCount++;
      }
      if (inv.buyerTaxStatus === BuyerTaxStatus.MISMATCHED) {
        mismatchedBuyerTaxCount++;
      }
      if (inv.ocrStatus === PurchaseOcrStatus.FAILED) {
        ocrFailedPurchaseCount++;
      }
    }

    const totalOperatingExpense = expenses.reduce(
      (sum, item) => sum + Number(item.amount),
      0,
    );
    const totalExpense = totalPurchaseCost + totalOperatingExpense;
    // lợi nhuận ước tính
    const estimatedProfit = totalRevenue - totalExpense;

    // 3. Hợp đồng theo trạng thái
    const contractByStatus: Record<
      string,
      { count: number; totalValue: number }
    > = {};
    let totalContractValue = 0;

    for (const contract of contracts) {
      const value = Number(contract.contractValue);
      totalContractValue += value;
      if (!contractByStatus[contract.status]) {
        contractByStatus[contract.status] = { count: 0, totalValue: 0 };
      }
      contractByStatus[contract.status].count++;
      contractByStatus[contract.status].totalValue += value;
    }

    // 4. Nghĩa vụ pháp lý
    let legalOverdueCount = 0;
    let legalUpcomingCount = 0;
    let legalPendingCount = 0;
    let legalInProgressCount = 0;
    let legalCompletedCount = 0;
    let legalNeedsVerificationCount = 0;

    for (const period of legalPeriods) {
      const { computedStatus } = this.computeLegalPeriodStatus(period);

      if (computedStatus === 'OVERDUE') legalOverdueCount++;
      else if (computedStatus === 'UPCOMING') legalUpcomingCount++;
      else if (computedStatus === LegalPeriodStatus.IN_PROGRESS)
        legalInProgressCount++;
      else if (computedStatus === LegalPeriodStatus.COMPLETED)
        legalCompletedCount++;
      else if (computedStatus === LegalApplicability.NEEDS_VERIFICATION)
        legalNeedsVerificationCount++;
      else if (computedStatus === LegalPeriodStatus.PENDING)
        legalPendingCount++;
    }

    return {
      periodLabel: this.buildPeriodLabel(query.fromDate, query.toDate),
      financial: {
        totalRevenue,
        totalCollected,
        totalPurchaseCost,
        totalOperatingExpense,
        totalExpense,
        estimatedProfit,
      },
      invoices: {
        salesCount: salesInvoices.length,
        salesTotalAmount: totalRevenue,
        purchaseCount: purchaseInvoices.length,
        purchaseTotalAmount: totalPurchaseCost,
        duplicatePurchaseCount,
        mismatchedBuyerTaxCount,
        ocrFailedPurchaseCount,
      },
      receivables: {
        totalInvoiced: totalRevenue,
        totalCollected,
        totalOutstanding,
        totalOverdue,
        overdueCount: overdueReceivableCount,
        dueSoonCount: dueSoonReceivableCount,
        notDueCount: notDueReceivableCount,
        paidCount: paidReceivableCount,
      },
      contracts: {
        totalCount: contracts.length,
        totalValue: totalContractValue,
        byStatus: contractByStatus,
      },
      legalObligations: {
        totalPeriods: legalPeriods.length,
        overdueCount: legalOverdueCount,
        upcomingCount: legalUpcomingCount,
        pendingCount: legalPendingCount,
        inProgressCount: legalInProgressCount,
        completedCount: legalCompletedCount,
        needsVerificationCount: legalNeedsVerificationCount,
      },
      system: {
        pendingApprovals,
        unreadNotifications,
      },
    };
  }

  /**
   * Báo cáo hóa đơn đầu ra & đầu vào
   */
  async getInvoicesReport(query: FilterReportDto, companyId?: number) {
    const dateRange = this.buildDateOnlyRange(query.fromDate, query.toDate);
    const scope = query.invoiceType || InvoiceReportScope.ALL;
    const statusFilter = query.status?.trim().toUpperCase();

    // tất cả hoặc là hóa đơn bán ra -> true
    const includeSales =
      scope === InvoiceReportScope.ALL || scope === InvoiceReportScope.SALES;
    // Hóa đơn mua vào không gắn customerId -> khi lọc theo customerId chỉ trả hóa đơn bán ra
    const includePurchase =
      (scope === InvoiceReportScope.ALL ||
        scope === InvoiceReportScope.PURCHASE) &&
      (!query.customerId || scope === InvoiceReportScope.PURCHASE);

    const salesWhere: Prisma.SalesInvoiceWhereInput = {
      ...(dateRange ? { invoiceDate: dateRange } : {}),
      ...(query.customerId ? { customerId: query.customerId } : {}),
      ...(statusFilter ? { invoiceStatus: statusFilter } : {}),
      ...(companyId ? { companyId } : {}),
    };

    const purchaseWhere: Prisma.PurchaseInvoiceWhereInput = {
      ...buildPurchaseDateWhere(dateRange),
      ...(statusFilter ? { paymentStatus: statusFilter } : {}),
      ...(companyId ? { companyId } : {}),
    };

    const [salesInvoices, purchaseInvoices] = await Promise.all([
      includeSales
        ? this.prisma.salesInvoice.findMany({
            where: salesWhere,
            orderBy: [{ invoiceDate: 'desc' }, { id: 'desc' }],
            include: {
              customer: {
                select: { id: true, customerName: true, taxCode: true },
              },
              contract: {
                select: { id: true, contractCode: true },
              },
              payments: {
                select: {
                  id: true,
                  paymentDate: true,
                  amount: true,
                  paymentMethod: true,
                },
                orderBy: { paymentDate: 'desc' },
              },
            },
          })
        : Promise.resolve([]),
      includePurchase
        ? this.prisma.purchaseInvoice.findMany({
            where: purchaseWhere,
            orderBy: [{ invoiceDate: 'desc' }, { id: 'desc' }],
            include: {
              document: {
                select: { id: true, documentName: true },
              },
            },
          })
        : Promise.resolve([]),
    ]);

    const salesSummary = {
      count: salesInvoices.length,
      subtotal: salesInvoices.reduce((s, i) => s + Number(i.subtotal), 0),
      taxAmount: salesInvoices.reduce((s, i) => s + Number(i.taxAmount), 0),
      totalAmount: salesInvoices.reduce((s, i) => s + Number(i.totalAmount), 0), // tổng tiền thanh toán của khách hàng
      paidAmount: salesInvoices.reduce((s, i) => s + Number(i.paidAmount), 0),
      outstandingAmount: salesInvoices.reduce(
        (s, i) => s + Number(i.outstandingAmount),
        0,
      ),
    };

    const validPurchaseInvoices = purchaseInvoices.filter(isValidPurchaseInvoice);
    const purchaseSummary = {
      count: purchaseInvoices.length,
      validCount: validPurchaseInvoices.length,
      subtotal: validPurchaseInvoices.reduce(
        (s, i) => s + Number(i.subtotal ?? 0),
        0,
      ),
      taxAmount: validPurchaseInvoices.reduce(
        (s, i) => s + Number(i.taxAmount ?? 0),
        0,
      ),
      // tổng giá trị hóa đơn mua vào hợp lệ
      totalAmount: validPurchaseInvoices.reduce(
        (s, i) => s + Number(i.totalAmount),
        0,
      ),
      duplicateCount: purchaseInvoices.filter(
        (i) => i.duplicateStatus === PurchaseDuplicateStatus.DUPLICATE,
      ).length,
      mismatchedTaxCount: purchaseInvoices.filter(
        (i) => i.buyerTaxStatus === BuyerTaxStatus.MISMATCHED,
      ).length,
      ocrFailedCount: purchaseInvoices.filter(
        (i) => i.ocrStatus === PurchaseOcrStatus.FAILED,
      ).length,
    };

    const hasData = salesInvoices.length > 0 || purchaseInvoices.length > 0;

    return {
      periodLabel: this.buildPeriodLabel(query.fromDate, query.toDate),
      invoiceType: scope,
      hasData,
      summary: {
        sales: salesSummary,
        purchase: purchaseSummary,
      },
      salesInvoices,
      purchaseInvoices,
    };
  }

  /**
   * Báo cáo công nợ phải thu
   */
  async getReceivablesReport(query: FilterReportDto, companyId?: number) {
    const dateRange = this.buildDateOnlyRange(query.fromDate, query.toDate);
    const statusFilter = query.status?.trim().toUpperCase();

    if (
      statusFilter &&
      !(RECEIVABLE_AGING_STATUSES as readonly string[]).includes(statusFilter)
    ) {
      throw new BadRequestException(
        `Trạng thái công nợ không hợp lệ. Chỉ chấp nhận: ${RECEIVABLE_AGING_STATUSES.join(', ')}`,
      );
    }

    const invoices = await this.prisma.salesInvoice.findMany({
      where: {
        invoiceStatus: {
          notIn: [SalesInvoiceStatus.DRAFT, SalesInvoiceStatus.CANCELLED],
        },
        ...(dateRange ? { invoiceDate: dateRange } : {}),
        ...(query.customerId ? { customerId: query.customerId } : {}),
        ...(companyId ? { companyId } : {}),
      },
      orderBy: [{ dueDate: 'asc' }, { id: 'desc' }],
      include: {
        customer: {
          select: { id: true, customerName: true, email: true, phone: true },
        },
        contract: {
          select: {
            id: true,
            contractCode: true,
            contractValue: true,
            paymentTerms: true,
          },
        },
        payments: {
          where: { paymentStatus: PaymentRecordStatus.CONFIRMED },
          select: {
            amount: true,
            note: true,
          },
        },
      },
    });

    const todayVn = getTodayVnDate();
    // map qua từng hóa đơn bán ra, tính toán khoản phải thu nhận trạng thái tuổi, ngày hết hạn
    // quá hạn mới có overdueDays, sắp tới | chưa tới == 0
    const enriched = invoices
      .map((inv) => {
        const {
          dueDate: effectiveDueDate,
          overdueDays,
          agingStatus,
        } = this.computeReceivableAging(inv, todayVn);
        return {
          id: inv.id,
          invoiceNumber: inv.invoiceNumber,
          customer: inv.customer,
          contract: inv.contract ?? null,
          invoiceDate: inv.invoiceDate,
          dueDate: inv.dueDate,
          effectiveDueDate,
          totalAmount: Number(inv.totalAmount),
          paidAmount: Number(inv.paidAmount),
          outstandingAmount: Number(inv.outstandingAmount),
          paymentStatus: inv.paymentStatus,
          overdueDays,
          agingStatus,
        };
      })
      // k truyền statusfilter -> giữ lại toàn bộ
      // có truyền -> so sánh với trạng thái tuổi của hóa đơn -> chỉ giữ lại mảng thỏa điều kiện
      .filter((item) => !statusFilter || item.agingStatus === statusFilter);

    const summary = {
      totalCount: enriched.length,
      totalInvoiced: enriched.reduce((s, i) => s + i.totalAmount, 0),
      totalCollected: enriched.reduce((s, i) => s + i.paidAmount, 0),
      totalOutstanding: enriched.reduce((s, i) => s + i.outstandingAmount, 0),
      totalOverdue: enriched
        .filter((i) => i.agingStatus === 'OVERDUE')
        .reduce((s, i) => s + i.outstandingAmount, 0),
      overdueCount: enriched.filter((i) => i.agingStatus === 'OVERDUE').length,
      dueSoonCount: enriched.filter((i) => i.agingStatus === 'DUE_SOON').length,
      notDueCount: enriched.filter((i) => i.agingStatus === 'NOT_DUE').length,
      paidCount: enriched.filter((i) => i.agingStatus === 'PAID').length,
    };

    return {
      periodLabel: this.buildPeriodLabel(query.fromDate, query.toDate),
      hasData: enriched.length > 0,
      summary,
      items: enriched,
    };
  }

  /**
   * Báo cáo hợp đồng theo trạng thái và giá trị
   */
  async getContractsReport(query: FilterReportDto, companyId?: number) {
    const createdAtRange = getVnDayRange(query.fromDate, query.toDate);
    const statusFilter = query.status?.trim().toUpperCase();
    const validContractStatuses = Object.values(ContractStatus) as string[];

    if (statusFilter && !validContractStatuses.includes(statusFilter)) {
      throw new BadRequestException(
        `Trạng thái hợp đồng không hợp lệ. Chỉ chấp nhận: ${validContractStatuses.join(', ')}`,
      );
    }

    const contracts = await this.prisma.contract.findMany({
      where: {
        ...(createdAtRange ? { createdAt: createdAtRange } : {}),
        ...(query.customerId ? { customerId: query.customerId } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(companyId ? { companyId } : {}),
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      include: {
        customer: {
          select: { id: true, customerName: true, taxCode: true },
        },
        quotation: {
          select: { id: true, quotationCode: true },
        },
        _count: {
          select: {
            signers: true,
            acceptanceRecords: true,
            salesInvoices: true,
          },
        },
      },
    });

    const byStatus: Record<string, { count: number; totalValue: number }> = {};
    // tổng tiền của từng cái hợp đồng
    let totalValue = 0;

    for (const contract of contracts) {
      const value = Number(contract.contractValue);
      totalValue += value;
      // nếu byStatus k có status của contract thì thêm value vào
      if (!byStatus[contract.status]) {
        byStatus[contract.status] = { count: 0, totalValue: 0 };
      }
      // tổng tiền chia theo từng nhóm
      byStatus[contract.status].count++;
      byStatus[contract.status].totalValue += value;
    }

    return {
      periodLabel: this.buildPeriodLabel(query.fromDate, query.toDate),
      hasData: contracts.length > 0,
      summary: {
        totalCount: contracts.length,
        totalValue,
        byStatus,
      },
      items: contracts.map((c) => ({
        id: c.id,
        contractCode: c.contractCode,
        contractName: c.contractName,
        customer: c.customer,
        quotation: c.quotation ?? null,
        contractValue: Number(c.contractValue),
        startDate: c.startDate,
        endDate: c.endDate,
        signersCount: c._count?.signers ?? 0,
        acceptanceCount: c._count?.acceptanceRecords ?? 0,
        salesInvoicesCount: c._count?.salesInvoices ?? 0,
        status: c.status,
        createdAt: c.createdAt,
      })),
    };
  }

  /**
   * Báo cáo nghĩa vụ pháp lý sắp đến hạn, quá hạn, đã hoàn thành
   */
  async getLegalObligationsReport(query: FilterReportDto, companyId?: number) {
    const dueDateRange = this.buildDateOnlyRange(query.fromDate, query.toDate);
    const statusFilter = query.status?.trim().toUpperCase();

    if (
      statusFilter &&
      !(LEGAL_REPORT_STATUSES as readonly string[]).includes(statusFilter)
    ) {
      throw new BadRequestException(
        `Trạng thái nghĩa vụ pháp lý không hợp lệ. Chỉ chấp nhận: ${LEGAL_REPORT_STATUSES.join(', ')}`,
      );
    }

    const periods = await this.prisma.legalObligationPeriod.findMany({
      where: {
        ...(dueDateRange ? { dueDate: dueDateRange } : {}),
        obligation: buildActiveObligationWhere(companyId),
      },
      orderBy: [{ dueDate: 'asc' }, { id: 'desc' }],
      include: {
        obligation: {
          include: {
            obligationType: {
              select: { id: true, typeName: true },
            },
          },
        },
        evidenceDocument: {
          select: { id: true, documentName: true },
        },
      },
    });

    const enriched = periods
      .map((period) => {
        const { daysRemaining, computedStatus } =
          this.computeLegalPeriodStatus(period);
        return {
          id: period.id,
          obligationId: period.obligationId,
          obligationName: period.obligation.obligationName,
          obligationType: period.obligation.obligationType?.typeName ?? null,
          frequencyType: period.obligation.frequencyType,
          applicability: period.obligation.applicability,
          legalBasis: period.obligation.legalBasis,
          periodName: period.periodName,
          startDate: period.startDate,
          dueDate: period.dueDate,
          completedDate: period.completedDate,
          status: period.status,
          computedStatus,
          daysRemaining,
          evidenceDocument: period.evidenceDocument,
          note: period.note,
        };
      })
      // k truyền statusfilter -> giữ lại toàn bộ
      // có truyền -> so sánh với trạng thái của nghĩa vụ -> chỉ giữ lại mảng thỏa điều kiện
      .filter((item) => !statusFilter || item.computedStatus === statusFilter);

    const summary = {
      totalCount: enriched.length,
      overdueCount: enriched.filter((i) => i.computedStatus === 'OVERDUE')
        .length,
      upcomingCount: enriched.filter((i) => i.computedStatus === 'UPCOMING')
        .length,
      pendingCount: enriched.filter(
        (i) => i.computedStatus === LegalPeriodStatus.PENDING,
      ).length,
      inProgressCount: enriched.filter(
        (i) => i.computedStatus === LegalPeriodStatus.IN_PROGRESS,
      ).length,
      completedCount: enriched.filter(
        (i) => i.computedStatus === LegalPeriodStatus.COMPLETED,
      ).length,
      needsVerificationCount: enriched.filter(
        (i) => i.computedStatus === LegalApplicability.NEEDS_VERIFICATION,
      ).length,
      notApplicableCount: enriched.filter(
        (i) => i.computedStatus === LegalPeriodStatus.NOT_APPLICABLE,
      ).length,
    };

    return {
      periodLabel: this.buildPeriodLabel(query.fromDate, query.toDate),
      hasData: enriched.length > 0,
      summary,
      items: enriched,
    };
  }

  /**
   * Lấy danh sách chi phí vận hành kèm chứng từ để xuất sheet ChiPhiVanHanh
   */
  private async getExpensesForExport(
    fromDate?: string,
    toDate?: string,
    companyId?: number,
  ) {
    const dateRange = this.buildDateOnlyRange(fromDate, toDate);
    return this.prisma.expense.findMany({
      where: {
        status: { not: ExpenseStatus.CANCELLED },
        ...(dateRange ? { expenseDate: dateRange } : {}),
        ...(companyId ? { companyId } : {}),
      },
      orderBy: [{ expenseDate: 'desc' }, { id: 'desc' }],
      include: {
        document: {
          select: { id: true, documentName: true },
        },
      },
    });
  }

  /**
   * Xuất báo cáo ra file Excel (.xlsx) và ghi nhận nhật ký hoạt động
   * - OVERVIEW: Xuất trọn bộ 7 sheet liên hoàn (Tổng quan + chi tiết Hóa đơn, Chi phí, Công nợ, Hợp đồng, Pháp lý)
   * - Loại riêng lẻ: Xuất đúng các sheet chi tiết của nhóm báo cáo đang chọn kèm dòng TỔNG CỘNG
   */
  async exportExcel(
    dto: ExportReportDto,
    userId?: number,
    companyId?: number,
  ): Promise<{ buffer: Buffer; filename: string }> {
    // tên công ty
    const company = await getPrimaryCompanyInfo(this.prisma, companyId);
    // kỳ báo cáo
    const periodLabel = this.buildPeriodLabel(dto.fromDate, dto.toDate);
    // thông tin chung gồm tên công ty và kỳ báo cáo
    const meta = { companyName: company.companyName, periodLabel };
    const sheets: ReportSheetInput[] = [];

    if (dto.reportType === ExportReportType.OVERVIEW) {
      const baseFilter: FilterReportDto = {
        fromDate: dto.fromDate,
        toDate: dto.toDate,
        customerId: dto.customerId,
      };

      const [overview, invoices, expenses, receivables, contracts, legals] =
        await Promise.all([
          this.getOverview(baseFilter, userId, companyId),
          this.getInvoicesReport(baseFilter, companyId),
          this.getExpensesForExport(dto.fromDate, dto.toDate, companyId),
          this.getReceivablesReport(baseFilter, companyId),
          this.getContractsReport(baseFilter, companyId),
          this.getLegalObligationsReport(baseFilter, companyId),
        ]);

      sheets.push(
        buildOverviewSheet(meta, overview),
        buildSalesInvoicesSheet(meta, invoices.salesInvoices),
        buildPurchaseInvoicesSheet(meta, invoices.purchaseInvoices),
        buildExpensesSheet(meta, expenses),
        buildReceivablesSheet(meta, receivables.items),
        buildContractsSheet(meta, contracts.items),
        buildLegalObligationsSheet(meta, legals.items),
      );
    } else if (dto.reportType === ExportReportType.INVOICES) {
      const report = await this.getInvoicesReport(dto, companyId);
      if (
        report.invoiceType === InvoiceReportScope.ALL ||
        report.invoiceType === InvoiceReportScope.SALES
      ) {
        sheets.push(buildSalesInvoicesSheet(meta, report.salesInvoices));
      }
      if (
        report.invoiceType === InvoiceReportScope.ALL ||
        report.invoiceType === InvoiceReportScope.PURCHASE
      ) {
        sheets.push(buildPurchaseInvoicesSheet(meta, report.purchaseInvoices));
      }
    } else if (dto.reportType === ExportReportType.RECEIVABLES) {
      const report = await this.getReceivablesReport(dto, companyId);
      sheets.push(buildReceivablesSheet(meta, report.items));
    } else if (dto.reportType === ExportReportType.CONTRACTS) {
      const report = await this.getContractsReport(dto, companyId);
      sheets.push(buildContractsSheet(meta, report.items));
    } else {
      const report = await this.getLegalObligationsReport(dto, companyId);
      sheets.push(buildLegalObligationsSheet(meta, report.items));
    }

    const buffer = buildWorkbookBuffer(sheets);
    const filename = `BaoCao_${dto.reportType}_${formatVnDate(new Date(), 'compact')}.xlsx`;

    await this.prisma.activityLog.create({
      data: {
        companyId: companyId ?? null,
        userId: userId || null,
        action: 'EXPORT_REPORT',
        entityType: 'REPORT',
        entityId: null,
        description: `Xuất báo cáo Excel: ${formatReportType(dto.reportType)} (${periodLabel})`,
      },
    });

    return { buffer, filename };
  }

  private resolveWeeklyDateRange(fromDate?: string, toDate?: string) {
    const todayStr = formatVnDate(getTodayVnDate(), 'iso');
    if (fromDate && toDate) {
      assertValidDateRange(
        fromDate,
        toDate,
        'Từ ngày (fromDate)',
        'Đến ngày (toDate)',
      );
      return { from: fromDate, to: toDate };
    }
    if (fromDate) {
      return {
        from: fromDate,
        to: formatVnDate(addDaysToVnDate(fromDate, 6), 'iso'),
      };
    }
    const to = toDate ?? todayStr;
    return {
      from: formatVnDate(addDaysToVnDate(to, -6), 'iso'),
      to,
    };
  }

  /**
   * Tổng hợp tình hình tài chính tuần từ DB và gọi AI Service phân tích
   * Tự động fallback sang bản tóm tắt nội bộ nếu ai_service chưa bật hoặc timeout.
   */
  async getWeeklySummary(
    query: WeeklySummaryDto = {},
    userId?: number,
    companyId?: number,
  ) {
    const { from, to } = this.resolveWeeklyDateRange(
      query.fromDate,
      query.toDate,
    );
    const periodLabel = `Tuần (${formatVnDate(from, 'vn')} - ${formatVnDate(to, 'vn')})`;

    // nhận kq tổng, công nợ quá hạn, nghĩa vụ pháp lý
    const [overview, overdueReport, legalReport] = await Promise.all([
      this.getOverview({ fromDate: from, toDate: to }, userId, companyId),
      this.getReceivablesReport({ status: 'OVERDUE' }, companyId),
      this.getLegalObligationsReport({}, companyId),
    ]);

    // lọc 20 nghĩa vụ pháp lý sắp đến hạn hoặc quá hạn
    const upcomingObligations = legalReport.items
      .filter(
        (item) =>
          item.computedStatus === 'OVERDUE' ||
          item.computedStatus === 'UPCOMING',
      )
      .slice(0, 20)
      .map((item) => ({
        title: `${item.obligationName} (${item.periodName})`,
        deadline: formatVnDate(item.dueDate, 'iso'),
        estimated_amount: 0,
      }));

    // thông tin doanh nghiệp để AI điền tên công ty & đối chiếu (multi-tenant)
    const company = await getPrimaryCompanyInfo(this.prisma, companyId);

    // đóng gói toàn bộ dữ liệu tóm tắt tuần
    const payload: WeeklySummaryRequestPayload = {
      company_id: company.id != null ? String(company.id) : undefined,
      company_tax_id: company.taxCode,
      company_name: company.companyName,
      period: periodLabel,
      total_revenue: overview.financial.totalRevenue, // tổng doanh thu
      total_expense: overview.financial.totalExpense, // tổng chi phí
      net_cashflow: overview.financial.estimatedProfit, // lợi nhuận
      overdue_receivables: overdueReport.items.slice(0, 20).map((item) => ({
        customer_name: item.customer.customerName,
        invoice_no: item.invoiceNumber,
        amount: item.outstandingAmount,
        overdue_days: item.overdueDays,
      })), // ds công nợ quá hạn
      upcoming_obligations: upcomingObligations, // nghĩa vụ pháp lý
    };

    const aiServiceUrl = this.configService?.get<string>('ai.aiServiceUrl');

    // kq ai phân tích
    const result = await fetchWeeklyAiSummary(payload, aiServiceUrl);

    await this.prisma.aiInteraction.create({
      data: {
        companyId: companyId ?? null,
        userId: userId ?? null,
        interactionType: 'WEEKLY_SUMMARY',
        inputContent: JSON.stringify(payload),
        outputContent: JSON.stringify(result),
        sourceReference:
          result.source === 'AI_SERVICE'
            ? '/api/v1/ai/agent/weekly-financial-summary'
            : 'LOCAL_FALLBACK',
        status: result.source === 'AI_SERVICE' ? 'SUCCESS' : 'FALLBACK',
      },
    });

    return result;
  }
}
