import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service.js';
import { ConfirmReconciliationDto } from '../dto/confirm-reconciliation.dto.js';
import { RejectReconciliationDto } from '../dto/reject-reconciliation.dto.js';
import { FilterReconciliationDto } from '../dto/filter-reconciliation.dto.js';
import { FilterAutoMatchDto } from '../dto/filter-auto-match.dto.js';
import {
  attachInstallmentsToReconciliations,
  pickBestPendingPayment,
  ReconciliationMatcherUtil,
} from '../utils/reconciliation-matcher.util.js';
import {
  computeInstallmentSnapshots,
  formatInstallmentPaymentNote,
  parseInstallmentFromBankMemo,
} from '../../receivables/receivable-aging.js';
import { toVnDate } from '../../../common/utils/date-vn.util.js';
import { formatMatchStatus } from '../../../common/utils/activity-log-format.util.js';

function formatBankTxLabel(tx?: {
  referenceCode?: string | null;
  description?: string | null;
}): string {
  const ref = tx?.referenceCode?.trim();
  if (ref) return `giao dịch (mã ${ref})`;
  const memo = tx?.description?.trim();
  if (memo) {
    const shortMemo = memo.length > 60 ? `${memo.slice(0, 60)}...` : memo;
    return `giao dịch "${shortMemo}"`;
  }
  return 'giao dịch ngân hàng';
}
import {
  BankDuplicateStatus,
  ExpenseStatus,
  MatchStatus,
  PaymentRecordStatus,
  PurchaseDuplicateStatus,
  PurchaseOcrStatus,
  PurchasePaymentStatus,
  ReconciliationStatus,
  SalesInvoiceStatus,
  SalesPaymentStatus,
} from '../../../common/constants/status.constant.js';

// Cho phép hóa đơn cũ (ocrStatus = null) và chặn hóa đơn đang OCR lỗi (FAILED)
const ELIGIBLE_PURCHASE_OCR_WHERE = {
  OR: [{ ocrStatus: null }, { ocrStatus: { not: PurchaseOcrStatus.FAILED } }],
};

function parseLocalizedMoney(raw: string): number {
  const cleaned = raw.trim();
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(cleaned)) {
    return Number(cleaned.replace(/\./g, '').replace(',', '.'));
  }
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(cleaned)) {
    return Number(cleaned.replace(/,/g, ''));
  }
  if (/^\d+,\d+$/.test(cleaned)) {
    return Number(cleaned.replace(',', '.'));
  }
  return Number(cleaned.replace(/[^\d.]/g, ''));
}

function isRejectedSuggestion(
  reconciliations: Array<{
    matchStatus: string;
    salesInvoiceId?: number | null;
    purchaseInvoiceId?: number | null;
    expenseId?: number | null;
  }>,
  suggestion: { type: string; document?: { id?: number } },
): boolean {
  const docId = Number(suggestion.document?.id);
  if (!docId) return false;
  return reconciliations.some((r) => {
    if (r.matchStatus !== MatchStatus.REJECTED) return false;
    if (suggestion.type === 'SALES_INVOICE') return r.salesInvoiceId === docId;
    if (suggestion.type === 'PURCHASE_INVOICE')
      return r.purchaseInvoiceId === docId;
    if (suggestion.type === 'EXPENSE') return r.expenseId === docId;
    return false;
  });
}

@Injectable()
export class BankReconciliationsService {
  constructor(private readonly prisma: PrismaService) {}

  private async findCandidateExpenses(companyId?: number) {
    const rawExpenses = await this.prisma.expense.findMany({
      where: {
        status: { not: ExpenseStatus.CANCELLED },
        ...(companyId ? { companyId } : {}),
      },
      include: {
        bankReconciliations: {
          where: { matchStatus: MatchStatus.CONFIRMED },
          select: { matchedAmount: true },
        },
      },
      take: 200,
      orderBy: { expenseDate: 'desc' },
    });

    return rawExpenses
      .map((exp) => {
        const expAmount = this.roundMoney(Number(exp.amount || 0));
        const matched = this.roundMoney(
          (exp.bankReconciliations || []).reduce(
            (sum, r) => sum + Number(r.matchedAmount || 0),
            0,
          ),
        );
        const remainingAmount = this.roundMoney(Math.max(expAmount - matched, 0));
        return { ...exp, remainingAmount };
      })
      .filter((exp) => exp.remainingAmount > 0.005);
  }

  private getTransactionRemainingAmount(tx: {
    creditAmount?: unknown;
    debitAmount?: unknown;
    reconciliations?: Array<{ matchStatus: string; matchedAmount: unknown }>;
  }): number {
    const txAmount = this.roundMoney(
      Math.max(Number(tx.creditAmount || 0), Number(tx.debitAmount || 0)),
    );
    const alreadyMatched = this.roundMoney(
      (tx.reconciliations || [])
        .filter((r) => r.matchStatus === MatchStatus.CONFIRMED)
        .reduce((sum, r) => sum + Number(r.matchedAmount || 0), 0),
    );
    return this.roundMoney(Math.max(txAmount - alreadyMatched, 0));
  }

  // Nạp các chứng từ đủ điều kiện đối chiếu (dùng chung cho gợi ý đơn lẻ & quét tổng hợp)
  private async loadMatchCandidates(
    companyId: number | undefined,
    hasMoneyIn: boolean,
    hasMoneyOut: boolean,
  ) {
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
            include: {
              customer: true,
              contract: {
                select: {
                  id: true,
                  contractCode: true,
                  contractValue: true,
                  paymentTerms: true,
                },
              },
              payments: {
                where: {
                  paymentStatus: {
                    in: [
                      PaymentRecordStatus.PENDING,
                      PaymentRecordStatus.CONFIRMED,
                    ],
                  },
                },
                select: {
                  id: true,
                  amount: true,
                  paymentStatus: true,
                  transactionReference: true,
                  note: true,
                  createdAt: true,
                },
                orderBy: { createdAt: 'asc' },
              },
            },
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
              AND: [ELIGIBLE_PURCHASE_OCR_WHERE],
              ...(companyId ? { companyId } : {}),
            },
            take: 200,
            orderBy: { invoiceDate: 'desc' },
          })
        : Promise.resolve([]),
      hasMoneyOut ? this.findCandidateExpenses(companyId) : Promise.resolve([]),
    ]);

    return { salesInvoices, purchaseInvoices, expenses };
  }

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
    const remainingAmount = this.getTransactionRemainingAmount(transaction);

    if (
      transaction.duplicateStatus === BankDuplicateStatus.DUPLICATE ||
      (credit <= 0 && debit <= 0) ||
      remainingAmount <= 0.005
    ) {
      return { transaction, remainingAmount: 0, suggestions: [] };
    }

    const isMoneyIn = credit > 0;
    const { salesInvoices, purchaseInvoices, expenses } =
      await this.loadMatchCandidates(companyId, isMoneyIn, !isMoneyIn);

    const matched = ReconciliationMatcherUtil.match(
      transaction,
      salesInvoices,
      purchaseInvoices,
      expenses,
    );
    const suggestions = matched.suggestions.filter(
      (s) => !isRejectedSuggestion(transaction.reconciliations || [], s),
    );
    return {
      transaction: matched.transaction,
      remainingAmount,
      suggestions,
    };
  }

  // 2. Đề xuất đối chiếu tổng hợp cho các giao dịch ngân hàng
  async getAutoMatches(companyId?: number, query?: FilterAutoMatchDto) {
    const statementId = query?.statementId ? Number(query.statementId) : undefined;
    const includeUnmatched = Boolean(query?.includeUnmatched);

    // 1. Lấy danh sách giao dịch chưa hoặc mới đối chiếu một phần (loại DUPLICATE)
    const candidateTransactions = await this.prisma.bankTransaction.findMany({
      where: {
        reconciliationStatus: {
          in: [
            ReconciliationStatus.UNRECONCILED,
            ReconciliationStatus.PARTIALLY_RECONCILED,
          ],
        },
        ...(statementId ? { statementId } : {}),
        OR: [
          { duplicateStatus: null },
          { duplicateStatus: { not: BankDuplicateStatus.DUPLICATE } },
        ],
        ...(companyId ? { statement: { bankAccount: { companyId } } } : {}),
      },
      take: statementId ? 500 : 100,
      orderBy: { transactionDate: 'desc' },
      include: {
        statement: { include: { bankAccount: true } },
        reconciliations: true,
      },
    });

    if (candidateTransactions.length === 0) {
      return [];
    }

    // 2. Nạp danh sách chứng từ ứng viên theo chiều dòng tiền thực có
    const hasMoneyIn = candidateTransactions.some(
      (tx) => Number(tx.creditAmount || 0) > 0,
    );
    const hasMoneyOut = candidateTransactions.some(
      (tx) => Number(tx.debitAmount || 0) > 0,
    );
    const { salesInvoices, purchaseInvoices, expenses } =
      await this.loadMatchCandidates(companyId, hasMoneyIn, hasMoneyOut);

    // 3. So khớp từng giao dịch với hóa đơn bán, mua và khoản chi
    const results = [];
    for (const tx of candidateTransactions) {
      const remainingAmount = this.getTransactionRemainingAmount(tx);
      if (remainingAmount <= 0.005) continue;

      const { suggestions } = ReconciliationMatcherUtil.match(
        tx,
        salesInvoices,
        purchaseInvoices,
        expenses,
      );

      // Bỏ qua các cặp đã bị người dùng từ chối trước đó
      const nonRejected = suggestions.filter(
        (s) => !isRejectedSuggestion(tx.reconciliations || [], s),
      );
      const goodMatches = nonRejected.filter(
        (s) => s.confidence === 'HIGH' || s.confidence === 'MEDIUM',
      );
      const lowMatches = nonRejected.filter((s) => s.confidence === 'LOW');

      if (goodMatches.length > 0) {
        results.push({
          transaction: tx,
          remainingAmount,
          bestMatch: goodMatches[0],
          otherMatchesCount: Math.max(0, nonRejected.length - 1),
          otherMatches: nonRejected.slice(1, 5),
          matchStatus: 'MATCHED_SUGGESTION' as const,
        });
      } else if (includeUnmatched) {
        results.push({
          transaction: tx,
          remainingAmount,
          bestMatch: null,
          otherMatchesCount: lowMatches.length,
          otherMatches: lowMatches.slice(0, 5),
          matchStatus:
            Number(tx.debitAmount || 0) > 0
              ? ('UNMATCHED_MONEY_OUT' as const)
              : ('UNMATCHED_MONEY_IN' as const),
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

        // Tính tiến độ các đợt để validate số đợt người dùng chọn (Phương án A: không cho trả lố 1 đợt)
        const installmentSnapshots = computeInstallmentSnapshots(
          invoice.contract,
          invoice.payments,
          currentPaid,
        );
        const openInstallments = installmentSnapshots.filter(
          (item) => item.remainingAmount > 0.01,
        );
        if (dto.installment !== undefined) {
          if (installmentSnapshots.length === 0) {
            throw new BadRequestException(
              'Hóa đơn này không có lịch thanh toán theo đợt trong hợp đồng, không thể gắn số đợt!',
            );
          }
          const selectedInst = installmentSnapshots.find(
            (item) => item.installment === dto.installment,
          );
          if (!selectedInst) {
            throw new BadRequestException(
              `Đợt ${dto.installment} không tồn tại trong lịch thanh toán hợp đồng của hóa đơn này!`,
            );
          }
          if (matchedAmount > selectedInst.remainingAmount + 0.005) {
            throw new BadRequestException(
              `Số tiền đối chiếu (${matchedAmount.toLocaleString('vi-VN')} đ) vượt quá số tiền còn lại của Đợt ${selectedInst.installment} (${selectedInst.remainingAmount.toLocaleString('vi-VN')} đ). Vui lòng tách thành 2 lần đối chiếu riêng cho từng đợt!`,
            );
          }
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

        // Ưu tiên chốt khoản thu chuyển khoản đang chờ sao kê (PENDING) nếu có
        const txRef =
          transaction.referenceCode ||
          transaction.externalTransactionId ||
          null;
        const memoInstallment = parseInstallmentFromBankMemo(
          transaction.description || '',
        );
        let pendingPayment: any = null;

        if (dto.pendingPaymentId) {
          pendingPayment = await tx.payment.findFirst({
            where: {
              id: dto.pendingPaymentId,
              salesInvoiceId: invoice.id,
              paymentStatus: PaymentRecordStatus.PENDING,
            },
          });
          if (!pendingPayment) {
            throw new BadRequestException(
              `Không tìm thấy khoản chuyển khoản chờ sao kê #${dto.pendingPaymentId} hợp lệ cho hóa đơn này!`,
            );
          }
        } else if (typeof tx.payment?.findMany === 'function') {
          const pendingList = await tx.payment.findMany({
            where: {
              salesInvoiceId: invoice.id,
              paymentStatus: PaymentRecordStatus.PENDING,
            },
            orderBy: { createdAt: 'asc' },
          });
          pendingPayment = pickBestPendingPayment({
            pendingPayments: pendingList,
            availableAmount: matchedAmount,
            txRefNoSpace: ReconciliationMatcherUtil.stripAll(txRef || ''),
            descNoSpace: ReconciliationMatcherUtil.stripAll(
              transaction.description || '',
            ),
            targetInstallment: dto.installment ?? memoInstallment,
            allowSingleFallback: true,
            openInstallments,
          }).payment;
        }

        // Chỉ gắn thẻ [Đợt X] khi người dùng chọn rõ hoặc kế thừa từ khoản PENDING (không tự đoán ghi đè từ sao kê)
        const resolvedInstallment =
          dto.installment ??
          parseInstallmentFromBankMemo(pendingPayment?.note);

        if (pendingPayment) {
          const declaredAmount = this.roundMoney(Number(pendingPayment.amount));
          const hasDiff = Math.abs(declaredAmount - matchedAmount) >= 0.01;
          const baseNote =
            pendingPayment.note?.trim() ||
            dto.notes?.trim() ||
            'Thanh toán đối chiếu từ sao kê ngân hàng';
          const diffNote = hasDiff
            ? ` (Khai báo ${declaredAmount.toLocaleString('vi-VN')} đ → Thực nhận ${matchedAmount.toLocaleString('vi-VN')} đ)`
            : '';
          const paymentNote = formatInstallmentPaymentNote(
            `${baseNote}${diffNote} [REC-PEND-${reconciliation.id}]`,
            resolvedInstallment,
          );
          await tx.payment.update({
            where: { id: pendingPayment.id },
            data: {
              amount: matchedAmount,
              paymentDate: toVnDate(transaction.transactionDate),
              paymentMethod: 'BANK_TRANSFER',
              transactionReference:
                txRef ||
                pendingPayment.transactionReference ||
                `REC-${reconciliation.id}`,
              paymentStatus: PaymentRecordStatus.CONFIRMED,
              note: paymentNote,
            },
          });
        } else {
          // Tạo bản ghi Thanh toán (Payment) mới có gắn mã [REC-#id] để Hủy kết quả đối chiếu chính xác
          const baseNote =
            dto.notes?.trim() || 'Thanh toán đối chiếu từ sao kê ngân hàng';
          const paymentNote = formatInstallmentPaymentNote(
            `${baseNote} [REC-${reconciliation.id}]`,
            resolvedInstallment,
          );
          await tx.payment.create({
            data: {
              salesInvoiceId: invoice.id,
              paymentDate: toVnDate(transaction.transactionDate),
              amount: matchedAmount,
              paymentMethod: 'BANK_TRANSFER',
              transactionReference: txRef || `REC-${reconciliation.id}`,
              paymentStatus: PaymentRecordStatus.CONFIRMED,
              note: paymentNote,
            },
          });
        }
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

        // nếu trùng lặp, bị từ chối hoặc OCR lỗi -> chặn đối chiếu
        if (
          invoice.duplicateStatus === PurchaseDuplicateStatus.DUPLICATE ||
          invoice.paymentStatus === PurchasePaymentStatus.REJECTED ||
          invoice.ocrStatus === PurchaseOcrStatus.FAILED
        ) {
          throw new BadRequestException(
            'Không thể đối chiếu với hóa đơn mua vào bị trùng lặp (DUPLICATE), đã từ chối (REJECTED) hoặc lỗi OCR (FAILED)!',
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
        } else if (expense.status === ExpenseStatus.PAID) {
          // Đồng bộ trạng thái khi khoản chi mới đối chiếu 1 phần so với tổng tiền
          await tx.expense.update({
            where: { id: expense.id },
            data: { status: ExpenseStatus.UNPAID },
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
          description: `Xác nhận đối chiếu ${formatBankTxLabel(transaction)} với số tiền ${matchedAmount.toLocaleString('vi-VN')} đ`,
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
          description: `Từ chối đề xuất đối chiếu ${formatBankTxLabel(transaction)}${dto.notes ? ` (Lý do: ${dto.notes.trim()})` : ''}`,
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
            description: `Xóa bản ghi đối chiếu của ${formatBankTxLabel(reconciliation.transaction)} (trạng thái ${formatMatchStatus(reconciliation.matchStatus)})`,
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

          // Nếu Payment vốn là PENDING từ Công nợ ([REC-PEND-#id]) -> hoàn về PENDING (không xóa mất khai báo gốc)
          const pendingLinkedPayment = await tx.payment.findFirst({
            where: {
              salesInvoiceId: invoice.id,
              note: { contains: `[REC-PEND-${reconciliation.id}]` },
            },
            orderBy: { createdAt: 'desc' },
          });

          if (pendingLinkedPayment) {
            const rawNote = pendingLinkedPayment.note || '';
            const declaredMatch = rawNote.match(
              /\(Khai báo\s+([\d.,]+)\s*đ\s*→\s*Thực nhận\s+[\d.,]+\s*đ\)/,
            );
            const restoredAmount = declaredMatch
              ? parseLocalizedMoney(declaredMatch[1])
              : Number(pendingLinkedPayment.amount);
            const cleanedNote = rawNote
              .replace(/\s*\(Khai báo\s+[\d.,]+\s*đ\s*→\s*Thực nhận\s+[\d.,]+\s*đ\)/g, '')
              .replace(
                new RegExp(`\\s*\\[REC-PEND-${reconciliation.id}\\]`, 'g'),
                '',
              )
              .trim();
            await tx.payment.update({
              where: { id: pendingLinkedPayment.id },
              data: {
                paymentStatus: PaymentRecordStatus.PENDING,
                amount:
                  Number.isFinite(restoredAmount) && restoredAmount > 0
                    ? restoredAmount
                    : pendingLinkedPayment.amount,
                ...(pendingLinkedPayment.createdAt
                  ? { paymentDate: toVnDate(pendingLinkedPayment.createdAt) }
                  : {}),
                ...(pendingLinkedPayment.transactionReference ===
                `REC-${reconciliation.id}`
                  ? { transactionReference: null }
                  : {}),
                note: cleanedNote || null,
              },
            });
          } else {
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
                  paymentStatus: PaymentRecordStatus.CONFIRMED,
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
          description: `Hủy đối chiếu ${formatBankTxLabel(reconciliation.transaction)}, hoàn trả ${matchedAmount.toLocaleString('vi-VN')} đ công nợ`,
        },
      });

      return {
        message:
          'Đã hủy đối chiếu và hoàn trả lại số dư công nợ ban đầu thành công',
      };
    });
  }

  // 6. Lấy danh sách lịch sử đối chiếu (hỗ trợ lọc theo file sao kê & trạng thái)
  async findAll(query: FilterReconciliationDto, companyId?: number) {
    const page = Math.max(Number(query.page) || 1, 1);
    const limit = Math.max(Number(query.limit) || 20, 1);
    const where: any = {};

    if (query.transactionId) where.transactionId = Number(query.transactionId);
    if (query.matchStatus) where.matchStatus = query.matchStatus;
    if (query.statementId || companyId) {
      where.transaction = {
        ...(query.statementId ? { statementId: Number(query.statementId) } : {}),
        ...(companyId ? { statement: { bankAccount: { companyId } } } : {}),
      };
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

    const enrichedItems = await attachInstallmentsToReconciliations(
      this.prisma.payment,
      items,
    );

    return {
      items: enrichedItems,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }
}
