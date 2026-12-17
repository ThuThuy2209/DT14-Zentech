import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { RecordPaymentDto } from './dto/record-payment.dto.js';
import { FilterReceivableDto } from './dto/filter-receivable.dto.js';
import { CreateReminderDraftDto } from './dto/create-reminder-draft.dto.js';
import { ApproveReminderDto } from './dto/approve-reminder.dto.js';
import {
  addDaysToVnDate,
  diffVnDays,
  formatVnDate,
  getTodayVnDate,
  toVnDate,
} from '../../common/utils/date-vn.util.js';
import { getPrimaryCompanyInfo } from '../../common/utils/company-info.util.js';
import {
  ApprovalStatus,
  EmailSendStatus,
  PaymentRecordStatus,
  RecordStatus,
  SalesInvoiceStatus,
  SalesPaymentStatus,
} from '../../common/constants/status.constant.js';

@Injectable()
export class ReceivablesService {
  constructor(private readonly prisma: PrismaService) {}

  private computeAging(
    invoice: {
      dueDate: Date | null;
      invoiceDate: Date;
      outstandingAmount: any;
    },
    todayVn = getTodayVnDate(),
  ) {
    const outstanding = Number(invoice.outstandingAmount);
    const dueDate = toVnDate(invoice.dueDate ?? invoice.invoiceDate);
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
  async recordPayment(dto: RecordPaymentDto, userId?: number) {
    const invoice = await this.prisma.salesInvoice.findUnique({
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

    const [payment, updatedInvoice] = await this.prisma.$transaction([
      this.prisma.payment.create({
        data: {
          salesInvoiceId: dto.salesInvoiceId,
          paymentDate,
          amount: paymentAmount,
          paymentMethod: dto.paymentMethod || 'BANK_TRANSFER',
          transactionReference: dto.transactionReference?.trim() || null,
          paymentStatus: PaymentRecordStatus.CONFIRMED,
          note: dto.note?.trim() || null,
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
   * TỔNG HỢP CÔNG NỢ PHẢI THU (FR-73, FR-76)
   */
  async getSummary() {
    const invoices = await this.prisma.salesInvoice.findMany({
      where: {
        invoiceStatus: {
          notIn: [SalesInvoiceStatus.DRAFT, SalesInvoiceStatus.CANCELLED],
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
      const { outstanding, agingStatus } = this.computeAging(inv, todayVn);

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
  async findAll(query: FilterReceivableDto) {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 10;
    const skip = (page - 1) * limit;

    const where: any = {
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
    const dueSoonLimit = addDaysToVnDate(todayVn, 7);

    if (query.status === 'PAID') {
      where.outstandingAmount = 0;
    } else if (query.status === 'OVERDUE') {
      where.outstandingAmount = { gt: 0 };
      where.dueDate = { lt: todayVn };
    } else if (query.status === 'DUE_SOON') {
      where.outstandingAmount = { gt: 0 };
      where.dueDate = { gte: todayVn, lte: dueSoonLimit };
    } else if (query.status === 'NOT_DUE') {
      where.outstandingAmount = { gt: 0 };
      where.dueDate = { gt: dueSoonLimit };
    }

    const [items, total] = await Promise.all([
      this.prisma.salesInvoice.findMany({
        where,
        skip,
        take: limit,
        orderBy: { dueDate: 'asc' },
        include: {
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
            },
          },
          payments: {
            select: {
              id: true,
              amount: true,
              paymentDate: true,
              paymentMethod: true,
            },
          },
        },
      }),
      this.prisma.salesInvoice.count({ where }),
    ]);

    // Bổ sung thông tin phân loại tuổi nợ (Aging)
    const enrichedItems = items.map((inv) => {
      const { overdueDays, agingStatus } = this.computeAging(inv, todayVn);
      return {
        ...inv,
        overdueDays,
        agingStatus,
      };
    });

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
  async findOne(salesInvoiceId: number) {
    const invoice = await this.prisma.salesInvoice.findUnique({
      where: { id: salesInvoiceId },
      include: {
        customer: true,
        contract: true,
        acceptanceRecord: true,
        payments: {
          orderBy: { paymentDate: 'desc' },
        },
      },
    });

    if (!invoice) {
      throw new NotFoundException(
        `Không tìm thấy hóa đơn với ID #${salesInvoiceId}`,
      );
    }

    const { overdueDays, agingStatus } = this.computeAging(invoice);

    const reminderHistory = await this.getReminderHistory(salesInvoiceId);

    return {
      ...invoice,
      overdueDays,
      agingStatus,
      reminderHistory,
    };
  }

  /**
   * AI SOẠN EMAIL NHẮC NỢ (BẢN NHÁP CHO CHỦ DOANH NGHIỆP DUYỆT) (FR-77, FR-78)
   */
  async createReminderDraft(
    invoiceId: number,
    dto: CreateReminderDraftDto,
    userId?: number,
  ) {
    const invoice = await this.prisma.salesInvoice.findUnique({
      where: { id: invoiceId },
      include: {
        customer: true,
      },
    });

    if (!invoice) {
      throw new NotFoundException(
        `Không tìm thấy hóa đơn với ID #${invoiceId}`,
      );
    }

    const { outstanding, dueDate, diffDays, overdueDays } =
      this.computeAging(invoice);
    if (outstanding <= 0) {
      throw new BadRequestException(
        'Hóa đơn này không có công nợ tồn đọng, không cần tạo email nhắc nợ',
      );
    }

    const [company, bankAccount] = await Promise.all([
      getPrimaryCompanyInfo(this.prisma),
      this.prisma.bankAccount.findFirst({
        where: { status: RecordStatus.ACTIVE },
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

    const accountHolder =
      bankAccount?.accountHolder || company.companyName.toUpperCase();
    const accountNumber = bankAccount?.accountNumber || '102099000001';
    const bankName =
      bankAccount?.bankName ||
      'Ngân hàng TMCP Ngoại thương Việt Nam (Vietcombank)';

    const subject = `[Nhắc thanh toán] Hóa đơn ${invoice.invoiceNumber} - ${company.companyName}`;

    const content = `Kính gửi: Quý khách hàng ${customerName},

${company.companyName} xin gửi lời chào trân trọng và lời cảm ơn chân thành đến Quý khách đã luôn tin tưởng sử dụng dịch vụ của chúng tôi.

Hệ thống kế toán của chúng tôi ghi nhận thông tin công nợ cho Hóa đơn ${invoice.invoiceNumber} như sau:
--------------------------------------------------
• Số hóa đơn: ${invoice.invoiceNumber}
• Ngày phát hành: ${formatVnDate(invoice.invoiceDate, 'iso')}
• Ngày đến hạn: ${formattedDueDate}
• Tình trạng: ${statusText}
• Số tiền còn phải thanh toán: ${formattedAmount} VND
--------------------------------------------------

Quý khách vui lòng thu xếp thanh toán khoản công nợ trên vào tài khoản ngân hàng chính thức của chúng tôi:
- Tên chủ tài khoản: ${accountHolder}
- Số tài khoản: ${accountNumber}
- Ngân hàng: ${bankName}
- Nội dung chuyển khoản: TT ${invoice.invoiceNumber}

Nếu Quý khách đã thực hiện chuyển khoản trong 24 giờ qua, xin vui lòng bỏ qua thông báo này hoặc gửi lại giấy báo có để chúng tôi đối soát.

Mọi thắc mắc xin vui lòng liên hệ:
- Hotline: ${company.phone}
- Email: ${company.email}

Kính chúc Quý khách nhiều sức khỏe và kinh doanh thành đạt!

Trân trọng,
${company.representative} - Giám đốc điều hành
${company.companyName}`;

    // Tạo bản ghi phê duyệt (ApprovalRequest) và EmailLog ở trạng thái PENDING (chờ chủ doanh nghiệp duyệt)
    const approval = await this.prisma.approvalRequest.create({
      data: {
        approvalType: 'DEBT_REMINDER',
        referenceId: invoiceId,
        title: `AI soạn email nhắc nợ hóa đơn ${invoice.invoiceNumber} (${customerName})`,
        content,
        status: ApprovalStatus.PENDING,
        emailLogs: {
          create: {
            recipient,
            subject,
            content,
            sendStatus: EmailSendStatus.PENDING,
          },
        },
      },
      include: {
        emailLogs: true,
      },
    });

    await this.prisma.activityLog.create({
      data: {
        userId: userId || null,
        action: 'AI_DRAFT_DEBT_REMINDER',
        entityType: 'APPROVAL_REQUEST',
        entityId: approval.id,
        description: `AI soạn nháp email nhắc nợ cho hóa đơn ${invoice.invoiceNumber} (${formattedAmount} VND)`,
      },
    });

    return approval;
  }

  /**
   * CHỦ DOANH NGHIỆP DUYỆT & GỬI EMAIL NHẮC NỢ (FR-78, FR-79, FR-80)
   */
  async approveReminder(
    approvalId: number,
    dto: ApproveReminderDto,
    userId?: number,
  ) {
    const approval = await this.prisma.approvalRequest.findUnique({
      where: { id: approvalId },
      include: {
        emailLogs: true,
      },
    });

    if (!approval || approval.approvalType !== 'DEBT_REMINDER') {
      throw new NotFoundException(
        `Không tìm thấy yêu cầu phê duyệt nhắc nợ với ID #${approvalId}`,
      );
    }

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
    const finalSubject = dto.subject || emailLog?.subject || approval.title;
    const finalContent =
      dto.content || emailLog?.content || approval.content || '';
    const finalRecipient = dto.recipient || emailLog?.recipient || '';

    // Cập nhật trạng thái duyệt và gửi email
    const [updatedApproval] = await this.prisma.$transaction([
      this.prisma.approvalRequest.update({
        where: { id: approvalId },
        data: {
          status: ApprovalStatus.APPROVED,
          reviewedBy: userId || null,
          reviewedAt: new Date(),
          content: finalContent,
        },
      }),
      this.prisma.emailLog.updateMany({
        where: { approvalId },
        data: {
          subject: finalSubject,
          content: finalContent,
          recipient: finalRecipient,
          sentAt: new Date(),
          sendStatus: EmailSendStatus.SENT,
        },
      }),
      this.prisma.activityLog.create({
        data: {
          userId: userId || null,
          action: 'APPROVE_AND_SEND_DEBT_REMINDER',
          entityType: 'APPROVAL_REQUEST',
          entityId: approvalId,
          description: `Chủ doanh nghiệp duyệt và gửi email nhắc nợ tới ${finalRecipient}`,
        },
      }),
    ]);

    return {
      success: true,
      approval: updatedApproval,
      message: `Đã phê duyệt và gửi email nhắc nợ thành công tới ${finalRecipient}`,
    };
  }

  /**
   * LỊCH SỬ NHẮC NỢ CỦA HÓA ĐƠN (FR-80)
   */
  async getReminderHistory(invoiceId: number) {
    return this.prisma.approvalRequest.findMany({
      where: {
        approvalType: 'DEBT_REMINDER',
        referenceId: invoiceId,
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
