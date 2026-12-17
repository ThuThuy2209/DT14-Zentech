import {
  formatReportDate,
  labelReportStatus,
  type ReportSheetInput,
  type ReportSheetMeta,
} from './excel-workbook.util.js';

/**
 * Sheet Chi tiết hợp đồng (kèm báo giá nguồn, người ký, đợt nghiệm thu, hóa đơn liên kết)
 */
export function buildContractsSheet(
  meta: ReportSheetMeta,
  items: Array<{
    contractCode: string;
    contractName: string;
    customer?: { customerName: string; taxCode?: string | null } | null;
    quotation?: { quotationCode: string } | null;
    contractValue: number;
    startDate: Date | null;
    endDate: Date | null;
    signersCount?: number;
    acceptanceCount?: number;
    salesInvoicesCount?: number;
    status: string;
  }>,
): ReportSheetInput {
  let totalValue = 0;

  const rows: (string | number)[][] = items.map((item, idx) => {
    totalValue += item.contractValue;

    return [
      idx + 1,
      item.contractCode,
      item.contractName,
      item.customer?.customerName ?? '',
      item.customer?.taxCode ?? '',
      item.quotation?.quotationCode ?? '',
      item.contractValue,
      formatReportDate(item.startDate),
      formatReportDate(item.endDate),
      item.signersCount ?? 0,
      item.acceptanceCount ?? 0,
      item.salesInvoicesCount ?? 0,
      labelReportStatus(item.status),
    ];
  });

  if (rows.length > 0) {
    rows.push([
      '',
      'TỔNG CỘNG',
      `${items.length} hợp đồng`,
      '',
      '',
      '',
      totalValue,
      '',
      '',
      '',
      '',
      '',
      '',
    ]);
  }

  return {
    sheetName: 'HopDong',
    title: 'BÁO CÁO CHI TIẾT HỢP ĐỒNG',
    ...meta,
    headers: [
      'STT',
      'Số hợp đồng',
      'Tên hợp đồng',
      'Khách hàng',
      'MST khách hàng',
      'Báo giá nguồn',
      'Giá trị HĐ (VND)',
      'Ngày bắt đầu',
      'Ngày kết thúc',
      'Người ký',
      'Đợt nghiệm thu',
      'HĐ bán ra',
      'Trạng thái',
    ],
    currencyCols: ['G'],
    colWidths: [6, 18, 34, 28, 16, 18, 18, 13, 13, 10, 14, 12, 16],
    rows,
  };
}
