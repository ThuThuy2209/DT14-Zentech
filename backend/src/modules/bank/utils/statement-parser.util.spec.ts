import * as xlsx from 'xlsx';
import { describe, expect, it } from 'vitest';
import { StatementParserUtil } from './statement-parser.util.js';

describe('StatementParserUtil', () => {
  it('parse đúng ngày Excel Date (kể cả khi cell có giờ khuya) và chuỗi DD/MM/YYYY, YYYY-MM-DD', () => {
    const wb = xlsx.utils.book_new();
    const ws = xlsx.utils.aoa_to_sheet([
      ['Ngày GD', 'Nội dung', 'Tiền vào', 'Tiền ra', 'Số dư'],
      [new Date(2026, 10, 15, 0, 0, 0), 'TT HD-001', 1000000, 0, 5000000],
      [new Date(2026, 10, 15, 23, 30, 0), 'Chi VP 11/2026', 0, 500000, 4500000],
      ['03/12/2026', 'Thu HD-002', '2.000.000', '', '6.500.000'],
      ['2026-12-04', 'Thu HD-003', 3000000, 0, 9500000],
    ]);
    xlsx.utils.book_append_sheet(wb, ws, 'SaoKe');
    const buffer = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;

    const rows = StatementParserUtil.parse(buffer);

    expect(rows).toHaveLength(4);
    expect(rows[0].transactionDate.toISOString()).toBe('2026-11-15T12:00:00.000Z');
    expect(rows[1].transactionDate.toISOString()).toBe('2026-11-15T12:00:00.000Z');
    expect(rows[2].transactionDate.toISOString()).toBe('2026-12-03T12:00:00.000Z');
    expect(rows[2].creditAmount).toBe(2000000);
    expect(rows[3].transactionDate.toISOString()).toBe('2026-12-04T12:00:00.000Z');
  });

  it('không nhận nhầm cột Note/Code/Chi tiết thành Nợ/Có và giữ đúng số dư âm + thập phân dấu phẩy', () => {
    const wb = xlsx.utils.book_new();
    const ws = xlsx.utils.aoa_to_sheet([
      ['Date', 'Code', 'Note', 'Chi tiết', 'Credit', 'Debit', 'Balance'],
      ['2026-12-05', '999', '123', 'Thanh toán phí', '1.500.000,50', '', '-250.000'],
      ['2026-12-06', '888', '456', 'Chi tiền điện', '', '100,50', '-250.100,50'],
    ]);
    xlsx.utils.book_append_sheet(wb, ws, 'SaoKe');
    const buffer = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;

    const rows = StatementParserUtil.parse(buffer);

    expect(rows).toHaveLength(2);
    expect(rows[0].creditAmount).toBe(1500000.5);
    expect(rows[0].debitAmount).toBe(0);
    expect(rows[0].balanceAfter).toBe(-250000);
    expect(rows[1].debitAmount).toBe(100.5);
    expect(rows[1].creditAmount).toBe(0);
    expect(rows[1].balanceAfter).toBe(-250100.5);
  });
});
