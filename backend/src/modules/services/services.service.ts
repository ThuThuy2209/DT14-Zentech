import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateServiceDto } from './dto/create-service.dto.js';
import { UpdateServiceDto } from './dto/update-service.dto.js';
import { FilterServiceDto } from './dto/filter-service.dto.js';
import { UpdateServicePriceDto } from './dto/update-service-price.dto.js';

@Injectable()
export class ServicesService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * 1. THÊM DỊCH VỤ MỚI
   */
  async create(createServiceDto: CreateServiceDto, userId?: number) {
    const normalizedName = createServiceDto.serviceName.trim();

    const existing = await this.prisma.service.findFirst({
      where: {
        serviceName: { equals: normalizedName, mode: 'insensitive' },
      },
    });

    if (existing) {
      throw new ConflictException(
        `Dịch vụ "${normalizedName}" đã tồn tại trong danh mục!`,
      );
    }

    const created = await this.prisma.service.create({
      data: {
        serviceName: normalizedName,
        description: createServiceDto.description?.trim() || null,
        unit: createServiceDto.unit?.trim() || 'Gói',
        unitPrice: createServiceDto.unitPrice,
        status: createServiceDto.status ?? 'ACTIVE',
      },
    });

    await this.prisma.activityLog.create({
      data: {
        userId: userId ?? null,
        action: 'CREATE_SERVICE',
        entityType: 'SERVICE',
        entityId: created.id,
        description: `Thêm dịch vụ "${created.serviceName}" (Đơn giá: ${created.unitPrice.toString()} VND)`,
      },
    });

    return created;
  }

  /**
   * 2. XEM DANH SÁCH & TÌM KIẾM DỊCH VỤ
   */
  async findAll(query: FilterServiceDto) {
    const page = query.page && query.page > 0 ? Number(query.page) : 1;
    const limit = query.limit && query.limit > 0 ? Number(query.limit) : 20;
    const skip = (page - 1) * limit;

    const where: any = {};

    if (query.status) {
      where.status = query.status;
    }

    if (query.search && query.search.trim()) {
      const keyword = query.search.trim();
      where.OR = [
        { serviceName: { contains: keyword, mode: 'insensitive' } },
        { description: { contains: keyword, mode: 'insensitive' } },
        { unit: { contains: keyword, mode: 'insensitive' } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.service.findMany({
        where,
        skip,
        take: limit,
        orderBy: { id: 'asc' },
        include: {
          _count: {
            select: { quotationItems: true },
          },
        },
      }),
      this.prisma.service.count({ where }),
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
   * 3. XEM CHI TIẾT 1 DỊCH VỤ THEO ID
   */
  async findOne(id: number) {
    const service = await this.prisma.service.findUnique({
      where: { id },
      include: {
        _count: {
          select: { quotationItems: true },
        },
      },
    });

    if (!service) {
      throw new NotFoundException(`Không tìm thấy dịch vụ với ID #${id}`);
    }

    return service;
  }

  /**
   * 4. CẬP NHẬT THÔNG TIN DỊCH VỤ
   */
  async update(id: number, updateServiceDto: UpdateServiceDto, userId?: number) {
    await this.findOne(id);

    if (updateServiceDto.serviceName) {
      const normalizedName = updateServiceDto.serviceName.trim();
      const existing = await this.prisma.service.findFirst({
        where: {
          serviceName: { equals: normalizedName, mode: 'insensitive' },
          NOT: { id },
        },
      });

      if (existing) {
        throw new ConflictException(
          `Tên dịch vụ "${normalizedName}" đã bị trùng với dịch vụ khác!`,
        );
      }
    }

    const updated = await this.prisma.service.update({
      where: { id },
      data: {
        ...(updateServiceDto.serviceName && {
          serviceName: updateServiceDto.serviceName.trim(),
        }),
        ...(updateServiceDto.description !== undefined && {
          description: updateServiceDto.description?.trim() || null,
        }),
        ...(updateServiceDto.unit !== undefined && {
          unit: updateServiceDto.unit?.trim() || 'Gói',
        }),
        ...(updateServiceDto.unitPrice !== undefined && {
          unitPrice: updateServiceDto.unitPrice,
        }),
        ...(updateServiceDto.status && { status: updateServiceDto.status }),
      },
    });

    await this.prisma.activityLog.create({
      data: {
        userId: userId ?? null,
        action: 'UPDATE_SERVICE',
        entityType: 'SERVICE',
        entityId: updated.id,
        description: `Cập nhật dịch vụ "${updated.serviceName}" (ID #${updated.id})`,
      },
    });

    return updated;
  }

  /**
   * 5. CẬP NHẬT ĐƠN GIÁ DỊCH VỤ
   */
  async updatePrice(
    id: number,
    updatePriceDto: UpdateServicePriceDto,
    userId?: number,
  ) {
    const existing = await this.findOne(id);

    const updated = await this.prisma.service.update({
      where: { id },
      data: { unitPrice: updatePriceDto.unitPrice },
    });

    await this.prisma.activityLog.create({
      data: {
        userId: userId ?? null,
        action: 'UPDATE_SERVICE_PRICE',
        entityType: 'SERVICE',
        entityId: updated.id,
        description: `Cập nhật đơn giá dịch vụ "${updated.serviceName}": ${existing.unitPrice.toString()} -> ${updated.unitPrice.toString()} VND`,
      },
    });

    return updated;
  }

  /**
   * 6. NGỪNG KINH DOANH HOẶC KÍCH HOẠT LẠI DỊCH VỤ
   */
  async toggleStatus(id: number, targetStatus?: string, userId?: number) {
    const service = await this.findOne(id);
    const newStatus =
      targetStatus || (service.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE');

    const updated = await this.prisma.service.update({
      where: { id },
      data: { status: newStatus },
    });

    await this.prisma.activityLog.create({
      data: {
        userId: userId ?? null,
        action: 'TOGGLE_SERVICE_STATUS',
        entityType: 'SERVICE',
        entityId: updated.id,
        description: `Đổi trạng thái dịch vụ "${updated.serviceName}": ${service.status} -> ${updated.status}`,
      },
    });

    return updated;
  }

  /**
   * 7. XÓA DỊCH VỤ (Tự động xóa mềm nếu đã từng dùng trong báo giá)
   */
  async remove(id: number, userId?: number) {
    const service = await this.findOne(id);

    if (service._count.quotationItems > 0) {
      // Đã có trong báo giá: Chuyển sang INACTIVE
      await this.prisma.service.update({
        where: { id },
        data: { status: 'INACTIVE' },
      });

      await this.prisma.activityLog.create({
        data: {
          userId: userId ?? null,
          action: 'DEACTIVATE_SERVICE',
          entityType: 'SERVICE',
          entityId: id,
          description: `Chuyển dịch vụ "${service.serviceName}" sang INACTIVE (đã dùng trong báo giá)`,
        },
      });

      return {
        isSoftDeleted: true,
        message: `Dịch vụ "${service.serviceName}" đã được dùng trong Báo giá, hệ thống đã chuyển sang Ngừng kinh doanh (INACTIVE) để bảo toàn dữ liệu.`,
      };
    }

    // Chưa từng dùng: Xóa hoàn toàn
    await this.prisma.service.delete({ where: { id } });

    await this.prisma.activityLog.create({
      data: {
        userId: userId ?? null,
        action: 'DELETE_SERVICE',
        entityType: 'SERVICE',
        entityId: id,
        description: `Xóa dịch vụ "${service.serviceName}" (ID #${id})`,
      },
    });

    return {
      isSoftDeleted: false,
      message: `Đã xóa dịch vụ "${service.serviceName}" khỏi danh mục thành công.`,
    };
  }
}
