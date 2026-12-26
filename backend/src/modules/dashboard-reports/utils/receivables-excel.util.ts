import {
  formatReportDate,
  labelReportStatus,
  type ReportSheetInput,
  type ReportSheetMeta,
} from './excel-workbook.util.js';

/**
 * Sheet Chi tiết công nợ phải thu (kèm liên hệ khách hàng, hợp đồng, tuổi nợ)
 */
export function buildReceivablesSheet(
  meta: ReportSheetMeta,
  items: Array<{
    invoiceNumber: string;
    customer?: {
      customerName: string;
      email?: string | null;
      phone?: string | null;
    } | null;
    contract?: { contractCode: string } | null;
    invoiceDate: Date;
    dueDate: Date | null;
    effectiveDueDate?: Date | null;
    totalAmount: number;
    paidAmount: number;
    outstandingAmount: number;
    overdueDays: number;
    agingStatus: string;
  }>,
): ReportSheetInput {
  let totalInvoiced = 0;
  let totalPaid = 0;
  let totalOutstanding = 0;

  const rows: (string | number)[][] = items.map((item, idx) => {
    totalInvoiced += item.totalAmount;
    totalPaid += item.paidAmount;
    totalOutstanding += item.outstandingAmount;

    return [
      idx + 1,
      item.invoiceNumber,
      item.customer?.customerName ?? '',
      item.customer?.email ?? '',
      item.customer?.phone ?? '',
      item.contract?.contractCode ?? '',
      formatReportDate(item.invoiceDate),
      formatReportDate(item.effectiveDueDate ?? item.dueDate),
      item.totalAmount,
      item.paidAmount,
      item.outstandingAmount,
      item.overdueDays,
      labelReportStatus(item.agingStatus),
    ];
  });

  if (rows.length > 0) {
    rows.push([
      '',
      'TỔNG CỘNG',
      `${items.length} khoản công nợ`,
      '',
      '',
      '',
      '',
      '',
      totalInvoiced,
      totalPaid,
      totalOutstanding,
      '',
      '',
    ]);
  }

  return {
    sheetName: 'CongNoPhaiThu',
    title: 'BÁO CÁO CHI TIẾT CÔNG NỢ PHẢI THU',
    ...meta,
    headers: [
      'STT',
      'Số hóa đơn',
      'Khách hàng',
      'Email liên hệ',
      'Số điện thoại',
      'Số hợp đồng',
      'Ngày hóa đơn',
      'Hạn thanh toán',
      'Tổng tiền (VND)',
      'Đã thu (VND)',
      'Còn phải thu (VND)',
      'Quá hạn (ngày)',
      'Phân loại tuổi nợ',
    ],
    currencyCols: ['I', 'J', 'K'],
    colWidths: [6, 18, 30, 26, 15, 18, 13, 13, 18, 18, 18, 14, 18],
    rows,
  };
}
