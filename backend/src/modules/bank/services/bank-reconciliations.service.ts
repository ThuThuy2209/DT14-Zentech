import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service.js';
import { ConfirmReconciliationDto } from '../dto/confirm-reconciliation.dto.js';
import { RejectReconciliationDto } from '../dto/reject-reconciliation.dto.js';
import { FilterReconciliationDto } from '../dto/filter-reconciliation.dto.js';
import { ReconciliationMatcherUtil } from '../utils/reconciliation-matcher.util.js';
import { toVnDate } from '../../../common/utils/date-vn.util.js';
import {
  BankDuplicateStatus,
  ExpenseStatus,
  MatchStatus,
  PaymentRecordStatus,
  PurchaseDuplicateStatus,
  PurchasePaymentStatus,
  ReconciliationStatus,
  SalesInvoiceStatus,
  SalesPaymentStatus,
} from '../../../common/constants/status.constant.js';

@Injectable()
export class BankReconciliationsService {
  constructor(private readonly prisma: PrismaService) {}

  // 1. Đề xuất đối chiếu cho 1 giao dịch ngân hàng
  async getSuggestions(transactionId: number, companyId?: number) {
    const transaction = await this.prisma.bankTransaction.findFirst({
      where: {
        id: transactionId,
        ...(companyId ? { statement: { bankAccount: { companyId } } } : {}),
      },
      include: {
        statement: { include: { bankAccount: true } },
        reconciliations: true,
      },
    });

    if (!transaction) {
      throw new NotFoundException(
        `Không tìm thấy giao dịch ID #${transactionId}`,
      );
    }

    const credit = Number(transaction.creditAmount || 0); // tiền vào
    const debit = Number(transaction.debitAmount || 0); // tiền ra

    if (credit <= 0 && debit <= 0) {
      return { transaction, suggestions: [] };
    }

    const isMoneyIn = credit > 0;

    let salesInvoices: any[] = [];
    let purchaseInvoices: any[] = [];
    let expenses: any[] = [];

    if (isMoneyIn) {
      salesInvoices = await this.prisma.salesInvoice.findMany({
        where: {
          outstandingAmount: { gt: 0 },
          invoiceStatus: {
            notIn: [SalesInvoiceStatus.DRAFT, SalesInvoiceStatus.CANCELLED],
          },
          ...(companyId ? { companyId } : {}),
        },
        take: 200,
        include: { customer: true },
        orderBy: { invoiceDate: 'desc' },
      });
    } else {
      [purchaseInvoices, expenses] = await Promise.all([
        this.prisma.purchaseInvoice.findMany({
          where: {
            outstandingAmount: { gt: 0 },
            paymentStatus: {
              notIn: [
                PurchasePaymentStatus.PAID,
                PurchasePaymentStatus.REJECTED,
              ],
            },
            duplicateStatus: { not: PurchaseDuplicateStatus.DUPLICATE },
            ...(companyId ? { companyId } : {}),
          },
          take: 200,
          orderBy: { invoiceDate: 'desc' },
        }),
        this.prisma.expense.findMany({
          where: {
            status: ExpenseStatus.UNPAID,
            ...(companyId ? { companyId } : {}),
          },
          take: 200,
          orderBy: { expenseDate: 'desc' },
        }),
      ]);
    }

    return ReconciliationMatcherUtil.match(
      transaction,
      salesInvoices,
      purchaseInvoices,
      expenses,
    );
  }

  // 2. Đề xuất đối chiếu cho tất cả giao dịch ngân hàng
  async getAutoMatches(companyId?: number) {
    // 1. Lấy danh sách giao dịch chưa hoặc mới đối chiếu một phần
    const candidateTransactions = await this.prisma.bankTransaction.findMany({
      where: {
        reconciliationStatus: {
          in: [
            ReconciliationStatus.UNRECONCILED,
            ReconciliationStatus.PARTIALLY_RECONCILED,
          ],
        },
        ...(companyId ? { statement: { bankAccount: { companyId } } } : {}),
      },
      take: 50,
      orderBy: { transactionDate: 'desc' },
      include: {
        statement: { include: { bankAccount: true } },
        reconciliations: true,
      },
    });

    if (candidateTransactions.length === 0) {
      return [];
    }

    // 2. KT Có tiền ra hay vào ko ?
    const hasMoneyIn = candidateTransactions.some(
      (tx) => Number(tx.creditAmount || 0) > 0,
    );
    const hasMoneyOut = candidateTransactions.some(
      (tx) => Number(tx.debitAmount || 0) > 0,
    );

    // Có thì lấy hóa đơn bán ra, mua vào, khoản chi hợp lệ (giới hạn 200 bản ghi mới nhất)
    const [salesInvoices, purchaseInvoices, expenses] = await Promise.all([
      hasMoneyIn
        ? this.prisma.salesInvoice.findMany({
            where: {
              outstandingAmount: { gt: 0 },
              invoiceStatus: {
                notIn: [SalesInvoiceStatus.DRAFT, SalesInvoiceStatus.CANCELLED],
              },
              ...(companyId ? { companyId } : {}),
            },
            take: 200,
            include: { customer: true },
            orderBy: { invoiceDate: 'desc' },
          })
        : Promise.resolve([]),
      hasMoneyOut
        ? this.prisma.purchaseInvoice.findMany({
            where: {
              outstandingAmount: { gt: 0 },
              paymentStatus: {
                notIn: [
                  PurchasePaymentStatus.PAID,
                  PurchasePaymentStatus.REJECTED,
                ],
              },
              duplicateStatus: { not: PurchaseDuplicateStatus.DUPLICATE },
              ...(companyId ? { companyId } : {}),
            },
            take: 200,
            orderBy: { invoiceDate: 'desc' },
          })
        : Promise.resolve([]),
      hasMoneyOut
        ? this.prisma.expense.findMany({
            where: {
              status: ExpenseStatus.UNPAID,
              ...(companyId ? { companyId } : {}),
            },
            take: 200,
            orderBy: { expenseDate: 'desc' },
          })
        : Promise.resolve([]),
    ]);

    // 3. Lấy từng dòng giao dịch
    // so với toàn bộ hóa đơn mua vao, bán ra, khoản chi
    // lấy ra mức độ tin cậy để đề xuất đối chiếu
    const results = [];
    for (const tx of candidateTransactions) {
      const { suggestions } = ReconciliationMatcherUtil.match(
        tx,
        salesInvoices,
        purchaseInvoices,
        expenses,
      );

      // chỉ lấy ra độ tin cậy high và medium
      const goodMatches = suggestions.filter(
        (s) => s.confidence === 'HIGH' || s.confidence === 'MEDIUM',
      );

      if (goodMatches.length > 0) {
        results.push({
          transaction: tx,
          bestMatch: goodMatches[0], // lấy phương án tốt nhất
          otherMatchesCount: goodMatches.length - 1,
        });
      }
    }

    return results;
  }

  // làm tròn 2 số thập phân
  private roundMoney(amount: number): number {
    return Math.round(amount * 100) / 100;
  }

  // 3. Xác nhận đối chiếu
  async confirm(
    dto: ConfirmReconciliationDto,
    userId: number,
    companyId?: number,
  ) {
    // Phải chọn đúng 1 đối tượng đối chiếu
    // vd: [10, undefine, undefine].length -> = 1
    const targetCount = [
      dto.salesInvoiceId,
      dto.purchaseInvoiceId,
      dto.expenseId,
    ].filter(Boolean).length;

    if (targetCount !== 1) {
      throw new BadRequestException(
        'Vui lòng chọn đúng một đối tượng đối chiếu: Hóa đơn bán ra, Hóa đơn mua vào hoặc Khoản chi phí!',
      );
    }

    const matchedAmount = this.roundMoney(Number(dto.matchedAmount));

    /*
     * 1 - tạo đối chiếu
     * 2 - xử lý hóa đơn bán ra (nếu chọn)
     * 3 - xử lý hóa đơn mua vào (nếu chọn)
     * 4 - Xử lý Khoản chi phí (nếu chọn)
     * 5 - Cập nhật trạng thái giao dịch ngân hàng
     */

    return this.prisma.$transaction(async (tx) => {
      const transaction = await tx.bankTransaction.findFirst({
        where: {
          id: dto.transactionId,
          ...(companyId ? { statement: { bankAccount: { companyId } } } : {}),
        },
        include: { reconciliations: true },
      });

      if (!transaction) {
        throw new NotFoundException(
          `Không tìm thấy giao dịch ID #${dto.transactionId}`,
        );
      }

      // Không cho đối chiếu giao dịch bị đánh dấu trùng lặp
      if (transaction.duplicateStatus === BankDuplicateStatus.DUPLICATE) {
        throw new BadRequestException(
          'Giao dịch ngân hàng này bị cảnh báo trùng lặp (DUPLICATE), không thể xác nhận đối chiếu!',
        );
      }

      const isMoneyIn = Number(transaction.creditAmount) > 0;
      const isMoneyOut = Number(transaction.debitAmount) > 0;

      // không cho giao dịch hóa đơn không hợp lệ
      if (isMoneyIn && !dto.salesInvoiceId) {
        throw new BadRequestException(
          'Giao dịch tiền VÀO chỉ được đối chiếu với Hóa đơn bán ra!',
        );
      }
      if (isMoneyOut && dto.salesInvoiceId) {
        throw new BadRequestException(
          'Giao dịch tiền RA chỉ được đối chiếu với Hóa đơn mua vào hoặc Khoản chi phí!',
        );
      }

      // kt giao dịch này, tiền dư chưa đối chiếu (remainingAvailable)
      // còn bn ?
      const txAmount = this.roundMoney(
        Math.max(
          Number(transaction.creditAmount),
          Number(transaction.debitAmount),
        ),
      );
      const alreadyMatched = this.roundMoney(
        transaction.reconciliations
          .filter((r) => r.matchStatus === MatchStatus.CONFIRMED)
          .reduce((sum, r) => sum + Number(r.matchedAmount), 0),
      );
      const remainingAvailable = this.roundMoney(txAmount - alreadyMatched);

      // nếu số tiền nhập vào > tiền dư chưa đối chiếu -> lỗi
      if (matchedAmount > remainingAvailable + 0.005) {
        throw new BadRequestException(
          `Số tiền đối chiếu (${matchedAmount.toLocaleString('vi-VN')} đ) vượt quá số dư còn lại của giao dịch (${remainingAvailable.toLocaleString('vi-VN')} đ)!`,
        );
      }

      // 1. Tạo bản ghi đối chiếu
      const reconciliation = await tx.bankReconciliation.create({
        data: {
          transactionId: dto.transactionId,
          salesInvoiceId: dto.salesInvoiceId,
          purchaseInvoiceId: dto.purchaseInvoiceId,
          expenseId: dto.expenseId,
          matchedAmount,
          matchStatus: MatchStatus.CONFIRMED,
          confirmedBy: userId || null,
          confirmedAt: new Date(),
          notes: dto.notes,
        },
      });

      // 2. Xử lý Hóa đơn bán ra (Tiền vào -> Gạch nợ khách hàng)
      if (dto.salesInvoiceId) {
        const invoice = await tx.salesInvoice.findFirst({
          where: {
            id: dto.salesInvoiceId,
            ...(companyId ? { companyId } : {}),
          },
        });
        if (!invoice) {
          throw new NotFoundException(
            `Không tìm thấy hóa đơn bán ra ID #${dto.salesInvoiceId}`,
          );
        }

        // nếu chỉ là bản nháp hoặc hủy -> lỗi
        if (
          invoice.invoiceStatus === SalesInvoiceStatus.DRAFT ||
          invoice.invoiceStatus === SalesInvoiceStatus.CANCELLED
        ) {
          throw new BadRequestException(
            'Không thể đối chiếu với hóa đơn bán ra đang ở trạng thái Nháp (DRAFT) hoặc Đã hủy (CANCELLED)!',
          );
        }

        const currentPaid = this.roundMoney(Number(invoice.paidAmount)); // khách đã trả
        const currentDebt = this.roundMoney(Number(invoice.outstandingAmount)); // khách nợ

        //matchedAmount tiền nợ mình muốn gạch đi
        if (matchedAmount > currentDebt + 0.005) {
          throw new BadRequestException(
            `Số tiền đối chiếu (${matchedAmount.toLocaleString('vi-VN')} đ) vượt quá số nợ hiện tại của hóa đơn (${currentDebt.toLocaleString('vi-VN')} đ)!`,
          );
        }

        // cập nhật lại tờ hóa đơn
        // cộng tiền trả, trừ tiền nợ
        const newPaid = this.roundMoney(currentPaid + matchedAmount);
        const newDebt = this.roundMoney(
          Math.max(currentDebt - matchedAmount, 0),
        );
        const isFullyPaid = newDebt <= 0.005;

        await tx.salesInvoice.update({
          where: { id: invoice.id },
          data: {
            paidAmount: newPaid,
            outstandingAmount: isFullyPaid ? 0 : newDebt,
            paymentStatus: isFullyPaid
              ? SalesPaymentStatus.PAID
              : SalesPaymentStatus.PARTIALLY_PAID,
            invoiceStatus: isFullyPaid
              ? SalesInvoiceStatus.PAID
              : SalesInvoiceStatus.PARTIALLY_PAID,
          },
        });

        // Tạo bản ghi Thanh toán (Payment) có gắn mã [REC-#id] để Hủy kết quả đối chiếu chính xác
        const baseNote =
          dto.notes?.trim() || 'Thanh toán đối chiếu từ sao kê ngân hàng';
        await tx.payment.create({
          data: {
            salesInvoiceId: invoice.id,
            paymentDate: toVnDate(transaction.transactionDate),
            amount: matchedAmount,
            paymentMethod: 'BANK_TRANSFER',
            transactionReference:
              transaction.referenceCode ||
              transaction.externalTransactionId ||
              `REC-${reconciliation.id}`,
            paymentStatus: PaymentRecordStatus.CONFIRMED,
            note: `${baseNote} [REC-${reconciliation.id}]`,
          },
        });
      }

      // 3. Xử lý Hóa đơn mua vào (Tiền ra -> Gạch nợ nhà cung cấp)
      if (dto.purchaseInvoiceId) {
        const invoice = await tx.purchaseInvoice.findFirst({
          where: {
            id: dto.purchaseInvoiceId,
            ...(companyId ? { companyId } : {}),
          },
        });
        if (!invoice) {
          throw new NotFoundException(
            `Không tìm thấy hóa đơn mua vào ID #${dto.purchaseInvoiceId}`,
          );
        }

        // nếu trùng lặp, hóa đơn mua vào bị từ chối -> lỗi
        if (
          invoice.duplicateStatus === PurchaseDuplicateStatus.DUPLICATE ||
          invoice.paymentStatus === PurchasePaymentStatus.REJECTED
        ) {
          throw new BadRequestException(
            'Không thể đối chiếu với hóa đơn mua vào bị trùng lặp (DUPLICATE) hoặc đã bị từ chối (REJECTED)!',
          );
        }

        const currentPaid = this.roundMoney(Number(invoice.paidAmount));
        const currentDebt = this.roundMoney(Number(invoice.outstandingAmount));

        if (matchedAmount > currentDebt + 0.005) {
          throw new BadRequestException(
            `Số tiền đối chiếu (${matchedAmount.toLocaleString('vi-VN')} đ) vượt quá số nợ hiện tại của hóa đơn (${currentDebt.toLocaleString('vi-VN')} đ)!`,
          );
        }
        // cập nhật lại tờ hóa đơn
        const newPaid = this.roundMoney(currentPaid + matchedAmount);
        const newDebt = this.roundMoney(
          Math.max(currentDebt - matchedAmount, 0),
        );
        const isFullyPaid = newDebt <= 0.005;

        await tx.purchaseInvoice.update({
          where: { id: invoice.id },
          data: {
            paidAmount: newPaid,
            outstandingAmount: isFullyPaid ? 0 : newDebt,
            paymentStatus: isFullyPaid
              ? PurchasePaymentStatus.PAID
              : PurchasePaymentStatus.PARTIALLY_PAID,
          },
        });
      }

      // 4. Xử lý Khoản chi phí: tổng tiền đã đối chiếu >= tiền khoản chi này - 0.005 -> trả
      if (dto.expenseId) {
        const expense = await tx.expense.findFirst({
          where: { id: dto.expenseId, ...(companyId ? { companyId } : {}) },
          include: {
            bankReconciliations: {
              where: { matchStatus: MatchStatus.CONFIRMED },
            },
          },
        });
        if (!expense) {
          throw new NotFoundException(
            `Không tìm thấy khoản chi ID #${dto.expenseId}`,
          );
        }

        if (expense.status === ExpenseStatus.CANCELLED) {
          throw new BadRequestException(
            'Không thể đối chiếu với khoản chi phí đã bị hủy (CANCELLED)!',
          );
        }
        // tiền chi của khoản chi này
        const expenseAmount = this.roundMoney(Number(expense.amount));

        // tổng tiền đã đối chiếu của khoản chi này
        const totalExpenseMatched = this.roundMoney(
          expense.bankReconciliations.reduce(
            (sum, r) => sum + Number(r.matchedAmount),
            0,
          ),
        );

        if (totalExpenseMatched > expenseAmount + 0.005) {
          const remainingExpense = this.roundMoney(
            Math.max(expenseAmount - (totalExpenseMatched - matchedAmount), 0),
          );
          throw new BadRequestException(
            `Số tiền đối chiếu (${matchedAmount.toLocaleString('vi-VN')} đ) vượt quá số tiền còn lại của khoản chi (${remainingExpense.toLocaleString('vi-VN')} đ)!`,
          );
        }

        if (totalExpenseMatched >= expenseAmount - 0.005) {
          await tx.expense.update({
            where: { id: expense.id },
            data: { status: ExpenseStatus.PAID },
          });
        }
      }

      // 5. Cập nhật trạng thái giao dịch ngân hàng
      // txAmount: số tiền gốc giao dịch
      // alreadyMatched: tổng tiền đã đối chiếu trước đó của giao dịch ngân hàng
      // newTotalMatched: để tổng tiền trc giờ sài bn r - tổng tiền đối chiếu
      const newTotalMatched = this.roundMoney(alreadyMatched + matchedAmount);
      const reconciliationStatus =
        newTotalMatched >= txAmount - 0.005
          ? ReconciliationStatus.RECONCILED
          : ReconciliationStatus.PARTIALLY_RECONCILED;

      await tx.bankTransaction.update({
        where: { id: transaction.id },
        data: { reconciliationStatus },
      });

      // 6. Ghi nhật ký hoạt động
      await tx.activityLog.create({
        data: {
          companyId: companyId ?? null,
          userId: userId || null,
          action: 'CONFIRM_BANK_RECONCILIATION',
          entityType: 'BANK_RECONCILIATION',
          entityId: reconciliation.id,
          description: `Xác nhận đối chiếu giao dịch #${dto.transactionId} với số tiền ${matchedAmount.toLocaleString('vi-VN')} đ`,
        },
      });

      return {
        message: 'Xác nhận đối chiếu và cập nhật công nợ thành công',
        reconciliation,
      };
    });
  }

  // 4. Từ chối đề xuất đối chiếu và lưu lịch sử
  async reject(
    dto: RejectReconciliationDto,
    userId?: number,
    companyId?: number,
  ) {
    // Phải chọn đúng 1 đối tượng đối chiếu
    // vd: [10, undefine, undefine].length -> = 1
    const targetCount = [
      dto.salesInvoiceId,
      dto.purchaseInvoiceId,
      dto.expenseId,
    ].filter(Boolean).length;

    if (targetCount > 1) {
      throw new BadRequestException(
        'Chỉ được truyền tối đa một đối tượng chứng từ khi từ chối đối chiếu!',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const transaction = await tx.bankTransaction.findFirst({
        where: {
          id: dto.transactionId,
          ...(companyId ? { statement: { bankAccount: { companyId } } } : {}),
        },
      });
      if (!transaction) {
        throw new NotFoundException(
          `Không tìm thấy giao dịch ID #${dto.transactionId}`,
        );
      }

      if (dto.salesInvoiceId) {
        const invoice = await tx.salesInvoice.findFirst({
          where: {
            id: dto.salesInvoiceId,
            ...(companyId ? { companyId } : {}),
          },
          select: { id: true },
        });
        if (!invoice) {
          throw new NotFoundException(
            `Không tìm thấy hóa đơn bán ra ID #${dto.salesInvoiceId}`,
          );
        }
      }

      if (dto.purchaseInvoiceId) {
        const invoice = await tx.purchaseInvoice.findFirst({
          where: {
            id: dto.purchaseInvoiceId,
            ...(companyId ? { companyId } : {}),
          },
          select: { id: true },
        });
        if (!invoice) {
          throw new NotFoundException(
            `Không tìm thấy hóa đơn mua vào ID #${dto.purchaseInvoiceId}`,
          );
        }
      }

      if (dto.expenseId) {
        const expense = await tx.expense.findFirst({
          where: { id: dto.expenseId, ...(companyId ? { companyId } : {}) },
          select: { id: true },
        });
        if (!expense) {
          throw new NotFoundException(
            `Không tìm thấy khoản chi ID #${dto.expenseId}`,
          );
        }
      }

      const reconciliation = await tx.bankReconciliation.create({
        data: {
          transactionId: dto.transactionId,
          salesInvoiceId: dto.salesInvoiceId ?? null,
          purchaseInvoiceId: dto.purchaseInvoiceId ?? null,
          expenseId: dto.expenseId ?? null,
          matchedAmount: 0,
          matchStatus: MatchStatus.REJECTED,
          confirmedBy: userId || null,
          confirmedAt: new Date(),
          notes:
            dto.notes?.trim() || 'Chủ doanh nghiệp từ chối đề xuất đối chiếu',
        },
      });

      await tx.activityLog.create({
        data: {
          companyId: companyId ?? null,
          userId: userId || null,
          action: 'REJECT_BANK_RECONCILIATION',
          entityType: 'BANK_RECONCILIATION',
          entityId: reconciliation.id,
          description: `Từ chối đề xuất đối chiếu giao dịch #${dto.transactionId}${dto.notes ? ` (Lý do: ${dto.notes.trim()})` : ''}`,
        },
      });

      return {
        message: 'Đã từ chối đề xuất đối chiếu và lưu lịch sử thành công',
        reconciliation,
      };
    });
  }

  // 5. Hủy kết quả đối chiếu (Rollback công nợ về trạng thái cũ)
  async remove(id: number, userId?: number, companyId?: number) {
    /*
     * 1 - rollback hóa đơn bán ra (nếu chọn)
     * 2 - rollback hóa đơn mua vào (nếu chọn)
     * 3 - rollback Khoản chi phí (nếu chọn)
     * 4 - xóa bảng ghi đối chiếu
     * 5 - Cập nhật trạng thái giao dịch ngân hàng
     */
    return this.prisma.$transaction(async (tx) => {
      const reconciliation = await tx.bankReconciliation.findFirst({
        where: {
          id,
          ...(companyId
            ? { transaction: { statement: { bankAccount: { companyId } } } }
            : {}),
        },
        include: { transaction: true },
      });

      if (!reconciliation) {
        throw new NotFoundException(
          `Không tìm thấy bản ghi đối chiếu ID #${id}`,
        );
      }

      // Chưa confirm (PENDING / REJECTED) -> xóa bản ghi, không đổi công nợ
      if (reconciliation.matchStatus !== MatchStatus.CONFIRMED) {
        await tx.bankReconciliation.delete({ where: { id } });
        await tx.activityLog.create({
          data: {
            companyId: companyId ?? null,
            userId: userId || null,
            action: 'REMOVE_BANK_RECONCILIATION',
            entityType: 'BANK_RECONCILIATION',
            entityId: id,
            description: `Xóa bản ghi đối chiếu #${id} (trạng thái ${reconciliation.matchStatus})`,
          },
        });
        return { message: 'Đã xóa bản ghi đối chiếu' };
      }

      const matchedAmount = this.roundMoney(
        Number(reconciliation.matchedAmount),
      );

      // 1. Rollback Hóa đơn bán ra
      if (reconciliation.salesInvoiceId) {
        const invoice = await tx.salesInvoice.findUnique({
          where: { id: reconciliation.salesInvoiceId },
        });

        if (invoice) {
          // lúc trước là cộng tiền trả, trừ tiền nợ
          // giờ thì ngược lại
          const totalAmount = this.roundMoney(Number(invoice.totalAmount));

          // mục đích dùng max, k bh bị âm
          const newPaid = this.roundMoney(
            Math.max(Number(invoice.paidAmount) - matchedAmount, 0),
          );

          // mục đích dùng min, không bao giờ vượt quá tổng giá trị gốc của hóa đơn
          const newDebt = this.roundMoney(
            Math.min(
              Number(invoice.outstandingAmount) + matchedAmount,
              totalAmount,
            ),
          );
          const paymentStatus =
            newPaid <= 0.005
              ? SalesPaymentStatus.UNPAID
              : SalesPaymentStatus.PARTIALLY_PAID;

          // cập nhật hóa đơn bán ra
          // issueDate: ngày phát hành ? đã phát hành(ISSUED) : bản nháp
          const nextInvoiceStatus =
            newPaid <= 0.005
              ? invoice.issueDate
                ? SalesInvoiceStatus.ISSUED
                : SalesInvoiceStatus.DRAFT
              : SalesInvoiceStatus.PARTIALLY_PAID;

          await tx.salesInvoice.update({
            where: { id: invoice.id },
            data: {
              paidAmount: newPaid <= 0.005 ? 0 : newPaid,
              outstandingAmount: newDebt,
              paymentStatus,
              invoiceStatus: nextInvoiceStatus,
            },
          });

          // Xóa đúng bản ghi Payment sinh từ đối chiếu này (khớp theo tag [REC-#id] hoặc mã REC-#id)
          let payment = await tx.payment.findFirst({
            where: {
              salesInvoiceId: invoice.id,
              note: { contains: `[REC-${reconciliation.id}]` },
            },
            orderBy: { createdAt: 'desc' },
          });

          if (!payment) {
            const txRef =
              reconciliation.transaction.referenceCode ||
              reconciliation.transaction.externalTransactionId ||
              `REC-${reconciliation.id}`;
            payment = await tx.payment.findFirst({
              where: {
                salesInvoiceId: invoice.id,
                amount: matchedAmount,
                paymentMethod: 'BANK_TRANSFER',
                transactionReference: txRef,
              },
              orderBy: { createdAt: 'desc' },
            });
          }

          if (payment) {
            await tx.payment.delete({ where: { id: payment.id } });
          }
        }
      }

      // 2. Rollback Hóa đơn mua vào
      if (reconciliation.purchaseInvoiceId) {
        const invoice = await tx.purchaseInvoice.findUnique({
          where: { id: reconciliation.purchaseInvoiceId },
        });

        if (invoice) {
          // lúc trước là cộng tiền trả, trừ tiền nợ
          // giờ thì ngược lại
          const totalAmount = this.roundMoney(Number(invoice.totalAmount));
          const newPaid = this.roundMoney(
            Math.max(Number(invoice.paidAmount) - matchedAmount, 0),
          );
          const newDebt = this.roundMoney(
            Math.min(
              Number(invoice.outstandingAmount) + matchedAmount,
              totalAmount,
            ),
          );
          const paymentStatus =
            newPaid <= 0.005
              ? PurchasePaymentStatus.UNPAID
              : PurchasePaymentStatus.PARTIALLY_PAID;

          await tx.purchaseInvoice.update({
            where: { id: invoice.id },
            data: {
              paidAmount: newPaid <= 0.005 ? 0 : newPaid,
              outstandingAmount: newDebt,
              paymentStatus,
            },
          });
        }
      }

      // 3. Xóa bản ghi đối chiếu trước rồi kiểm tra lại trạng thái Khoản chi phí
      await tx.bankReconciliation.delete({ where: { id } });

      // 4. Xử lý khoản chi: tổng tiền đã đối chiếu < tiền khoản chi này -> chưa trả
      // khoảng chi của bảng đối chiếu này
      if (reconciliation.expenseId) {
        const expense = await tx.expense.findUnique({
          where: { id: reconciliation.expenseId },
          include: {
            bankReconciliations: {
              where: { matchStatus: MatchStatus.CONFIRMED },
            },
          },
        });

        // KT khoản chi tồn tại và chưa bị hủy bỏ.
        if (expense && expense.status !== ExpenseStatus.CANCELLED) {
          // Tổng tiền đã đối chiếu của khoản chi này
          const remainingExpenseMatched = this.roundMoney(
            expense.bankReconciliations.reduce(
              (sum, r) => sum + Number(r.matchedAmount),
              0,
            ),
          );

          // tổng tiền đã đối chiếu < tiền khoản chi này
          if (remainingExpenseMatched < Number(expense.amount) - 0.005) {
            await tx.expense.update({
              where: { id: expense.id },
              data: { status: ExpenseStatus.UNPAID },
            });
          }
        }
      }

      // 5. Cập nhật lại trạng thái giao dịch ngân hàng
      const remainingReconciliations = await tx.bankReconciliation.findMany({
        where: {
          transactionId: reconciliation.transactionId,
          matchStatus: MatchStatus.CONFIRMED,
        },
      });

      // tiền giao dịch gốc
      const txAmount = this.roundMoney(
        Math.max(
          Number(reconciliation.transaction.creditAmount),
          Number(reconciliation.transaction.debitAmount),
        ),
      );
      // tổng tiền đã đối chiếu
      const remainingMatched = this.roundMoney(
        remainingReconciliations.reduce(
          (sum, r) => sum + Number(r.matchedAmount),
          0,
        ),
      );
      const reconciliationStatus =
        remainingMatched <= 0.005
          ? ReconciliationStatus.UNRECONCILED
          : remainingMatched >= txAmount - 0.005
            ? ReconciliationStatus.RECONCILED
            : ReconciliationStatus.PARTIALLY_RECONCILED;

      await tx.bankTransaction.update({
        where: { id: reconciliation.transactionId },
        data: { reconciliationStatus },
      });

      // 5. Ghi nhật ký hủy đối chiếu
      await tx.activityLog.create({
        data: {
          companyId: companyId ?? null,
          userId: userId || null,
          action: 'REMOVE_BANK_RECONCILIATION',
          entityType: 'BANK_RECONCILIATION',
          entityId: id,
          description: `Hủy đối chiếu bản ghi #${id} của giao dịch #${reconciliation.transactionId}, hoàn trả ${matchedAmount.toLocaleString('vi-VN')} đ công nợ`,
        },
      });

      return {
        message:
          'Đã hủy đối chiếu và hoàn trả lại số dư công nợ ban đầu thành công',
      };
    });
  }

  // 5. Lấy danh sách lịch sử đối chiếu
  async findAll(query: FilterReconciliationDto, companyId?: number) {
    const page = Math.max(Number(query.page) || 1, 1);
    const limit = Math.max(Number(query.limit) || 20, 1);
    const where: any = {};

    if (query.transactionId) where.transactionId = Number(query.transactionId);
    if (query.matchStatus) where.matchStatus = query.matchStatus;
    if (companyId) {
      where.transaction = { statement: { bankAccount: { companyId } } };
    }

    const [items, total] = await Promise.all([
      this.prisma.bankReconciliation.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { confirmedAt: 'desc' },
        include: {
          transaction: {
            include: {
              statement: {
                include: {
                  bankAccount: {
                    select: { bankName: true, accountNumber: true },
                  },
                },
              },
            },
          },
          salesInvoice: {
            select: {
              id: true,
              invoiceNumber: true,
              totalAmount: true,
              customer: { select: { customerName: true } },
            },
          },
          purchaseInvoice: {
            select: {
              id: true,
              invoiceNumber: true,
              totalAmount: true,
              supplierName: true,
            },
          },
          expense: {
            select: {
              id: true,
              category: true,
              description: true,
              amount: true,
            },
          },
          confirmer: {
            select: { id: true, fullName: true, username: true },
          },
        },
      }),
      this.prisma.bankReconciliation.count({ where }),
    ]);

    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }
}
