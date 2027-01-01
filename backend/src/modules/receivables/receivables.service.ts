import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { ApprovalsService } from '../approvals/approvals.service.js';
import { EmailDispatchService } from '../mailer/email-dispatch.service.js';
import { RecordPaymentDto } from './dto/record-payment.dto.js';
import { FilterReceivableDto } from './dto/filter-receivable.dto.js';
import { CreateReminderDraftDto } from './dto/create-reminder-draft.dto.js';
import { ApproveReminderDto } from './dto/approve-reminder.dto.js';
import {
  diffVnDays,
  formatVnDate,
  getTodayVnDate,
  toVnDate,
} from '../../common/utils/date-vn.util.js';
import { getPrimaryCompanyInfo } from '../../common/utils/company-info.util.js';
import { DEFAULT_AI_AGENT_TIMEOUT_MS } from '../../common/utils/ai-service.util.js';
import {
  ApprovalStatus,
  ApprovalType,
  PaymentRecordStatus,
  RecordStatus,
  SalesInvoiceStatus,
  SalesPaymentStatus,
} from '../../common/constants/status.constant.js';

@Injectable()
export class ReceivablesService {
  private readonly logger = new Logger(ReceivablesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly approvalsService: ApprovalsService,
    private readonly emailDispatchService: EmailDispatchService,
  ) {}

  private computeAging(
    invoice: {
      dueDate: Date | null;
      invoiceDate: Date;
      outstandingAmount: any;
    },
    todayVn = getTodayVnDate(),
    installmentProgress?: Array<{
      dueDate: string | null;
      remainingAmount: number;
    }>,
  ) {
    const outstanding = Number(invoice.outstandingAmount);
    let dueDate = toVnDate(invoice.dueDate ?? invoice.invoiceDate);

    if (Array.isArray(installmentProgress) && installmentProgress.length > 0) {
      const unpaidDates = installmentProgress
        .filter((inst) => inst.remainingAmount > 0.01 && Boolean(inst.dueDate))
        .map((inst) => toVnDate(inst.dueDate!));

      for (const instDue of unpaidDates) {
        if (diffVnDays(instDue, dueDate) > 0) {
          dueDate = instDue;
        }
      }
    }

    // Số ngày quá hạn = hôm nay (VN) - ngày đến hạn (> 0 là đã quá hạn)
    const diffDays = diffVnDays(dueDate, todayVn);

    let agingStatus = 'NOT_DUE';
    let overdueDays = 0;

    if (outstanding === 0) {
      agingStatus = 'PAID';
    } else if (diffDays > 0) {
      agingStatus = 'OVERDUE';
      overdueDays = diffDays;
    } else if (diffDays >= -7) {
      agingStatus = 'DUE_SOON';
    }

    return { outstanding, dueDate, diffDays, overdueDays, agingStatus };
  }

  /**
   * GHI NHẬN THANH TOÁN CHO HÓA ĐƠN BÁN RA (FR-72)
   */
  async recordPayment(
    dto: RecordPaymentDto,
    userId?: number,
    companyId?: number,
  ) {
    const invoice = companyId
      ? await this.prisma.salesInvoice.findFirst({
          where: { id: dto.salesInvoiceId, companyId },
          include: {
            customer: true,
          },
        })
      : await this.prisma.salesInvoice.findUnique({
          where: { id: dto.salesInvoiceId },
          include: {
            customer: true,
          },
        });

    if (!invoice) {
      throw new NotFoundException(
        `Không tìm thấy hóa đơn với ID #${dto.salesInvoiceId}`,
      );
    }

    const resolvedCompanyId = companyId ?? invoice.companyId ?? undefined;

    if (
      invoice.invoiceStatus === SalesInvoiceStatus.CANCELLED ||
      invoice.invoiceStatus === SalesInvoiceStatus.DRAFT
    ) {
      throw new BadRequestException(
        'Không thể ghi nhận thanh toán cho hóa đơn đang ở trạng thái nháp hoặc đã bị hủy',
      );
    }

    const paymentAmount = Number(dto.amount);
    if (paymentAmount <= 0) {
      throw new BadRequestException('Số tiền thanh toán phải lớn hơn 0');
    }

    const currentPaid = Number(invoice.paidAmount);
    const totalAmount = Number(invoice.totalAmount);
    const currentOutstanding = Math.max(0, totalAmount - currentPaid);

    // RULE05: Không được ghi nhận khoản thanh toán vượt quá số dư còn phải thu
    if (paymentAmount - currentOutstanding >= 1) {
      throw new BadRequestException(
        `Số tiền thanh toán (${paymentAmount.toLocaleString('vi-VN')} VND) vượt quá số dư còn phải thu (${currentOutstanding.toLocaleString('vi-VN')} VND)!`,
      );
    }

    const newPaid = currentPaid + paymentAmount;
    const newOutstanding = Math.max(0, totalAmount - newPaid);

    const paymentStatus =
      newPaid >= totalAmount
        ? SalesPaymentStatus.PAID
        : SalesPaymentStatus.PARTIALLY_PAID;
    const invoiceStatus =
      paymentStatus === SalesPaymentStatus.PAID
        ? SalesInvoiceStatus.PAID
        : SalesInvoiceStatus.PARTIALLY_PAID;

    const paymentDate = dto.paymentDate
      ? toVnDate(dto.paymentDate)
      : getTodayVnDate();
    const installmentPrefix = dto.installment ? `[Đợt ${dto.installment}] ` : '';
    const finalNote = dto.note?.trim()
      ? dto.installment && !dto.note.includes(`Đợt ${dto.installment}`)
        ? `${installmentPrefix}${dto.note.trim()}`
        : dto.note.trim()
      : dto.installment
        ? `Thu tiền Đợt ${dto.installment} hóa đơn ${invoice.invoiceNumber}`
        : null;

    const method = dto.paymentMethod || 'BANK_TRANSFER';
    const isPendingBank = method === 'BANK_TRANSFER';

    if (isPendingBank) {
      const [payment, currentInvoice] = await this.prisma.$transaction([
        this.prisma.payment.create({
          data: {
            salesInvoiceId: dto.salesInvoiceId,
            paymentDate,
            amount: paymentAmount,
            paymentMethod: method,
            transactionReference: dto.transactionReference?.trim() || null,
            paymentStatus: PaymentRecordStatus.PENDING,
            note: finalNote,
          },
        }),
        this.prisma.salesInvoice.findUnique({
          where: { id: dto.salesInvoiceId },
          include: {
            customer: true,
            payments: {
              orderBy: { paymentDate: 'desc' },
            },
          },
        }),
        this.prisma.activityLog.create({
          data: {
            companyId: resolvedCompanyId ?? null,
            userId: userId || null,
            action: 'RECORD_PENDING_PAYMENT',
            entityType: 'PAYMENT',
            entityId: dto.salesInvoiceId,
            description: `Ghi nhận khoản chuyển khoản chờ sao kê ${paymentAmount.toLocaleString('vi-VN')} VND cho hóa đơn ${invoice.invoiceNumber} (${invoice.customer.customerName})`,
          },
        }),
      ]);

      return {
        payment,
        invoice: currentInvoice,
      };
    }

    const [payment, updatedInvoice] = await this.prisma.$transaction([
      this.prisma.payment.create({
        data: {
          salesInvoiceId: dto.salesInvoiceId,
          paymentDate,
          amount: paymentAmount,
          paymentMethod: method,
          transactionReference: dto.transactionReference?.trim() || null,
          paymentStatus: PaymentRecordStatus.CONFIRMED,
          note: finalNote,
        },
      }),
      this.prisma.salesInvoice.update({
        where: { id: dto.salesInvoiceId },
        data: {
          paidAmount: newPaid,
          outstandingAmount: newOutstanding,
          paymentStatus,
          invoiceStatus,
        },
        include: {
          customer: true,
          payments: {
            orderBy: { paymentDate: 'desc' },
          },
        },
      }),
      this.prisma.activityLog.create({
        data: {
          companyId: resolvedCompanyId ?? null,
          userId: userId || null,
          action: 'RECORD_PAYMENT',
          entityType: 'PAYMENT',
          entityId: dto.salesInvoiceId,
          description: `Ghi nhận thanh toán ${paymentAmount.toLocaleString('vi-VN')} VND cho hóa đơn ${invoice.invoiceNumber} (${invoice.customer.customerName})`,
        },
      }),
    ]);

    return {
      payment,
      invoice: updatedInvoice,
    };
  }

  /**
   * HỦY KHOẢN THU CHUYỂN KHOẢN ĐANG CHỜ SAO KÊ (PENDING)
   */
  async deletePendingPayment(
    paymentId: number,
    userId?: number,
    companyId?: number,
  ) {
    const payment = await this.prisma.payment.findFirst({
      where: {
        id: paymentId,
        ...(companyId ? { salesInvoice: { companyId } } : {}),
      },
      include: {
        salesInvoice: true,
      },
    });

    if (!payment) {
      throw new NotFoundException(
        `Không tìm thấy khoản thanh toán với ID #${paymentId}`,
      );
    }

    if (payment.paymentStatus !== PaymentRecordStatus.PENDING) {
      throw new BadRequestException(
        'Chỉ được hủy khoản thanh toán đang ở trạng thái chờ sao kê (PENDING)!',
      );
    }

    await this.prisma.$transaction([
      this.prisma.payment.delete({ where: { id: paymentId } }),
      this.prisma.activityLog.create({
        data: {
          companyId: companyId ?? payment.salesInvoice.companyId ?? null,
          userId: userId || null,
          action: 'DELETE_PENDING_PAYMENT',
          entityType: 'PAYMENT',
          entityId: payment.salesInvoiceId,
          description: `Hủy khoản chuyển khoản chờ sao kê ${Number(payment.amount).toLocaleString('vi-VN')} VND của hóa đơn ${payment.salesInvoice.invoiceNumber}`,
        },
      }),
    ]);

    return {
      message: 'Đã hủy khoản chuyển khoản chờ sao kê thành công',
    };
  }

  /**
   * TỔNG HỢP CÔNG NỢ PHẢI THU (FR-73, FR-76)
   */
  async getSummary(companyId?: number) {
    const invoices = await this.prisma.salesInvoice.findMany({
      where: {
        ...(companyId ? { companyId } : {}),
        invoiceStatus: {
          notIn: [SalesInvoiceStatus.DRAFT, SalesInvoiceStatus.CANCELLED],
        },
      },
      include: {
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
            paymentStatus: true,
            note: true,
          },
        },
      },
    });

    const todayVn = getTodayVnDate();
    let totalInvoiced = 0;
    let totalCollected = 0;
    let totalOutstanding = 0;
    let totalOverdue = 0;

    let overdueCount = 0;
    let dueSoonCount = 0;
    let normalCount = 0;
    let paidCount = 0;

    for (const inv of invoices) {
      const total = Number(inv.totalAmount);
      const paid = Number(inv.paidAmount);
      const installmentProgress = this.buildInstallmentProgress(
        inv.contract,
        inv.payments,
        paid,
        todayVn,
      );
      const { outstanding, agingStatus } = this.computeAging(
        inv,
        todayVn,
        installmentProgress,
      );

      totalInvoiced += total;
      totalCollected += paid;
      totalOutstanding += outstanding;

      if (agingStatus === 'PAID') {
        paidCount++;
      } else if (agingStatus === 'OVERDUE') {
        totalOverdue += outstanding;
        overdueCount++;
      } else if (agingStatus === 'DUE_SOON') {
        dueSoonCount++;
      } else {
        normalCount++;
      }
    }

    return {
      totalInvoiced,
      totalCollected,
      totalOutstanding,
      totalOverdue,
      counts: {
        total: invoices.length,
        paidCount,
        overdueCount,
        dueSoonCount,
        normalCount,
      },
    };
  }

  /**
   * DANH SÁCH & THEO DÕI CÔNG NỢ CHI TIẾT (FR-73, FR-74, FR-75)
   */
  async findAll(query: FilterReceivableDto, companyId?: number) {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 10;
    const skip = (page - 1) * limit;

    const where: any = {
      ...(companyId ? { companyId } : {}),
      invoiceStatus: {
        notIn: [SalesInvoiceStatus.DRAFT, SalesInvoiceStatus.CANCELLED],
      },
    };

    if (query.customerId) {
      where.customerId = Number(query.customerId);
    }

    if (query.search) {
      const kw = query.search.trim();
      where.OR = [
        { invoiceNumber: { contains: kw, mode: 'insensitive' } },
        { customer: { customerName: { contains: kw, mode: 'insensitive' } } },
        { customer: { contactPerson: { contains: kw, mode: 'insensitive' } } },
      ];
    }

    const todayVn = getTodayVnDate();
    const isInstallmentAgingFilter =
      query.status === 'OVERDUE' ||
      query.status === 'DUE_SOON' ||
      query.status === 'NOT_DUE';

    if (query.status === 'PAID') {
      where.outstandingAmount = 0;
    } else if (isInstallmentAgingFilter) {
      // Không lọc cứng theo invoice.dueDate ở DB vì hóa đơn có đợt thanh toán sớm hơn đã quá hạn vẫn phải lọt vào đúng nhóm tuổi nợ
      where.outstandingAmount = { gt: 0 };
    }

    const includeRelations = {
      customer: {
        select: {
          id: true,
          customerName: true,
          contactPerson: true,
          email: true,
          phone: true,
        },
      },
      contract: {
        select: {
          id: true,
          contractCode: true,
          contractName: true,
          contractValue: true,
          paymentTerms: true,
        },
      },
      payments: {
        select: {
          id: true,
          amount: true,
          paymentDate: true,
          paymentMethod: true,
          paymentStatus: true,
          transactionReference: true,
          note: true,
        },
      },
    };

    const [rawItems, rawCount] = isInstallmentAgingFilter
      ? [
          await this.prisma.salesInvoice.findMany({
            where,
            orderBy: { dueDate: 'asc' },
            include: includeRelations,
          }),
          0,
        ]
      : await Promise.all([
          this.prisma.salesInvoice.findMany({
            where,
            skip,
            take: limit,
            orderBy: { dueDate: 'asc' },
            include: includeRelations,
          }),
          this.prisma.salesInvoice.count({ where }),
        ]);

    const enrichedAll = rawItems.map((inv) => {
      const installmentProgress = this.buildInstallmentProgress(
        inv.contract,
        inv.payments,
        Number(inv.paidAmount || 0),
        todayVn,
      );
      const { dueDate, overdueDays, agingStatus } = this.computeAging(
        inv,
        todayVn,
        installmentProgress,
      );
      return {
        item: {
          ...inv,
          overdueDays,
          agingStatus,
          effectiveDueDate: formatVnDate(dueDate, 'iso'),
          installmentProgress,
        },
        sortDueMs: dueDate.getTime(),
      };
    });

    const filtered = isInstallmentAgingFilter
      ? enrichedAll
          .filter((entry) => entry.item.agingStatus === query.status)
          .sort((a, b) => a.sortDueMs - b.sortDueMs)
      : enrichedAll;
    const total = isInstallmentAgingFilter ? filtered.length : rawCount;
    const pagedEnriched = (
      isInstallmentAgingFilter ? filtered.slice(skip, skip + limit) : filtered
    ).map((e) => e.item);

    // Lấy bản nháp/trạng thái nhắc nợ mới nhất theo từng hóa đơn để FE hiển thị trạng thái đã duyệt/đã gửi
    const invoiceIds = pagedEnriched.map((inv) => inv.id);
    const latestReminderByInvoiceId = new Map<
      number,
      {
        approvalId: number;
        status: string;
        sendStatus: string | null;
        sentAt: Date | null;
        reviewedAt: Date | null;
      }
    >();

    if (invoiceIds.length > 0) {
      const reminderApprovals = await this.prisma.approvalRequest.findMany({
        where: {
          approvalType: ApprovalType.DEBT_REMINDER,
          referenceId: { in: invoiceIds },
          ...(companyId ? { companyId } : {}),
        },
        orderBy: { id: 'desc' },
        select: {
          id: true,
          referenceId: true,
          status: true,
          reviewedAt: true,
          emailLogs: {
            orderBy: { id: 'desc' },
            take: 1,
            select: {
              sendStatus: true,
              sentAt: true,
            },
          },
        },
      });

      for (const approval of reminderApprovals) {
        if (
          approval.referenceId &&
          !latestReminderByInvoiceId.has(approval.referenceId)
        ) {
          const latestLog = approval.emailLogs?.[0];
          latestReminderByInvoiceId.set(approval.referenceId, {
            approvalId: approval.id,
            status: approval.status,
            sendStatus: latestLog?.sendStatus ?? null,
            sentAt: latestLog?.sentAt ?? null,
            reviewedAt: approval.reviewedAt ?? null,
          });
        }
      }
    }

    const enrichedItems = pagedEnriched.map((inv) => ({
      ...inv,
      latestReminder: latestReminderByInvoiceId.get(inv.id as number) ?? null,
    }));

    return {
      items: enrichedItems,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * XEM CHI TIẾT CÔNG NỢ CỦA 1 HÓA ĐƠN
   */
  async findOne(salesInvoiceId: number, companyId?: number) {
    const includeRelations = {
      customer: true,
      contract: true,
      acceptanceRecord: true,
      payments: {
        orderBy: { paymentDate: 'desc' as const },
      },
    };

    const invoice = companyId
      ? await this.prisma.salesInvoice.findFirst({
          where: { id: salesInvoiceId, companyId },
          include: includeRelations,
        })
      : await this.prisma.salesInvoice.findUnique({
          where: { id: salesInvoiceId },
          include: includeRelations,
        });

    if (!invoice) {
      throw new NotFoundException(
        `Không tìm thấy hóa đơn với ID #${salesInvoiceId}`,
      );
    }

    const resolvedCompanyId = companyId ?? invoice.companyId ?? undefined;
    const todayVn = getTodayVnDate();
    const installmentProgress = this.buildInstallmentProgress(
      invoice.contract,
      invoice.payments,
      Number(invoice.paidAmount || 0),
      todayVn,
    );
    const { dueDate, overdueDays, agingStatus } = this.computeAging(
      invoice,
      todayVn,
      installmentProgress,
    );

    const reminderHistory = await this.getReminderHistory(
      salesInvoiceId,
      resolvedCompanyId,
    );

    return {
      ...invoice,
      overdueDays,
      agingStatus,
      effectiveDueDate: formatVnDate(dueDate, 'iso'),
      installmentProgress,
      reminderHistory,
    };
  }

  private buildInstallmentProgress(
    contract: { paymentTerms?: unknown; contractValue?: unknown } | null | undefined,
    payments:
      | Array<{
          amount?: unknown;
          paymentStatus?: string | null;
          note?: string | null;
        }>
      | null
      | undefined,
    totalPaidAmount: number,
    todayVn = getTodayVnDate(),
  ) {
    const rawTerms = Array.isArray(contract?.paymentTerms)
      ? (contract.paymentTerms as Array<{
          installment?: number;
          percentage?: number;
          description?: string | null;
          dueDate?: string | null;
          amount?: number;
        }>)
      : [];

    if (rawTerms.length === 0) return [];

    const sortedTerms = [...rawTerms].sort(
      (a, b) => (Number(a.installment) || 0) - (Number(b.installment) || 0),
    );

    const taggedPaidByInstallment = new Map<number, number>();
    let untaggedPaid = 0;

    if (Array.isArray(payments) && payments.length > 0) {
      for (const p of payments) {
        if (p.paymentStatus && p.paymentStatus !== PaymentRecordStatus.CONFIRMED) {
          continue;
        }
        const amt = Number(p.amount || 0);
        if (amt <= 0) continue;
        const match = p.note?.match(/\[Đợt\s+(\d+)\]/i);
        if (match) {
          const instNo = Number(match[1]);
          taggedPaidByInstallment.set(
            instNo,
            (taggedPaidByInstallment.get(instNo) || 0) + amt,
          );
        } else {
          untaggedPaid += amt;
        }
      }
    } else {
      untaggedPaid = Math.max(0, totalPaidAmount);
    }

    const contractVal = Number(contract?.contractValue || 0);

    return sortedTerms.map((term, idx) => {
      const installment = Number(term.installment) || idx + 1;
      const percentage = Number(term.percentage) || 0;
      const expectedAmount =
        term.amount != null
          ? Number(term.amount)
          : Math.round(((contractVal * percentage) / 100) * 100) / 100;

      const tagged = taggedPaidByInstallment.get(installment) || 0;
      const fromUntagged = Math.min(
        Math.max(0, expectedAmount - tagged),
        untaggedPaid,
      );
      untaggedPaid = Math.max(0, untaggedPaid - fromUntagged);

      const paidAmount = Math.round((tagged + fromUntagged) * 100) / 100;
      const remainingAmount = Math.max(
        0,
        Math.round((expectedAmount - paidAmount) * 100) / 100,
      );
      const status =
        expectedAmount > 0 && remainingAmount <= 0.01
          ? 'PAID'
          : paidAmount > 0
            ? 'PARTIAL'
            : 'UNPAID';
      const diffInstDays =
        remainingAmount > 0.01 && term.dueDate
          ? diffVnDays(toVnDate(term.dueDate), todayVn)
          : 0;
      const isOverdue = diffInstDays > 0;
      const overdueDays = isOverdue ? diffInstDays : 0;

      return {
        installment,
        percentage,
        description: term.description?.trim() || `Đợt ${installment}`,
        dueDate: term.dueDate ?? null,
        expectedAmount,
        paidAmount,
        remainingAmount,
        status,
        isOverdue,
        overdueDays,
      };
    });
  }

  private getAiAgentEndpoint(pathSuffix: string): string {
    const rawUrl = (
      process.env.AI_SERVICE_URL || 'http://localhost:5000'
    ).trim();
    // Cho phép AI_SERVICE_URL cấu hình theo base host (http://localhost:5000) hoặc lỡ kèm /api/v1/...
    const rootUrl = rawUrl.replace(/\/api\/v1.*$/i, '').replace(/\/+$/, '');
    return `${rootUrl}${pathSuffix}`;
  }

  private buildPaymentInfoSection(params: {
    accountHolder?: string;
    accountNumber?: string;
    bankName?: string;
    invoiceNumber: string;
    phone: string;
    email: string;
  }): string {
    const lines: string[] = [];
    if (params.accountNumber && params.bankName) {
      lines.push(
        'Thông tin chuyển khoản thanh toán chính thức:',
        `- Tên chủ tài khoản: ${params.accountHolder}`,
        `- Số tài khoản: ${params.accountNumber}`,
        `- Ngân hàng: ${params.bankName}`,
        `- Nội dung chuyển khoản: TT ${params.invoiceNumber}`,
        '',
      );
    } else {
      lines.push(
        'Thông tin thanh toán:',
        `- Nội dung chuyển khoản: TT ${params.invoiceNumber}`,
        '- Quý khách vui lòng liên hệ trực tiếp bộ phận kế toán qua thông tin bên dưới để xác nhận số tài khoản thụ hưởng.',
        '',
      );
    }
    lines.push(
      'Mọi thắc mắc xin vui lòng liên hệ:',
      `- Hotline: ${params.phone}`,
      `- Email: ${params.email}`,
    );
    return lines.join('\n');
  }

  private buildFallbackReminderDraft(params: {
    customerName: string;
    companyName: string;
    representative: string;
    invoiceNumber: string;
    invoiceDate: Date;
    formattedDueDate: string;
    statusText: string;
    formattedAmount: string;
    accountHolder?: string;
    accountNumber?: string;
    bankName?: string;
    phone: string;
    email: string;
  }) {
    const subject = `[Nhắc thanh toán] Hóa đơn ${params.invoiceNumber} - ${params.companyName}`;
    const paymentSection = this.buildPaymentInfoSection({
      accountHolder: params.accountHolder,
      accountNumber: params.accountNumber,
      bankName: params.bankName,
      invoiceNumber: params.invoiceNumber,
      phone: params.phone,
      email: params.email,
    });

    const content = `Kính gửi: Quý khách hàng ${params.customerName},

${params.companyName} xin gửi lời chào trân trọng và lời cảm ơn chân thành đến Quý khách đã luôn tin tưởng sử dụng dịch vụ của chúng tôi.

Hệ thống kế toán của chúng tôi ghi nhận thông tin công nợ cho Hóa đơn ${params.invoiceNumber} như sau:
--------------------------------------------------
• Số hóa đơn: ${params.invoiceNumber}
• Ngày phát hành: ${formatVnDate(params.invoiceDate, 'iso')}
• Ngày đến hạn: ${params.formattedDueDate}
• Tình trạng: ${params.statusText}
• Số tiền còn phải thanh toán: ${params.formattedAmount} VND
--------------------------------------------------

Quý khách vui lòng thu xếp thanh toán khoản công nợ trên theo thông tin dưới đây:
${paymentSection}

Nếu Quý khách đã thực hiện chuyển khoản trong 24 giờ qua, xin vui lòng bỏ qua thông báo này hoặc gửi lại giấy báo có để chúng tôi đối soát.

Kính chúc Quý khách nhiều sức khỏe và kinh doanh thành đạt!

Trân trọng,
${params.representative} - Giám đốc điều hành
${params.companyName}`;

    return { subject, content };
  }

  private async requestAiReminderDraft(payload: {
    customerName: string;
    invoiceNumber: string;
    overdueDays: number;
    amount: number;
    recipientEmail: string;
    dueDate: string;
    issueDate: string;
    statusText: string;
    accountHolder?: string;
    accountNumber?: string;
    bankName?: string;
    companyPhone: string;
    companyEmail: string;
    companyName?: string;
    representative?: string;
    customPrompt?: string;
    installments?: Array<{
      label: string;
      description: string;
      due_date: string | null;
      amount: number;
      remaining_amount: number;
      overdue_days: number;
    }>;
  }): Promise<{
    subject: string;
    body: string;
    auditExplanation?: string;
  } | null> {
    const endpoint = this.getAiAgentEndpoint(
      '/api/v1/ai/agent/draft-reminder-email',
    );
    // dùng để ra lệnh hủy bỏ HTTP request fetch đang chạy giữa chừng.
    const controller = new AbortController();
    //thời gian chờ ai trả lời
    const timeoutId = setTimeout(
      () => controller.abort(),
      DEFAULT_AI_AGENT_TIMEOUT_MS,
    );

    try {
      this.logger.log(
        `Đang gọi AI Service soạn email nhắc nợ hóa đơn ${payload.invoiceNumber} tại ${endpoint}`,
      );

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          customer_name: payload.customerName,
          invoice_no: payload.invoiceNumber,
          overdue_days: payload.overdueDays,
          amount: payload.amount,
          recipient_email: payload.recipientEmail,
          due_date: payload.dueDate,
          issue_date: payload.issueDate,
          status_text: payload.statusText,
          company_phone: payload.companyPhone,
          company_email: payload.companyEmail,
          ...(payload.companyName ? { company_name: payload.companyName } : {}),
          ...(payload.representative
            ? { representative: payload.representative }
            : {}),
          ...(payload.accountNumber && payload.bankName
            ? {
                bank_account_holder: payload.accountHolder,
                bank_account_number: payload.accountNumber,
                bank_name: payload.bankName,
              }
            : {}),
          ...(payload.customPrompt
            ? { custom_prompt: payload.customPrompt }
            : {}),
          ...(payload.installments && payload.installments.length > 0
            ? { installments: payload.installments }
            : {}),
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        this.logger.warn(
          `AI Service soạn email phản hồi lỗi: HTTP ${response.status}`,
        );
        return null;
      }

      const result = (await response.json()) as {
        success?: boolean;
        data?: {
          email_subject?: string;
          email_body?: string;
          audit_explanation?: string;
        };
        email_subject?: string;
        email_body?: string;
        audit_explanation?: string;
      };

      if (result?.success === false) {
        return null;
      }

      const data = result?.data ?? result;
      const subject = data?.email_subject?.trim();
      const body = data?.email_body?.trim();

      if (!subject || !body) {
        this.logger.warn(
          'AI Service trả về thiếu email_subject hoặc email_body, chuyển sang mẫu dự phòng',
        );
        return null;
      }

      return {
        subject,
        body,
        auditExplanation: data?.audit_explanation?.trim(),
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(
        `Không thể kết nối AI Service (${message}). Sử dụng mẫu email nhắc nợ dự phòng.`,
      );
      return null;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  /**
   * AI SOẠN EMAIL NHẮC NỢ (BẢN NHÁP CHO CHỦ DOANH NGHIỆP DUYỆT) (FR-77, FR-78)
   */
  async createReminderDraft(
    invoiceId: number,
    dto: CreateReminderDraftDto,
    userId?: number,
    companyId?: number,
  ) {
    const invoice = companyId
      ? await this.prisma.salesInvoice.findFirst({
          where: { id: invoiceId, companyId },
          include: {
            customer: true,
            contract: {
              select: {
                contractValue: true,
                paymentTerms: true,
              },
            },
            payments: {
              select: {
                amount: true,
                note: true,
              },
            },
          },
        })
      : await this.prisma.salesInvoice.findUnique({
          where: { id: invoiceId },
          include: {
            customer: true,
            contract: {
              select: {
                contractValue: true,
                paymentTerms: true,
              },
            },
            payments: {
              select: {
                amount: true,
                note: true,
              },
            },
          },
        });

    if (!invoice) {
      throw new NotFoundException(
        `Không tìm thấy hóa đơn với ID #${invoiceId}`,
      );
    }

    const resolvedCompanyId = companyId ?? invoice.companyId ?? undefined;

    if (
      invoice.invoiceStatus === SalesInvoiceStatus.DRAFT ||
      invoice.invoiceStatus === SalesInvoiceStatus.CANCELLED
    ) {
      throw new BadRequestException(
        'Chỉ có thể tạo email nhắc nợ cho hóa đơn đã phát hành (không ở trạng thái nháp hoặc đã hủy)',
      );
    }

    const todayVn = getTodayVnDate();
    const installmentProgress = this.buildInstallmentProgress(
      invoice.contract,
      invoice.payments,
      Number(invoice.paidAmount || 0),
      todayVn,
    );
    const { outstanding, dueDate, diffDays, overdueDays } =
      this.computeAging(invoice, todayVn, installmentProgress);
    if (outstanding <= 0) {
      throw new BadRequestException(
        'Hóa đơn này không có công nợ tồn đọng, không cần tạo email nhắc nợ',
      );
    }

    const [company, bankAccount] = await Promise.all([
      getPrimaryCompanyInfo(this.prisma, resolvedCompanyId),
      this.prisma.bankAccount.findFirst({
        where: {
          status: RecordStatus.ACTIVE,
          ...(resolvedCompanyId ? { companyId: resolvedCompanyId } : {}),
        },
        orderBy: { id: 'asc' },
      }),
    ]);

    const customerName = invoice.customer.customerName;
    const recipient = invoice.customer.email?.trim();
    if (!recipient) {
      throw new BadRequestException(
        `Khách hàng "${customerName}" chưa có địa chỉ email, vui lòng bổ sung trước khi tạo email nhắc nợ!`,
      );
    }
    const formattedAmount = outstanding.toLocaleString('vi-VN');
    const formattedDueDate = formatVnDate(dueDate, 'iso');
    let statusText = `Sắp đến hạn thanh toán (còn ${Math.abs(diffDays)} ngày)`;
    if (overdueDays > 0) {
      statusText = `Đã quá hạn ${overdueDays} ngày`;
    } else if (diffDays === 0) {
      statusText = 'Đến hạn thanh toán hôm nay';
    }

    const accountHolder = bankAccount?.accountHolder?.trim() || undefined;
    const accountNumber = bankAccount?.accountNumber?.trim() || undefined;
    const bankName = bankAccount?.bankName?.trim() || undefined;
    const formattedIssueDate = formatVnDate(invoice.invoiceDate, 'iso');

    const fallbackDraft = this.buildFallbackReminderDraft({
      customerName,
      companyName: company.companyName,
      representative: company.representative,
      invoiceNumber: invoice.invoiceNumber,
      invoiceDate: invoice.invoiceDate,
      formattedDueDate,
      statusText,
      formattedAmount,
      accountHolder,
      accountNumber,
      bankName,
      phone: company.phone,
      email: company.email,
    });

    let subject = fallbackDraft.subject;
    let content = fallbackDraft.content;
    let usedAi = false;
    let aiAuditNote = '';

    // Endpoint AI draft-reminder-email chỉ dành cho nợ đã quá hạn; hóa đơn chưa quá hạn dùng mẫu nhắc đến hạn chuẩn
    if (overdueDays > 0) {
      const totalInstCount = installmentProgress.length;
      const aiInstallments = installmentProgress
        .filter((inst) => inst.remainingAmount > 0.01)
        .map((inst) => ({
          label:
            totalInstCount === 1
              ? 'Thanh toán 1 lần'
              : `Đợt ${inst.installment}`,
          description: inst.description,
          due_date: inst.dueDate,
          amount: inst.expectedAmount,
          remaining_amount: inst.remainingAmount,
          overdue_days: inst.overdueDays,
        }));

      const aiDraft = await this.requestAiReminderDraft({
        customerName,
        invoiceNumber: invoice.invoiceNumber,
        overdueDays,
        amount: outstanding,
        recipientEmail: recipient,
        dueDate: formattedDueDate,
        issueDate: formattedIssueDate,
        statusText,
        accountHolder,
        accountNumber,
        bankName,
        companyPhone: company.phone,
        companyEmail: company.email,
        companyName: company.companyName,
        representative: company.representative,
        customPrompt: dto.customPrompt?.trim(),
        installments: aiInstallments,
      });

      if (aiDraft) {
        subject = aiDraft.subject;
        // Để AI tự chèn thông tin chuyển khoản từ DB; chỉ chèn dự phòng nếu công ty có STK nhưng AI bỏ sót
        content =
          !accountNumber || aiDraft.body.includes(accountNumber)
            ? aiDraft.body
            : `${aiDraft.body}\n\n${this.buildPaymentInfoSection({
                accountHolder,
                accountNumber,
                bankName,
                invoiceNumber: invoice.invoiceNumber,
                phone: company.phone,
                email: company.email,
              })}`;
        usedAi = true;
        if (aiDraft.auditExplanation) {
          aiAuditNote = ` - ${aiDraft.auditExplanation}`;
        }
      }
    }

    // Tạo bản ghi phê duyệt (ApprovalRequest) và EmailLog PENDING qua ApprovalsService
    return this.approvalsService.createDraft({
      companyId: resolvedCompanyId,
      userId,
      approvalType: ApprovalType.DEBT_REMINDER,
      referenceId: invoiceId,
      title: `AI soạn email nhắc nợ hóa đơn ${invoice.invoiceNumber} (${customerName})`,
      content,
      emailDraft: {
        recipient,
        subject,
        content,
      },
      activityLog: {
        action: 'AI_DRAFT_DEBT_REMINDER',
        description: usedAi
          ? `AI Service soạn nháp email nhắc nợ cho hóa đơn ${invoice.invoiceNumber} (${formattedAmount} VND)${aiAuditNote}`
          : `Soạn nháp email nhắc nợ (mẫu chuẩn) cho hóa đơn ${invoice.invoiceNumber} (${formattedAmount} VND)`,
      },
    });
  }

  /**
   * CHỦ DOANH NGHIỆP DUYỆT & GỬI EMAIL NHẮC NỢ (FR-78, FR-79, FR-80)
   * Điều phối: EmailDispatchService gửi email trước (nếu SMTP lỗi thì giữ nguyên PENDING),
   * sau khi gửi thành công mới gọi ApprovalsService đánh dấu APPROVED.
   */
  async approveReminder(
    approvalId: number,
    dto: ApproveReminderDto,
    userId?: number,
    companyId?: number,
  ) {
    const approval = await this.approvalsService.findOne(approvalId, companyId);

    if (approval.approvalType !== ApprovalType.DEBT_REMINDER) {
      throw new NotFoundException(
        `Không tìm thấy yêu cầu phê duyệt nhắc nợ với ID #${approvalId}`,
      );
    }

    const resolvedCompanyId = companyId ?? approval.companyId ?? undefined;

    if (approval.status === ApprovalStatus.APPROVED) {
      throw new BadRequestException(
        'Yêu cầu nhắc nợ này đã được phê duyệt và gửi đi trước đó',
      );
    }

    if (approval.status === ApprovalStatus.REJECTED) {
      throw new BadRequestException(
        'Yêu cầu nhắc nợ này đã bị từ chối trước đó, vui lòng tạo bản nháp mới',
      );
    }

    const emailLog = approval.emailLogs[0];
    const finalSubject =
      dto.subject?.trim() || emailLog?.subject || approval.title;
    const finalContent =
      dto.content?.trim() || emailLog?.content || approval.content || '';
    const finalRecipient =
      dto.recipient?.trim() || emailLog?.recipient?.trim() || '';

    if (!finalRecipient) {
      throw new BadRequestException('Thiếu địa chỉ email người nhận');
    }

    if (!finalContent) {
      throw new BadRequestException('Nội dung email không được để trống');
    }

    const dispatchResult = await this.emailDispatchService.sendApprovalEmail({
      companyId: resolvedCompanyId,
      userId,
      approvalId,
      existingEmailLogId: emailLog?.id,
      recipient: finalRecipient,
      subject: finalSubject,
      content: finalContent,
      sentAction: 'SEND_REMINDER_EMAIL',
      sentDescription: `Gửi email nhắc nợ thành công tới ${finalRecipient} (Tiêu đề: "${finalSubject}")`,
      failedDescription: `Gửi email nhắc nợ thất bại tới ${finalRecipient}`,
      badGatewayMessage:
        'Gửi email nhắc nợ thất bại, vui lòng kiểm tra lại cấu hình email hoặc kết nối mạng!',
    });

    const updatedApproval = await this.approvalsService.approve(
      approvalId,
      userId,
      resolvedCompanyId,
      {
        expectedType: ApprovalType.DEBT_REMINDER,
        content: finalContent,
        action: 'APPROVE_AND_SEND_DEBT_REMINDER',
        description: `Chủ doanh nghiệp duyệt và gửi email nhắc nợ tới ${finalRecipient}`,
        notFoundMessage: `Không tìm thấy yêu cầu phê duyệt nhắc nợ với ID #${approvalId}`,
        alreadyApprovedMessage:
          'Yêu cầu nhắc nợ này đã được phê duyệt và gửi đi trước đó',
        alreadyRejectedMessage:
          'Yêu cầu nhắc nợ này đã bị từ chối trước đó, vui lòng tạo bản nháp mới',
      },
    );

    return {
      success: true,
      approval: updatedApproval,
      messageId: dispatchResult.messageId,
      message: `Đã phê duyệt và gửi email nhắc nợ thành công tới ${finalRecipient}`,
    };
  }

  /**
   * LỊCH SỬ NHẮC NỢ CỦA HÓA ĐƠN (FR-80)
   */
  async getReminderHistory(invoiceId: number, companyId?: number) {
    if (companyId) {
      const invoice = await this.prisma.salesInvoice.findFirst({
        where: { id: invoiceId, companyId },
        select: { id: true },
      });
      if (!invoice) {
        throw new NotFoundException(`Không tìm thấy hóa đơn với ID #${invoiceId}`);
      }
    }

    return this.prisma.approvalRequest.findMany({
      where: {
        approvalType: ApprovalType.DEBT_REMINDER,
        referenceId: invoiceId,
        ...(companyId ? { companyId } : {}),
      },
      orderBy: { id: 'desc' },
      include: {
        reviewer: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
        emailLogs: true,
      },
    });
  }
}
