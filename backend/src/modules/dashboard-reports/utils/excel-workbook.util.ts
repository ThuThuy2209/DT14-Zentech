import * as XLSX from 'xlsx';
import { formatVnDate } from '../../../common/utils/date-vn.util.js';

export interface ReportSheetMeta {
  companyName: string;
  periodLabel: string;
}

export interface ReportSheetInput {
  sheetName: string;
  title: string;
  companyName: string;
  periodLabel: string;
  headers: string[];
  rows: (string | number | null | undefined)[][];
  currencyCols?: string[];
  colWidths?: number[];
}

const STATUS_LABELS: Record<string, string> = {
  // Hóa đơn & thanh toán
  DRAFT: 'Nháp',
  ISSUED: 'Đã phát hành',
  UNPAID: 'Chưa thanh toán',
  PARTIALLY_PAID: 'Thanh toán một phần',
  PAID: 'Đã thanh toán',
  CANCELLED: 'Đã hủy',
  REJECTED: 'Từ chối',
  // Tuổi nợ & pháp lý
  OVERDUE: 'Quá hạn',
  DUE_SOON: 'Sắp đến hạn',
  NOT_DUE: 'Chưa đến hạn',
  UPCOMING: 'Sắp đến hạn',
  PENDING: 'Chưa thực hiện',
  IN_PROGRESS: 'Đang thực hiện',
  COMPLETED: 'Đã hoàn thành',
  APPLICABLE: 'Áp dụng',
  NOT_APPLICABLE: 'Không áp dụng',
  NEEDS_VERIFICATION: 'Cần xác minh',
  // Hợp đồng
  PENDING_SIGN: 'Chờ ký',
  SIGNING: 'Đang ký',
  SIGNED: 'Đã ký',
  EXPIRED: 'Hết hiệu lực',
  TERMINATED: 'Chấm dứt',
  // Kiểm tra hóa đơn mua vào
  VALID: 'Hợp lệ',
  DUPLICATE: 'Trùng lặp',
  MATCHED: 'Khớp MST',
  MISMATCHED: 'Sai MST',
  FAILED: 'Lỗi',
};

export function labelReportStatus(status?: string | null): string {
  if (!status) return '';
  return STATUS_LABELS[status] ?? status;
}

export function formatReportDate(value?: Date | string | null): string {
  return value ? formatVnDate(value, 'vn') : '';
}

/**
 * Định dạng dấu phân cách hàng nghìn (#,##0) cho các cột tiền tệ
 */
function formatCurrencyColumns(
  ws: XLSX.WorkSheet,
  columns: string[],
  startRow: number,
) {
  for (const key of Object.keys(ws)) {
    if (key.startsWith('!')) continue;
    const col = key.replace(/[0-9]/g, '');
    const row = Number(key.replace(/[A-Z]/g, ''));
    if (columns.includes(col) && row >= startRow && ws[key]?.t === 'n') {
      ws[key].z = '#,##0';
    }
  }
}

/**
 * Đóng gói một hoặc nhiều sheet báo cáo thành buffer file Excel (.xlsx)
 */
export function buildWorkbookBuffer(sheets: ReportSheetInput[]): Buffer {
  // tạo 1 file excel trống
  const wb = XLSX.utils.book_new();

  // ngày tạo
  const exportedAtLabel = formatVnDate(new Date(), 'vn');

  for (const sheet of sheets) {
    // vd sheet.rows = [
    //   ['Tài chính', 'Tổng doanh thu (VND)', 50000000], // <- Đây là 1 row (Dòng 1)
    //   ['Tài chính', 'Tổng chi phí (VND)', null],       // <- Đây là 1 row (Dòng 2, giả sử chưa có chi phí nên bị null)
    // ];

    // map map =>
    // [
    //   ['Tài chính', 'Tổng doanh thu (VND)', 50000000],
    //   ['Tài chính', 'Tổng chi phí (VND)', ''], // null đã biến thành ''
    // ]
    const sheetRows: (string | number)[][] = [
      [sheet.title],
      [`Đơn vị: ${sheet.companyName}`],
      [`Kỳ báo cáo: ${sheet.periodLabel} | Ngày xuất: ${exportedAtLabel}`],
      [],
      sheet.headers,
      ...sheet.rows.map((row) =>
        row.map((cell) => (cell === null || cell === undefined ? '' : cell)),
      ),
    ];

    // vd
    //     [
    //   ['BÁO CÁO TỔNG QUAN'],              // Mảng 0
    //   [],                                  // Mảng 1 (rỗng)
    //   ['Nhóm', 'Chỉ tiêu', 'Giá trị'],     // Mảng 2
    //   ['Tài chính', 'Doanh thu', 50000000] // Mảng 3
    // ]
    // ==> mảng 0 là A1, mảng 1 rỗng bỏ qua dòng 2,
    // mảng 3, phần tử  0, 1, 2 --> A3 B3 C3
    const ws = XLSX.utils.aoa_to_sheet(sheetRows);

    // kt có khai báo độ rộng cột không ?
    // sheet.colWidths = [22, 44, 22]
    // sheet.colWidths.map((wch) => ({ wch })
    // ==>
    // [
    // { wch: 22 }, // Cột A rộng 22 ký tự
    // { wch: 44 }, // Cột B rộng 44 ký tự
    // { wch: 22 }  // Cột C rộng 22 ký tự
    // ]
    // rồi gán nó vào thuộc tính của ws.!cols = [...]
    if (sheet.colWidths?.length) {
      ws['!cols'] = sheet.colWidths.map((wch) => ({ wch }));
    }

    // nếu sheet.currencyCols = ['c'] -> fomat tiền tệ lại
    if (sheet.currencyCols?.length) {
      formatCurrencyColumns(ws, sheet.currencyCols, 6);
    }

    // Tên sheet Excel tối đa 31 ký tự
    const safeName = sheet.sheetName.slice(0, 31);
    XLSX.utils.book_append_sheet(wb, ws, safeName);
  }

  // đóng gói lại thành 1 file.xlsx
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
}
