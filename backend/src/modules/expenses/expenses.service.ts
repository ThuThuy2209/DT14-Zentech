import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateExpenseDto } from './dto/create-expense.dto.js';
import { UpdateExpenseDto } from './dto/update-expense.dto.js';
import { FilterExpenseDto } from './dto/filter-expense.dto.js';
import {
  assertValidDateRange,
  getVnDateOnlyRange,
  getVnYear,
  toVnDate,
} from '../../common/utils/date-vn.util.js';
import {
  ExpenseStatus,
  MatchStatus,
} from '../../common/constants/status.constant.js';

@Injectable()
export class ExpensesService {
  constructor(private readonly prisma: PrismaService) {}

  // Tạo khoản chi phí mới
  async create(
    createExpenseDto: CreateExpenseDto,
    userId?: number,
    companyId?: number,
  ) {
    assertValidDateRange(
      createExpenseDto.expenseDate,
      createExpenseDto.dueDate,
      'Ngày phát sinh chi phí',
      'Hạn thanh toán',
    );

    // 1. Kiểm tra tài liệu chứng từ đính kèm (nếu có truyền)
    if (createExpenseDto.documentId) {
      const doc = await this.prisma.document.findFirst({
        where: {
          id: createExpenseDto.documentId,
          ...(companyId ? { companyId } : {}),
        },
      });
      if (!doc) {
        throw new NotFoundException(
          `Không tìm thấy tài liệu chứng từ với ID #${createExpenseDto.documentId}`,
        );
      }
    }

    return this.prisma.$transaction(async (tx) => {
      const created = await tx.expense.create({
        data: {
          companyId: companyId ?? null,
          category: createExpenseDto.category.trim(),
          description: createExpenseDto.description?.trim() || null,
          amount: createExpenseDto.amount,
          expenseDate: toVnDate(createExpenseDto.expenseDate),
          dueDate: createExpenseDto.dueDate
            ? toVnDate(createExpenseDto.dueDate)
            : null,
          status: createExpenseDto.status ?? ExpenseStatus.PAID,
          documentId: createExpenseDto.documentId || null,
        },
        include: {
          document: true,
        },
      });

      await tx.activityLog.create({
        data: {
          companyId: companyId ?? null,
          userId: userId || null,
          action: 'CREATE_EXPENSE',
          entityType: 'EXPENSE',
          entityId: created.id,
          description: `Ghi nhận khoản chi "${created.category}" số tiền ${Number(created.amount).toLocaleString('vi-VN')} đ`,
        },
      });

      return created;
    });
  }

  // Lấy danh sách chi phí có phân trang, lọc theo danh mục, trạng thái, khoảng ngày
  async findAll(query: FilterExpenseDto, companyId?: number) {
    const page = query.page && Number(query.page) > 0 ? Number(query.page) : 1;
    const limit =
      query.limit && Number(query.limit) > 0 ? Number(query.limit) : 10;
    const skip = (page - 1) * limit;

    const expenseDateRange = getVnDateOnlyRange(query.fromDate, query.toDate);
    const where: any = {};

    if (companyId) {
      where.companyId = companyId;
    }

    if (query.category) {
      where.category = { contains: query.category.trim(), mode: 'insensitive' };
    }

    if (query.status) {
      where.status = query.status;
    }

    // Lọc theo khoảng ngày phát sinh chi phí (@db.Date)
    if (expenseDateRange) {
      where.expenseDate = expenseDateRange;
    }

    // Tìm kiếm tự do theo mô tả hoặc danh mục
    if (query.search && query.search.trim()) {
      const keyword = query.search.trim();
      where.OR = [
        { category: { contains: keyword, mode: 'insensitive' } },
        { description: { contains: keyword, mode: 'insensitive' } },
      ];
    }

    // Thực hiện truy vấn danh sách, đếm tổng số bản ghi và tính tổng tiền
    const [items, total, aggregate] = await Promise.all([
      this.prisma.expense.findMany({
        where,
        skip,
        take: limit,
        orderBy: { expenseDate: 'desc' },

        include: {
          document: {
            select: {
              id: true,
              documentName: true,
              filePath: true,
              fileType: true,
            },
          },
          _count: {
            select: {
              bankReconciliations: true,
            },
          },
        },
      }),

      this.prisma.expense.count({ where }),
      this.prisma.expense.aggregate({
        where,
        _sum: {
          amount: true,
        },
      }),
    ]);

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      totalAmount: aggregate._sum.amount ?? 0,
    };
  }

  // Xem chi tiết một khoản chi
  async findOne(id: number, companyId?: number) {
    const expense = await this.prisma.expense.findFirst({
      where: { id, ...(companyId ? { companyId } : {}) },
      include: {
        document: true,
        bankReconciliations: {
          include: {
            transaction: true,
          },
        },
      },
    });

    if (!expense) {
      throw new NotFoundException(`Không tìm thấy khoản chi phí với ID #${id}`);
    }

    return expense;
  }

  // Cập nhật thông tin khoản chi
  async update(
    id: number,
    updateExpenseDto: UpdateExpenseDto,
    userId?: number,
    companyId?: number,
  ) {
    const existing = await this.findOne(id, companyId);

    // xđ ngày phát sinh
    const nextExpenseDate = updateExpenseDto.expenseDate
      ? toVnDate(updateExpenseDto.expenseDate)
      : existing.expenseDate;

    // xđ hạn thanh toán
    const nextDueDate =
      updateExpenseDto.dueDate !== undefined
        ? updateExpenseDto.dueDate
          ? toVnDate(updateExpenseDto.dueDate)
          : null
        : existing.dueDate;

    // kt ngày phát sinh < ngày thanh toán ?
    assertValidDateRange(
      nextExpenseDate,
      nextDueDate,
      'Ngày phát sinh chi phí',
      'Hạn thanh toán',
    );

    // Kiểm tra nếu khoản chi đã đối chiếu với sao kê ngân hàng
    const confirmedMatched = existing.bankReconciliations
      .filter((r) => r.matchStatus === MatchStatus.CONFIRMED)
      .reduce((sum, r) => sum + Number(r.matchedAmount), 0);

    if (confirmedMatched > 0) {
      if (updateExpenseDto.status === ExpenseStatus.CANCELLED) {
        throw new BadRequestException(
          'Không thể hủy khoản chi phí đã được đối chiếu với giao dịch sao kê ngân hàng!',
        );
      }
      // k thể sửa số tiền tổng 1 hóa đơn mà nhỏ hơn
      // số tiền thực tế đã ck cho người ta
      if (
        updateExpenseDto.amount !== undefined &&
        Number(updateExpenseDto.amount) < confirmedMatched - 0.005
      ) {
        throw new BadRequestException(
          `Số tiền chi phí mới không được nhỏ hơn tổng số tiền đã đối chiếu ngân hàng (${confirmedMatched.toLocaleString('vi-VN')} đ)!`,
        );
      }
    }

    if (updateExpenseDto.documentId) {
      const doc = await this.prisma.document.findFirst({
        where: {
          id: updateExpenseDto.documentId,
          ...(companyId ? { companyId } : {}),
        },
      });
      if (!doc) {
        throw new NotFoundException(
          `Không tìm thấy tài liệu chứng từ với ID #${updateExpenseDto.documentId}`,
        );
      }
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.expense.update({
        where: { id },
        data: {
          ...(updateExpenseDto.category && {
            category: updateExpenseDto.category.trim(),
          }),
          ...(updateExpenseDto.description !== undefined && {
            description: updateExpenseDto.description?.trim() || null,
          }),
          ...(updateExpenseDto.amount !== undefined && {
            amount: updateExpenseDto.amount,
          }),
          ...(updateExpenseDto.expenseDate && {
            expenseDate: toVnDate(updateExpenseDto.expenseDate),
          }),
          ...(updateExpenseDto.dueDate !== undefined && {
            dueDate: updateExpenseDto.dueDate
              ? toVnDate(updateExpenseDto.dueDate)
              : null,
          }),
          ...(updateExpenseDto.status && { status: updateExpenseDto.status }),
          ...(updateExpenseDto.documentId !== undefined && {
            documentId: updateExpenseDto.documentId || null,
          }),
        },
        include: {
          document: true,
        },
      });

      await tx.activityLog.create({
        data: {
          companyId: companyId ?? null,
          userId: userId || null,
          action: 'UPDATE_EXPENSE',
          entityType: 'EXPENSE',
          entityId: id,
          description: `Cập nhật khoản chi #${id} (${updated.category} - ${Number(updated.amount).toLocaleString('vi-VN')} đ)`,
        },
      });

      return updated;
    });
  }

  // Xóa một khoản chi phí
  async remove(id: number, userId?: number, companyId?: number) {
    const expense = await this.findOne(id, companyId);

    // Kiểm tra xem khoản chi đã được đối soát ngân hàng chưa
    const hasReconciled = await this.prisma.bankReconciliation.count({
      where: { expenseId: id },
    });

    if (hasReconciled > 0) {
      throw new BadRequestException(
        'Không thể xóa khoản chi phí này vì đã được đối soát với giao dịch sao kê ngân hàng!',
      );
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.expense.delete({ where: { id } });
      await tx.activityLog.create({
        data: {
          companyId: companyId ?? null,
          userId: userId || null,
          action: 'DELETE_EXPENSE',
          entityType: 'EXPENSE',
          entityId: id,
          description: `Xóa khoản chi #${id} (${expense.category} - ${Number(expense.amount).toLocaleString('vi-VN')} đ)`,
        },
      });
    });

    return {
      message: `Đã xóa thành công khoản chi phí ID #${id} (${expense.category} - ${Number(expense.amount).toLocaleString('vi-VN')} VND)`,
    };
  }

  // Thống kê chi phí theo danh mục (phục vụ Báo cáo & Dashboard FR-114)
  async getStatistics(year?: number, companyId?: number) {
    const currentYear = year || getVnYear();
    const startDate = toVnDate(`${currentYear}-01-01`);
    const endDate = toVnDate(`${currentYear}-12-31`);

    const expenses = await this.prisma.expense.findMany({
      where: {
        expenseDate: {
          gte: startDate,
          lte: endDate,
        },
        status: {
          not: ExpenseStatus.CANCELLED,
        },
        ...(companyId ? { companyId } : {}),
      },
      select: {
        category: true,
        amount: true,
        status: true,
      },
    });

    // Gom nhóm theo danh mục
    const categoryStats: Record<
      string,
      { totalAmount: number; count: number }
    > = {};
    let totalSpent = 0;

    for (const exp of expenses) {
      const cat = exp.category;
      const amt = Number(exp.amount);
      totalSpent += amt;

      if (!categoryStats[cat]) {
        categoryStats[cat] = { totalAmount: 0, count: 0 };
      }
      categoryStats[cat].totalAmount += amt;
      categoryStats[cat].count += 1;
    }

    return {
      year: currentYear,
      totalSpent,
      totalTransactions: expenses.length,
      categories: Object.entries(categoryStats).map(([name, data]) => ({
        category: name,
        totalAmount: data.totalAmount,
        count: data.count,
        percentage:
          totalSpent > 0
            ? Number(((data.totalAmount / totalSpent) * 100).toFixed(2))
            : 0,
      })),
    };
  }
}
