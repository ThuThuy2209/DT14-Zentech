import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash } from 'crypto'; // Node.js built-in
import { PrismaService } from '../../../prisma/prisma.service.js';
import {
  formatVnDate,
  getVnDayRange,
  toVnDate,
} from '../../../common/utils/date-vn.util.js';
import { FilterStatementDto } from '../dto/filter-statement.dto.js';
import {
  ExpressMulterFile,
  StatementParserUtil,
} from '../utils/statement-parser.util.js';
import {
  BankDuplicateStatus,
  ReconciliationStatus,
  MatchStatus,
  RecordStatus,
} from '../../../common/constants/status.constant.js';

@Injectable()
export class BankStatementsService {
  constructor(private readonly prisma: PrismaService) {}

  /*
   * @example
   * "Sao kê Vietcombank.xlsx" -> "Sao kê Vietcombank.xlsx"
   * "Sao kÃª Vietcombank.xlsx" -> "Sao kê Vietcombank.xlsx"
   * "" -> statement
   */
  private normalizeFileName(originalname: string): string {
    if (!originalname) return 'statement';
    if (
      /[\u0080-\u00ff]/.test(originalname) &&
      !/[\u0100-\uffff]/.test(originalname)
    ) {
      const decoded = Buffer.from(originalname, 'latin1').toString('utf8');
      if (!decoded.includes('\ufffd')) return decoded;
    }
    return originalname;
  }

  // 1. upload file dựa vào: accountId -> bank-account, userId (importedBy) -> user
  async uploadStatement(
    file: ExpressMulterFile,
    accountId: number,
    userId: number,
    companyId?: number,
  ) {
    // file.buffer : chỉ xuất hiện khi lưu file vào RAM
    if (!file?.buffer) {
      throw new BadRequestException(
        'Vui lòng chọn tệp sao kê ngân hàng (Excel/CSV)!',
      );
    }

    const account = await this.prisma.bankAccount.findFirst({
      where: { id: accountId, ...(companyId ? { companyId } : {}) },
    });

    if (!account) {
      throw new NotFoundException(
        `Không tìm thấy tài khoản ngân hàng ID #${accountId}`,
      );
    }

    if (account.status !== RecordStatus.ACTIVE) {
      throw new BadRequestException(
        `Tài khoản ngân hàng "${account.bankName} - ${account.accountNumber}" đang ngừng sử dụng, không thể nhập sao kê!`,
      );
    }

    const safeFileName = this.normalizeFileName(file.originalname);

    // createHash : tạo đối tượng hash từ thuật toán truyền vào
    // update(file.buffer) : nạp nội dung file vào hash
    // digest : xuất ra hash dạng hex
    const fileHash = createHash('sha256').update(file.buffer).digest('hex');
    const existed = await this.prisma.bankStatement.findFirst({
      where: {
        fileHash,
        ...(companyId ? { bankAccount: { companyId } } : {}),
      },
      include: { bankAccount: true },
    });

    if (existed) {
      throw new ConflictException(
        `Tệp đã được tải lên ngày ${formatVnDate(existed.importedAt, 'vn')} cho tài khoản ${existed.bankAccount.bankName}. Vui lòng không tải lại tệp trùng lặp.`,
      );
    }

    // rows = thư viện xlsx đọc file excel/CSV -> parse thành mảng các object đã được clean dữ liệu
    // (ngày tháng, số tiền, loại giao dịch,...) -> trả về mảng các dòng giao dịch
    const rows = StatementParserUtil.parse(file.buffer);

    if (!rows.length) {
      throw new BadRequestException(
        'Tệp sao kê không có dữ liệu hợp lệ. Vui lòng kiểm tra định dạng cột (Ngày GD, Nội dung, Tiền vào, Tiền ra, Số dư).',
      );
    }

    // Xác định kỳ sao kê theo ngày lịch chuẩn
    const timestamps = rows.map((r) => r.transactionDate.getTime());
    const periodStart = toVnDate(new Date(Math.min(...timestamps)));
    const periodEnd = toVnDate(new Date(Math.max(...timestamps)));
    const periodVnRange = getVnDayRange(
      formatVnDate(periodStart, 'iso'),
      formatVnDate(periodEnd, 'iso'),
    );

    // Lấy giao dịch cũ trong database để so sánh trùng lặp (quét trọn ngày theo giờ VN)
    const existingTxns = await this.prisma.bankTransaction.findMany({
      where: {
        statement: {
          accountId: accountId,
        },
        transactionDate: periodVnRange,
      },
      select: {
        transactionDate: true,
        creditAmount: true,
        debitAmount: true,
        description: true,
        referenceCode: true,
      },
    });

    // Hàm tạo khóa nhận diện giao dịch để bắt trùng cả với DB lẫn ngay trong cùng 1 file sao kê
    const buildTxnKey = (item: {
      transactionDate: Date;
      creditAmount: number;
      debitAmount: number;
      description?: string | null;
      referenceCode?: string | null;
    }) => {
      const day = formatVnDate(item.transactionDate, 'iso');
      const ref = item.referenceCode?.trim().toLowerCase();
      if (ref) {
        return `ref:${day}|${ref}|${item.creditAmount}|${item.debitAmount}`;
      }
      const desc = (item.description || '').trim().toLowerCase();
      return `desc:${day}|${item.creditAmount}|${item.debitAmount}|${desc}`;
    };

    // map qua từng giao dịch cũ ra mảng mới
    // chứa các key => vd ["ref:2026-12-01|ft111|500|0", "ref:2026-12-02|ft222|0|200"]
    // đối tướng Set là 1 tập hợp chứa các key trên, vd Set(2)
    const seenKeys = new Set<string>(
      existingTxns.map((e) =>
        buildTxnKey({
          transactionDate: e.transactionDate,
          creditAmount: Number(e.creditAmount),
          debitAmount: Number(e.debitAmount),
          description: e.description,
          referenceCode: e.referenceCode,
        }),
      ),
    );

    return this.prisma.$transaction(async (tx) => {
      // 1. lưu file sao kê vào bảng bankStatement
      const statement = await tx.bankStatement.create({
        data: {
          accountId: accountId,
          fileName: safeFileName,
          periodStart: periodStart,
          periodEnd: periodEnd,
          fileHash: fileHash,
          importStatus: 'SUCCESS',
          importedBy: userId || null,
        },
      });

      // 2. Lưu các dòng giao dịch vào bảng bankTransaction
      let dupCount = 0; // Giao dịch trùng lặp
      let totalIn = 0; // Tổng tiền vào
      let totalOut = 0; // Tổng tiền ra

      const txnData = rows.map((row) => {
        totalIn += row.creditAmount;
        totalOut += row.debitAmount;

        // kt xem cái key giao dịch mới này có trong tập hợp key cũ ko(seenKey)
        const key = buildTxnKey(row);
        const isDup = seenKeys.has(key);
        if (isDup) {
          dupCount++;
        } else {
          seenKeys.add(key);
        }

        return {
          statementId: statement.id,
          externalTransactionId: row.externalTransactionId,
          transactionDate: row.transactionDate,
          description: row.description,
          debitAmount: row.debitAmount,
          creditAmount: row.creditAmount,
          balanceAfter: row.balanceAfter,
          referenceCode: row.referenceCode,
          duplicateStatus: isDup
            ? BankDuplicateStatus.DUPLICATE
            : BankDuplicateStatus.UNIQUE,
          reconciliationStatus: ReconciliationStatus.UNRECONCILED,
        };
      });

      await tx.bankTransaction.createMany({ data: txnData });

      await tx.activityLog.create({
        data: {
          companyId: companyId ?? null,
          userId: userId || null,
          action: 'UPLOAD_BANK_STATEMENT',
          entityType: 'BANK_STATEMENT',
          entityId: statement.id,
          description: `Nhập sao kê "${safeFileName}" cho tài khoản ${account.bankName} (${rows.length} giao dịch, ${dupCount} trùng lặp)`,
        },
      });

      return {
        statement: {
          id: statement.id,
          fileName: statement.fileName,
          periodStart: statement.periodStart,
          periodEnd: statement.periodEnd,
          importedAt: statement.importedAt,
          bankAccount: {
            id: account.id,
            bankName: account.bankName,
            accountNumber: account.accountNumber,
          },
        },
        summary: {
          totalTransactions: rows.length,
          duplicateTransactions: dupCount,
          uniqueTransactions: rows.length - dupCount,
          totalCreditAmount: totalIn,
          totalDebitAmount: totalOut,
        },
      };
    });
  }

  // 2. Danh sách đợt sao kê
  async findAllStatements(query: FilterStatementDto, companyId?: number) {
    const page = Math.max(Number(query.page) || 1, 1);
    const limit = Math.max(Number(query.limit) || 10, 1);
    const where: any = {};

    if (query.accountId) where.accountId = Number(query.accountId);
    if (companyId) where.bankAccount = { companyId };

    const [items, total] = await Promise.all([
      this.prisma.bankStatement.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { importedAt: 'desc' },
        include: {
          bankAccount: {
            select: {
              id: true,
              bankName: true,
              accountNumber: true,
              accountHolder: true,
            },
          },
          importer: { select: { id: true, fullName: true, username: true } },
          _count: { select: { transactions: true } },
        },
      }),
      this.prisma.bankStatement.count({ where }),
    ]);

    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  // 3. Chi tiết đợt sao kê
  async findOneStatement(id: number, companyId?: number) {
    const item = await this.prisma.bankStatement.findFirst({
      where: {
        id,
        ...(companyId ? { bankAccount: { companyId } } : {}),
      },
      include: {
        bankAccount: true,
        importer: { select: { id: true, fullName: true, username: true } },
        _count: { select: { transactions: true } },
      },
    });
    if (!item)
      throw new NotFoundException(`Không tìm thấy đợt sao kê ID #${id}`);
    return item;
  }

  // 4. Xóa đợt sao kê (không cho xóa nếu đã đối chiếu)
  async removeStatement(id: number, userId?: number, companyId?: number) {
    return this.prisma.$transaction(async (tx) => {
      const item = await tx.bankStatement.findFirst({
        where: {
          id,
          ...(companyId ? { bankAccount: { companyId } } : {}),
        },
        include: { transactions: { include: { reconciliations: true } } },
      });

      if (!item)
        throw new NotFoundException(`Không tìm thấy đợt sao kê ID #${id}`);

      const hasReconciled = item.transactions.some(
        (t) =>
          t.reconciliationStatus !== ReconciliationStatus.UNRECONCILED ||
          t.reconciliations.some(
            (r) => r.matchStatus === MatchStatus.CONFIRMED,
          ),
      );
      if (hasReconciled) {
        throw new BadRequestException(
          'Đợt sao kê đã có giao dịch được xác nhận đối chiếu, không thể xóa.',
        );
      }

      await tx.bankStatement.delete({ where: { id } });

      await tx.activityLog.create({
        data: {
          companyId: companyId ?? null,
          userId: userId || null,
          action: 'DELETE_BANK_STATEMENT',
          entityType: 'BANK_STATEMENT',
          entityId: id,
          description: `Xóa đợt sao kê "${item.fileName}" (${item.transactions.length} giao dịch)`,
        },
      });

      return {
        message: `Đã xóa đợt sao kê "${item.fileName}" và ${item.transactions.length} giao dịch`,
      };
    });
  }
}
