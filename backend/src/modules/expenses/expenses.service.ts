import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateExpenseDto } from './dto/create-expense.dto.js';
import { UpdateExpenseDto } from './dto/update-expense.dto.js';
import { FilterExpenseDto } from './dto/filter-expense.dto.js';
import { FilterCashflowLedgerDto } from './dto/filter-cashflow-ledger.dto.js';
import {
  assertValidDateRange,
  getVnDateOnlyRange,
  getVnYear,
  toVnDate,
} from '../../common/utils/date-vn.util.js';
import {
  ExpenseStatus,
  MatchStatus,
  PaymentRecordStatus,
  PurchaseDuplicateStatus,
  PurchasePaymentStatus,
  SalesInvoiceStatus,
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
          bankReconciliations: {
            where: { matchStatus: MatchStatus.CONFIRMED },
            select: { matchedAmount: true },
          },
          _count: {
            select: {
              bankReconciliations: {
                where: { matchStatus: MatchStatus.CONFIRMED },
              },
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
      const nextExpenseAmount =
        updateExpenseDto.amount !== undefined
          ? Number(updateExpenseDto.amount)
          : Number(existing.amount);
      if (updateExpenseDto.status === ExpenseStatus.CANCELLED) {
        throw new BadRequestException(
          'Không thể hủy khoản chi phí đã được đối chiếu với giao dịch sao kê ngân hàng!',
        );
      }
      // k thể sửa số tiền tổng 1 hóa đơn mà nhỏ hơn
      // số tiền thực tế đã ck cho người ta
      if (
        updateExpenseDto.amount !== undefined &&
        nextExpenseAmount < confirmedMatched - 0.005
      ) {
        throw new BadRequestException(
          `Số tiền chi phí mới không được nhỏ hơn tổng số tiền đã đối chiếu ngân hàng (${confirmedMatched.toLocaleString('vi-VN')} đ)!`,
        );
      }
      if (
        updateExpenseDto.status === ExpenseStatus.PAID &&
        confirmedMatched < nextExpenseAmount - 0.005
      ) {
        throw new BadRequestException(
          `Khoản chi đang đối chiếu một phần (${confirmedMatched.toLocaleString('vi-VN')} đ / ${nextExpenseAmount.toLocaleString('vi-VN')} đ). Vui lòng hoàn tất đối chiếu trên sao kê hoặc hủy đối chiếu trước!`,
        );
      }
      if (
        updateExpenseDto.status === ExpenseStatus.UNPAID &&
        confirmedMatched >= nextExpenseAmount - 0.005
      ) {
        throw new BadRequestException(
          'Khoản chi đã đối chiếu đủ với sao kê ngân hàng, vui lòng hủy đối chiếu trước khi đổi về Chưa thanh toán!',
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

    const nextExpenseAmount =
      updateExpenseDto.amount !== undefined
        ? Number(updateExpenseDto.amount)
        : Number(existing.amount);
    const syncedStatus =
      confirmedMatched > 0 &&
      confirmedMatched < nextExpenseAmount - 0.005 &&
      !updateExpenseDto.status &&
      existing.status === ExpenseStatus.PAID
        ? ExpenseStatus.UNPAID
        : updateExpenseDto.status;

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
          ...(syncedStatus && { status: syncedStatus }),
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

    // Kiểm tra xem khoản chi đã được đối chiếu (CONFIRMED) ngân hàng chưa
    const hasConfirmedReconciled = await this.prisma.bankReconciliation.count({
      where: { expenseId: id, matchStatus: MatchStatus.CONFIRMED },
    });

    if (hasConfirmedReconciled > 0) {
      throw new BadRequestException(
        'Không thể xóa khoản chi phí này vì đã được đối soát với giao dịch sao kê ngân hàng!',
      );
    }

    await this.prisma.$transaction(async (tx) => {
      // Gỡ các bản ghi REJECTED (nếu có) trước khi xóa để tránh lỗi khóa ngoại
      await tx.bankReconciliation.deleteMany({
        where: { expenseId: id, matchStatus: { not: MatchStatus.CONFIRMED } },
      });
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

  // Sổ Thu–Chi tổng hợp có phân trang & lọc (gom từ Hóa đơn bán ra, Hóa đơn mua vào đã trả và Khoản chi)
  async getCashflowLedger(query: FilterCashflowLedgerDto, companyId?: number) {
    const page = query.page && Number(query.page) > 0 ? Number(query.page) : 1;
    const limit =
      query.limit && Number(query.limit) > 0 ? Number(query.limit) : 10;
    const filter = query.filter || 'all';
    const companyWhere = companyId ? { companyId } : {};

    const [salesInvoices, purchaseInvoices, expenses] = await Promise.all([
      this.prisma.salesInvoice.findMany({
        where: {
          ...companyWhere,
          invoiceStatus: {
            notIn: [SalesInvoiceStatus.DRAFT, SalesInvoiceStatus.CANCELLED],
          },
        },
        select: {
          id: true,
          invoiceNumber: true,
          invoiceDate: true,
          paidAmount: true,
          customer: {
            select: { customerName: true },
          },
          contract: {
            select: { contractCode: true },
          },
          payments: {
            select: {
              id: true,
              amount: true,
              paymentDate: true,
              paymentMethod: true,
              paymentStatus: true,
              note: true,
            },
          },
          bankReconciliations: {
            where: { matchStatus: MatchStatus.CONFIRMED },
            select: {
              id: true,
              matchedAmount: true,
              transaction: { select: { reconciliationStatus: true } },
            },
          },
        },
      }),
      this.prisma.purchaseInvoice.findMany({
        where: {
          ...companyWhere,
          paidAmount: { gt: 0 },
          AND: [
            {
              OR: [
                { duplicateStatus: null },
                { duplicateStatus: { not: PurchaseDuplicateStatus.DUPLICATE } },
              ],
            },
            {
              OR: [
                { paymentStatus: null },
                { paymentStatus: { not: PurchasePaymentStatus.REJECTED } },
              ],
            },
          ],
        },
        select: {
          id: true,
          invoiceNumber: true,
          invoiceDate: true,
          supplierName: true,
          paidAmount: true,
          outstandingAmount: true,
          bankReconciliations: {
            where: { matchStatus: MatchStatus.CONFIRMED },
            select: {
              id: true,
              matchedAmount: true,
              transaction: { select: { reconciliationStatus: true } },
            },
          },
        },
      }),
      this.prisma.expense.findMany({
        where: {
          ...companyWhere,
          status: { not: ExpenseStatus.CANCELLED },
        },
        select: {
          id: true,
          category: true,
          description: true,
          amount: true,
          expenseDate: true,
          status: true,
          documentId: true,
          bankReconciliations: {
            where: { matchStatus: MatchStatus.CONFIRMED },
            select: {
              id: true,
              matchedAmount: true,
              transaction: { select: { reconciliationStatus: true } },
            },
          },
        },
      }),
    ]);

    type LedgerRow = {
      key: string;
      source: 'RECEIVABLE' | 'PURCHASE_INVOICE' | 'EXPENSE';
      numericId: number;
      direction: 'INCOME' | 'EXPENSE';
      title: string;
      description: string;
      dateIso: string;
      channel: 'BANK' | 'CASH' | 'UNKNOWN';
      amount: number;
      matchedAmount?: number;
      reconcileStatus: 'MATCHED' | 'PARTIAL' | 'PENDING' | 'NOT_NEEDED';
      expenseStatus?: string;
      paymentStatus?: string;
      hasDocument?: boolean;
    };

    const entries: LedgerRow[] = [];

    for (const inv of salesInvoices) {
      const labelCode = inv.contract?.contractCode || inv.invoiceNumber;
      const customerName =
        inv.customer?.customerName ||
        (inv.invoiceNumber
          ? `Khách hàng (${inv.invoiceNumber})`
          : 'Khách hàng công nợ');
      const salesRecs = inv.bankReconciliations || [];
      const hasSalesMatch = salesRecs.length > 0;
      const validPayments = (inv.payments || []).filter(
        (p) => p.paymentStatus !== PaymentRecordStatus.FAILED,
      );

      if (validPayments.length > 0) {
        for (const p of validPayments) {
          const channel: 'BANK' | 'CASH' | 'UNKNOWN' =
            p.paymentMethod === 'CASH'
              ? 'CASH'
              : p.paymentMethod === 'OTHER'
                ? 'UNKNOWN'
                : 'BANK';
          const payStatus = p.paymentStatus || PaymentRecordStatus.CONFIRMED;
          const isPending = payStatus === PaymentRecordStatus.PENDING;
          const recMatch = p.note?.match(/\[REC-(?:PEND-)?(\d+)\]/);
          const linkedRec = recMatch
            ? salesRecs.find((r) => r.id === Number(recMatch[1]))
            : !isPending && hasSalesMatch && validPayments.length === 1
              ? salesRecs[0]
              : undefined;
          const isPaymentMatched = Boolean(recMatch) || Boolean(linkedRec);
          const hasDeclaredDiff = Boolean(
            p.note?.match(/\(Khai báo\s+[\d.,]+\s*đ\s*→\s*Thực nhận\s+[\d.,]+\s*đ\)/),
          );
          const isPartialTx =
            linkedRec?.transaction?.reconciliationStatus ===
            'PARTIALLY_RECONCILED';
          const reconcileStatus: LedgerRow['reconcileStatus'] = isPending
            ? 'PENDING'
            : isPaymentMatched
              ? isPartialTx || hasDeclaredDiff
                ? 'PARTIAL'
                : 'MATCHED'
              : 'NOT_NEEDED';
          entries.push({
            key: `REC-${inv.id}-PAY-${p.id}`,
            source: 'RECEIVABLE',
            numericId: p.id,
            direction: 'INCOME',
            title: `Thu nợ ${labelCode}`,
            description: [customerName, p.note].filter(Boolean).join(' · '),
            dateIso: (p.paymentDate || inv.invoiceDate)?.toISOString?.() || '',
            channel,
            amount: Number(p.amount) || 0,
            paymentStatus: payStatus,
            reconcileStatus,
          });
        }
      } else if (Number(inv.paidAmount) > 0) {
        const hasPartialSales = salesRecs.some(
          (r) =>
            r.transaction?.reconciliationStatus === 'PARTIALLY_RECONCILED',
        );
        entries.push({
          key: `REC-${inv.id}-SUM`,
          source: 'RECEIVABLE',
          numericId: inv.id,
          direction: 'INCOME',
          title: `Thu nợ ${labelCode}`,
          description: customerName,
          dateIso: inv.invoiceDate?.toISOString?.() || '',
          channel: 'BANK',
          amount: Number(inv.paidAmount) || 0,
          paymentStatus: PaymentRecordStatus.CONFIRMED,
          reconcileStatus: hasSalesMatch
            ? hasPartialSales
              ? 'PARTIAL'
              : 'MATCHED'
            : 'NOT_NEEDED',
        });
      }
    }

    for (const pi of purchaseInvoices) {
      const paidAmt = Number(pi.paidAmount) || 0;
      if (paidAmt <= 0) continue;
      const piRecs = pi.bankReconciliations || [];
      const isMatched = piRecs.length > 0;
      const isPartialPi =
        Number(pi.outstandingAmount || 0) > 0.005 ||
        piRecs.some(
          (r) =>
            r.transaction?.reconciliationStatus === 'PARTIALLY_RECONCILED',
        );
      entries.push({
        key: `PUR-${pi.id}`,
        source: 'PURCHASE_INVOICE',
        numericId: pi.id,
        direction: 'EXPENSE',
        title: `HĐ mua ${pi.invoiceNumber || `#${pi.id}`}`,
        description: pi.supplierName || 'Nhà cung cấp',
        dateIso: pi.invoiceDate?.toISOString?.() || '',
        channel: 'BANK',
        amount: paidAmt,
        reconcileStatus: isMatched
          ? isPartialPi
            ? 'PARTIAL'
            : 'MATCHED'
          : 'NOT_NEEDED',
      });
    }

    for (const exp of expenses) {
      const expRecs = exp.bankReconciliations || [];
      const expAmount = Number(exp.amount) || 0;
      const matchedSum =
        Math.round(
          expRecs.reduce((sum, r) => sum + Number(r.matchedAmount || 0), 0) *
            100,
        ) / 100;
      const isMatched = expRecs.length > 0;
      const isPartialExp =
        matchedSum < expAmount - 0.005 ||
        expRecs.some(
          (r) =>
            r.transaction?.reconciliationStatus === 'PARTIALLY_RECONCILED',
        );
      entries.push({
        key: `EXP-${exp.id}`,
        source: 'EXPENSE',
        numericId: exp.id,
        direction: 'EXPENSE',
        title: `Chi phí (${exp.category})`,
        description: exp.description || exp.category,
        dateIso: exp.expenseDate?.toISOString?.() || '',
        channel: 'BANK',
        amount: expAmount,
        matchedAmount: isMatched ? matchedSum : 0,
        reconcileStatus: isMatched
          ? isPartialExp
            ? 'PARTIAL'
            : 'MATCHED'
          : exp.status === ExpenseStatus.UNPAID
            ? 'PENDING'
            : 'NOT_NEEDED',
        expenseStatus: exp.status,
        hasDocument: Boolean(exp.documentId),
      });
    }

    entries.sort((a, b) => {
      const ta = new Date(a.dateIso).getTime() || 0;
      const tb = new Date(b.dateIso).getTime() || 0;
      if (tb !== ta) return tb - ta;
      if (a.source === b.source) return b.numericId - a.numericId;
      return b.key.localeCompare(a.key);
    });

    // Tổng KPI tính trên TOÀN BỘ sổ (chỉ tính tiền đã thu/đã chi thực)
    let totalIn = 0;
    let totalOut = 0;
    let bankNet = 0;
    let cashNet = 0;
    for (const entry of entries) {
      if (entry.direction === 'INCOME') {
        if (
          entry.source === 'RECEIVABLE' &&
          entry.paymentStatus === PaymentRecordStatus.PENDING
        ) {
          continue;
        }
        totalIn += entry.amount;
        if (entry.channel === 'BANK') bankNet += entry.amount;
        else if (entry.channel === 'CASH') cashNet += entry.amount;
      } else {
        if (entry.source === 'EXPENSE') {
          const matchedAmt = Number(entry.matchedAmount || 0);
          if (entry.reconcileStatus === 'PARTIAL') {
            // Đối chiếu 1 phần: chỉ cộng đúng số tiền đã đối chiếu sao kê thực tế
            totalOut += matchedAmt;
            if (entry.channel === 'BANK') bankNet -= matchedAmt;
            else if (entry.channel === 'CASH') cashNet -= matchedAmt;
            continue;
          }
          if (entry.expenseStatus === ExpenseStatus.UNPAID) {
            continue;
          }
        }
        totalOut += entry.amount;
        if (entry.channel === 'BANK') bankNet -= entry.amount;
        else if (entry.channel === 'CASH') cashNet -= entry.amount;
      }
    }

    const filtered = entries.filter((entry) => {
      if (filter === 'bank') return entry.channel === 'BANK';
      if (filter === 'cash') return entry.channel === 'CASH';
      if (filter === 'pending')
        return (
          entry.reconcileStatus === 'PENDING' ||
          entry.reconcileStatus === 'PARTIAL'
        );
      return true;
    });

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * limit;
    const items = filtered.slice(start, start + limit);

    return {
      items,
      total,
      page: safePage,
      limit,
      totalPages,
      summary: {
        totalIn,
        totalOut,
        netCashflow: totalIn - totalOut,
        bankNet,
        cashNet,
      },
    };
  }
}
