import {
  formatReportDate,
  labelReportStatus,
  type ReportSheetInput,
  type ReportSheetMeta,
} from './excel-workbook.util.js';

/**
 * Sheet Chi tiết nghĩa vụ pháp lý (kèm tần suất, căn cứ pháp lý, bằng chứng, ghi chú)
 */
export function buildLegalObligationsSheet(
  meta: ReportSheetMeta,
  items: Array<{
    obligationName: string;
    obligationType: string | null;
    frequencyType: string | null;
    periodName: string;
    startDate: Date | null;
    dueDate: Date;
    completedDate: Date | null;
    daysRemaining: number;
    applicability: string | null;
    legalBasis: string | null;
    evidenceDocument?: { documentName: string } | null;
    computedStatus: string;
    note: string | null;
  }>,
): ReportSheetInput {
  const rows: (string | number)[][] = items.map((item, idx) => [
    idx + 1,
    item.obligationName,
    item.obligationType ?? '',
    item.frequencyType ?? '',
    item.periodName,
    formatReportDate(item.startDate),
    formatReportDate(item.dueDate),
    formatReportDate(item.completedDate),
    item.daysRemaining,
    labelReportStatus(item.applicability),
    item.legalBasis ?? '',
    item.evidenceDocument?.documentName ?? '',
    labelReportStatus(item.computedStatus),
    item.note ?? '',
  ]);

  return {
    sheetName: 'NghiaVuPhapLy',
    title: 'BÁO CÁO CHI TIẾT NGHĨA VỤ PHÁP LÝ',
    ...meta,
    headers: [
      'STT',
      'Tên nghĩa vụ',
      'Loại nghĩa vụ',
      'Tần suất',
      'Kỳ thực hiện',
      'Ngày bắt đầu',
      'Hạn hoàn thành',
      'Ngày hoàn thành',
      'Còn lại (ngày)',
      'Tính áp dụng',
      'Căn cứ pháp lý',
      'Bằng chứng đính kèm',
      'Trạng thái',
      'Ghi chú',
    ],
    colWidths: [6, 32, 20, 14, 16, 13, 13, 13, 14, 16, 30, 26, 18, 28],
    rows,
  };
}
