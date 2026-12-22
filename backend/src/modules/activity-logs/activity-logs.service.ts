import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { FilterActivityLogDto } from './dto/filter-activity-log.dto.js';
import { getVnDayRange } from '../../common/utils/date-vn.util.js';
import { sanitizeSensitiveText } from '../../common/utils/security-sanitize.util.js';

@Injectable()
export class ActivityLogsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Hàm dùng chung để ghi activity-log (tự động che thông tin nhạy cảm theo NFR-SEC-09)
   */
  async recordLog(params: {
    userId?: number | null;
    companyId?: number | null;
    action: string;
    entityType: string;
    entityId?: number | null;
    description?: string;
  }) {
    const safeDescription =
      params.description !== undefined
        ? sanitizeSensitiveText(params.description)
        : undefined;

    return this.prisma.activityLog.create({
      data: {
        userId: params.userId ?? null,
        companyId: params.companyId ?? null,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId ?? null,
        description: safeDescription,
      },
    });
  }

  /**
   * Tra cứu danh sách nhật ký hoạt động (lọc theo hành động, đối tượng, thời gian, từ khóa)
   */
  async findAll(query: FilterActivityLogDto, companyId?: number) {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const where: any = {};

    if (companyId) {
      where.companyId = companyId;
    }

    // lọc theo action(hành động)
    // contain so sánh gần đúng
    if (query.action) {
      where.action = { contains: query.action.trim(), mode: 'insensitive' };
    }

    // lọc theo entityType(loại đối tượng)
    // equal so sánh chính xác
    if (query.entityType) {
      where.entityType = {
        equals: query.entityType.trim(),
        mode: 'insensitive',
      };
    }

    // lọc theo entityId(id đối tượng)
    if (query.entityId) {
      where.entityId = query.entityId;
    }

    // lọc theo từ khóa tìm kiếm (search)
    if (query.search) {
      const keyword = query.search.trim();
      where.OR = [
        { description: { contains: keyword, mode: 'insensitive' } },
        { action: { contains: keyword, mode: 'insensitive' } },
      ];
    }

    // lọc theo khoảng thời gian theo múi giờ Việt Nam (GMT+7)
    const createdAtRange = getVnDayRange(query.fromDate, query.toDate);
    if (createdAtRange) {
      where.createdAt = createdAtRange;
    }

    // items: danh sách nhật ký hoạt động,
    // total: tổng số nhật ký hoạt động
    const [items, total] = await Promise.all([
      this.prisma.activityLog.findMany({
        where,
        include: {
          user: {
            select: {
              id: true,
              username: true,
              fullName: true,
            },
          },
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip,
        take: limit,
      }),
      this.prisma.activityLog.count({ where }),
    ]);

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * Xem chi tiết một bản ghi nhật ký hoạt động
   */
  async findOne(id: number, companyId?: number) {
    const log = await this.prisma.activityLog.findFirst({
      where: { id, ...(companyId ? { companyId } : {}) },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            fullName: true,
          },
        },
      },
    });

    if (!log) {
      throw new NotFoundException(`Không tìm thấy nhật ký hoạt động ID #${id}`);
    }

    return log;
  }
}
