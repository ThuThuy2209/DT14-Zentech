import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateNotificationDto } from './dto/create-notification.dto.js';
import { FilterNotificationDto } from './dto/filter-notification.dto.js';
import {
  addDaysToVnDate,
  diffVnDaysFromToday,
  formatVnDate,
  getTodayVnDate,
} from '../../common/utils/date-vn.util.js';
import {
  LegalApplicability,
  LegalPeriodStatus,
  PaymentRecordStatus,
  PurchaseDuplicateStatus,
  PurchaseOcrStatus,
  PurchasePaymentStatus,
  SalesInvoiceStatus,
  BuyerTaxStatus,
} from '../../common/constants/status.constant.js';
import { buildActiveObligationWhere } from '../legals/utils/legal-period-status.util.js';
import { computeReceivableAging } from '../receivables/receivable-aging.js';

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Lấy userId hợp lệ (ưu tiên user đang đăng nhập, fallback sang user đầu tiên nếu cần)
   */
  private async resolveUserId(
    userId?: number,
    companyId?: number,
  ): Promise<number> {
    if (userId) return userId;
    const firstUser = await this.prisma.user.findFirst({
      where: companyId ? { companyId } : undefined,
      orderBy: { id: 'asc' },
      select: { id: true },
    });
    if (!firstUser) {
      throw new NotFoundException(
        'Không tìm thấy tài khoản người dùng trong hệ thống',
      );
    }
    return firstUser.id;
  }

  /**
   * Tạo thông báo mới
   */
  async create(
    dto: CreateNotificationDto,
    currentUserId?: number,
    companyId?: number,
  ) {
    let targetUserId: number;
    if (dto.userId !== undefined) {
      if (companyId && dto.userId !== currentUserId) {
        const targetUser = await this.prisma.user.findFirst({
          where: { id: dto.userId, companyId },
          select: { id: true },
        });
        if (!targetUser) {
          throw new NotFoundException(
            `Không tìm thấy tài khoản người dùng ID #${dto.userId} trong doanh nghiệp`,
          );
        }
      }
      targetUserId = dto.userId;
    } else {
      targetUserId = await this.resolveUserId(currentUserId, companyId);
    }
    return this.prisma.notification.create({
      data: {
        companyId: companyId ?? null,
        userId: targetUserId,
        title: dto.title.trim(),
        content: dto.content,
        notificationType: dto.notificationType || 'SYSTEM',
        referenceId: dto.referenceId ?? null,
      },
    });
  }

  /**
   * Tự động quét và tạo thông báo nhắc hạn pháp lý, công nợ quá hạn và hóa đơn bất thường
   */
  async syncAlerts(currentUserId?: number, companyId?: number) {
    const targetUserId = await this.resolveUserId(currentUserId, companyId);
    const todayVn = getTodayVnDate();
    // ngày hiện tại (GMT+7) + 7 ngày
    const upcomingDate = addDaysToVnDate(todayVn, 7);

    // Đọc song song toàn bộ nguồn cảnh báo + danh sách thông báo đã tạo để tránh N+1 query
    const [
      existingNotifications,
      duePeriods,
      overdueInvoices,
      warningInvoices,
    ] = await Promise.all([
      // lấy thông báo
      // nghĩa vụ pháp lý, công nợ quá hạn, hóa đơn bất thường
      this.prisma.notification.findMany({
        where: {
          userId: targetUserId,
          ...(companyId ? { companyId } : {}),
          notificationType: {
            in: ['LEGAL_OBLIGATION', 'OVERDUE_RECEIVABLE', 'INVOICE_WARNING'],
          },
        },
        orderBy: { id: 'asc' },
        select: {
          id: true,
          notificationType: true,
          referenceId: true,
          title: true,
        },
      }),
      // 1. Nghĩa vụ pháp lý sắp đến hạn (<= 7 ngày) hoặc đã quá hạn (chỉ quét nghĩa vụ đang áp dụng)
      this.prisma.legalObligationPeriod.findMany({
        where: {
          status: {
            notIn: [
              LegalPeriodStatus.COMPLETED,
              LegalPeriodStatus.NOT_APPLICABLE,
            ],
          },
          dueDate: { lte: upcomingDate },
          obligation: {
            ...buildActiveObligationWhere(companyId),
            applicability: LegalApplicability.APPLICABLE,
          },
        },
        include: { obligation: true },
      }),
      // 2. Hóa đơn bán ra có công nợ quá hạn (xét cả hạn từng đợt trong contract.paymentTerms)
      this.prisma.salesInvoice.findMany({
        where: {
          outstandingAmount: { gt: 0 },
          invoiceStatus: {
            notIn: [SalesInvoiceStatus.DRAFT, SalesInvoiceStatus.CANCELLED],
          },
          ...(companyId ? { companyId } : {}),
        },
        include: {
          customer: true,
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
      // 3. Hóa đơn mua vào bất thường (trùng lặp, sai MST hoặc lỗi OCR, loại trừ hóa đơn đã từ chối)
      this.prisma.purchaseInvoice.findMany({
        where: {
          paymentStatus: { not: PurchasePaymentStatus.REJECTED },
          OR: [
            { duplicateStatus: PurchaseDuplicateStatus.DUPLICATE },
            {
              buyerTaxStatus: { in: ['INVALID', BuyerTaxStatus.MISMATCHED] },
            },
            { ocrStatus: PurchaseOcrStatus.FAILED },
          ],
          ...(companyId ? { companyId } : {}),
        },
      }),
    ]);

    //[
    //   [ 'key',   { value } ],
    //   [ 'key2',  { value } ],
    // ]
    // nhờ có new Map:
    // khi dùng existingMap.get('key') sẽ trả về { value } hoặc undefined nếu không tồn tại
    const existingMap = new Map(
      existingNotifications.map((n) => [
        `${n.notificationType}:${n.referenceId ?? ''}`,
        { id: n.id, title: n.title },
      ]),
    );

    // để tránh tạo trùng lặp thông báo,
    // gom các thông báo cần tạo mới vào mảng toCreate,
    const toCreate: Array<{
      companyId: number | null;
      userId: number;
      notificationType: string;
      referenceId: number;
      title: string;
      content: string;
    }> = [];

    // gom các thông báo cần nâng cấp sắp tới hạn -> quá hạn vào mảng toEscalate.
    const toEscalate: Array<{ id: number; title: string; content: string }> =
      [];

    const queueIfNotExists = (
      notificationType: string,
      referenceId: number,
      title: string,
      content: string,
    ) => {
      // xem trong thông báo cũ lẫn mới
      // đã có rồi thì return
      const key = `${notificationType}:${referenceId}`;
      if (existingMap.has(key)) return;

      // thêm thông báo mới -> lọc trùng lặp
      existingMap.set(key, { id: -1, title });
      toCreate.push({
        companyId: companyId ?? null,
        userId: targetUserId,
        notificationType,
        referenceId,
        title,
        content,
      });
    };

    // Quét kỳ nghĩa vụ pháp lý sắp đến hạn hoặc quá hạn
    for (const p of duePeriods) {
      const isOverdue = diffVnDaysFromToday(p.dueDate) < 0;
      const title = isOverdue
        ? `Quá hạn nghĩa vụ: ${p.obligation.obligationName}`
        : `Sắp đến hạn nghĩa vụ: ${p.obligation.obligationName}`;
      const content = `Kỳ ${p.periodName} có hạn hoàn thành ngày ${formatVnDate(p.dueDate, 'vn')}.`;
      // kiểm tra xem có thông báo nào trong existingMap
      // tương ứng kỳ nghĩa vụ pháp lý này chưa
      const existing = existingMap.get(`LEGAL_OBLIGATION:${p.id}`);
      if (!existing) {
        queueIfNotExists('LEGAL_OBLIGATION', p.id, title, content);
      } else if (
        isOverdue &&
        existing.id > 0 &&
        !existing.title.startsWith('Quá hạn')
      ) {
        // Nếu trước đó mới cảnh báo "Sắp đến hạn" mà nay đã quá hạn -> nâng cấp cảnh báo và bật lại chưa đọc
        toEscalate.push({ id: existing.id, title, content });
      }
    }

    // Quét hóa đơn bán ra có công nợ quá hạn
    for (const inv of overdueInvoices) {
      const aging = computeReceivableAging(inv, todayVn);
      if (aging.agingStatus !== 'OVERDUE') {
        continue;
      }
      queueIfNotExists(
        'OVERDUE_RECEIVABLE',
        inv.id,
        `Công nợ quá hạn: ${inv.invoiceNumber}`,
        `Khách hàng ${inv.customer?.customerName || ''} còn nợ ${Number(inv.outstandingAmount).toLocaleString('vi-VN')} đ (hạn ${formatVnDate(aging.dueDate, 'vn')}, quá hạn ${aging.overdueDays} ngày).`,
      );
    }

    // Quét hóa đơn mua vào bất thường
    for (const inv of warningInvoices) {
      const reasons: string[] = [];
      if (inv.duplicateStatus === PurchaseDuplicateStatus.DUPLICATE) {
        reasons.push('trùng hóa đơn');
      }
      if (
        inv.buyerTaxStatus === 'INVALID' ||
        inv.buyerTaxStatus === BuyerTaxStatus.MISMATCHED
      ) {
        reasons.push('sai mã số thuế người mua');
      }
      if (inv.ocrStatus === PurchaseOcrStatus.FAILED) {
        reasons.push('trích xuất OCR thất bại');
      }
      queueIfNotExists(
        'INVOICE_WARNING',
        inv.id,
        `Cảnh báo hóa đơn đầu vào: ${inv.invoiceNumber || `#${inv.id}`}`,
        `Hóa đơn của ${inv.supplierName || 'chưa rõ nhà cung cấp'} bị cảnh báo: ${reasons.join(', ')}.`,
      );
    }

    if (toCreate.length > 0) {
      await this.prisma.notification.createMany({ data: toCreate });
    }

    if (toEscalate.length > 0) {
      await Promise.all(
        toEscalate.map((item) =>
          this.prisma.notification.update({
            where: { id: item.id },
            data: {
              title: item.title,
              content: item.content,
              isRead: false,
              createdAt: new Date(),
            },
          }),
        ),
      );
    }

    return {
      createdCount: toCreate.length,
      updatedCount: toEscalate.length,
      message: `Đã đồng bộ thông báo hệ thống (tạo mới ${toCreate.length}, cập nhật quá hạn ${toEscalate.length} cảnh báo)`,
    };
  }

  /**
   * Lấy danh sách thông báo của người dùng kèm số lượng chưa đọc
   */
  async findAll(
    query: FilterNotificationDto,
    currentUserId?: number,
    companyId?: number,
  ) {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const where: any = {};
    if (currentUserId) {
      where.userId = currentUserId;
    }
    if (companyId) {
      where.companyId = companyId;
    }
    if (query.isRead !== undefined) {
      where.isRead = query.isRead;
    }
    if (query.notificationType) {
      where.notificationType = query.notificationType;
    }

    // thông báo chưa đọc
    const unreadWhere: any = { isRead: false };
    if (currentUserId) {
      unreadWhere.userId = currentUserId;
    }
    if (companyId) {
      unreadWhere.companyId = companyId;
    }

    //items: danh sách thông báo,
    // total: tổng số thông báo,
    // unreadCount: số thông báo chưa đọc
    const [items, total, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        orderBy: [{ isRead: 'asc' }, { createdAt: 'desc' }, { id: 'desc' }],
        skip,
        take: limit,
      }),
      this.prisma.notification.count({ where }),
      this.prisma.notification.count({ where: unreadWhere }),
    ]);

    return {
      items,
      total,
      unreadCount,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * Đánh dấu một thông báo là đã đọc
   */
  async markAsRead(id: number, currentUserId?: number, companyId?: number) {
    const existing = await this.prisma.notification.findFirst({
      where: { id, ...(companyId ? { companyId } : {}) },
    });
    if (!existing || (currentUserId && existing.userId !== currentUserId)) {
      throw new NotFoundException(`Không tìm thấy thông báo ID #${id}`);
    }

    return this.prisma.notification.update({
      where: { id },
      data: { isRead: true },
    });
  }

  /**
   * Đánh dấu tất cả thông báo chưa đọc của người dùng là đã đọc
   */
  async markAllAsRead(currentUserId?: number, companyId?: number) {
    const where: any = { isRead: false };
    if (currentUserId) {
      where.userId = currentUserId;
    }
    if (companyId) {
      where.companyId = companyId;
    }

    const result = await this.prisma.notification.updateMany({
      where,
      data: { isRead: true },
    });

    return {
      updatedCount: result.count,
    };
  }

  /**
   * Xóa một thông báo
   */
  async remove(id: number, currentUserId?: number, companyId?: number) {
    const existing = await this.prisma.notification.findFirst({
      where: { id, ...(companyId ? { companyId } : {}) },
    });
    if (!existing || (currentUserId && existing.userId !== currentUserId)) {
      throw new NotFoundException(`Không tìm thấy thông báo ID #${id}`);
    }

    await this.prisma.notification.delete({ where: { id } });
    return { deletedId: id };
  }
}
