import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateNotificationDto } from './dto/create-notification.dto.js';
import { FilterNotificationDto } from './dto/filter-notification.dto.js';
import {
  diffDaysFromTodayVn,
  getTodayVnDateUtc,
} from '../../common/utils/date-vn.util.js';

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Lấy userId hợp lệ (ưu tiên user đang đăng nhập, fallback sang user đầu tiên nếu cần)
   */
  private async resolveUserId(userId?: number): Promise<number> {
    if (userId) return userId;
    const firstUser = await this.prisma.user.findFirst({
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
  async create(dto: CreateNotificationDto, currentUserId?: number) {
    // nếu dto.userId không được cung cấp, fallback sang user đang đăng nhập
    const targetUserId = await this.resolveUserId(dto.userId ?? currentUserId);
    return this.prisma.notification.create({
      data: {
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
  async syncAlerts(currentUserId?: number) {
    const targetUserId = await this.resolveUserId(currentUserId);
    const todayVn = getTodayVnDateUtc();
    // ngày hiện tại (GMT+7) + 7 ngày
    const upcomingDate = new Date(todayVn.getTime() + 7 * 24 * 60 * 60 * 1000);
    let createdCount = 0;

    // tạo thông báo nếu chưa tồn tại (dựa trên userId + notificationType + referenceId)
    const createIfNotExists = async (
      notificationType: string,
      referenceId: number,
      title: string,
      content: string,
    ) => {
      // kiểm tra xem thông báo đã tồn tại chưa
      const existing = await this.prisma.notification.findFirst({
        where: {
          userId: targetUserId,
          notificationType,
          referenceId,
        },
      });
      if (!existing) {
        await this.prisma.notification.create({
          data: {
            userId: targetUserId,
            notificationType,
            referenceId,
            title,
            content,
          },
        });
        createdCount++;
      }
    };

    // 1. Nghĩa vụ pháp lý sắp đến hạn (<= 7 ngày) hoặc đã quá hạn
    const duePeriods = await this.prisma.legalObligationPeriod.findMany({
      where: {
        status: { notIn: ['COMPLETED', 'NOT_APPLICABLE'] }, // bỏ qua các kỳ đã hoàn thành hoặc không áp dụng
        dueDate: { lte: upcomingDate }, // <= 7 ngày tới
      },
      include: { obligation: true },
    });

    for (const p of duePeriods) {
      // kiểm tra xem kỳ này đã quá hạn hay chưa theo ngày GMT+7
      const isOverdue = diffDaysFromTodayVn(p.dueDate) < 0;

      //new Date(p.dueDate).toISOString().split('T')[0]}
      //toISOString -> chuỗi chuẩn quốc tế (ISO 8601) có dạng: YYYY-MM-DDTHH:mm:ss.sssZ
      // split('T') -> vd ["2026-12-05", "17:00:00.000Z"]
      // [0] -> lấy phần ngày: "2026-12-05"
      await createIfNotExists(
        'LEGAL_OBLIGATION', // loại thông báo
        p.id, // referenceId: id của kỳ nghĩa vụ
        isOverdue
          ? `Quá hạn nghĩa vụ: ${p.obligation.obligationName}`
          : `Sắp đến hạn nghĩa vụ: ${p.obligation.obligationName}`,
        `Kỳ ${p.periodName} có hạn hoàn thành ngày ${new Date(p.dueDate).toISOString().split('T')[0]}.`,
      );
    }

    // 2. Hóa đơn bán ra có công nợ quá hạn
    const overdueInvoices = await this.prisma.salesInvoice.findMany({
      where: {
        outstandingAmount: { gt: 0 },
        dueDate: { lt: todayVn }, // ngày hết hạn < ngày hiện tại (GMT+7)
        invoiceStatus: { notIn: ['DRAFT', 'CANCELLED'] },
      },
      include: { customer: true },
    });
    for (const inv of overdueInvoices) {
      await createIfNotExists(
        'OVERDUE_RECEIVABLE',
        inv.id,
        `Công nợ quá hạn: ${inv.invoiceNumber}`,
        `Khách hàng ${inv.customer?.customerName || ''} còn nợ ${Number(inv.outstandingAmount).toLocaleString('vi-VN')} đ.`,
      );
    }

    // 3. Hóa đơn mua vào bất thường (trùng lặp hoặc sai MST)
    const warningInvoices = await this.prisma.purchaseInvoice.findMany({
      where: {
        OR: [
          { duplicateStatus: 'DUPLICATE' }, // trùng lặp
          { buyerTaxStatus: { in: ['INVALID', 'MISMATCHED'] } }, // sai mã số thuế người mua
        ],
      },
    });
    for (const inv of warningInvoices) {
      const reasons: string[] = [];
      if (inv.duplicateStatus === 'DUPLICATE') reasons.push('trùng hóa đơn');
      if (
        inv.buyerTaxStatus === 'INVALID' ||
        inv.buyerTaxStatus === 'MISMATCHED'
      ) {
        reasons.push('sai mã số thuế người mua');
      }
      await createIfNotExists(
        'INVOICE_WARNING',
        inv.id,
        `Cảnh báo hóa đơn đầu vào: ${inv.invoiceNumber || `#${inv.id}`}`,
        `Hóa đơn của ${inv.supplierName} bị cảnh báo: ${reasons.join(', ')}.`,
      );
    }

    return {
      createdCount,
      message: `Đã đồng bộ thông báo hệ thống (tạo mới ${createdCount} cảnh báo)`,
    };
  }

  /**
   * Lấy danh sách thông báo của người dùng kèm số lượng chưa đọc
   */
  async findAll(query: FilterNotificationDto, currentUserId?: number) {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const where: any = {};
    if (currentUserId) {
      where.userId = currentUserId;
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
  async markAsRead(id: number, currentUserId?: number) {
    const existing = await this.prisma.notification.findUnique({
      where: { id },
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
  async markAllAsRead(currentUserId?: number) {
    const where: any = { isRead: false };
    if (currentUserId) {
      where.userId = currentUserId;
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
  async remove(id: number, currentUserId?: number) {
    const existing = await this.prisma.notification.findUnique({
      where: { id },
    });
    if (!existing || (currentUserId && existing.userId !== currentUserId)) {
      throw new NotFoundException(`Không tìm thấy thông báo ID #${id}`);
    }

    await this.prisma.notification.delete({ where: { id } });
    return { deletedId: id };
  }
}
