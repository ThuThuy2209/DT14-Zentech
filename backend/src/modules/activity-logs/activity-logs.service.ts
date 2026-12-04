import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { FilterActivityLogDto } from './dto/filter-activity-log.dto.js';

@Injectable()
export class ActivityLogsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Tra cứu danh sách nhật ký hoạt động (lọc theo hành động, đối tượng, thời gian, từ khóa)
   */
  async findAll(query: FilterActivityLogDto) {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const where: any = {};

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
    if (query.fromDate || query.toDate) {
      where.createdAt = {};
      // nếu có ngày bắt đầu
      if (query.fromDate) {
        where.createdAt.gte = new Date(`${query.fromDate}T00:00:00.000+07:00`);
      }
      // nếu có ngày kết thúc
      if (query.toDate) {
        where.createdAt.lte = new Date(`${query.toDate}T23:59:59.999+07:00`);
      }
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
  async findOne(id: number) {
    const log = await this.prisma.activityLog.findUnique({
      where: { id },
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
